import { usersService } from '../users/index.js';
import { AppError } from '../../shared/utils/AppError.js';
import { hashPassword, verifyPassword, fakeVerify } from './password.js';
import { hashAnswer, verifyAnswer, MAX_WRONG_ANSWERS, LOCK_MS } from './securityQuestion.js';

const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');

export async function signup({ name, email, password, securityAnswer, timezone }) {
  if (await usersService.findByEmail(email)) {
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
  }
  const [passwordHash, securityAnswerHash] = await Promise.all([hashPassword(password), hashAnswer(securityAnswer)]);
  return usersService.createUser({ name, email, passwordHash, securityAnswerHash, timezone });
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

const wrongResetDetails = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Email or security answer is incorrect');

/**
 * Reset a forgotten password with the security question (no emails).
 * Unknown email, no answer set, or wrong answer → the same 401, with a dummy bcrypt compare
 * so the response time doesn't reveal which. 5 wrong answers in a row lock the reset for 15 min.
 * On success all existing sessions are logged out.
 */
export async function forgotPassword({ email, securityAnswer, password }) {
  const user = await usersService.findByEmail(email, { withSecurityAnswer: true });

  if (user?.resetLockedUntil && user.resetLockedUntil > new Date()) {
    const minutes = Math.ceil((user.resetLockedUntil - Date.now()) / 60_000);
    throw new AppError(429, 'RATE_LIMITED', `Too many wrong answers. Try again in ${minutes} minute${minutes > 1 ? 's' : ''}.`);
  }

  if (!user?.securityAnswerHash) {
    await fakeVerify(securityAnswer);
    throw wrongResetDetails();
  }

  if (!(await verifyAnswer(securityAnswer, user.securityAnswerHash))) {
    await usersService.recordResetFailure(user.id, { max: MAX_WRONG_ANSWERS, lockMs: LOCK_MS });
    throw wrongResetDetails();
  }

  await usersService.completePasswordReset(user.id, await hashPassword(password));
}

/** Set or change the security answer (current password required). */
export async function setSecurityAnswer(userId, { currentPassword, securityAnswer }) {
  const user = await usersService.findById(userId, { withPassword: true });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
  }
  return usersService.setSecurityAnswerHash(userId, await hashAnswer(securityAnswer));
}

// Returns the updated user (new tokenVersion) so the caller can issue a fresh cookie.
export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await usersService.findById(userId, { withPassword: true });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
  }
  const updated = await usersService.setPasswordHash(userId, await hashPassword(newPassword));
  return updated; // carries the new tokenVersion
}
