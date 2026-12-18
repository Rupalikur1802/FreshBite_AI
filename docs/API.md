# FreshBite AI: API Design

> REST API served by the Express modular monolith.
> Related: [FEATURES.md](FEATURES.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [DATABASE.md](DATABASE.md)

## 1. Conventions

| Topic            | Convention                                                              |
|------------------|-------------------------------------------------------------------------|
| Base URL         | `http://localhost:5000/api` (dev)                                       |
| Versioning       | none in v1. If needed later, prefix `/api/v2`                           |
| Format           | JSON request and response, `Content-Type: application/json`             |
| Naming           | plural nouns, kebab-case paths, camelCase JSON fields                   |
| IDs              | MongoDB ObjectId strings, exposed as `id` (not `_id`)                   |
| Dates            | ISO 8601 UTC (`2026-12-17T18:30:00.000Z`). Date-only inputs as `YYYY-MM-DD`, read in the user's timezone |
| Auth             | JWT in httpOnly cookie `token`. Client sends requests with `withCredentials: true` |
| Ownership        | `userId` always comes from the token, never from the request            |

### 1.1 Success response

```json
{ "success": true, "data": { ... }, "meta": { ... } }
```
`meta` appears only on paginated lists.

### 1.2 Error response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are invalid",
    "details": [{ "field": "email", "message": "Invalid email" }]
  }
}
```

| HTTP | `code`                 | When                                               |
|------|------------------------|----------------------------------------------------|
| 400  | `VALIDATION_ERROR`     | body / query / params fail validation              |
| 401  | `UNAUTHENTICATED`      | missing, invalid or revoked JWT                     |
| 401  | `INVALID_CREDENTIALS`  | wrong email or password (same message for both)    |
| 404  | `NOT_FOUND`            | resource missing **or owned by another user**      |
| 409  | `EMAIL_TAKEN`          | signup with an existing email                      |
| 429  | `RATE_LIMITED`         | too many requests (`Retry-After` header set)       |
| 502  | `AI_UNAVAILABLE`       | Gemini failed or hit its quota, and no fallback was possible |
| 500  | `INTERNAL_ERROR`       | unexpected error (no stack traces in production)   |

### 1.3 Pagination, sorting, filtering (lists)

`?page=1&limit=20&sort=expiryDate&order=asc`. `limit` max 100. Paginated responses include:
```json
"meta": { "page": 1, "limit": 20, "total": 57, "totalPages": 3 }
```

### 1.4 Rate limits

| Endpoint group                              | Limit                       |
|---------------------------------------------|-----------------------------|
| `/auth/login`, `/auth/signup`               | 10 / 15 min per IP          |
| `/auth/forgot-password`                     | 5 / hour per IP             |
| `/recipes/suggest`                          | 10 / hour per user          |
| everything else                             | 300 / 15 min per user       |

---

## 2. Endpoint Overview

| Module         | Method | Path                                | Auth |
|----------------|--------|-------------------------------------|------|
| **auth**       | POST   | `/auth/signup`                      | ✗    |
|                | POST   | `/auth/login`                       | ✗    |
|                | POST   | `/auth/logout`                      | ✓    |
|                | POST   | `/auth/logout-all`                  | ✓    |
|                | GET    | `/auth/me`                          | ✓    |
|                | GET    | `/auth/security-question`           | ✗    |
|                | POST   | `/auth/forgot-password`             | ✗    |
|                | POST   | `/auth/change-password`             | ✓    |
| **users**      | PATCH  | `/users/me`                         | ✓    |
|                | PUT    | `/users/me/security-answer`         | ✓    |
| **pantry**     | GET    | `/groceries`                        | ✓    |
|                | POST   | `/groceries`                        | ✓    |
|                | GET    | `/groceries/:id`                    | ✓    |
|                | PUT    | `/groceries/:id`                    | ✓    |
|                | PATCH  | `/groceries/:id/status`             | ✓    |
|                | DELETE | `/groceries/:id`                    | ✓    |
|                | GET    | `/groceries/meta/categories`        | ✓    |
| **expiry**     | GET    | `/groceries/summary`                | ✓    |
|                | POST   | `/notifications/sync`               | ✓    |
|                | GET    | `/notifications`                    | ✓    |
|                | PATCH  | `/notifications/:id/read`           | ✓    |
|                | PATCH  | `/notifications/read-all`           | ✓    |
| **recipes**    | POST   | `/recipes/suggest`                  | ✓    |
|                | GET    | `/recipes/search`                   | ✓    |
|                | GET    | `/recipes`                          | ✓    |
|                | GET    | `/recipes/:id`                      | ✓    |
|                | PATCH  | `/recipes/:id/save`                 | ✓    |
|                | DELETE | `/recipes/:id`                      | ✓    |
| **system**     | GET    | `/health`                           | ✗    |

> Express route order: register `/groceries/summary` and `/groceries/meta/categories` **before** `/groceries/:id`.

---

## 3. Auth Module: `/api/auth`

### POST `/auth/signup`
```json
// request
{ "name": "Anish", "email": "anish@example.com", "password": "Secret123",
  "confirmPassword": "Secret123", "securityAnswer": "Green Valley School", "timezone": "Asia/Kolkata" }
```
| Field             | Rules                                             |
|-------------------|---------------------------------------------------|
| `name`            | required, 2–50 chars                              |
| `email`           | required, valid email, lowercased                 |
| `password`        | required, 8–72 chars, at least 1 letter and 1 number |
| `confirmPassword` | must equal `password`                             |
| `securityAnswer`  | required, 2–60 chars: answer to "What was the name of your first school?" (normalised, bcrypt-hashed, never returned) |
| `timezone`        | optional valid IANA name, default `Asia/Kolkata`  |

**201** → sets `token` cookie
```json
{ "success": true, "data": { "user": { "id": "665f...a1", "name": "Anish",
  "email": "anish@example.com", "timezone": "Asia/Kolkata", "hasSecurityAnswer": true, "createdAt": "..." } } }
```
Errors: `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN`, `429`.

### POST `/auth/login`
```json
{ "email": "anish@example.com", "password": "Secret123" }
```
**200** → sets `token` cookie, returns `{ user }`. Errors: `401 INVALID_CREDENTIALS`, `429`.

### POST `/auth/logout`
Clears the cookie. **200** `{ "success": true, "data": { "message": "Logged out" } }`

### POST `/auth/logout-all`
Increments `tokenVersion` (every device is logged out) and clears the cookie. **200**.

### GET `/auth/me`
**200** `{ user }`. **401** if not logged in. The frontend calls this on app load to restore the session.

### GET `/auth/security-question`
Public. **200** `{ question: "What was the name of your first school?" }`

### POST `/auth/forgot-password`
Resets a forgotten password with the security question (the app sends no emails).
```json
{ "email": "anish@example.com", "securityAnswer": "green valley school",
  "password": "NewSecret123", "confirmPassword": "NewSecret123" }
```
The answer is compared ignoring case and extra spaces. Password rules are the same as signup.
**200** `{ message: "Password updated. Please log in." }`. All sessions for that account are revoked and the cookie is cleared.
Errors:
- `401 INVALID_CREDENTIALS` "Email or security answer is incorrect": wrong answer, unknown email **or** no answer set (same response and timing, so it doesn't reveal which).
- `429 RATE_LIMITED` "Too many wrong answers. Try again in N minutes.": after **5 wrong answers in a row** the account's reset is locked for **15 minutes** (counter cleared by a correct answer). Also the per-IP limit of 5 requests/hour.
- `400 VALIDATION_ERROR`.

### POST `/auth/change-password` 🔒
```json
{ "currentPassword": "Secret123", "newPassword": "NewSecret123", "confirmPassword": "NewSecret123" }
```
**200**. Other devices are logged out (`tokenVersion++`) and a fresh cookie is issued for this one.
Errors: `401 INVALID_CREDENTIALS` (wrong current password), `400`.

---

## 4. Users Module: `/api/users`

### PATCH `/users/me` 🔒
```json
{ "name": "Anish K", "timezone": "Asia/Kolkata" }   // both optional
```
**200** `{ user }`. Email changes are not supported in v1.

### PUT `/users/me/security-answer` 🔒
Set or change the security answer.
```json
{ "currentPassword": "Secret123", "securityAnswer": "Sunrise Public School" }
```
**200** `{ user, message }` (`user.hasSecurityAnswer: true`; the answer is never returned). Also clears any reset lockout.
Errors: `401 INVALID_CREDENTIALS` (wrong current password), `400`.
(Handled by the auth module's `accountRouter`, mounted at `/api/users`.)

---

## 5. Pantry Module: `/api/groceries`

**Grocery item object** (`status` is stored; `expiryStatus` and `daysLeft` are computed in the user's timezone)
```json
{
  "id": "6660...b2",
  "name": "Milk",
  "quantity": 1,
  "unit": "L",
  "category": "dairy",
  "expiryDate": "2026-12-19",
  "status": "active",
  "expiryStatus": "expiring_soon",
  "daysLeft": 2,
  "notes": null,
  "createdAt": "2026-12-17T10:00:00.000Z",
  "updatedAt": "2026-12-17T10:00:00.000Z"
}
```
`expiryStatus`: `fresh` (> 3 days) · `expiring_soon` (0–3) · `expired` (< 0).

### GET `/groceries` 🔒
| Query          | Values                                              | Default       |
|----------------|-----------------------------------------------------|---------------|
| `status`       | `active`, `used`, `discarded`, `inactive` (used + discarded), `all` | `active` |
| `expiryStatus` | `fresh`, `expiring_soon`, `expired`                 | (all)         |
| `category`     | category enum                                       | (all)         |
| `q`            | text search on name                                 |               |
| `sort`         | `expiryDate`, `name`, `createdAt`                   | `expiryDate`  |
| `order`        | `asc`, `desc`                                       | `asc`         |
| `page`, `limit`| pagination                                          | `1`, `20`     |

**200** `{ data: { items: [ ... ] }, meta: { page, limit, total, totalPages } }`

### POST `/groceries` 🔒
```json
{ "name": "Milk", "quantity": 1, "unit": "L", "category": "dairy",
  "expiryDate": "2026-12-19", "notes": "" }
```
| Field        | Rules                                                     |
|--------------|-----------------------------------------------------------|
| `name`       | required, 1–60 chars                                      |
| `quantity`   | required, number > 0                                      |
| `unit`       | required, `pcs, kg, g, L, ml, dozen, pack`                |
| `category`   | required, category enum                                   |
| `expiryDate` | required, `YYYY-MM-DD`. Past dates are allowed (the item shows as expired) |
| `notes`      | optional, ≤ 200 chars                                     |

**201** `{ item }`

### GET `/groceries/:id` 🔒
**200** `{ item }` · **404** if not found or not owned.

### PUT `/groceries/:id` 🔒
Full update. Same body and rules as POST. **200** `{ item }` · **404**.

### PATCH `/groceries/:id/status` 🔒
```json
{ "status": "used" }      // "used" | "discarded" | "active" (undo)
```
**200** `{ item }`. Unread notifications for this item are removed.

### DELETE `/groceries/:id` 🔒
**204** no content. The item's notifications are removed.

### GET `/groceries/meta/categories` 🔒
**200** `{ categories: [{ "value": "dairy", "label": "Dairy" }, ...], units: ["pcs","kg",...] }`. Powers the form dropdowns.

---

## 6. Expiry Module

### GET `/groceries/summary` 🔒
Dashboard counts for active items:
```json
{ "success": true, "data": {
  "total": 24, "fresh": 17, "expiringSoon": 4, "expired": 3,
  "expiringSoonItems": [ { "id": "...", "name": "Milk", "daysLeft": 1, "expiryDate": "2026-12-18" } ],
  "expiredItems":      [ { "id": "...", "name": "Bread", "daysLeft": -2, "expiryDate": "2026-12-15" } ]
} }
```
Only active items are counted. The item lists are capped at 5 each (expiring: nearest first; expired: most recent first). This feeds the dashboard and the **login pop-up** (shown once per day on the client).

### POST `/notifications/sync` 🔒
Generates today's reminders for expiring and expired items (an idempotent upsert, safe to call on every page load).
It also deletes **unread** reminders that are out of date: from an earlier day (today's replaces them), or for items that were used, discarded, deleted or moved out of the expiry window. Read reminders are kept as history for 30 days.
**200** `{ created: 2, unreadCount: 5 }`

### GET `/notifications` 🔒
`?read=false&page=1&limit=20`
```json
{ "data": { "notifications": [
    { "id": "...", "type": "expiring_soon", "message": "Milk expires tomorrow",
      "groceryItemId": "...", "read": false, "dateKey": "2026-12-17", "createdAt": "..." } ],
  "unreadCount": 5 }, "meta": { ... } }
```

### PATCH `/notifications/:id/read` 🔒
**200** `{ notification }` · **404**.

### PATCH `/notifications/read-all` 🔒
**200** `{ updated: 5 }`

---

## 7. Recipes Module: `/api/recipes`

**Recipe object**
```json
{
  "id": "6671...c3",
  "title": "Spinach Paneer Bhurji",
  "description": "Quick scramble using paneer and spinach before they expire.",
  "cuisine": "indian",
  "dietTags": ["veg"],
  "cookTimeMinutes": 20,
  "servings": 2,
  "ingredientsUsed": [ { "name": "Spinach", "quantity": "1 bunch", "groceryItemId": "...", "expiringSoon": true } ],
  "extraIngredients": [ { "name": "Cumin seeds", "quantity": "1 tsp" } ],
  "steps": [ "Heat oil...", "Add cumin..." ],
  "source": "ai",
  "isPublic": false,
  "isSaved": false,
  "createdAt": "..."
}
```
`ingredientsUsed` are linked to the user's pantry items (`groceryItemId`, `expiringSoon` snapshot at suggestion time). An ingredient the AI lists as "used" but that isn't in the pantry is moved to `extraIngredients`. `dietTags` only contain `veg`, `vegan`, `jain`, `gluten_free`.

### POST `/recipes/suggest` 🔒
Uses the user's active, non-expired pantry automatically, with expiring-soon items given priority.
```json
// request (all optional)
{ "count": 3, "mustUse": ["6660...b2"], "dietTags": ["veg"], "maxCookTimeMinutes": 30 }
```
| Field                 | Rules                                       |
|-----------------------|---------------------------------------------|
| `count`               | 1–5, default 3                              |
| `mustUse`             | up to 20 ids of the user's **active, non-expired** items (else `400`); default = expiring-soon items |
| `dietTags`            | any of `veg`, `vegan`, `jain`, `gluten_free` |
| `maxCookTimeMinutes`  | 5–240                                       |
Unknown fields are rejected (`400`). Rate limit: 10 per hour per user.

**200**
```json
{ "success": true, "data": {
  "recipes": [ { ...recipe } ],
  "prioritizedItems": [ { "id": "...", "name": "Spinach", "daysLeft": 1 } ],
  "fallback": false
} }
```
- **`fallback: true`**: Gemini failed (`AI_UNAVAILABLE`) but hybrid search found matching recipes (the user's own or public) for the pantry; those are returned instead of an error and are **not** re-saved. Never used for `429`.
- Before calling Gemini, up to 3 similar recipes from hybrid search are added to the prompt as inspiration (best-effort; skipped if search fails).
- Errors: `400 EMPTY_PANTRY` (no active, non-expired items; the AI is not called), `400 VALIDATION_ERROR`, `429 RATE_LIMITED` (our limit or Gemini's quota), `502 AI_UNAVAILABLE` (Gemini failed, timed out after 30 s, not configured, or returned no usable recipe, **and** there was nothing to fall back on).
- Malformed recipes in the AI answer are dropped; the valid ones are returned.
- Generated recipes are saved to the user's history (`isSaved: false`) with an embedding (`gemini-embedding-001`, 1536 dims). If embedding fails the recipe is still saved; `npm run embed:missing` fills it in later. The same recipe (same title + ingredients) is not stored twice.

### GET `/recipes/search` 🔒
Search over **public recipes and the user's own** (never other users' private recipes).
| Query       | Values                                             | Default  |
|-------------|----------------------------------------------------|----------|
| `q`         | required, 2–200 chars (e.g. "spinach paneer quick") |          |
| `mode`      | `hybrid` (BM25 + cosine, merged with RRF), `keyword` (BM25 only), `semantic` (cosine only) | `hybrid` |
| `dietTags`  | comma-separated, each one of `veg`, `vegan`, `jain`, `gluten_free` (all must match) |  |
| `limit`     | 1–20                                               | `10`     |

**200** `{ recipes: [ { ...recipe, "score": 0.032 } ] }`, best first. In `hybrid` the score is the RRF score; if one side fails (e.g. Gemini down for the query embedding), the other side's results are returned.
Errors: `400 VALIDATION_ERROR`, `401`, `502 AI_UNAVAILABLE` (semantic mode when the query can't be embedded).
Requires the Atlas indexes: run `npm run search:setup` once per database.

### GET `/recipes` 🔒
The user's recipe history, newest first. `?saved=true&page=1&limit=20` (`limit` ≤ 50). **200** paginated `{ recipes }`.

### GET `/recipes/:id` 🔒
A public recipe or one of the user's own. **200** `{ recipe }` · **404**.

### PATCH `/recipes/:id/save` 🔒
```json
{ "isSaved": true }
```
**200** `{ recipe }`. Only the user's own recipes.

### DELETE `/recipes/:id` 🔒
**204**. Only the user's own recipes. Public or seeded recipes return **404**.

---

## 8. System

### GET `/health`
**200** `{ "status": "ok", "db": "connected", "uptime": 1234 }`

---

## 9. Changes vs. Earlier Docs

- `PATCH /groceries/:id/used` → **`PATCH /groceries/:id/status`** (supports `used`, `discarded` and undo, matching DATABASE.md).
- `/groceries/alerts` → **`/groceries/summary`**.
- **Added:** `logout-all`, `change-password`, `PATCH /users/me`, `/groceries/meta/categories`, recipe save/delete, `/health`.
