import { Notification } from './model.js';

// Every function takes userId FIRST and includes it in the filter.

// Insert today's reminders; existing ones only get their message refreshed.
export async function upsertForDay(userId, dateKey, reminders) {
  if (!reminders.length) return 0;
  const result = await Notification.bulkWrite(
    reminders.map(({ groceryItemId, type, message }) => ({
      updateOne: {
        filter: { userId, groceryItemId, type, dateKey },
        update: { $set: { message }, $setOnInsert: { read: false } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  return result.upsertedCount;
}

/**
 * Remove UNREAD reminders that are no longer accurate:
 *  - from an earlier day (today's reminder replaces them), or
 *  - for an item that no longer needs that type (used, discarded, deleted, date changed).
 * Read reminders are kept as history (they expire after 30 days via TTL).
 */
export function deleteStaleUnread(userId, dateKey, { expiringSoonIds, expiredIds }) {
  return Notification.deleteMany({
    userId,
    read: false,
    $or: [
      { dateKey: { $ne: dateKey } },
      { type: 'expiring_soon', groceryItemId: { $nin: expiringSoonIds } },
      { type: 'expired', groceryItemId: { $nin: expiredIds } },
    ],
  });
}

export async function list(userId, { read, page, limit }) {
  const filter = { userId };
  if (read !== undefined) filter.read = read;
  const [items, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
  ]);
  return { items, total };
}

export const countUnread = (userId) => Notification.countDocuments({ userId, read: false });

export const markRead = (userId, id) =>
  Notification.findOneAndUpdate({ _id: id, userId }, { read: true }, { new: true }).lean();

export async function markAllRead(userId) {
  const res = await Notification.updateMany({ userId, read: false }, { read: true });
  return res.modifiedCount;
}
