import mongoose from 'mongoose';
import * as repo from './repository.js';
import { reminderMessage } from './messages.js';
import { pantryService } from '../pantry/index.js';
import { AppError } from '../../shared/utils/AppError.js';
import { paginationMeta } from '../../shared/utils/response.js';
import { todayInTz, formatDateOnly } from '../../shared/utils/dates.js';
import { env } from '../../shared/config/env.js';

const todayKey = (user) => formatDateOnly(todayInTz(user.timezone || env.DEFAULT_TIMEZONE));

const toDTO = (n) => ({
  id: n._id.toString(),
  type: n.type,
  message: n.message,
  groceryItemId: n.groceryItemId.toString(),
  read: n.read,
  dateKey: n.dateKey,
  createdAt: n.createdAt,
});

export const getSummary = (user) => pantryService.getSummary(user);

/**
 * Bring the user's reminders up to date for today (docs/ARCHITECTURE.md §8).
 * Safe to call on every page load: the unique index prevents duplicates.
 */
export async function sync(user) {
  const dateKey = todayKey(user);
  const items = await pantryService.getAlertItems(user);

  const reminders = items.map((i) => ({
    groceryItemId: i.id,
    type: i.expiryStatus, // 'expiring_soon' | 'expired'
    message: reminderMessage(i.name, i.daysLeft),
  }));

  const ids = (type) => reminders.filter((r) => r.type === type).map((r) => new mongoose.Types.ObjectId(r.groceryItemId));
  await repo.deleteStaleUnread(user.id, dateKey, {
    expiringSoonIds: ids('expiring_soon'),
    expiredIds: ids('expired'),
  });
  const created = await repo.upsertForDay(user.id, dateKey, reminders);

  return { created, unreadCount: await repo.countUnread(user.id) };
}

export async function list(user, query) {
  const [{ items, total }, unreadCount] = await Promise.all([repo.list(user.id, query), repo.countUnread(user.id)]);
  return {
    notifications: items.map(toDTO),
    unreadCount,
    meta: paginationMeta({ page: query.page, limit: query.limit, total }),
  };
}

export async function markRead(user, id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Notification not found');
  const n = await repo.markRead(user.id, id);
  if (!n) throw AppError.notFound('Notification not found');
  return toDTO(n);
}

export const markAllRead = async (user) => ({ updated: await repo.markAllRead(user.id) });
