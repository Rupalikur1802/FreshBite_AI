import { User } from './model.js';

const withPw = (query, withPassword) => (withPassword ? query.select('+passwordHash') : query);

export const findById = (id, { withPassword = false } = {}) => withPw(User.findById(id), withPassword);

export const findByEmail = (email, { withPassword = false } = {}) =>
  withPw(User.findOne({ email: email.toLowerCase().trim() }), withPassword);

export const create = (data) => User.create(data);

export const updateById = (id, update) =>
  User.findByIdAndUpdate(id, update, { new: true, runValidators: true });
