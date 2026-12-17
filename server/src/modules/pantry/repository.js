import { GroceryItem } from './model.js';
import { addDays, EXPIRING_SOON_DAYS } from '../../shared/utils/dates.js';
import { normalizeName } from './normalize.js';

// Every function takes userId FIRST and includes it in the filter (docs/DATABASE.md §5).

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function expiryRange(expiryStatus, today) {
  const soonEnd = addDays(today, EXPIRING_SOON_DAYS + 1); // exclusive
  switch (expiryStatus) {
    case 'expired':
      return { $lt: today };
    case 'expiring_soon':
      return { $gte: today, $lt: soonEnd };
    case 'fresh':
      return { $gte: soonEnd };
    default:
      return undefined;
  }
}

const SORT_KEYS = { expiryDate: 'expiryDate', name: 'normalizedName', createdAt: 'createdAt' };

export async function list(userId, { status, expiryStatus, category, q, sort, order, page, limit }, today) {
  const filter = { userId };
  if (status === 'inactive') filter.status = { $in: ['used', 'discarded'] };
  else if (status !== 'all') filter.status = status;

  const range = expiryRange(expiryStatus, today);
  if (range) filter.expiryDate = range;
  if (category) filter.category = category;
  if (q) filter.normalizedName = { $regex: escapeRegex(normalizeName(q)), $options: 'i' };

  const dir = order === 'desc' ? -1 : 1;
  const sortSpec = { [SORT_KEYS[sort]]: dir, _id: dir };

  const [items, total] = await Promise.all([
    GroceryItem.find(filter).sort(sortSpec).skip((page - 1) * limit).limit(limit).lean(),
    GroceryItem.countDocuments(filter),
  ]);
  return { items, total };
}

export const findById = (userId, id) => GroceryItem.findOne({ _id: id, userId }).lean();

export const create = async (userId, data) => (await GroceryItem.create({ ...data, userId })).toObject();

export async function update(userId, id, data) {
  const item = await GroceryItem.findOne({ _id: id, userId });
  if (!item) return null;
  item.set(data); // triggers the normalizedName hook on save
  await item.save();
  return item.toObject();
}

export const setStatus = (userId, id, status) =>
  GroceryItem.findOneAndUpdate(
    { _id: id, userId },
    { status, statusChangedAt: new Date() },
    { new: true, runValidators: true },
  ).lean();

export const remove = async (userId, id) => (await GroceryItem.deleteOne({ _id: id, userId })).deletedCount > 0;

// Counts of active items by expiry status (dashboard).
export async function countByExpiry(userId, today) {
  const soonEnd = addDays(today, EXPIRING_SOON_DAYS + 1);
  const base = { userId, status: 'active' };
  const [total, expired, expiringSoon] = await Promise.all([
    GroceryItem.countDocuments(base),
    GroceryItem.countDocuments({ ...base, expiryDate: { $lt: today } }),
    GroceryItem.countDocuments({ ...base, expiryDate: { $gte: today, $lt: soonEnd } }),
  ]);
  return { total, expired, expiringSoon, fresh: total - expired - expiringSoon };
}

export const findExpiringSoon = (userId, today, limit = 0) =>
  GroceryItem.find({ userId, status: 'active', expiryDate: { $gte: today, $lt: addDays(today, EXPIRING_SOON_DAYS + 1) } })
    .sort({ expiryDate: 1, _id: 1 })
    .limit(limit)
    .lean();

// Most recently expired first
export const findExpired = (userId, today, limit = 0) =>
  GroceryItem.find({ userId, status: 'active', expiryDate: { $lt: today } })
    .sort({ expiryDate: -1, _id: 1 })
    .limit(limit)
    .lean();

// Active, not-yet-expired items (for recipe suggestions).
export const findActiveNotExpired = (userId, today) =>
  GroceryItem.find({ userId, status: 'active', expiryDate: { $gte: today } }).sort({ expiryDate: 1 }).lean();
