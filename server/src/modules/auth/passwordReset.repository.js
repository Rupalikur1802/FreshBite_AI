import { PasswordReset } from './passwordReset.model.js';

export const create = (data) => PasswordReset.create(data);

export const deleteUnusedForUser = (userId) => PasswordReset.deleteMany({ userId, usedAt: null });

// Only a token that is unused and not expired counts as valid.
export const findValidByHash = (tokenHash) =>
  PasswordReset.findOne({ tokenHash, usedAt: null, expiresAt: { $gt: new Date() } });

export const markUsed = (id) => PasswordReset.updateOne({ _id: id }, { usedAt: new Date() });
