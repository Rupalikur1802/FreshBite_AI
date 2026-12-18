import { hashPassword, verifyPassword } from './password.js';

// One fixed question, chosen by the user (2026-12-18).
export const SECURITY_QUESTION = 'What was the name of your first school?';

export const MAX_WRONG_ANSWERS = 5;
export const LOCK_MS = 15 * 60 * 1000;

// "  St. Mary's   SCHOOL " → "st. mary's school"
export const normalizeAnswer = (answer) => String(answer ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

export const hashAnswer = (answer) => hashPassword(normalizeAnswer(answer));

export const verifyAnswer = (answer, hash) => verifyPassword(normalizeAnswer(answer), hash);
