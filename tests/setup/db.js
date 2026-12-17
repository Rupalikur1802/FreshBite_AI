import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Real MongoDB running in memory. Each test file gets its own instance.
let mongo;

export async function connectTestDB() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  // Build unique indexes (e.g. users.email) before tests run
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

export async function clearTestDB() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function closeTestDB() {
  await mongoose.disconnect();
  await mongo?.stop();
}
