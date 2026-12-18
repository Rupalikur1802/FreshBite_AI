import mongoose from 'mongoose';
import { Recipe } from './model.js';
import { TEXT_INDEX, VECTOR_INDEX } from './searchIndexes.js';
import { embedOne, TASK } from '../../shared/ai/embeddings.js';

/**
 * Hybrid recipe search (docs/ARCHITECTURE.md §9):
 *   keyword  → Atlas Search ($search, BM25)
 *   semantic → Atlas Vector Search ($vectorSearch, cosine on gemini-embedding-001)
 *   hybrid   → both, merged with Reciprocal Rank Fusion
 * Every query is scoped to: public recipes OR the current user's own.
 */

const PER_SIDE = 20; // results taken from each side before fusing
export const RRF_K = 60;

// Swappable so tests can run without Atlas or Gemini.
export const searchDeps = {
  aggregate: (pipeline) => Recipe.aggregate(pipeline),
  embedQuery: (q) => embedOne(q, TASK.QUERY),
};

const oid = (id) => new mongoose.Types.ObjectId(String(id));

export function keywordPipeline(userId, q, { dietTags = [], limit }) {
  return [
    {
      $search: {
        index: TEXT_INDEX,
        compound: {
          should: [
            { text: { query: q, path: 'title', score: { boost: { value: 3 } } } },
            { text: { query: q, path: 'searchText' } },
          ],
          minimumShouldMatch: 1,
          filter: [
            {
              compound: {
                should: [
                  { equals: { path: 'userId', value: oid(userId) } },
                  { equals: { path: 'isPublic', value: true } },
                ],
                minimumShouldMatch: 1,
              },
            },
            ...dietTags.map((t) => ({ equals: { path: 'dietTags', value: t } })),
          ],
        },
      },
    },
    { $limit: limit },
    { $addFields: { score: { $meta: 'searchScore' } } },
    { $project: { embedding: 0 } }, // aggregate ignores select:false
  ];
}

export function vectorPipeline(userId, queryVector, { dietTags = [], limit }) {
  const scope = { $or: [{ userId: oid(userId) }, { isPublic: true }] };
  return [
    {
      $vectorSearch: {
        index: VECTOR_INDEX,
        path: 'embedding',
        queryVector,
        numCandidates: limit * 10,
        limit,
        filter: dietTags.length ? { $and: [scope, ...dietTags.map((t) => ({ dietTags: { $in: [t] } }))] } : scope,
      },
    },
    { $addFields: { score: { $meta: 'vectorSearchScore' } } },
    { $project: { embedding: 0 } },
  ];
}

// Defence in depth: drop anything that isn't public or the user's own, even if an index filter were wrong.
const inScope = (userId) => (r) => r.isPublic === true || String(r.userId) === String(userId);

export async function keywordSearch(user, q, opts) {
  const rows = await searchDeps.aggregate(keywordPipeline(user.id, q, opts));
  return rows.filter(inScope(user.id));
}

export async function semanticSearch(user, q, opts) {
  const vector = await searchDeps.embedQuery(q);
  const rows = await searchDeps.aggregate(vectorPipeline(user.id, vector, opts));
  return rows.filter(inScope(user.id));
}

/**
 * Reciprocal Rank Fusion: score(doc) = Σ over lists of 1 / (k + rank), rank starting at 1.
 * Returns docs sorted by fused score (ties keep first-seen order), each with `score`.
 */
export function fuseRRF(lists, k = RRF_K) {
  const byId = new Map();
  lists.forEach((list) =>
    list.forEach((doc, idx) => {
      const id = String(doc._id);
      const entry = byId.get(id) ?? { doc, score: 0 };
      entry.score += 1 / (k + idx + 1);
      byId.set(id, entry);
    }),
  );
  return [...byId.values()].sort((a, b) => b.score - a.score).map(({ doc, score }) => ({ ...doc, score }));
}

/** Both searches; if one side fails (e.g. Gemini down) the other side's results are used. */
export async function hybridSearch(user, q, { dietTags = [], limit }) {
  const opts = { dietTags, limit: Math.max(limit, PER_SIDE) };
  const [kw, sem] = await Promise.allSettled([keywordSearch(user, q, opts), semanticSearch(user, q, opts)]);
  if (kw.status === 'rejected' && sem.status === 'rejected') throw kw.reason;
  const lists = [kw, sem].filter((r) => r.status === 'fulfilled').map((r) => r.value);
  return fuseRRF(lists).slice(0, limit);
}

export function runSearch(user, { q, mode, dietTags, limit }) {
  if (mode === 'keyword') return keywordSearch(user, q, { dietTags, limit });
  if (mode === 'semantic') return semanticSearch(user, q, { dietTags, limit });
  return hybridSearch(user, q, { dietTags, limit });
}
