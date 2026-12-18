import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { todayInTz, addDays, formatDateOnly } from '../server/src/shared/utils/dates.js';
import { AppError } from '../server/src/shared/utils/AppError.js';
import { connectTestDB, clearTestDB, closeTestDB } from './setup/db.js';
import { signup } from './setup/auth.js';

// Atlas Search / Vector Search and Gemini don't exist in tests: fake them.
const ai = vi.hoisted(() => ({ generateJson: vi.fn(), embed: vi.fn() }));
vi.mock('../server/src/shared/ai/gemini.js', async (importActual) => ({ ...(await importActual()), generateJson: ai.generateJson }));
vi.mock('../server/src/shared/ai/embeddings.js', async (importActual) => ({ ...(await importActual()), embed: ai.embed }));

const { createApp } = await import('../server/src/app.js');
const search = await import('../server/src/modules/recipes/search.js');
const { l2Normalize } = await vi.importActual('../server/src/shared/ai/embeddings.js');
const { Recipe } = await import('../server/src/modules/recipes/model.js');
const { User } = await import('../server/src/modules/users/model.js');
const app = createApp();

const realDeps = { ...search.searchDeps };
const DIMS = 1536;
const fakeVector = () => Array.from({ length: DIMS }, () => 1 / Math.sqrt(DIMS));

beforeAll(connectTestDB);
afterEach(async () => {
  Object.assign(search.searchDeps, realDeps);
  ai.generateJson.mockReset();
  ai.embed.mockReset();
  await clearTestDB();
});
afterAll(closeTestDB);

const ME = new mongoose.Types.ObjectId();
const OTHER = new mongoose.Types.ObjectId();
const doc = (title, extra = {}) => ({
  _id: new mongoose.Types.ObjectId(),
  userId: ME,
  isPublic: false,
  source: 'ai',
  title,
  description: '',
  dietTags: [],
  ingredients: [{ name: 'Spinach', normalizedName: 'spinach', quantity: '1', fromPantry: true }],
  steps: ['a', 'b'],
  isSaved: false,
  ...extra,
});

describe('l2Normalize', () => {
  it('scales a vector to length 1', () => {
    const v = l2Normalize([3, 4]);
    expect(v).toEqual([0.6, 0.8]);
    expect(l2Normalize([0, 0])).toEqual([0, 0]);
  });
});

describe('fuseRRF (Reciprocal Rank Fusion)', () => {
  const a = doc('A');
  const b = doc('B');
  const c = doc('C');

  it('ranks items found by both searches first', () => {
    const fused = search.fuseRRF([[a, b], [b, c]]);
    expect(fused.map((d) => d.title)).toEqual(['B', 'A', 'C']);
    expect(fused[0].score).toBeCloseTo(1 / 62 + 1 / 61);
    expect(fused[1].score).toBeCloseTo(1 / 61);
  });

  it('de-duplicates and handles an empty list', () => {
    expect(search.fuseRRF([[a, a], []]).map((d) => d.title)).toEqual(['A']);
    expect(search.fuseRRF([[], []])).toEqual([]);
  });
});

describe('pipelines always scope to "public OR mine"', () => {
  it('keyword ($search)', () => {
    const [stage, limit] = search.keywordPipeline(ME, 'spinach', { dietTags: ['veg'], limit: 5 });
    const filter = stage.$search.compound.filter;
    expect(stage.$search.index).toBe('recipes_text');
    expect(filter[0].compound.should).toEqual([
      { equals: { path: 'userId', value: ME } },
      { equals: { path: 'isPublic', value: true } },
    ]);
    expect(filter[1]).toEqual({ equals: { path: 'dietTags', value: 'veg' } });
    expect(limit).toEqual({ $limit: 5 });
  });

  it('semantic ($vectorSearch)', () => {
    const [stage] = search.vectorPipeline(ME, [0.1], { dietTags: [], limit: 4 });
    expect(stage.$vectorSearch).toMatchObject({ index: 'recipes_vector', path: 'embedding', limit: 4, numCandidates: 40 });
    expect(stage.$vectorSearch.filter).toEqual({ $or: [{ userId: ME }, { isPublic: true }] });

    const [withDiet] = search.vectorPipeline(ME, [0.1], { dietTags: ['vegan'], limit: 4 });
    expect(withDiet.$vectorSearch.filter.$and[1]).toEqual({ dietTags: { $in: ['vegan'] } });
  });

  it('never returns the embedding vector', () => {
    expect(search.keywordPipeline(ME, 'x', { limit: 1 }).at(-1)).toEqual({ $project: { embedding: 0 } });
    expect(search.vectorPipeline(ME, [1], { limit: 1 }).at(-1)).toEqual({ $project: { embedding: 0 } });
  });
});

describe('search functions', () => {
  const user = { id: ME.toString() };

  it("drops other users' private recipes even if the index returned them", async () => {
    search.searchDeps.aggregate = async () => [doc('Mine'), doc('Public', { userId: null, isPublic: true }), doc('Theirs', { userId: OTHER })];
    const rows = await search.keywordSearch(user, 'x', { limit: 10 });
    expect(rows.map((r) => r.title)).toEqual(['Mine', 'Public']);
  });

  it('semantic search embeds the query as a RETRIEVAL_QUERY', async () => {
    const embedQuery = vi.fn(async () => fakeVector());
    search.searchDeps.embedQuery = embedQuery;
    let pipeline;
    search.searchDeps.aggregate = async (p) => {
      pipeline = p;
      return [];
    };
    await search.semanticSearch(user, 'light greens', { limit: 3 });
    expect(embedQuery).toHaveBeenCalledWith('light greens');
    expect(pipeline[0].$vectorSearch.queryVector).toHaveLength(DIMS);
  });

  it('hybrid uses the other side when one side fails, and fails only if both do', async () => {
    search.searchDeps.embedQuery = async () => {
      throw new AppError(502, 'AI_UNAVAILABLE', 'down');
    };
    search.searchDeps.aggregate = async () => [doc('Keyword hit')];
    expect((await search.hybridSearch(user, 'x', { limit: 5 })).map((r) => r.title)).toEqual(['Keyword hit']);

    search.searchDeps.aggregate = async () => {
      throw new Error('no index');
    };
    await expect(search.hybridSearch(user, 'x', { limit: 5 })).rejects.toThrow();
  });
});

// ── HTTP + suggest integration (real in-memory DB, faked search stages) ──

const inDays = (o) => formatDateOnly(addDays(todayInTz('Asia/Kolkata'), o));
const aiRecipe = (title = 'Spinach Dal') => ({
  title,
  description: 'Simple dal.',
  cookTimeMinutes: 25,
  servings: 2,
  ingredientsUsed: [{ name: 'Spinach', quantity: '1 bunch' }],
  extraIngredients: [],
  steps: ['Boil dal.', 'Add spinach.'],
});

// Fake Atlas: "search" = this user's + public recipes from the real test DB.
function fakeAtlasOver(db) {
  search.searchDeps.embedQuery = async () => fakeVector();
  search.searchDeps.aggregate = async (pipeline) => {
    const stage = pipeline[0].$search ?? pipeline[0].$vectorSearch;
    const userId = stage.compound?.filter[0].compound.should[0].equals.value ?? stage.filter.$or?.[0].userId;
    const rows = await db.find({ $or: [{ userId }, { isPublic: true }] }).select('-embedding').lean();
    return rows.map((r, i) => ({ ...r, score: 1 / (i + 1) })); // Atlas adds a score via $meta
  };
}

async function userWithPantry(email = 'a@example.com') {
  const { cookie } = await signup(app, { email });
  await request(app).post('/api/groceries').set('Cookie', cookie)
    .send({ name: 'Spinach', quantity: 1, unit: 'pcs', category: 'vegetables', expiryDate: inDays(1) });
  return cookie;
}

describe('GET /api/recipes/search', () => {
  const get = (cookie, query) => request(app).get('/api/recipes/search').query(query).set('Cookie', cookie);

  it('requires login and validates the query', async () => {
    expect((await request(app).get('/api/recipes/search').query({ q: 'dal' })).status).toBe(401);
    const { cookie } = await signup(app);
    expect((await get(cookie, { q: 'a' })).status).toBe(400);
    expect((await get(cookie, { q: 'dal', mode: 'magic' })).status).toBe(400);
    expect((await get(cookie, { q: 'dal', limit: 50 })).status).toBe(400);
    expect((await get(cookie, { q: 'dal', dietTags: 'veg,keto' })).status).toBe(400);
  });

  it('returns recipes with a score, only public ones and my own', async () => {
    const { cookie, res } = await signup(app);
    const me = res.body.data.user.id;
    await Recipe.create([
      { ...doc('My Dal'), _id: undefined, userId: me, contentHash: 'h1' },
      { ...doc('Public Soup'), _id: undefined, userId: null, isPublic: true, source: 'seed', contentHash: 'h2' },
      { ...doc('Their Curry'), _id: undefined, userId: OTHER, contentHash: 'h3' },
    ]);
    fakeAtlasOver(Recipe);

    for (const mode of ['hybrid', 'keyword', 'semantic']) {
      const r = await get(cookie, { q: 'spinach', mode });
      expect(r.status).toBe(200);
      expect(r.body.data.recipes.map((x) => x.title).sort()).toEqual(['My Dal', 'Public Soup']);
      expect(r.body.data.recipes.every((x) => typeof x.score === 'number')).toBe(true);
      expect(JSON.stringify(r.body)).not.toMatch(/embedding/);
    }
  });

  it('passes diet filters to the search', async () => {
    const { cookie } = await signup(app);
    let seen;
    search.searchDeps.aggregate = async (p) => {
      seen = p[0].$search;
      return [];
    };
    await get(cookie, { q: 'dal', mode: 'keyword', dietTags: 'veg,vegan' });
    expect(seen.compound.filter.slice(1)).toEqual([
      { equals: { path: 'dietTags', value: 'veg' } },
      { equals: { path: 'dietTags', value: 'vegan' } },
    ]);
  });
});

describe('suggest + search', () => {
  const suggest = (cookie, body = {}) => request(app).post('/api/recipes/suggest').set('Cookie', cookie).send(body);

  it('stores an embedding for each new recipe', async () => {
    const cookie = await userWithPantry();
    ai.generateJson.mockResolvedValue({ recipes: [aiRecipe()] });
    ai.embed.mockImplementation(async (texts, task) => {
      expect(task).toBe('RETRIEVAL_DOCUMENT');
      expect(texts[0]).toMatch(/Spinach Dal[\s\S]*Ingredients: Spinach/);
      return texts.map(fakeVector);
    });

    expect((await suggest(cookie)).status).toBe(200);
    const stored = await Recipe.findOne({ title: 'Spinach Dal' }).select('+embedding').lean();
    expect(stored.embedding).toHaveLength(DIMS);
    expect(stored.embeddingModel).toBe('gemini-embedding-001@1536');
  });

  it('still saves the recipe if embedding fails', async () => {
    const cookie = await userWithPantry();
    ai.generateJson.mockResolvedValue({ recipes: [aiRecipe()] });
    ai.embed.mockRejectedValue(new AppError(502, 'AI_UNAVAILABLE', 'down'));

    const res = await suggest(cookie);
    expect(res.status).toBe(200);
    const stored = await Recipe.findOne({ title: 'Spinach Dal' }).select('+embedding').lean();
    expect(stored.embedding ?? []).toHaveLength(0);
  });

  it('adds similar recipes to the prompt as inspiration (RAG)', async () => {
    const cookie = await userWithPantry();
    const me = (await User.findOne({ email: 'a@example.com' }))._id;
    await Recipe.create({ ...doc('Palak Paneer'), _id: undefined, userId: me, contentHash: 'p1' });
    fakeAtlasOver(Recipe);
    ai.generateJson.mockResolvedValue({ recipes: [aiRecipe()] });
    ai.embed.mockImplementation(async (t) => t.map(fakeVector));

    await suggest(cookie);
    expect(ai.generateJson.mock.calls[0][0].prompt).toMatch(/SIMILAR RECIPES FOR INSPIRATION[\s\S]*- Palak Paneer: Spinach/);
  });

  it('works without inspiration when search is unavailable', async () => {
    const cookie = await userWithPantry();
    search.searchDeps.aggregate = async () => {
      throw new Error('no index');
    };
    ai.generateJson.mockResolvedValue({ recipes: [aiRecipe()] });
    ai.embed.mockImplementation(async (t) => t.map(fakeVector));

    expect((await suggest(cookie)).status).toBe(200);
    expect(ai.generateJson.mock.calls[0][0].prompt).not.toMatch(/SIMILAR RECIPES/);
  });

  it('falls back to matching recipes (fallback: true) when the AI fails', async () => {
    const cookie = await userWithPantry();
    const me = (await User.findOne({ email: 'a@example.com' }))._id;
    await Recipe.create({ ...doc('Palak Paneer'), _id: undefined, userId: me, contentHash: 'p1' });
    fakeAtlasOver(Recipe);
    ai.generateJson.mockRejectedValue(new AppError(502, 'AI_UNAVAILABLE', 'down'));
    const before = await Recipe.countDocuments();

    const res = await suggest(cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.fallback).toBe(true);
    expect(res.body.data.recipes.map((r) => r.title)).toEqual(['Palak Paneer']);
    expect(await Recipe.countDocuments()).toBe(before); // nothing re-saved
  });

  it('returns the original error when there is nothing to fall back on, and never replaces a 429', async () => {
    const cookie = await userWithPantry();
    search.searchDeps.aggregate = async () => [];
    ai.generateJson.mockRejectedValueOnce(new AppError(502, 'AI_UNAVAILABLE', 'down'));
    expect((await suggest(cookie)).status).toBe(502);

    const me = (await User.findOne({ email: 'a@example.com' }))._id;
    await Recipe.create({ ...doc('Palak Paneer'), _id: undefined, userId: me, contentHash: 'p1' });
    fakeAtlasOver(Recipe);
    ai.generateJson.mockRejectedValueOnce(new AppError(429, 'RATE_LIMITED', 'busy'));
    expect((await suggest(cookie)).status).toBe(429);
  });

  it("never falls back to another user's recipes", async () => {
    await Recipe.create({ ...doc('Their Secret Curry'), _id: undefined, userId: OTHER, contentHash: 'x1' });
    const cookie = await userWithPantry();
    fakeAtlasOver(Recipe);
    ai.generateJson.mockRejectedValue(new AppError(502, 'AI_UNAVAILABLE', 'down'));

    const res = await suggest(cookie);
    expect(res.status).toBe(502); // nothing of their own to show
  });
});
