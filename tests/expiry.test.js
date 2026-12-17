import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/src/app.js';
import { reminderMessage } from '../server/src/modules/expiry/messages.js';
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

const inDays = (offset) => formatDateOnly(addDays(todayInTz('Asia/Kolkata'), offset));
const ITEM = { quantity: 1, unit: 'pcs', category: 'vegetables' };

const client = (cookie) => ({
  add: (name, offset) =>
    request(app).post('/api/groceries').set('Cookie', cookie).send({ ...ITEM, name, expiryDate: inDays(offset) }).then((r) => r.body.data.item),
  summary: () => request(app).get('/api/groceries/summary').set('Cookie', cookie),
  sync: () => request(app).post('/api/notifications/sync').set('Cookie', cookie),
  list: (query = {}) => request(app).get('/api/notifications').query(query).set('Cookie', cookie),
  read: (id) => request(app).patch(`/api/notifications/${id}/read`).set('Cookie', cookie),
  readAll: () => request(app).patch('/api/notifications/read-all').set('Cookie', cookie),
  status: (id, status) => request(app).patch(`/api/groceries/${id}/status`).set('Cookie', cookie).send({ status }),
  remove: (id) => request(app).delete(`/api/groceries/${id}`).set('Cookie', cookie),
  update: (id, name, offset) =>
    request(app).put(`/api/groceries/${id}`).set('Cookie', cookie).send({ ...ITEM, name, expiryDate: inDays(offset) }),
});

const userA = async () => client((await signup(app, { email: 'a@example.com' })).cookie);
const userB = async () => client((await signup(app, { email: 'b@example.com' })).cookie);
const messages = async (c, query) => (await c.list(query)).body.data.notifications.map((n) => n.message).sort();

describe('reminderMessage', () => {
  it.each([
    [0, 'Milk expires today'],
    [1, 'Milk expires tomorrow'],
    [3, 'Milk expires in 3 days'],
    [-1, 'Milk expired yesterday'],
    [-4, 'Milk expired 4 days ago'],
  ])('daysLeft %i → "%s"', (days, text) => {
    expect(reminderMessage('Milk', days)).toBe(text);
  });
});

describe('auth', () => {
  it('summary and notifications require login', async () => {
    expect((await request(app).get('/api/groceries/summary')).status).toBe(401);
    expect((await request(app).post('/api/notifications/sync')).status).toBe(401);
    expect((await request(app).get('/api/notifications')).status).toBe(401);
  });
});

describe('GET /api/groceries/summary', () => {
  it('counts active items by expiry status and lists the urgent ones', async () => {
    const a = await userA();
    await a.add('Fresh', 10);
    await a.add('Spinach', 1);
    await a.add('Milk', 0);
    await a.add('Bread', -2);
    const used = await a.add('Used one', 1);
    await a.status(used.id, 'used');

    const { status, body } = await a.summary();
    expect(status).toBe(200);
    expect(body.data).toMatchObject({ total: 4, fresh: 1, expiringSoon: 2, expired: 1 });
    expect(body.data.expiringSoonItems.map((i) => i.name)).toEqual(['Milk', 'Spinach']);
    expect(body.data.expiredItems).toEqual([expect.objectContaining({ name: 'Bread', daysLeft: -2 })]);
  });

  it('caps each list at 5', async () => {
    const a = await userA();
    for (let i = 0; i < 7; i += 1) await a.add(`Item ${i}`, 1);
    const { body } = await a.summary();
    expect(body.data.expiringSoon).toBe(7);
    expect(body.data.expiringSoonItems).toHaveLength(5);
  });

  it('a new user gets all zeros', async () => {
    const a = await userA();
    const { body } = await a.summary();
    expect(body.data).toEqual({ total: 0, fresh: 0, expiringSoon: 0, expired: 0, expiringSoonItems: [], expiredItems: [] });
  });

  it("never counts another user's items", async () => {
    const a = await userA();
    await a.add('Milk', 0);
    const b = await userB();
    expect((await b.summary()).body.data.total).toBe(0);
  });
});

describe('POST /api/notifications/sync', () => {
  it('creates one reminder per expiring or expired item, none for fresh', async () => {
    const a = await userA();
    await a.add('Fresh', 10);
    await a.add('Milk', 1);
    await a.add('Bread', -2);

    const res = await a.sync();
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ created: 2, unreadCount: 2 });

    const list = (await a.list()).body.data.notifications;
    expect(list.map((n) => [n.message, n.type]).sort()).toEqual([
      ['Bread expired 2 days ago', 'expired'],
      ['Milk expires tomorrow', 'expiring_soon'],
    ]);
    expect(list.every((n) => n.read === false && n.groceryItemId && n.dateKey === inDays(0))).toBe(true);
  });

  it('is safe to call repeatedly (no duplicates)', async () => {
    const a = await userA();
    await a.add('Milk', 1);
    await a.sync();
    const again = await a.sync();
    expect(again.body.data).toEqual({ created: 0, unreadCount: 1 });
    expect((await a.list()).body.data.notifications).toHaveLength(1);
  });

  it('removes the reminder when the item is used, deleted or no longer expiring', async () => {
    const a = await userA();
    const milk = await a.add('Milk', 1);
    const bread = await a.add('Bread', -1);
    const eggs = await a.add('Eggs', 2);
    await a.sync();
    expect((await a.list()).body.data.unreadCount).toBe(3);

    await a.status(milk.id, 'used');
    await a.remove(bread.id);
    await a.update(eggs.id, 'Eggs', 20);
    const res = await a.sync();

    expect(res.body.data.unreadCount).toBe(0);
    expect((await a.list()).body.data.notifications).toHaveLength(0);
  });

  it('switches the reminder type when an item goes from expiring to expired', async () => {
    const a = await userA();
    const milk = await a.add('Milk', 1);
    await a.sync();
    await a.update(milk.id, 'Milk', -1);
    await a.sync();
    expect(await messages(a)).toEqual(['Milk expired yesterday']);
  });

  it('refreshes the message when an item is renamed', async () => {
    const a = await userA();
    const item = await a.add('Milk', 1);
    await a.sync();
    await a.update(item.id, 'Oat milk', 1);
    await a.sync();
    expect(await messages(a)).toEqual(['Oat milk expires tomorrow']);
  });

  it("on a new day, replaces yesterday's unread reminder but keeps read ones", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-10T06:00:00Z'));
    const a = await userA();
    await a.add('Milk', 3); // expires 13 June
    await a.add('Bread', 3);
    await a.sync();
    const bread = (await a.list()).body.data.notifications.find((n) => n.message.startsWith('Bread'));
    await a.read(bread.id);

    vi.setSystemTime(new Date('2026-06-11T06:00:00Z'));
    await a.sync();

    const all = (await a.list()).body.data.notifications;
    expect(all.filter((n) => !n.read).map((n) => n.message).sort()).toEqual([
      'Bread expires in 2 days',
      'Milk expires in 2 days',
    ]);
    expect(all.filter((n) => n.read).map((n) => n.message)).toEqual(['Bread expires in 3 days']);
  });
});

describe('GET /api/notifications', () => {
  it('lists newest first with unreadCount and pagination', async () => {
    const a = await userA();
    await a.add('Milk', 1);
    await a.sync();
    await new Promise((r) => setTimeout(r, 15));
    await a.add('Bread', -1);
    await a.sync();

    const res = await a.list({ limit: 1 });
    expect(res.body.data.notifications.map((n) => n.message)).toEqual(['Bread expired yesterday']);
    expect(res.body.data.unreadCount).toBe(2);
    expect(res.body.meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 });
  });

  it('filters by read status', async () => {
    const a = await userA();
    await a.add('Milk', 1);
    await a.add('Bread', -1);
    await a.sync();
    const [first] = (await a.list()).body.data.notifications;
    await a.read(first.id);

    expect((await a.list({ read: 'false' })).body.data.notifications).toHaveLength(1);
    expect((await a.list({ read: 'true' })).body.data.notifications).toHaveLength(1);
  });
});

describe('mark as read', () => {
  it('marks one, then all, as read', async () => {
    const a = await userA();
    await a.add('Milk', 1);
    await a.add('Bread', -1);
    await a.add('Eggs', 0);
    await a.sync();
    const [first] = (await a.list()).body.data.notifications;

    const one = await a.read(first.id);
    expect(one.status).toBe(200);
    expect(one.body.data.notification.read).toBe(true);
    expect((await a.list()).body.data.unreadCount).toBe(2);

    const all = await a.readAll();
    expect(all.body.data).toEqual({ updated: 2 });
    expect((await a.list()).body.data.unreadCount).toBe(0);
  });

  it('returns 404 for a malformed or unknown id', async () => {
    const a = await userA();
    expect((await a.read('nope')).status).toBe(404);
    expect((await a.read('000000000000000000000000')).status).toBe(404);
  });
});

describe("data isolation: user B never sees or changes user A's reminders", () => {
  it('404 on read, empty list, read-all does not touch A', async () => {
    const a = await userA();
    await a.add('Milk', 1);
    await a.sync();
    const [mine] = (await a.list()).body.data.notifications;

    const b = await userB();
    await b.sync();
    expect((await b.list()).body.data).toMatchObject({ notifications: [], unreadCount: 0 });
    expect((await b.read(mine.id)).status).toBe(404);
    await b.readAll();

    expect((await a.list()).body.data.unreadCount).toBe(1);
  });
});
