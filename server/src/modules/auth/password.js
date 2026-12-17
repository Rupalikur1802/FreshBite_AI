import bcrypt from 'bcryptjs';

const COST = 12;

export const hashPassword = (plain) => bcrypt.hash(plain, COST);

export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

// Used when the email doesn't exist, so a login takes the same time either way
// (prevents finding out which emails are registered by timing the response).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', COST);
export const fakeVerify = (plain) => bcrypt.compare(plain, DUMMY_HASH);
