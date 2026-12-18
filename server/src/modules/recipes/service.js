import crypto from 'node:crypto';
import mongoose from 'mongoose';
import * as repo from './repository.js';
import { buildPrompt, SYSTEM_PROMPT, RESPONSE_SCHEMA } from './prompt.js';
import { aiRecipeSchema } from './validation.js';
import { DIET_TAGS } from './constants.js';
import { pantryService, normalizeName } from '../pantry/index.js';
import { generateJson } from '../../shared/ai/gemini.js';
import { embed, TASK, EMBEDDING_MODEL_ID, recipeEmbeddingText } from '../../shared/ai/embeddings.js';
import { AppError } from '../../shared/utils/AppError.js';
import { paginationMeta } from '../../shared/utils/response.js';
import { env } from '../../shared/config/env.js';
import { hybridSearch, runSearch } from './search.js';

const INSPIRATION_COUNT = 3;

const notFound = () => AppError.notFound('Recipe not found');
const assertId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw notFound();
};

// Recipe shape from docs/API.md §7
function toDTO(r) {
  const ing = (i) => ({ name: i.name, quantity: i.quantity, ...(i.fromPantry && { groceryItemId: i.groceryItemId?.toString() ?? null, expiringSoon: i.expiringSoon }) });
  return {
    id: r._id.toString(),
    title: r.title,
    description: r.description,
    cuisine: r.cuisine || null,
    dietTags: r.dietTags,
    cookTimeMinutes: r.cookTimeMinutes ?? null,
    servings: r.servings ?? null,
    ingredientsUsed: r.ingredients.filter((i) => i.fromPantry).map(ing),
    extraIngredients: r.ingredients.filter((i) => !i.fromPantry).map(ing),
    steps: r.steps,
    source: r.source,
    isPublic: r.isPublic,
    isSaved: r.isSaved,
    createdAt: r.createdAt,
  };
}

// Match an AI ingredient name to a pantry item: exact normalised name, else one contains the other.
function matchPantry(name, pantry) {
  const n = normalizeName(name);
  return (
    pantry.find((p) => p.norm === n) ??
    pantry.find((p) => n.length >= 3 && (p.norm.includes(n) || n.includes(p.norm)))
  );
}

const hashOf = (title, ingredients) =>
  crypto
    .createHash('sha256')
    .update(`${title.toLowerCase().trim()}|${ingredients.map((i) => i.normalizedName).sort().join(',')}`)
    .digest('hex');

function buildRecipeDoc(user, ai, pantry) {
  const used = ai.ingredientsUsed.map((i) => {
    const p = matchPantry(i.name, pantry);
    // An "used" ingredient that isn't actually in the pantry is treated as an extra.
    return {
      name: i.name,
      normalizedName: normalizeName(i.name),
      quantity: i.quantity,
      fromPantry: Boolean(p),
      groceryItemId: p?.id ?? null,
      expiringSoon: p?.expiryStatus === 'expiring_soon',
    };
  });
  const extras = ai.extraIngredients.map((i) => ({ name: i.name, normalizedName: normalizeName(i.name), quantity: i.quantity }));
  const ingredients = [...used, ...extras];
  const dietTags = [...new Set(ai.dietTags.map((t) => t.toLowerCase().replace(/[\s-]/g, '_')))].filter((t) => DIET_TAGS.includes(t));

  return {
    userId: user.id,
    isPublic: false,
    source: 'ai',
    title: ai.title,
    description: ai.description,
    cuisine: ai.cuisine?.toLowerCase() ?? '',
    dietTags,
    ingredients,
    steps: ai.steps,
    cookTimeMinutes: ai.cookTimeMinutes,
    servings: ai.servings,
    searchText: [ai.title, ...ingredients.map((i) => i.name), ...dietTags, ai.cuisine ?? ''].join(' '),
    contentHash: hashOf(ai.title, ingredients),
    basedOnItems: [...new Set(used.filter((u) => u.groceryItemId).map((u) => u.groceryItemId))],
  };
}

/**
 * Suggest recipes from the user's own pantry, expiring items first (docs/ARCHITECTURE.md §10).
 * Phase 6 adds hybrid-search context and a search fallback.
 */
export async function suggest(user, { count, mustUse, dietTags, maxCookTimeMinutes }) {
  const items = await pantryService.getActiveItems(user); // active, not expired, nearest expiry first
  if (!items.length) {
    throw new AppError(400, 'EMPTY_PANTRY', 'Add some groceries first. There is nothing available to cook with.');
  }

  let priority;
  if (mustUse?.length) {
    const byId = new Map(items.map((i) => [i.id, i]));
    const missing = mustUse.filter((id) => !byId.has(id));
    if (missing.length) {
      throw AppError.badRequest('Some selected items are not available', [
        { field: 'mustUse', message: 'Choose items from your current, non-expired groceries' },
      ]);
    }
    priority = [...new Set(mustUse)].map((id) => byId.get(id));
  } else {
    priority = items.filter((i) => i.expiryStatus === 'expiring_soon');
  }

  const prioritizedItems = priority.map(({ id, name, daysLeft }) => ({ id, name, daysLeft }));

  // RAG: similar saved/public recipes for the pantry, best-effort (never blocks a suggestion).
  const searchText = [...priority, ...items].map((i) => i.name).join(' ');
  const similar = await hybridSearch(user, searchText, { dietTags, limit: Math.max(count, INSPIRATION_COUNT) }).catch(() => []);

  let valid;
  try {
    const raw = await generateJson({
      system: SYSTEM_PROMPT,
      prompt: buildPrompt({
        pantry: items,
        mustUse: priority,
        count,
        dietTags,
        maxCookTimeMinutes,
        inspiration: similar.slice(0, INSPIRATION_COUNT),
      }),
      schema: RESPONSE_SCHEMA,
    });
    valid = (Array.isArray(raw?.recipes) ? raw.recipes : [])
      .map((r) => aiRecipeSchema.safeParse(r))
      .filter((r) => r.success)
      .map((r) => r.data)
      .slice(0, count);
    if (!valid.length) {
      throw new AppError(502, 'AI_UNAVAILABLE', 'The AI could not create recipes right now. Please try again.');
    }
  } catch (err) {
    // Fallback: AI failed but we have matching recipes → show those instead of an error.
    // Not for 429 (the user should just wait) and not when there's nothing to show.
    if (err?.code === 'AI_UNAVAILABLE' && similar.length) {
      return { recipes: similar.slice(0, count).map(toDTO), prioritizedItems, fallback: true };
    }
    throw err;
  }

  const pantry = items.map((i) => ({ ...i, norm: normalizeName(i.name) }));
  const docs = valid.map((ai) => buildRecipeDoc(user, ai, pantry));

  // Same recipe suggested again → reuse the stored one instead of a duplicate
  const existing = await Promise.all(docs.map((d) => repo.findByHash(user.id, d.contentHash)));
  const toCreate = docs.filter((_, i) => !existing[i]);

  // Embed new recipes for semantic search; if that fails they're still saved (embed:missing fills them later).
  if (toCreate.length) {
    try {
      const vectors = await embed(toCreate.map(recipeEmbeddingText), TASK.DOCUMENT);
      toCreate.forEach((d, i) => Object.assign(d, { embedding: vectors[i], embeddingModel: EMBEDDING_MODEL_ID }));
    } catch (err) {
      if (!env.isTest) console.error('Recipe embedding skipped:', err.message);
    }
  }

  const recipes = [];
  for (let i = 0; i < docs.length; i += 1) {
    const saved = existing[i] ?? (await repo.create(docs[i]));
    recipes.push(toDTO(saved));
  }

  return { recipes, prioritizedItems, fallback: false };
}

/** GET /recipes/search: hybrid (default), keyword or semantic. */
export async function search(user, query) {
  const rows = await runSearch(user, query);
  return { recipes: rows.map((r) => ({ ...toDTO(r), score: r.score ?? null })) };
}

export async function list(user, query) {
  const { items, total } = await repo.list(user.id, query);
  return { recipes: items.map(toDTO), meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

export async function get(user, id) {
  assertId(id);
  const r = await repo.findReadable(user.id, id);
  if (!r) throw notFound();
  return toDTO(r);
}

export async function setSaved(user, id, isSaved) {
  assertId(id);
  const r = await repo.setSaved(user.id, id, isSaved);
  if (!r) throw notFound();
  return toDTO(r);
}

export async function remove(user, id) {
  assertId(id);
  if (!(await repo.remove(user.id, id))) throw notFound();
}
