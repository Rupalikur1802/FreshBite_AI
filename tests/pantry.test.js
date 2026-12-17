import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/src/app.js';
import { normalizeName } from '../server/src/modules/pantry/normalize.js';
import { todayInTz, addDays, formatDateOnly } from '../server/src/shared/utils/dates.js';
import { connectTestDB, clearTestDB, closeTestDB } from './setup/db.js';
import { signup } from './setup/auth.js';

const app = createApp();

beforeAll(connectTestDB);
afterEach(async () => {
  vi.useRealTimers();
  await clearTestDB();
});
afterAll(closeTestDB);

// 'YYYY-MM-DD' that is `offset` days from today in Asia/Kolkata (the test user's timezone).
const inDays = (offset) => formatDateOnly(addDays(todayInTz('Asia/Kolkata'), offset));

const ITEM = { name: 'Milk', quantity: 1, unit: 'L', category: 'dairy', expiryDate: inDays(10), notes: 'Full cream' };

const api = (cookie) => ({
  list: (query = {}) => request(app).get('/api/groceries').query(query).set('Cookie', cookie),
  create: (body) => request(app).post('/api/groceries').set('Cookie', cookie).send(body),
  get: (id) => request(app).get(`/api/groceries/${id}`).set('Cookie', cookie),
  update: (id, body) => request(app).put(`/api/groceries/${id}`).set('Cookie', cookie).send(body),
  status: (id, status) => request(app).patch(`/api/groceries/${id}/status`).set('Cookie', cookie).send({ status }),
  remove: (id) => request(app).delete(`/api/groceries/${id}`).set('Cookie', cookie),
});

async function userA() {
  const { cookie } = await signup(app, { email: 'a@example.com' });
  return api(cookie);
}

describe('normalizeName', () => {
  it.each([
    ['  Cherry   Tomatoes ', 'cherry tomato'],
    ['Berries', 'berry'],
    ['Onions', 'onion'],
    ['Peaches', 'peach'],
    ['Green Beans', 'green bean'],
    ['Hummus', 'hummus'],
    ['Glass', 'glass'],
    ['Milk', 'milk'],
    ['Oats', 'oats'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });
});

describe('auth', () => {
  it('every grocery endpoint requires login', async () => {
    const res = await request(app).get('/api/groceries');
    expect(res.status).toBe(401);
  });
});

describe('create / read / update / delete', () => {
  it('creates an item and returns computed expiry fields', async () => {
    const a = await userA();
    const res = await a.create(ITEM);

    expect(res.status).toBe(201);
    expect(res.body.data.item).toMatchObject({
      name: 'Milk',
      quantity: 1,
      unit: 'L',
      category: 'dairy',
      expiryDate: ITEM.expiryDate,
      status: 'active',
      expiryStatus: 'fresh',
      daysLeft: 10,
      notes: 'Full cream',
    });
    expect(res.body.data.item.id).toBeDefined();
    expect(res.body.data.item).not.toHaveProperty('userId');
    expect(res.body.data.item).not.toHaveProperty('normalizedName');
  });

  it('returns field errors for invalid input', async () => {
    const a = await userA();
    const res = await a.create({ name: '', quantity: 0, unit: 'bucket', category: 'toys', expiryDate: '2026-02-30' });

    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'quantity', 'unit', 'category', 'expiryDate']));
  });

  it('rejects unknown fields (e.g. trying to set userId)', async () => {
    const a = await userA();
    const res = await a.create({ ...ITEM, userId: '000000000000000000000000' });
    expect(res.status).toBe(400);
  });

  it('allows a past expiry date (the item shows as expired)', async () => {
    const a = await userA();
    const res = await a.create({ ...ITEM, expiryDate: inDays(-2) });
    expect(res.status).toBe(201);
    expect(res.body.data.item).toMatchObject({ expiryStatus: 'expired', daysLeft: -2 });
  });

  it('gets, updates and deletes an item', async () => {
    const a = await userA();
    const { id } = (await a.create(ITEM)).body.data.item;

    expect((await a.get(id)).body.data.item.name).toBe('Milk');

    const updated = await a.update(id, { ...ITEM, name: 'Paneer', quantity: 200, unit: 'g', expiryDate: inDays(1) });
    expect(updated.status).toBe(200);
    expect(updated.body.data.item).toMatchObject({ name: 'Paneer', quantity: 200, unit: 'g', expiryStatus: 'expiring_soon', daysLeft: 1 });

    const del = await a.remove(id);
    expect(del.status).toBe(204);
    expect((await a.get(id)).status).toBe(404);
  });

  it('search uses the updated name after an edit', async () => {
    const a = await userA();
    const { id } = (await a.create(ITEM)).body.data.item;
    await a.update(id, { ...ITEM, name: 'Tomatoes' });
    const res = await a.list({ q: 'tomato' });
    expect(res.body.data.items).toHaveLength(1);
  });

  it('returns 404 for a malformed or unknown id', async () => {
    const a = await userA();
    expect((await a.get('not-an-id')).status).toBe(404);
    expect((await a.get('000000000000000000000000')).status).toBe(404);
    expect((await a.remove('not-an-id')).status).toBe(404);
  });
});

describe('status changes', () => {
  it('marks used, discarded, and restores to active', async () => {
    const a = await userA();
    const { id } = (await a.create(ITEM)).body.data.item;

    const used = await a.status(id, 'used');
    expect(used.body.data.item.status).toBe('used');
    expect(used.body.data.item.statusChangedAt).toBeTruthy();

    expect((await a.status(id, 'discarded')).body.data.item.status).toBe('discarded');
    expect((await a.status(id, 'active')).body.data.item.status).toBe('active');
  });

  it('rejects an unknown status', async () => {
    const a = await userA();
    const { id } = (await a.create(ITEM)).body.data.item;
    expect((await a.status(id, 'eaten')).status).toBe(400);
  });

  it('used items leave the active list and appear under inactive', async () => {
    const a = await userA();
    const { id } = (await a.create(ITEM)).body.data.item;
    await a.create({ ...ITEM, name: 'Bread' });
    await a.status(id, 'used');

    expect((await a.list()).body.data.items.map((i) => i.name)).toEqual(['Bread']);
    expect((await a.list({ status: 'inactive' })).body.data.items.map((i) => i.name)).toEqual(['Milk']);
    expect((await a.list({ status: 'all' })).body.data.items).toHaveLength(2);
  });
});

describe('data isolation: user B can never touch user A’s items', () => {
  it('returns 404 for every operation and never lists them', async () => {
    const a = await userA();
    const { id } = (await a.create(ITEM)).body.data.item;

    const { cookie: bCookie } = await signup(app, { email: 'b@example.com' });
    const b = api(bCookie);

    expect((await b.get(id)).status).toBe(404);
    expect((await b.update(id, { ...ITEM, name: 'Hacked' })).status).toBe(404);
    expect((await b.status(id, 'discarded')).status).toBe(404);
    expect((await b.remove(id)).status).toBe(404);
    expect((await b.list({ status: 'all' })).body.data.items).toHaveLength(0);

    // A's item is untouched
    const still = (await a.get(id)).body.data.item;
    expect(still).toMatchObject({ name: 'Milk', status: 'active' });
  });
});

describe('expiry status', () => {
  async function seed(a) {
    for (const [name, offset] of [['Fresh', 5], ['Today', 0], ['Three', 3], ['Four', 4], ['Yesterday', -1]]) {
      await a.create({ ...ITEM, name, expiryDate: inDays(offset) });
    }
  }

  it('computes fresh / expiring_soon / expired at the boundaries', async () => {
    const a = await userA();
    await seed(a);
    const items = (await a.list()).body.data.items;
    const by = Object.fromEntries(items.map((i) => [i.name, [i.expiryStatus, i.daysLeft]]));

    expect(by).toEqual({
      Fresh: ['fresh', 5],
      Four: ['fresh', 4],
      Three: ['expiring_soon', 3],
      Today: ['expiring_soon', 0],
      Yesterday: ['expired', -1],
    });
  });

  it('filters by expiryStatus', async () => {
    const a = await userA();
    await seed(a);
    const names = async (expiryStatus) =>
      (await a.list({ expiryStatus })).body.data.items.map((i) => i.name);

    expect(await names('expiring_soon')).toEqual(['Today', 'Three']);
    expect(await names('expired')).toEqual(['Yesterday']);
    expect(await names('fresh')).toEqual(['Four', 'Fresh']);
  });

  it('"today" follows each user’s timezone', async () => {
    // 20:00 UTC on 15 June = 01:30 on 16 June in Kolkata, 16:00 on 15 June in New York
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-15T20:00:00Z'));

    const india = api((await signup(app, { email: 'in@example.com', timezone: 'Asia/Kolkata' })).cookie);
    const usa = api((await signup(app, { email: 'us@example.com', timezone: 'America/New_York' })).cookie);

    const body = { ...ITEM, expiryDate: '2026-06-16' };
    expect((await india.create(body)).body.data.item.daysLeft).toBe(0);
    expect((await usa.create(body)).body.data.item.daysLeft).toBe(1);

    const yesterdayForIndia = { ...ITEM, expiryDate: '2026-06-15' };
    expect((await india.create(yesterdayForIndia)).body.data.item.expiryStatus).toBe('expired');
    expect((await usa.create(yesterdayForIndia)).body.data.item.expiryStatus).toBe('expiring_soon');
  });
});

describe('list: filters, search, sort, pagination', () => {
  async function seed(a) {
    await a.create({ ...ITEM, name: 'Spinach', category: 'vegetables', expiryDate: inDays(2) });
    await a.create({ ...ITEM, name: 'Apples', category: 'fruits', expiryDate: inDays(7) });
    await a.create({ ...ITEM, name: 'Cherry Tomatoes', category: 'vegetables', expiryDate: inDays(4) });
    await a.create({ ...ITEM, name: 'Yogurt', category: 'dairy', expiryDate: inDays(1) });
  }

  it('sorts by nearest expiry by default', async () => {
    const a = await userA();
    await seed(a);
    const names = (await a.list()).body.data.items.map((i) => i.name);
    expect(names).toEqual(['Yogurt', 'Spinach', 'Cherry Tomatoes', 'Apples']);
  });

  it('sorts by name, both directions', async () => {
    const a = await userA();
    await seed(a);
    const asc = (await a.list({ sort: 'name' })).body.data.items.map((i) => i.name);
    const desc = (await a.list({ sort: 'name', order: 'desc' })).body.data.items.map((i) => i.name);
    expect(asc).toEqual(['Apples', 'Cherry Tomatoes', 'Spinach', 'Yogurt']);
    expect(desc).toEqual([...asc].reverse());
  });

  it('filters by category', async () => {
    const a = await userA();
    await seed(a);
    const names = (await a.list({ category: 'vegetables' })).body.data.items.map((i) => i.name);
    expect(names).toEqual(['Spinach', 'Cherry Tomatoes']);
  });

  it('searches by name: case-insensitive, singular or plural', async () => {
    const a = await userA();
    await seed(a);
    for (const q of ['TOMATO', 'tomatoes', 'cherry tom', 'apple']) {
      expect((await a.list({ q })).body.data.items).toHaveLength(1);
    }
    expect((await a.list({ q: 'zzz' })).body.data.items).toHaveLength(0);
  });

  it('treats regex characters in search as plain text', async () => {
    const a = await userA();
    await seed(a);
    const res = await a.list({ q: '.*' });
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(0);
  });

  it('paginates with meta', async () => {
    const a = await userA();
    await seed(a);
    const page1 = await a.list({ limit: 3, page: 1 });
    const page2 = await a.list({ limit: 3, page: 2 });

    expect(page1.body.meta).toEqual({ page: 1, limit: 3, total: 4, totalPages: 2 });
    expect(page1.body.data.items).toHaveLength(3);
    expect(page2.body.data.items.map((i) => i.name)).toEqual(['Apples']);
  });

  it('rejects invalid query values', async () => {
    const a = await userA();
    expect((await a.list({ limit: 500 })).status).toBe(400);
    expect((await a.list({ sort: 'price' })).status).toBe(400);
    expect((await a.list({ category: 'toys' })).status).toBe(400);
  });
});

describe('GET /api/groceries/meta/categories', () => {
  it('returns categories and units for the form', async () => {
    const { cookie } = await signup(app, { email: 'meta@example.com' });
    const res = await request(app).get('/api/groceries/meta/categories').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.categories).toContainEqual({ value: 'dairy', label: 'Dairy' });
    expect(res.body.data.categories).toHaveLength(10);
    expect(res.body.data.units).toEqual(['pcs', 'kg', 'g', 'L', 'ml', 'dozen', 'pack']);
  });
});
