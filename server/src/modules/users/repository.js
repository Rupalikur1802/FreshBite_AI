import { User } from './model.js';

// Hidden fields are only loaded when asked for.
const withSecrets = (query, { withPassword = false, withSecurityAnswer = false } = {}) => {
  const extra = [withPassword && '+passwordHash', withSecurityAnswer && '+securityAnswerHash'].filter(Boolean);
  return extra.length ? query.select(extra.join(' ')) : query;
};

export const findById = (id, opts) => withSecrets(User.findById(id), opts);

export const findByEmail = (email, opts) => withSecrets(User.findOne({ email: email.toLowerCase().trim() }), opts);

export const create = (data) => User.create(data);

export const updateById = (id, update) =>
  User.findByIdAndUpdate(id, update, { new: true, runValidators: true });
