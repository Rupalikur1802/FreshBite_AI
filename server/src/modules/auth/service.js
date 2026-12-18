import { usersService } from '../users/index.js';
import { AppError } from '../../shared/utils/AppError.js';
import { hashPassword, verifyPassword, fakeVerify } from './password.js';

const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');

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

/**
 * Set a new password directly from the email (no emailed link; decided by the user).
 * WARNING: anyone who knows an account's email can do this. Fine for a local demo;
 * revisit before deployment (docs/PROJECT_STATUS.md, Known Issues).
 * All existing sessions are logged out (tokenVersion++ inside setPasswordHash).
 */
export async function forgotPassword({ email, password }) {
  const user = await usersService.findByEmail(email);
  if (!user) throw AppError.notFound('No account found with this email');
  await usersService.setPasswordHash(user.id, await hashPassword(password));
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
