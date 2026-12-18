/**
 * Add embeddings to recipes that don't have one yet (or were embedded with another model/size).
 * Usage: npm run embed:missing
 */
import mongoose from 'mongoose';
import { env } from '../src/shared/config/env.js';
import { Recipe } from '../src/modules/recipes/model.js';
import { embed, TASK, EMBEDDING_MODEL_ID, recipeEmbeddingText } from '../src/shared/ai/embeddings.js';

const BATCH = 50;

async function main() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  const filter = { $or: [{ embeddingModel: { $ne: EMBEDDING_MODEL_ID } }, { embedding: { $exists: false } }] };
  const total = await Recipe.countDocuments(filter);
  console.log(`Recipes needing embeddings: ${total}`);

  let done = 0;
  for (;;) {
    const batch = await Recipe.find(filter).limit(BATCH).lean();
    if (!batch.length) break;
    const vectors = await embed(batch.map(recipeEmbeddingText), TASK.DOCUMENT);
    await Recipe.bulkWrite(
      batch.map((r, i) => ({
        updateOne: { filter: { _id: r._id }, update: { embedding: vectors[i], embeddingModel: EMBEDDING_MODEL_ID } },
      })),
    );
    done += batch.length;
    console.log(`  embedded ${done}/${total}`);
  }
  console.log('✅ Done.');
}

main()
  .catch((err) => {
    console.error('❌', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
