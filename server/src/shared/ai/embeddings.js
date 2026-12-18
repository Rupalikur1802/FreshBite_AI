import { getClient, toAiError } from './gemini.js';
import { env } from '../config/env.js';

// Gemini allows up to 100 texts per embedContent call.
const BATCH_SIZE = 100;
const TIMEOUT_MS = 30_000;

export const TASK = { DOCUMENT: 'RETRIEVAL_DOCUMENT', QUERY: 'RETRIEVAL_QUERY' };

// Stored on each recipe so stale vectors can be found if the model or size changes.
export const EMBEDDING_MODEL_ID = `${env.GEMINI_EMBED_MODEL}@${env.EMBED_DIMENSIONS}`;

/**
 * Scale a vector to length 1. gemini-embedding-001 only returns normalised vectors at 3072 dims,
 * so at 1536 we normalise ourselves (needed for correct cosine similarity).
 */
export function l2Normalize(vector) {
  const norm = Math.sqrt(vector.reduce((s, x) => s + x * x, 0));
  return norm === 0 ? vector : vector.map((x) => x / norm);
}

/**
 * Embed texts with gemini-embedding-001 → array of normalised vectors (same order).
 * taskType: TASK.DOCUMENT for stored recipes, TASK.QUERY for search queries.
 * Throws AppError (429 / 502) on failure.
 */
export async function embed(texts, taskType) {
  if (!texts.length) return [];
  const vectors = [];
  try {
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const res = await getClient().models.embedContent({
        model: env.GEMINI_EMBED_MODEL,
        contents: texts.slice(i, i + BATCH_SIZE),
        config: {
          taskType,
          outputDimensionality: env.EMBED_DIMENSIONS,
          abortSignal: AbortSignal.timeout(TIMEOUT_MS),
        },
      });
      for (const e of res.embeddings) vectors.push(l2Normalize(e.values));
    }
  } catch (err) {
    if (!env.isTest) console.error('Embedding error:', err?.status ?? '', err?.message);
    throw toAiError(err);
  }
  if (vectors.length !== texts.length || vectors.some((v) => v.length !== env.EMBED_DIMENSIONS)) {
    throw toAiError(new Error('Unexpected embedding response'));
  }
  return vectors;
}

export const embedOne = async (text, taskType) => (await embed([text], taskType))[0];

// What a recipe "means": the text we embed for it.
export function recipeEmbeddingText(r) {
  const ingredients = (r.ingredients ?? []).map((i) => i.name).join(', ');
  return [r.title, r.description, ingredients && `Ingredients: ${ingredients}`, r.cuisine && `Cuisine: ${r.cuisine}`, r.dietTags?.length && `Diet: ${r.dietTags.join(', ')}`]
    .filter(Boolean)
    .join('\n');
}
