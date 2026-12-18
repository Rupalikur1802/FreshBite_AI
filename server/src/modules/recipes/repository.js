import { Recipe } from './model.js';

// User-owned queries take userId FIRST. Reads also allow public (seeded) recipes.

export const findByHash = (userId, contentHash) => Recipe.findOne({ userId, contentHash }).lean();

export const create = async (data) => (await Recipe.create(data)).toObject();

export async function list(userId, { saved, page, limit }) {
  const filter = { userId };
  if (saved !== undefined) filter.isSaved = saved;
  const [items, total] = await Promise.all([
    Recipe.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Recipe.countDocuments(filter),
  ]);
  return { items, total };
}

// Own recipe or a public one
export const findReadable = (userId, id) => Recipe.findOne({ _id: id, $or: [{ userId }, { isPublic: true }] }).lean();

export const setSaved = (userId, id, isSaved) =>
  Recipe.findOneAndUpdate({ _id: id, userId }, { isSaved }, { new: true }).lean();

export const remove = async (userId, id) => (await Recipe.deleteOne({ _id: id, userId })).deletedCount > 0;
