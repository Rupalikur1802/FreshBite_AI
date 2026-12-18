import * as repo from './repository.js';
import { AppError } from '../../shared/utils/AppError.js';

// Public service of the users module. Other modules use only these functions.

export const findById = (id, opts) => repo.findById(id, opts);

export const findByEmail = (email, opts) => repo.findByEmail(email, opts);

export async function createUser({ name, email, passwordHash, securityAnswerHash, timezone }) {
  try {
    return await repo.create({
      name,
      email,
      passwordHash,
      ...(securityAnswerHash && { securityAnswerHash, hasSecurityAnswer: true }),
      ...(timezone && { timezone }),
    });
  } catch (err) {
    // Unique index race: two signups with the same email at once
    if (err?.code === 11000) throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    throw err;
  }
}

export async function updateProfile(userId, { name, timezone }) {
  const update = {};
  if (name !== undefined) update.name = name;
  if (timezone !== undefined) update.timezone = timezone;
  const user = await repo.updateById(userId, update);
  if (!user) throw AppError.notFound('User not found');
  return user;
}

export const recordLogin = (userId) => repo.updateById(userId, { lastLoginAt: new Date() });

// Invalidates every JWT issued before this call (logout-all, password reset/change).
export const bumpTokenVersion = (userId) => repo.updateById(userId, { $inc: { tokenVersion: 1 } });

export const setPasswordHash = (userId, passwordHash) =>
  repo.updateById(userId, { passwordHash, $inc: { tokenVersion: 1 } });

// ── Security question ──

export const setSecurityAnswerHash = (userId, securityAnswerHash) =>
  repo.updateById(userId, { securityAnswerHash, hasSecurityAnswer: true, resetFailedCount: 0, resetLockedUntil: null });

/** One more wrong answer; after `max` in a row the reset is locked for `lockMs`. */
export async function recordResetFailure(userId, { max, lockMs }) {
  const user = await repo.updateById(userId, { $inc: { resetFailedCount: 1 } });
  if (user && user.resetFailedCount >= max) {
    await repo.updateById(userId, { resetFailedCount: 0, resetLockedUntil: new Date(Date.now() + lockMs) });
  }
}

/** Correct answer: set the new password, clear failures, log out all devices. */
export const completePasswordReset = (userId, passwordHash) =>
  repo.updateById(userId, {
    passwordHash,
    resetFailedCount: 0,
    resetLockedUntil: null,
    $inc: { tokenVersion: 1 },
  });
