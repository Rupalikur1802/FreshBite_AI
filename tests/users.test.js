import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/src/app.js';
import { connectTestDB, clearTestDB, closeTestDB } from './setup/db.js';
import { signup } from './setup/auth.js';

const app = createApp();

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

describe('PATCH /api/users/me', () => {
  it('updates name and timezone', async () => {
    const { cookie } = await signup(app);
    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', cookie)
      .send({ name: 'Renamed User', timezone: 'Europe/London' });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ name: 'Renamed User', timezone: 'Europe/London' });
  });

  it('rejects an invalid timezone', async () => {
    const { cookie } = await signup(app);
    const res = await request(app).patch('/api/users/me').set('Cookie', cookie).send({ timezone: 'Mars/Base' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('timezone');
  });

  it('does not allow changing the email', async () => {
    const { cookie } = await signup(app);
    const res = await request(app).patch('/api/users/me').set('Cookie', cookie).send({ email: 'new@example.com' });
    expect(res.status).toBe(400);
  });

  it('requires login', async () => {
    const res = await request(app).patch('/api/users/me').send({ name: 'Someone' });
    expect(res.status).toBe(401);
  });
});
