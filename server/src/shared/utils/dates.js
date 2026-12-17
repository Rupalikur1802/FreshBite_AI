// Calendar-date helpers. An expiry date is a calendar date (no time), stored as
// UTC midnight of that date. "Today" is the calendar date in the user's timezone.

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

// 'YYYY-MM-DD' → Date at UTC midnight, or null if not a real date (e.g. 2026-02-30).
export function parseDateOnly(value) {
  const m = DATE_ONLY.exec(value ?? '');
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return date;
}

export const formatDateOnly = (date) => date.toISOString().slice(0, 10);

// Today's calendar date in `tz`, as UTC midnight of that date.
export function todayInTz(tz, now = new Date()) {
  // en-CA formats as YYYY-MM-DD
  const key = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return parseDateOnly(key);
}

export const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);

export const daysBetween = (from, to) => Math.round((to.getTime() - from.getTime()) / DAY_MS);

// Rules from docs/FEATURES.md §3.2
export const EXPIRING_SOON_DAYS = 3;

export function expiryStatusOf(daysLeft) {
  if (daysLeft < 0) return 'expired';
  if (daysLeft <= EXPIRING_SOON_DAYS) return 'expiring_soon';
  return 'fresh';
}
