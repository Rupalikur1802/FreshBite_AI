# FreshBite AI: Database Design

> Database: **MongoDB Atlas** · ODM: **Mongoose**
> Related: [FEATURES.md](FEATURES.md) · [ARCHITECTURE.md](ARCHITECTURE.md)

## 1. Design Principles

1. **Per-user isolation:** every user-owned document has a required `userId` (from the JWT only), and every query on it is scoped by `userId`.
2. **Compute, don't store, derived state:** expiry status (fresh / expiring soon / expired) is calculated from `expiryDate` at read time.
3. **Embed what is read together, reference what is shared:** recipe ingredients and steps are embedded; users, items and recipes reference each other by `ObjectId`.
4. **Seed-ready:** the recipe library can be loaded, re-loaded or extended at any time without code changes (section 6).
5. **Timestamps everywhere:** `timestamps: true` on every schema (`createdAt`, `updatedAt`, stored in UTC).

## 2. Entity Relationship Diagram

```
┌──────────────┐ 1      * ┌─────────────────┐
│    users     │─────────▶│  grocery_items  │
└──────┬───────┘          └────────┬────────┘
       │ 1                          │ 1
       │                            │
       │ *                          │ *
       │                   ┌────────▼────────┐
       │                   │  notifications  │◀──── * (users 1)
       │                   └─────────────────┘
       │ 1 (users)
       │ *
┌──────▼───────┐  * ┌───────────────┐
│   recipes    │◀───│ seed_batches  │  (recipes.seedBatchId → seed_batches)
│ (user + public)│  └───────────────┘
└──────────────┘
```

| Collection        | Owner        | Purpose                                       |
|-------------------|--------------|-----------------------------------------------|
| `users`           | (none, root) | accounts, credentials, preferences            |
| `grocery_items`   | user         | the user's pantry                             |
| `notifications`   | user         | reminders shown under the bell icon           |
| `recipes`         | user or public | AI-generated (per user) + seeded (public) recipes, with BM25 text + vector |
| `seed_batches`    | system       | tracks each seed import (for re-run / rollback) |

---

## 3. Collections

### 3.1 `users`

| Field          | Type     | Rules                                                     |
|----------------|----------|-----------------------------------------------------------|
| `_id`          | ObjectId | PK                                                        |
| `name`         | String   | required, trim, 2–50 chars                                |
| `email`        | String   | required, **unique**, lowercase, trim, valid email        |
| `passwordHash` | String   | required, bcrypt (cost 12), `select: false`               |
| `timezone`     | String   | IANA name, default `"Asia/Kolkata"`                       |
| `tokenVersion` | Number   | default `0`; incremented on password reset / logout-all   |
| `lastLoginAt`  | Date     | optional                                                  |
| `securityAnswerHash` | String | bcrypt of the normalised answer to "What was the name of your first school?", `select: false`, never returned |
| `hasSecurityAnswer` | Boolean | default `false`; returned so the website can prompt users without one |
| `resetFailedCount` | Number | wrong security answers in a row (reset on success / lock) |
| `resetLockedUntil` | Date  | set for 15 min after 5 wrong answers; `null` otherwise    |
| `createdAt` / `updatedAt` | Date | auto                                             |

**Indexes:** `{ email: 1 }` unique.

```json
{ "_id": "665f...a1", "name": "Anish", "email": "anish@example.com",
  "timezone": "Asia/Kolkata", "tokenVersion": 0, "createdAt": "2026-12-17T10:00:00Z" }
```

### 3.2 ~~`password_resets`~~ (removed 2026-12-18)

No longer used: the app sends no emails, so there are no reset tokens. Forgot password is checked with the
security answer stored on the user (see §3.1 and API.md §3).

### 3.3 `grocery_items`

| Field            | Type     | Rules                                                     |
|------------------|----------|-----------------------------------------------------------|
| `userId`         | ObjectId | ref `users`, **required**                                 |
| `name`           | String   | required, trim, 1–60 chars (as typed: "Cherry Tomatoes")  |
| `normalizedName` | String   | lowercase, trimmed, singular ("cherry tomato"), used for matching/search |
| `quantity`       | Number   | required, > 0                                             |
| `unit`           | String   | enum `pcs, kg, g, L, ml, dozen, pack`                     |
| `category`       | String   | enum `vegetables, fruits, dairy, meat_seafood, grains_bakery, beverages, snacks, spices_condiments, frozen, other` |
| `expiryDate`     | Date     | required; a calendar date stored as **UTC midnight of that date** (e.g. `2026-12-19T00:00:00Z`). It does not shift if the user changes timezone |
| `status`         | String   | enum `active, used, discarded`, default `active`          |
| `statusChangedAt`| Date     | set when marked used/discarded (future waste stats)       |
| `notes`          | String   | optional, ≤ 200 chars                                     |

**Indexes**
| Index                                   | Serves                                   |
|-----------------------------------------|------------------------------------------|
| `{ userId: 1, status: 1, expiryDate: 1 }` | main list, expiring/expired filters, sort by nearest expiry |
| `{ userId: 1, category: 1 }`            | category filter                          |
| `{ userId: 1, normalizedName: 1 }`      | duplicate check, pantry search           |

**Derived (not stored):** `today` = today's calendar date **in the user's timezone**, as UTC midnight of that date.
```
daysLeft = expiryDate − today   (in whole days)
daysLeft < 0   → expired         (red)
0 ≤ daysLeft ≤ 3 → expiring_soon (orange)
daysLeft > 3   → fresh           (green)
```
Example "expiring soon" query: `{ userId, status: "active", expiryDate: { $gte: today, $lt: today + 4d } }`.
Implemented in `server/src/shared/utils/dates.js`.

### 3.4 `notifications`

| Field           | Type     | Rules                                               |
|-----------------|----------|-----------------------------------------------------|
| `userId`        | ObjectId | required                                            |
| `groceryItemId` | ObjectId | ref `grocery_items`                                 |
| `type`          | String   | enum `expiring_soon, expired`                       |
| `message`       | String   | e.g. "Milk expires tomorrow"                        |
| `dateKey`       | String   | `YYYY-MM-DD` in the user's timezone                 |
| `read`          | Boolean  | default `false`                                     |
| `expiresAt`     | Date     | createdAt + 30 days, **TTL** (old reminders clean themselves up) |

**Indexes:** `{ userId: 1, groceryItemId: 1, type: 1, dateKey: 1 }` **unique** (one reminder per item/type/day, safe upsert) · `{ userId: 1, read: 1, createdAt: -1 }` (bell list + unread count) · `{ expiresAt: 1 }` TTL.
When an item is deleted or marked used, delete its unread notifications.

### 3.5 `recipes`

One collection holds **both** user-specific AI recipes and the public seeded library.

| Field              | Type       | Rules                                                     |
|--------------------|------------|-----------------------------------------------------------|
| `userId`           | ObjectId   | owner for AI recipes; **`null` for public/seeded**        |
| `isPublic`         | Boolean    | `true` for seeded library, `false` for user recipes       |
| `source`           | String     | enum `ai, seed, user`                                     |
| `title`            | String     | required                                                  |
| `description`      | String     |                                                           |
| `cuisine`          | String     | e.g. "indian", optional                                   |
| `dietTags`         | [String]   | e.g. `veg, vegan, jain, gluten_free`                      |
| `ingredients`      | [{ name, normalizedName, quantity, optional:Boolean }] | embedded |
| `steps`            | [String]   | ordered instructions                                      |
| `cookTimeMinutes`  | Number     |                                                           |
| `servings`         | Number     |                                                           |
| `searchText`       | String     | built on save: title + ingredient names + tags, **BM25 field** |
| `embedding`        | [Number]   | **1536** floats, L2-normalized, `select: false`           |
| `embeddingModel`   | String     | `"gemini-embedding-001@1536"` (find stale vectors if the model changes) |
| `contentHash`      | String     | SHA-256 of title + ingredients (de-duplication)           |
| `externalId`       | String     | id from the seed dataset (seed only)                      |
| `seedBatchId`      | ObjectId   | ref `seed_batches` (seed only)                            |
| `basedOnItems`     | [ObjectId] | grocery items used when generated (AI only)               |
| `isSaved`          | Boolean    | user favourited it (AI only), default `false`             |

**Regular indexes**
| Index                                              | Serves                                  |
|----------------------------------------------------|-----------------------------------------|
| `{ userId: 1, createdAt: -1 }`                     | user's recipe history                   |
| `{ userId: 1, isSaved: 1 }`                        | saved recipes                           |
| `{ source: 1, externalId: 1 }` unique, *partial* (`externalId` exists) | idempotent seed upserts |
| `{ userId: 1, contentHash: 1 }`                    | skip duplicate AI recipes               |
| `{ seedBatchId: 1 }`                               | rollback a seed batch                   |

**Atlas Search index `recipes_text` (BM25)**
```json
{ "mappings": { "dynamic": false, "fields": {
    "title":      { "type": "string", "analyzer": "lucene.english" },
    "searchText": { "type": "string", "analyzer": "lucene.english" },
    "userId":     { "type": "objectId" },
    "isPublic":   { "type": "boolean" },
    "dietTags":   { "type": "token" } } } }
```

**Atlas Vector Search index `recipes_vector` (cosine)**
```json
{ "fields": [
  { "type": "vector", "path": "embedding", "numDimensions": 1536, "similarity": "cosine" },
  { "type": "filter", "path": "userId" },
  { "type": "filter", "path": "isPublic" },
  { "type": "filter", "path": "dietTags" } ] }
```
**Scope filter used by both searches:** `isPublic = true OR userId = <current user>`.

Both indexes are **live on the `freshbite` database** (READY, 2026-12-18). The definitions live in
`server/src/modules/recipes/searchIndexes.js`; `npm run search:setup` creates or updates them to match and waits until READY.
They use 2 of the free tier's 3 search indexes. Seed recipes (Phase 7) need embeddings too: run `npm run embed:missing` after seeding.

### 3.6 `seed_batches`

| Field          | Type     | Rules                                                |
|----------------|----------|------------------------------------------------------|
| `name`         | String   | e.g. `"indian-recipes-v1"`, **unique**               |
| `source`       | String   | dataset name / URL / file                            |
| `version`      | String   |                                                      |
| `status`       | String   | enum `running, completed, failed, rolled_back`       |
| `counts`       | { inserted, updated, skipped, failed } |                         |
| `startedAt` / `finishedAt` | Date |                                            |

---

## 4. Relationships & Delete Behaviour

| When...                       | Then...                                                         |
|-------------------------------|-----------------------------------------------------------------|
| a grocery item is deleted     | delete its notifications; recipes keep `basedOnItems` (history) |
| a grocery item is marked used | delete its unread notifications                                 |
| a user deletes their account (future) | delete their grocery_items, notifications and recipes where `userId` = them; public recipes untouched |
| a seed batch is rolled back   | `deleteMany({ seedBatchId })`, batch `status = rolled_back`     |

## 5. Data Isolation Checklist

- [ ] `userId` is `required` on `grocery_items`, `notifications`, and on `recipes` when `source = ai`
- [ ] Repositories take `userId` as the **first argument** and always include it in the filter
- [ ] No route reads `userId` from body / params / query
- [ ] `$search` and `$vectorSearch` always apply the scope filter
- [ ] Cross-user access returns **404**

## 6. Seeding Strategy

Seed data can be added **at any time**, any number of times, from any dataset.

```
server/seed/
├── datasets/              # raw files (JSON/CSV), gitignored if large
├── adapters/              # one per dataset: raw row → standard recipe shape
│   └── exampleAdapter.js
└── seedRecipes.js         # CLI runner
```

**Run:** `npm run seed:recipes -- --file datasets/x.json --adapter example --batch indian-v1 [--dry-run] [--limit 100] [--skip-embeddings]`

**Pipeline**
1. Create/resume a `seed_batches` record.
2. Read file → **adapter** maps each row to the standard shape (`title, ingredients, steps, ...`, `externalId`).
3. Validate with the same schema as the app; normalize ingredient names; build `searchText` and `contentHash`.
4. Embed in batches (`taskType: RETRIEVAL_DOCUMENT`, 1536 dims, normalized), with throttling and retries for free-tier limits.
5. **Upsert** on `{ source: "seed", externalId }` → re-running is safe (no duplicates).
6. Update batch counts and status.

**Flexibility built in**
- New dataset → write a new adapter; no schema change.
- `--skip-embeddings` loads text first (BM25 works immediately); `npm run embed:missing` fills vectors later.
- Changing the embedding model or size → `embeddingModel` shows stale docs; re-embed them, then rebuild the vector index.
- Rollback any batch by `seedBatchId`.
- A dev seed script for sample users and grocery items (`npm run seed:dev`) for local testing.

## 7. Validation (two layers)

| Layer             | Tool        | Responsibility                               |
|-------------------|-------------|----------------------------------------------|
| API request       | zod         | shape, types, lengths, enums, date format    |
| Database          | Mongoose    | required, enums, min/max, unique indexes     |

## 8. Sizing Notes

- One 1536-dim vector ≈ 6 KB as doubles; 10k recipes ≈ 60 MB of vectors. This fits the Atlas free tier (M0, 512 MB) only for a modest library, so keep seeding to a few thousand recipes on M0.
- M0 allows a limited number of Search/Vector indexes (currently 3). This design uses **2**.
