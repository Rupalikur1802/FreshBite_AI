import request from 'supertest';

export const VALID_USER = {
  name: 'Test User',
  email: 'test@example.com',
  password: 'Secret123',
  confirmPassword: 'Secret123',
  securityAnswer: 'Green Valley School',
  timezone: 'Asia/Kolkata',
};

// Signs up and returns { res, cookie } where cookie can be sent with .set('Cookie', cookie)
export async function signup(app, overrides = {}) {
  const res = await request(app).post('/api/auth/signup').send({ ...VALID_USER, ...overrides });
  return { res, cookie: res.headers['set-cookie'] };
}

export async function login(app, email = VALID_USER.email, password = VALID_USER.password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { res, cookie: res.headers['set-cookie'] };
}
