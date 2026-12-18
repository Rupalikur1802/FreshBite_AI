/**
 * Create or update the Atlas Search + Vector Search indexes on the recipes collection,
 * then wait until both are READY.   Usage: npm run search:setup
 * Safe to re-run: unchanged indexes are left alone.
 */
import mongoose from 'mongoose';
import { env } from '../src/shared/config/env.js';
import { SEARCH_INDEXES } from '../src/modules/recipes/searchIndexes.js';

const COLLECTION = 'recipes';
const WAIT_MS = 5 * 60 * 1000;
const POLL_MS = 5000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Compare definitions regardless of key order.
const canonical = (v) =>
  Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical(v[k])]))
    : v;
const same = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

async function main() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  const db = mongoose.connection.db;
  console.log(`Database: ${db.databaseName}`);

  // Search indexes need the collection to exist.
  if (!(await db.listCollections({ name: COLLECTION }).hasNext())) {
    await db.createCollection(COLLECTION);
    console.log(`Created empty "${COLLECTION}" collection`);
  }
  const col = db.collection(COLLECTION);
  const existing = await col.listSearchIndexes().toArray();

  for (const idx of SEARCH_INDEXES) {
    const current = existing.find((e) => e.name === idx.name);
    if (!current) {
      await col.createSearchIndex({ name: idx.name, type: idx.type, definition: idx.definition });
      console.log(`+ ${idx.name} (${idx.type}): creating`);
    } else if (!same(current.latestDefinition, idx.definition)) {
      await col.updateSearchIndex(idx.name, idx.definition);
      console.log(`~ ${idx.name} (${idx.type}): definition changed, updating`);
    } else {
      console.log(`= ${idx.name} (${idx.type}): already up to date`);
    }
  }

  // Wait for READY
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const list = await col.listSearchIndexes().toArray();
    const states = SEARCH_INDEXES.map((i) => {
      const found = list.find((l) => l.name === i.name);
      return { name: i.name, status: found?.status ?? 'MISSING', queryable: Boolean(found?.queryable) };
    });
    console.log('  ' + states.map((s) => `${s.name}: ${s.status}${s.queryable ? ' (queryable)' : ''}`).join(' | '));
    if (states.every((s) => s.status === 'READY' && s.queryable)) {
      console.log('✅ Both search indexes are READY.');
      break;
    }
    if (states.some((s) => s.status === 'FAILED')) throw new Error('An index FAILED to build. Check it in the Atlas UI (Search tab).');
    if (Date.now() > deadline) throw new Error('Timed out waiting for indexes. They may still be building; re-run this command to check.');
    await sleep(POLL_MS);
  }
}

main()
  .catch((err) => {
    console.error('❌', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
