import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import { connectTestDB, clearTestDB, closeTestDB } from './setup/db.js';
import { signup, login, VALID_USER } from './setup/auth.js';

// Capture emails instead of sending them.
const sentEmails = vi.hoisted(() => []);
vi.mock('../server/src/modules/auth/email.js', () => ({
  sendPasswordResetEmail: vi.fn(async (args) => sentEmails.push({ type: 'reset', ...args })),
  sendPasswordChangedEmail: vi.fn(async (args) => sentEmails.push({ type: 'changed', ...args })),
}));

const { createApp } = await import('../server/src/app.js');
const { PasswordReset } = await import('../server/src/modules/auth/passwordReset.model.js');
const app = createApp();

const resetTokenFromEmail = () => {
  const email = sentEmails.findLast((e) => e.type === 'reset');
  return new URL(email.resetUrl).searchParams.get('token');
};

beforeAll(connectTestDB);
afterEach(async () => {
  await clearTestDB();
  sentEmails.length = 0;
});
afterAll(closeTestDB);

describe('POST /api/auth/signup', () => {
  it('creates the user, sets an httpOnly cookie and never returns the password', async () => {
    const { res, cookie } = await signup(app);

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ name: 'Test User', email: 'test@example.com', timezone: 'Asia/Kolkata' });
    expect(res.body.data.user.id).toBeDefined();
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    expect(res.body.data.user).not.toHaveProperty('_id');
    expect(res.body.data.user).not.toHaveProperty('tokenVersion');
    expect(cookie[0]).toMatch(/^token=.+; .*HttpOnly/);
  });

  it('lowercases the email', async () => {
    const { res } = await signup(app, { email: 'Test@Example.COM' });
    expect(res.body.data.user.email).toBe('test@example.com');
  });

  it('rejects a duplicate email with 409 EMAIL_TAKEN', async () => {
    await signup(app);
    const { res } = await signup(app, { email: 'TEST@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('returns field errors for invalid input', async () => {
    const { res } = await signup(app, {
      name: 'A',
      email: 'not-an-email',
      password: 'short',
      confirmPassword: 'different',
      timezone: 'Mars/Base',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password', 'confirmPassword', 'timezone']));
  });

  it('requires a letter and a number in the password', async () => {
    const { res } = await signup(app, { password: 'abcdefgh', confirmPassword: 'abcdefgh' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].message).toMatch(/number/);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials and sets a cookie', async () => {
    await signup(app);
    const { res, cookie } = await login(app);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(VALID_USER.email);
    expect(cookie[0]).toMatch(/^token=/);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await signup(app);
    const wrongPw = await login(app, VALID_USER.email, 'Wrong1234');
    const unknown = await login(app, 'nobody@example.com', 'Secret123');

    expect(wrongPw.res.status).toBe(401);
    expect(unknown.res.status).toBe(401);
    expect(wrongPw.res.body).toEqual(unknown.res.body);
    expect(wrongPw.res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user with a valid cookie', async () => {
    const { cookie } = await signup(app);
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(VALID_USER.email);
  });

  it('returns 401 without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns 401 with a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'token=not.a.jwt');
    expect(res.status).toBe(401);
  });
});

describe('logout', () => {
  it('POST /logout clears the cookie', async () => {
    const { cookie } = await signup(app);
    const res = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/^token=;/);
  });

  it('POST /logout-all revokes every existing token', async () => {
    const { cookie: deviceA } = await signup(app);
    const { cookie: deviceB } = await login(app);

    const res = await request(app).post('/api/auth/logout-all').set('Cookie', deviceA);
    expect(res.status).toBe(200);

    expect((await request(app).get('/api/auth/me').set('Cookie', deviceA)).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Cookie', deviceB)).status).toBe(401);
  });
});

describe('forgot / reset password', () => {
  it('always answers 200 and only emails registered users', async () => {
    await signup(app);
    const known = await request(app).post('/api/auth/forgot-password').send({ email: VALID_USER.email });
    const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' });

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
    expect(sentEmails.filter((e) => e.type === 'reset')).toHaveLength(1);
  });

  it('stores only a hash of the token', async () => {
    await signup(app);
    await request(app).post('/api/auth/forgot-password').send({ email: VALID_USER.email });
    const token = resetTokenFromEmail();
    const record = await PasswordReset.findOne();
    expect(record.tokenHash).not.toBe(token);
    expect(record.tokenHash).toHaveLength(64);
  });

  it('resets the password, revokes old sessions, and works only once', async () => {
    const { cookie: oldCookie } = await signup(app);
    await request(app).post('/api/auth/forgot-password').send({ email: VALID_USER.email });
    const token = resetTokenFromEmail();
    const body = { token, password: 'NewSecret456', confirmPassword: 'NewSecret456' };

    const res = await request(app).post('/api/auth/reset-password').send(body);
    expect(res.status).toBe(200);
    expect(sentEmails.some((e) => e.type === 'changed')).toBe(true);

    expect((await login(app, VALID_USER.email, 'Secret123')).res.status).toBe(401);
    expect((await login(app, VALID_USER.email, 'NewSecret456')).res.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Cookie', oldCookie)).status).toBe(401);

    const reused = await request(app).post('/api/auth/reset-password').send(body);
    expect(reused.status).toBe(400);
    expect(reused.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects an expired token', async () => {
    await signup(app);
    await request(app).post('/api/auth/forgot-password').send({ email: VALID_USER.email });
    const token = resetTokenFromEmail();
    await PasswordReset.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });

    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewSecret456', confirmPassword: 'NewSecret456' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('a new request invalidates the previous link', async () => {
    await signup(app);
    await request(app).post('/api/auth/forgot-password').send({ email: VALID_USER.email });
    const first = resetTokenFromEmail();
    await request(app).post('/api/auth/forgot-password').send({ email: VALID_USER.email });

    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: first, password: 'NewSecret456', confirmPassword: 'NewSecret456' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/change-password', () => {
  const change = (cookie, body) => request(app).post('/api/auth/change-password').set('Cookie', cookie).send(body);

  it('rejects a wrong current password', async () => {
    const { cookie } = await signup(app);
    const res = await change(cookie, { currentPassword: 'Wrong1234', newPassword: 'NewSecret456', confirmPassword: 'NewSecret456' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('changes the password, keeps this device logged in, logs out others', async () => {
    const { cookie: thisDevice } = await signup(app);
    const { cookie: otherDevice } = await login(app);

    const res = await change(thisDevice, { currentPassword: 'Secret123', newPassword: 'NewSecret456', confirmPassword: 'NewSecret456' });
    expect(res.status).toBe(200);
    const freshCookie = res.headers['set-cookie'];

    expect((await request(app).get('/api/auth/me').set('Cookie', freshCookie)).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Cookie', otherDevice)).status).toBe(401);
    expect((await login(app, VALID_USER.email, 'NewSecret456')).res.status).toBe(200);
  });

  it('requires login', async () => {
    const res = await request(app).post('/api/auth/change-password').send({});
    expect(res.status).toBe(401);
  });
});
