import crypto from 'node:crypto';
import { usersService } from '../users/index.js';
import { AppError } from '../../shared/utils/AppError.js';
import { env } from '../../shared/config/env.js';
import { hashPassword, verifyPassword, fakeVerify } from './password.js';
import * as resetRepo from './passwordReset.repository.js';
import { sendPasswordResetEmail, sendPasswordChangedEmail } from './email.js';

const RESET_TTL_MS = 15 * 60 * 1000;

const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// Email failures must not break the request or reveal anything; log and move on.
const safely = (promise) =>
  promise.catch((err) => {
    if (!env.isTest) console.error('Email send failed:', err.message);
  });

export async function signup({ name, email, password, timezone }) {
  if (await usersService.findByEmail(email)) {
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
  }
  const passwordHash = await hashPassword(password);
  return usersService.createUser({ name, email, passwordHash, timezone });
}

export async function login({ email, password }) {
  const user = await usersService.findByEmail(email, { withPassword: true });
  if (!user) {
    await fakeVerify(password);
    throw invalidCredentials();
  }
  if (!(await verifyPassword(password, user.passwordHash))) throw invalidCredentials();
  await usersService.recordLogin(user.id);
  return user;
}

export const logoutAll = (userId) => usersService.bumpTokenVersion(userId);

export async function forgotPassword({ email }) {
  const user = await usersService.findByEmail(email);
  if (!user) return; // same response either way: no account enumeration

  await resetRepo.deleteUnusedForUser(user.id);
  const token = crypto.randomBytes(32).toString('hex');
  await resetRepo.create({
    userId: user.id,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + RESET_TTL_MS),
  });

  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${token}`;
  await safely(sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl }));
}

export async function resetPassword({ token, password }) {
  const record = await resetRepo.findValidByHash(sha256(token));
  if (!record) {
    throw new AppError(400, 'INVALID_TOKEN', 'This reset link is invalid or has expired');
  }
  const user = await usersService.setPasswordHash(record.userId, await hashPassword(password));
  await resetRepo.markUsed(record._id);
  if (user) await safely(sendPasswordChangedEmail({ to: user.email, name: user.name }));
}

// Returns the updated user (new tokenVersion) so the caller can issue a fresh cookie.
export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await usersService.findById(userId, { withPassword: true });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
  }
  const updated = await usersService.setPasswordHash(userId, await hashPassword(newPassword));
  await safely(sendPasswordChangedEmail({ to: updated.email, name: updated.name }));
  return updated; // carries the new tokenVersion
}
