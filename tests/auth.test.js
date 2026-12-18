import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../server/src/app.js';
import { User } from '../server/src/modules/users/model.js';
import { connectTestDB, clearTestDB, closeTestDB } from './setup/db.js';
import { signup, login, VALID_USER } from './setup/auth.js';

const app = createApp();

beforeAll(connectTestDB);
afterEach(clearTestDB);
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

describe('security question at signup', () => {
  it('is required', async () => {
    const { res } = await signup(app, { securityAnswer: undefined });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain('securityAnswer');
  });

  it('is stored hashed and never returned; hasSecurityAnswer is true', async () => {
    const { res, cookie } = await signup(app);
    expect(res.body.data.user.hasSecurityAnswer).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/Green Valley|securityAnswerHash|resetFailedCount/i);

    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(JSON.stringify(me.body)).not.toMatch(/securityAnswerHash/);

    const stored = await User.findOne({ email: VALID_USER.email }).select('+securityAnswerHash').lean();
    expect(stored.securityAnswerHash).toMatch(/^\$2[aby]\$/);
  });

  it('GET /api/auth/security-question returns the question without login', async () => {
    const res = await request(app).get('/api/auth/security-question');
    expect(res.status).toBe(200);
    expect(res.body.data.question).toBe('What was the name of your first school?');
  });
});

describe('POST /api/auth/forgot-password (email + security answer + new password)', () => {
  const forgot = (body) => request(app).post('/api/auth/forgot-password').send(body);
  const NEW = { password: 'NewSecret456', confirmPassword: 'NewSecret456' };
  const RIGHT = { email: VALID_USER.email, securityAnswer: VALID_USER.securityAnswer, ...NEW };
  const WRONG = { ...RIGHT, securityAnswer: 'Wrong School' };

  it('sets the new password with the right answer: old one stops working, new one works', async () => {
    await signup(app);
    const res = await forgot(RIGHT);

    expect(res.status).toBe(200);
    expect(res.body.data.message).toBe('Password updated. Please log in.');
    expect((await login(app, VALID_USER.email, 'Secret123')).res.status).toBe(401);
    expect((await login(app, VALID_USER.email, 'NewSecret456')).res.status).toBe(200);
  });

  it('ignores capital letters and extra spaces in the answer and email', async () => {
    await signup(app);
    const res = await forgot({ ...RIGHT, email: 'TEST@Example.com', securityAnswer: '  green   VALLEY school ' });
    expect(res.status).toBe(200);
  });

  it('logs out every existing session and clears the cookie', async () => {
    const { cookie: deviceA } = await signup(app);
    const { cookie: deviceB } = await login(app);
    const res = await forgot(RIGHT);

    expect(res.headers['set-cookie'][0]).toMatch(/^token=;/);
    expect((await request(app).get('/api/auth/me').set('Cookie', deviceA)).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Cookie', deviceB)).status).toBe(401);
  });

  it('wrong answer, unknown email and no answer set all give the same 401', async () => {
    await signup(app);
    await User.create({ name: 'Old Account', email: 'old@example.com', passwordHash: 'x' }); // no answer set

    const wrong = await forgot(WRONG);
    const unknown = await forgot({ ...RIGHT, email: 'nobody@example.com' });
    const noAnswer = await forgot({ ...RIGHT, email: 'old@example.com' });

    for (const res of [wrong, unknown, noAnswer]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({ code: 'INVALID_CREDENTIALS', message: 'Email or security answer is incorrect' });
    }
    expect((await login(app)).res.status).toBe(200); // password unchanged
  });

  it('locks reset for 15 minutes after 5 wrong answers, even with the right answer', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-10T10:00:00Z'));
    try {
      await signup(app);
      for (let i = 0; i < 5; i += 1) expect((await forgot(WRONG)).status).toBe(401);

      const locked = await forgot(RIGHT);
      expect(locked.status).toBe(429);
      expect(locked.body.error.message).toMatch(/Too many wrong answers. Try again in 15 minutes/);

      vi.setSystemTime(new Date('2026-06-10T10:16:00Z'));
      expect((await forgot(RIGHT)).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a correct answer resets the wrong-answer count', async () => {
    await signup(app);
    for (let i = 0; i < 4; i += 1) await forgot(WRONG);
    expect((await forgot(RIGHT)).status).toBe(200);
    for (let i = 0; i < 4; i += 1) await forgot({ ...WRONG, password: 'Another789', confirmPassword: 'Another789' });
    expect((await forgot({ ...RIGHT, password: 'Another789', confirmPassword: 'Another789' })).status).toBe(200);
  });

  it('validates input', async () => {
    await signup(app);
    const weak = await forgot({ ...RIGHT, password: 'short', confirmPassword: 'short' });
    const mismatch = await forgot({ ...RIGHT, confirmPassword: 'Other1234' });
    const noAnswer = await forgot({ ...RIGHT, securityAnswer: '' });
    const badEmail = await forgot({ ...RIGHT, email: 'not-an-email' });

    expect(weak.status).toBe(400);
    expect(mismatch.body.error.details[0].field).toBe('confirmPassword');
    expect(noAnswer.body.error.details[0].field).toBe('securityAnswer');
    expect(badEmail.status).toBe(400);
  });

  it('the old reset-password endpoint is gone', async () => {
    const res = await request(app).post('/api/auth/reset-password').send({ token: 'x', ...NEW });
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/users/me/security-answer', () => {
  const setAnswer = (cookie, body) => request(app).put('/api/users/me/security-answer').set('Cookie', cookie).send(body);
  const forgotWith = (securityAnswer) =>
    request(app).post('/api/auth/forgot-password').send({ email: VALID_USER.email, securityAnswer, password: 'NewSecret456', confirmPassword: 'NewSecret456' });

  it('changes the answer with the current password; the old answer stops working', async () => {
    const { cookie } = await signup(app);
    const res = await setAnswer(cookie, { currentPassword: 'Secret123', securityAnswer: 'Sunrise Public School' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.hasSecurityAnswer).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/Sunrise/i);

    expect((await forgotWith('Green Valley School')).status).toBe(401);
    expect((await forgotWith('sunrise public school')).status).toBe(200);
  });

  it('lets an account without an answer set one', async () => {
    await User.create({ name: 'Old Account', email: VALID_USER.email, passwordHash: await bcrypt.hash('Secret123', 4) });
    const { cookie, res: loginRes } = await login(app);
    expect(loginRes.body.data.user.hasSecurityAnswer).toBe(false);

    const res = await setAnswer(cookie, { currentPassword: 'Secret123', securityAnswer: 'Green Valley School' });
    expect(res.body.data.user.hasSecurityAnswer).toBe(true);
    expect((await forgotWith('Green Valley School')).status).toBe(200);
  });

  it('rejects a wrong current password', async () => {
    const { cookie } = await signup(app);
    const res = await setAnswer(cookie, { currentPassword: 'Wrong1234', securityAnswer: 'Other School' });
    expect(res.status).toBe(401);
    expect((await forgotWith('Green Valley School')).status).toBe(200); // unchanged
  });

  it('validates and requires login', async () => {
    const { cookie } = await signup(app);
    expect((await setAnswer(cookie, { currentPassword: 'Secret123', securityAnswer: 'x' })).status).toBe(400);
    expect((await request(app).put('/api/users/me/security-answer').send({})).status).toBe(401);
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
