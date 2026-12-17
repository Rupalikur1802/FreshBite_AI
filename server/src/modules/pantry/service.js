import mongoose from 'mongoose';
import * as repo from './repository.js';
import { CATEGORIES, UNITS } from './constants.js';
import { AppError } from '../../shared/utils/AppError.js';
import { paginationMeta } from '../../shared/utils/response.js';
import { todayInTz, parseDateOnly, formatDateOnly, daysBetween, expiryStatusOf } from '../../shared/utils/dates.js';
import { env } from '../../shared/config/env.js';

// `user` is req.user: we use user.id (owner) and user.timezone ("today").

const today = (user) => todayInTz(user.timezone || env.DEFAULT_TIMEZONE);

// Shape from docs/API.md §5, including the computed expiry fields.
function toDTO(item, todayDate) {
  const daysLeft = daysBetween(todayDate, item.expiryDate);
  return {
    id: item._id.toString(),
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    category: item.category,
    expiryDate: formatDateOnly(item.expiryDate),
    status: item.status,
    expiryStatus: expiryStatusOf(daysLeft),
    daysLeft,
    notes: item.notes || null,
    statusChangedAt: item.statusChangedAt ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

const notFound = () => AppError.notFound('Grocery item not found');

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) throw notFound();
}

// Body from validation has expiryDate as 'YYYY-MM-DD'; store as UTC midnight.
const toDoc = ({ expiryDate, ...rest }) => ({ ...rest, expiryDate: parseDateOnly(expiryDate) });

export async function listItems(user, query) {
  const t = today(user);
  const { items, total } = await repo.list(user.id, query, t);
  return {
    items: items.map((i) => toDTO(i, t)),
    meta: paginationMeta({ page: query.page, limit: query.limit, total }),
  };
}

export async function getItem(user, id) {
  assertId(id);
  const item = await repo.findById(user.id, id);
  if (!item) throw notFound();
  return toDTO(item, today(user));
}

export async function createItem(user, data) {
  const item = await repo.create(user.id, toDoc(data));
  return toDTO(item, today(user));
}

export async function updateItem(user, id, data) {
  assertId(id);
  const item = await repo.update(user.id, id, toDoc(data));
  if (!item) throw notFound();
  return toDTO(item, today(user));
}

export async function setStatus(user, id, status) {
  assertId(id);
  const item = await repo.setStatus(user.id, id, status);
  if (!item) throw notFound();
  return toDTO(item, today(user));
}

export async function deleteItem(user, id) {
  assertId(id);
  if (!(await repo.remove(user.id, id))) throw notFound();
}

// For other modules (recipes, expiry): active, not-expired items, nearest expiry first.
export async function getActiveItems(user) {
  const t = today(user);
  const items = await repo.findActiveNotExpired(user.id, t);
  return items.map((i) => toDTO(i, t));
}

export const getMeta = () => ({ categories: CATEGORIES, units: UNITS });

const SUMMARY_LIST_LIMIT = 5;
const brief = ({ id, name, daysLeft, expiryDate }) => ({ id, name, daysLeft, expiryDate });

// Dashboard counts + short lists (docs/API.md §6).
export async function getSummary(user) {
  const t = today(user);
  const [counts, soon, expired] = await Promise.all([
    repo.countByExpiry(user.id, t),
    repo.findExpiringSoon(user.id, t, SUMMARY_LIST_LIMIT),
    repo.findExpired(user.id, t, SUMMARY_LIST_LIMIT),
  ]);
  return {
    ...counts,
    expiringSoonItems: soon.map((i) => brief(toDTO(i, t))),
    expiredItems: expired.map((i) => brief(toDTO(i, t))),
  };
}

// Every active item that is expiring soon or expired (for reminders).
export async function getAlertItems(user) {
  const t = today(user);
  const [soon, expired] = await Promise.all([repo.findExpiringSoon(user.id, t), repo.findExpired(user.id, t)]);
  return [...soon, ...expired].map((i) => toDTO(i, t));
}
