# FreshBite AI: System Architecture

> Companion to [FEATURES.md](FEATURES.md). Deployment is out of scope for now.

## 1. Tech Stack

| Layer            | Choice                                                     |
|------------------|------------------------------------------------------------|
| Frontend         | React.js (Vite) + Tailwind CSS, React Router, Axios        |
| Backend          | Node.js + Express.js                                       |
| Architecture     | Modular monolith                                           |
| Database         | MongoDB Atlas (data, Atlas Search for BM25, Atlas Vector Search) |
| Embeddings       | Gemini `gemini-embedding-001`, **1536 dims**, cosine        |
| Recipe generation| Gemini Flash-Lite (free tier); model name set via `GEMINI_MODEL` env var |
| Email            | None: the app sends no emails (password reset is done on the page) |
| Auth             | JWT in an **httpOnly cookie**, bcrypt password hashing     |

## 2. High-Level Diagram

```
┌──────────────────────────┐        HTTPS (cookie: token)        ┌──────────────────────────────────────┐
│  React + Tailwind (SPA)  │ ───────────────────────────────────▶│        Express Modular Monolith      │
│  pages · components      │◀─────────────────────────────────── │                                      │
│  AuthContext · bell UI   │              JSON                   │  shared: config, db, auth middleware,│
└──────────────────────────┘                                     │  validation, errors, rate limit      │
                                                                 │ ┌──────┐┌──────┐┌──────┐┌──────────┐ │
                                                                 │ │ auth ││pantry││expiry││ recipes  │ │
                                                                 │ └──┬───┘└──┬───┘└──┬───┘└────┬─────┘ │
                                                                 └────┼───────┼───────┼─────────┼───────┘
                                                                      │       │       │         │
                                       ┌──────────────────────────────▼───────▼───────▼──┐   ┌──▼───────────┐
                                       │                MongoDB Atlas                    │   │  Gemini API  │
                                       │  users · groceries · notifications · recipes    │   │ embeddings + │
                                       │  Atlas Search (BM25) · Vector Search (cosine)   │   │ Flash-Lite   │
                                       └─────────────────────────────────────────────────┘   └──────────────┘
```

## 3. Modular Monolith Layout

```
server/src/
├── app.js                 # express app, middleware, mounts module routers
├── server.js              # starts http server, connects DB
├── shared/
│   ├── config/            # env loading + validation
│   ├── db/                # mongoose connection
│   ├── middleware/        # requireAuth, errorHandler, rateLimit, validate
│   ├── utils/             # AppError, asyncHandler, date/timezone helpers
│   └── ai/                # gemini client (embed, generate), vector normalize
└── modules/
    ├── auth/              # signup, login, logout, me, forgot password, change password
    ├── pantry/            # grocery CRUD, search
    ├── expiry/            # status computation, reminders/notifications
    └── recipes/           # hybrid search, AI generation, saved recipes
        each module: routes.js · controller.js · service.js · repository.js · model.js · validation.js · index.js
```

**Module rules**
1. A module exposes only what it exports from `index.js` (its router + service functions).
2. Modules never import another module's `model` or `repository`. They call its **service**.
   (e.g. `recipes` calls `pantry.service.getActiveItems(userId)`.)
3. Flow inside a module: `routes → controller (HTTP only) → service (business logic) → repository (DB)`.

```
client/src/
├── api/          # axios instance (withCredentials: true) + per-module calls
├── context/      # AuthContext (current user), NotificationContext
├── components/   # Navbar, NotificationBell, ItemCard, StatusBadge, RecipeCard, ...
├── pages/        # Register, Login, ForgotPassword, Dashboard, Groceries, GroceryForm, Recipes, Settings
├── routes/       # ProtectedRoute, PublicOnlyRoute
└── App.jsx
```

## 4. Per-User Data Isolation (Multi-Tenancy)

Every customer sees **only their own data**.

- Every user-owned document has a required, indexed `userId`.
- `userId` comes **only from the verified JWT** (`req.user.id`). It is never read from the body, query or params.
- Repositories always scope queries: `findOne({ _id, userId })`, `updateOne({ _id, userId }, ...)`.
  A request for another user's item returns **404** (not 403), so nothing leaks.
- Atlas Search and Vector Search queries include a `userId` filter for user-owned collections.
- Shared, non-user data (a seeded recipe library, if any) is marked `isPublic: true`.

## 5. Authentication & Session Design

**Session model:** one JWT stored in an httpOnly cookie.

| Item            | Decision                                                                 |
|-----------------|--------------------------------------------------------------------------|
| Cookie          | name `token`, `httpOnly`, `sameSite: 'lax'`, `secure` in production, `maxAge` 7 days |
| JWT payload     | `{ sub: userId, tv: tokenVersion }`, signed with `JWT_SECRET`, expires in 7d |
| Revocation      | `users.tokenVersion`. Password reset (or "logout all devices") increments it, so all old tokens become invalid |
| `requireAuth`   | read cookie → verify JWT → load user → check `tv === user.tokenVersion` → `req.user` |
| Passwords       | bcrypt cost 12; min 8 chars with a letter and a number; never returned in responses (`select: false`) |
| Brute force     | rate limit on `/login`, `/signup`, `/forgot-password` (e.g. 5–10 req / 15 min per IP) |
| CSRF            | `sameSite: 'lax'` + all state changes via POST/PUT/PATCH/DELETE with JSON + strict CORS origin |
| Hardening       | `helmet`, CORS `origin: CLIENT_URL, credentials: true`, request validation (zod) |

### Flows

**Signup** `POST /api/auth/signup` → validate → reject duplicate email → hash → create user → set cookie → return user.

**Login** `POST /api/auth/login` → find by email → bcrypt compare → the same generic error for a wrong email or a wrong password → set cookie → return user.

**Logout** `POST /api/auth/logout` → clear cookie.

**Current user** `GET /api/auth/me` → returns user (frontend calls this on load to restore the session).

**Security question** (no emails): one fixed question, *"What was the name of your first school?"*, answered at signup.
The answer is normalised (trim, lower-case, collapse spaces) and bcrypt-hashed into `users.securityAnswerHash` (`select: false`);
it can be changed in Settings with the current password (`PUT /api/users/me/security-answer`). Code: `server/src/modules/auth/securityQuestion.js`.

**Forgot password** `POST /api/auth/forgot-password { email, securityAnswer, password, confirmPassword }`
1. Validate (same password rules as signup).
2. If the account's reset is locked (`resetLockedUntil` in the future) → `429 "Too many wrong answers. Try again in N minutes."`
3. Unknown email, no answer set, or wrong answer → the same `401 "Email or security answer is incorrect"` (dummy bcrypt
   compare for unknown emails so timing matches). A wrong answer increments `resetFailedCount`; **5 in a row lock the reset for 15 minutes**.
4. Correct → set the new password hash, clear the counter/lock, increment `tokenVersion` (logs out all devices), clear the cookie.
5. Accounts created before 2026-12-18 without an answer see a dashboard banner to set one.
- Limits: security answers can be guessed by people who know the user; safer than email-only, weaker than an emailed link or 2FA.

## 6. Data Models

```js
User {
  name, email (unique, lowercase), passwordHash (select:false),
  timezone: String  // default "Asia/Kolkata"; can be set from browser at signup
  tokenVersion: Number (default 0),
  securityAnswerHash (select:false), hasSecurityAnswer: Boolean,
  resetFailedCount: Number, resetLockedUntil: Date,
  createdAt, updatedAt
}

GroceryItem {
  userId (indexed), name, normalizedName, quantity, unit,
  category (enum), expiryDate, status: 'active' | 'used',
  createdAt, updatedAt
}
// indexes: { userId, expiryDate }, { userId, category }, { userId, status }

Recipe {
  userId (null for public library), isPublic: Boolean,
  title, description, ingredients: [{ name, quantity }], steps: [String],
  cookTimeMinutes, tags: [String],
  searchText: String,          // title + ingredients + tags, used by BM25
  embedding: [Number] (1536),  // used by vector search
  source: 'ai' | 'seed', createdAt
}

Notification {            // reminder history for the bell
  userId, groceryItemId, type: 'expiring_soon' | 'expired',
  message, read: Boolean, dateKey: 'YYYY-MM-DD',
  createdAt
}
// unique index: { userId, groceryItemId, type, dateKey } → no duplicates per day
```

## 7. Expiry Logic & Timezone

- Expiry status is **computed, not stored**: `daysLeft = expiryDate − today` in the **user's timezone**.
  - `daysLeft < 0` → **Expired** (red) · `0–3` → **Expiring Soon** (orange) · `> 3` → **Fresh** (green)
- **Timezone: both.** One fixed default (`Asia/Kolkata`, from `DEFAULT_TIMEZONE`), overridden by the
  user's own timezone if the browser sends it at signup. Dates are stored in UTC; "today" is worked out in the user's timezone.

## 8. Reminders: Bell + Login Pop-up

1. **When the user loads the dashboard** (and on login), `GET /api/notifications/sync` runs:
   finds the user's expiring and expired items and upserts today's `Notification` docs (deduplicated by the unique index).
   No cron job is needed for in-app alerts.
2. **Bell icon** in the navbar: unread count badge. The dropdown lists reminders, each links to the item,
   with "Mark all as read".
3. **Login pop-up:** after login, if there are expiring or expired items, show a dismissible alert/modal once
   per day (e.g. *"3 items expire within 3 days · 2 expired"*) with buttons **View Items** and **Get Recipes**.
   "Shown today" is tracked in `localStorage` with today's date.

| Method | Endpoint                          | Purpose                          |
|--------|-----------------------------------|----------------------------------|
| POST   | `/api/notifications/sync`         | generate today's reminders       |
| GET    | `/api/notifications`              | list (latest first) + unread count |
| PATCH  | `/api/notifications/:id/read`     | mark one read                    |
| PATCH  | `/api/notifications/read-all`     | mark all read                    |

## 9. Search: Hybrid BM25 + Cosine Similarity

*(Built in Phase 6 ✅.)* Two Atlas indexes on the `recipes` collection, defined in `server/src/modules/recipes/searchIndexes.js`
(full JSON in DATABASE.md §3.5) and created/updated by **`npm run search:setup`** (waits until both are READY):
- `recipes_text`: Atlas Search (BM25), `lucene.english` on `title` + `searchText`; filters `userId`, `isPublic`, `dietTags`.
- `recipes_vector`: Atlas Vector Search, `embedding` 1536 dims cosine; filters `userId`, `isPublic`, `dietTags`.

**Query flow** (`server/src/modules/recipes/search.js`):
1. **Keyword (BM25):** `$search` compound on `title` (boost ×3) + `searchText` → top 20, filter **`userId = me` OR `isPublic`** (+ diet tags).
2. **Meaning (cosine):** embed the query with `gemini-embedding-001` (`outputDimensionality: 1536`,
   `taskType: RETRIEVAL_QUERY`) → **L2-normalize** → `$vectorSearch` (numCandidates 10× limit) → top 20, same scope filter.
3. **Merge with Reciprocal Rank Fusion:** `score = Σ 1 / (60 + rank)` across both lists, then de-duplicate and take the top N.
   If one side fails (e.g. Gemini down) the other side's results are used.
4. Results are filtered again in code to "public or mine" (defence in depth), and `embedding` is never returned.

Notes:
- `gemini-embedding-001` defaults to 3072 dims; at 1536 the output is **not pre-normalized**, so we normalize
  before storing **and** before querying.
- Documents are embedded with `taskType: RETRIEVAL_DOCUMENT` when they are saved (`server/src/shared/ai/embeddings.js`);
  `npm run embed:missing` embeds any recipe without a vector (or with an old `embeddingModel`).
- Tests never call Gemini or Atlas Search: `GEMINI_API_KEY` is ignored when `NODE_ENV=test`, and the search stages are faked.
- Pantry item search (the groceries search box) uses simple BM25/regex only. No embeddings needed.

## 10. AI Recipe Suggestion Flow

```
User clicks "Get recipes"                          (Phase 5 ✅, RAG + fallback + embeddings Phase 6 ✅)
  → recipes.service.suggest(user, options)
     1. pantry.service.getActiveItems(user)       // active, non-expired, nearest expiry first
        none → 400 EMPTY_PANTRY (AI not called)
     2. "must use" = items the user picked, else the expiring-soon items
     3. hybridSearch(user, pantry names) → up to 3 similar recipes as inspiration (RAG, best-effort)
     4. Gemini (GEMINI_MODEL, default gemini-3.5-flash-lite), system prompt + pantry + must-use + inspiration + options
        → JSON via responseSchema: { recipes: [{ title, description, cuisine, dietTags,
          cookTimeMinutes, servings, ingredientsUsed, extraIngredients, steps[] }] }
        AI_UNAVAILABLE and step 3 found recipes → return those with fallback: true
     5. zod-validate each recipe (drop malformed) → link used ingredients to pantry items
        → embed new recipes (RETRIEVAL_DOCUMENT) → save to history (dedupe by contentHash) → return them
```

- Code: `server/src/shared/ai/gemini.js` (client, 30 s timeout, error mapping), `server/src/modules/recipes/` (`prompt.js`, `service.js`).
- Gemini API key exists **only on the server**. Grocery names are flattened to one line and the system prompt tells the model to treat them as data only.
- Free-tier limits: `/api/recipes/suggest` is limited to 10/hour per user; a 429 from Gemini is shown as "The AI is busy right now".
- If the model fails, the closest results from hybrid search are returned (`fallback: true`); not for 429, and never other users' recipes.

## 11. API Summary

| Module        | Endpoints |
|---------------|-----------|
| auth          | `POST /signup` · `POST /login` · `POST /logout` · `GET /me` · `GET /security-question` · `POST /forgot-password` · `POST /change-password` · `POST /logout-all` · (`PUT /api/users/me/security-answer`) |
| pantry        | `GET/POST /api/groceries` · `GET/PUT/DELETE /api/groceries/:id` · `PATCH /api/groceries/:id/status` · `GET /api/groceries/meta/categories` |
| expiry        | `GET /api/groceries/summary` (counts) · notifications endpoints (section 8) |
| recipes       | `POST /api/recipes/suggest` · `GET /api/recipes/search?q=` · `GET /api/recipes` (saved) |

All except signup/login/logout/forgot-password/security-question require `requireAuth`.

## 12. Environment Variables (`server/.env`, never committed)

```
PORT=5000
CLIENT_URL=http://localhost:5180
MONGO_URI=
JWT_SECRET=
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite   # gemini-2.5-flash is no longer available to new users
GEMINI_EMBED_MODEL=gemini-embedding-001
EMBED_DIMENSIONS=1536
DEFAULT_TIMEZONE=Asia/Kolkata
```

## 13. Open Items
- **Recipe library seed:** decided. Start empty and seed later through the flexible, re-runnable seed pipeline (see [DATABASE.md §6](DATABASE.md#6-seeding-strategy)).
- **Deployment:** later. The cookie settings (`secure`, `sameSite: 'none'` for cross-site) will change at that point.
