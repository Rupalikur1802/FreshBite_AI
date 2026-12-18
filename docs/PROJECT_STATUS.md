# FreshBite AI: Project Status

> The single place to see what is done, what is in progress and what comes next.
> **Update this file at the end of every work session / milestone.**

**Status:** ✅ **Project complete (v1.0, 2026-12-18).** All planned features are built and tested.
Recipe seeding (Phase 7) and extra polish (Phase 8) were set aside by decision; deployment is for later.
**Overall progress:** Design 100% · Build: setup + auth + pantry + reminders + AI recipes + hybrid search done · Tests 127/127

Legend: ✅ Done · 🔄 In progress · ⏳ Not started · ⛔ Blocked · ⏸️ Deferred

---

## 1. Milestones

| #  | Milestone                                  | Status | Notes                                  |
|----|--------------------------------------------|--------|----------------------------------------|
| 0  | Planning & design docs                     | ✅     | Features, architecture, database, API   |
| 1  | Project setup (server + client scaffold)   | ✅     | own `freshbite` database on Atlas      |
| 2  | Authentication                             | ✅     | 34 auth/users tests pass (security question) |
| 3  | Pantry: grocery CRUD                       | ✅     | 32 pantry tests pass (incl. data isolation) |
| 4  | Expiry tracking & reminders                | ✅     | 21 expiry tests pass (incl. data isolation) |
| 5  | AI recipes: Gemini generation              | ✅     | 18 recipe tests pass (Gemini mocked)   |
| 6  | Search: hybrid BM25 + vector               | ✅     | 19 search tests; both Atlas indexes READY |
| 7  | Recipe seeding pipeline                    | ⏸️     | not needed for v1 (decided 2026-12-18); design ready in DATABASE.md §6 |
| 8  | Testing & polish                           | ⏸️     | not needed for v1; data-isolation tests already done in every module |
| 9  | Deployment                                 | ⏸️     | deferred: decided later                 |

---

## 2. Detailed Checklist

### Phase 0: Planning & Design ✅
- [x] Problem statement & solution
- [x] Feature specification: [FEATURES.md](FEATURES.md)
- [x] PRD outline discussed *(full PRD document not written; optional)*
- [x] System architecture: [ARCHITECTURE.md](ARCHITECTURE.md)
- [x] Database design: [DATABASE.md](DATABASE.md)
- [x] API design: [API.md](API.md)
- [x] Project status tracker (this file)

### Phase 1: Project Setup ✅
- [x] `server/`: Express 5 app, modular folder structure, env config validation (zod)
- [x] MongoDB Atlas cluster + connection (verified 2026-12-18)
- [x] Shared: error handler, response helpers, zod validation, helmet, CORS, rate limit
- [x] `GET /api/health` (+ 3 passing tests in `tests/`)
- [x] `client/`: React 19 (Vite 6) + Tailwind v4 + React Router 7 + Axios, placeholder pages, health status page
- [x] Single root `package.json` / `node_modules` / `.env.example`, `.gitignore`, scripts (`dev`, `server`, `client`, `start`, `build`, `test`)
- [x] Root README: how to run

### Phase 2: Authentication ✅
- [x] User model (bcryptjs cost 12, `tokenVersion`, timezone)
- [x] Signup / Login / Logout / Logout-all / Me
- [x] JWT in httpOnly cookie + `requireAuth` middleware (checks `tokenVersion`)
- [x] Forgot password with **security question** ("first school"): email + answer + new password, generic errors, 5-wrong-answer 15-min lockout (no emails; Resend removed 2026-12-18)
- [x] Security answer set at signup, changeable in Settings; dashboard banner for accounts without one
- [x] Change password (keeps this device, logs out others)
- [x] `PATCH /users/me`
- [x] Frontend: Register, Login, Forgot password, Settings pages; AuthContext; ProtectedRoute / PublicOnlyRoute; header
- [x] Tests for auth flows (`tests/auth.test.js` 30, `tests/users.test.js` 4, in-memory MongoDB)

### Phase 3: Pantry ✅
- [x] GroceryItem model + indexes, `normalizedName` (singular/plural matching)
- [x] CRUD endpoints + status (used / discarded / undo), `meta/categories`
- [x] Computed `expiryStatus` / `daysLeft` (user timezone)
- [x] Filters, sort, pagination, name search
- [x] Frontend: Groceries page (tabs, search, category, sort, pages), item cards with colour badges, Add/Edit form, nav link, dashboard shortcuts
- [x] Tests: `tests/pantry.test.js` 32 (CRUD, status, data isolation, expiry boundaries, timezone, filters)

### Phase 4: Expiry & Reminders ✅
- [x] `/groceries/summary` (counts + 5 expiring / 5 expired)
- [x] Notification model (unique per item/type/day, 30-day TTL) + sync (with stale-reminder cleanup) / list / read / read-all
- [x] Frontend: dashboard count cards + "Use these first", bell icon with unread badge, once-a-day login pop-up
- [x] Tests: `tests/expiry.test.js` 21 (summary, sync + cleanup, new day, list, read, isolation, wording)

### Phase 5: AI Recipes ✅
- [x] Gemini client (`gemini-3.5-flash-lite` via `GEMINI_MODEL`, JSON responseSchema, 30 s timeout, error mapping)
- [x] `/recipes/suggest` with expiring-first prioritisation, options (count, diet, max time, must-use), validation, pantry linking, dedupe
- [x] Search fallback when the AI fails *(done in Phase 6)*
- [x] Recipe history, save, delete
- [x] Frontend: Recipes page (Suggestions / Saved / History), recipe cards with steps, "Get recipes" on dashboard + pop-up, nav link
- [x] Tests: `tests/recipes.test.js` 18 (Gemini mocked, incl. data isolation)

### Phase 6: Hybrid Search ✅
- [x] Embeddings (`gemini-embedding-001`, 1536, L2-normalized), stored on save; `npm run embed:missing`
- [x] Atlas Search index `recipes_text` + Vector index `recipes_vector`, `npm run search:setup` (both READY on `freshbite`)
- [x] `/recipes/search` (hybrid / keyword / semantic, RRF, diet filters, scoped to public + own)
- [x] RAG: similar recipes as inspiration in the suggest prompt; `fallback: true` when the AI fails
- [x] Frontend: search box with Hybrid / Keywords / Meaning, diet filters, fallback note
- [x] Tests: `tests/search.test.js` 19 (RRF, scope filters, isolation, fallback, embeddings; Atlas + Gemini faked)

### Phase 7: Seeding ⏸️
- [ ] Seed runner + adapters + batches + rollback *(`embed:missing` already exists)*

### Phase 8: Testing & Polish ⏸️ (optional, after v1)
- [x] Data isolation tests (user A cannot see user B): done in auth, pantry, expiry, recipes and search tests
- [x] Loading, empty and error states on every page
- [ ] Optional later: shrink the 670 kB bundle, review npm audit warnings, clean old data out of the shared `test` database

---

## 3. Key Decisions Log

| Date       | Decision                                                                 |
|------------|--------------------------------------------------------------------------|
| 2026-12-17 | Stack: MERN (React + Tailwind, Node + Express, MongoDB Atlas)            |
| 2026-12-17 | Modular monolith architecture                                            |
| 2026-12-17 | Auth: single JWT in httpOnly cookie, `tokenVersion` for revocation, bcrypt |
| 2026-12-17 | ~~Password reset emails via Resend~~ (replaced 2026-12-18, see below)    |
| 2026-12-17 | Every user's data isolated by `userId` taken from the token only         |
| 2026-12-17 | Search: hybrid BM25 (Atlas Search) + cosine (Atlas Vector Search), merged by RRF |
| 2026-12-17 | Embeddings: `gemini-embedding-001`, 1536 dims, L2-normalized             |
| 2026-12-17 | Recipe generation: free Gemini Flash-Lite, model name via env var        |
| 2026-12-17 | Reminders: bell icon + once-a-day login pop-up, computed on page load    |
| 2026-12-17 | Timezone: default `Asia/Kolkata`, overridable per user                   |
| 2026-12-17 | Recipe library starts empty; seeding later via flexible pipeline         |
| 2026-12-17 | "Mark used" became `PATCH /groceries/:id/status` (used / discarded / undo) |
| 2026-12-17 | Plain JavaScript (ES modules), npm, Node 20+                              |
| 2026-12-17 | One `package.json`, `node_modules`, lock file and `.env` at the project root for both server and client. `server/` and `client/` hold only code. Vite config at root (`root: 'client'`); tests in root `tests/` (Vitest + Supertest) |
| 2026-12-17 | `bcryptjs` instead of `bcrypt` (no native build; npm script policy blocked bcrypt's install) |
| 2026-12-17 | `POST /auth/logout` does not require a valid login, so an expired cookie can still be cleared |
| 2026-12-17 | Tests use `mongodb-memory-server` (no Atlas needed to run `npm test`) |
| 2026-12-17 | `expiryDate` stored as UTC midnight of the calendar date; "today" computed in the user's timezone (DATABASE.md §3.3 updated) |
| 2026-12-17 | Groceries list accepts `status=inactive` (used + discarded) for the Used/Discarded tab (API.md §5 updated) |
| 2026-12-17 | Reminder sync replaces yesterday's unread reminders with today's and drops ones for used/deleted/changed items, so the bell shows one current reminder per item; read ones kept 30 days (API.md §6 updated) |
| 2026-12-17 | Login pop-up checks once per user per day (`localStorage`), even if nothing was expiring at that moment |
| 2026-12-18 | Website runs on port **5180** (`strictPort`) so it doesn't clash with another local project on 5173 |
| 2026-12-18 | **No emails.** Resend removed. Forgot password = email + new password on the page (user's choice over recovery code / security question); logs out all devices; unknown email → 404 *(superseded below)* |
| 2026-12-18 | **Forgot password secured with a security question** ("What was the name of your first school?", user's choice). Answer normalised + bcrypt-hashed; same 401 for wrong answer / unknown email / no answer; 5 wrong answers → 15-min lock per account |
| 2026-12-18 | FreshBite uses its **own `freshbite` database** (it had been writing into `test`, shared with another app's `users`/`notifications`) |
| 2026-12-18 | Recipe model: **`gemini-3.5-flash-lite`** (default in code). `gemini-2.5-flash` returns 404 "no longer available to new users" |
| 2026-12-18 | Phase 5 generates from the pantry alone; RAG context + search fallback come with hybrid search in Phase 6 *(done)* |
| 2026-12-18 | **v1 is complete** without recipe seeding (Phase 7) or extra polish (Phase 8); both stay possible later |
| 2026-12-18 | Search indexes are managed in code (`searchIndexes.js` + `npm run search:setup`), not by hand in the Atlas UI |
| 2026-12-18 | Tests never use the real Gemini key (`GEMINI_API_KEY` ignored when `NODE_ENV=test`); Atlas Search stages are faked in tests |

## 4. Open Questions / Pending Decisions

- [x] Exact free Gemini Flash-Lite model name → `gemini-3.5-flash-lite` (tested 2026-12-18)
- [ ] Which recipe dataset to seed (later)
- [ ] Deployment platform (later)
- [ ] Write the full PRD document? (optional)
- [ ] Update FEATURES.md endpoint names to match API.md

## 5. Known Issues / Blockers

- Root `npm install` reports **10 audit vulnerabilities** (3 moderate, 1 high, 6 critical), not yet reviewed. Run `npm audit`.
- npm's allow-scripts policy skipped install scripts for `@google/genai`, `protobufjs`, `esbuild`, `mongodb-memory-server`. Tests and build work; revisit if one misbehaves.
- Client JS bundle is **670 kB** (193 kB gzipped), up from 341 kB in Phase 1, 588 kB in Phase 2, 619 kB in Phase 3, 638 kB in Phase 4, 661 kB in Phase 5; Vite warns above 500 kB. Not investigated yet (check lucide-react imports / code-split routes).
- Password reset relies on a security question: much safer than email-only (fixed 2026-12-18), but answers can be guessed by people who know the user. Consider an emailed link or 2FA before a public launch.
- Old FreshBite test data is still in the shared `test` database (`groceryitems`, `recipes`, `passwordresets`, and FreshBite documents in `users`/`notifications`); clean up carefully, as `users`/`notifications` belong to another app too.

## 6. Session Log

| Date       | What was done                                                            |
|------------|--------------------------------------------------------------------------|
| 2026-12-17 | Defined problem & features; designed architecture, database and API; created status tracker |
| 2026-12-17 | Phase 1 setup: server + client scaffolded, dependencies installed, client build OK |
| 2026-12-17 | Merged server + client packages, scripts and `.env` into the project root; tests kept in root `tests/` (3/3 pass), build OK |
| 2026-12-17 | Phase 2 authentication: users + auth modules, 5 auth pages, tests 27/27 pass, build OK |
| 2026-12-17 | Phase 3 pantry: pantry module, Groceries page + Add/Edit form, tests 59/59 pass, build OK |
| 2026-12-17 | Phase 4 reminders: expiry module, dashboard counts, bell, login pop-up, tests 80/80 pass, build OK |
| 2026-12-18 | Atlas connection verified; website moved to port 5180; Resend removed, forgot password now sets the password directly; tests 82/82 pass, build OK |
| 2026-12-18 | Phase 5 AI recipes: Gemini client, recipes module, Recipes page + "Get recipes" buttons, tests 100/100 pass, build OK |
| 2026-12-18 | Fixed GEMINI_MODEL in .env; moved to own `freshbite` database; security question for password reset, tests 108/108 pass, build OK |
| 2026-12-18 | Phase 6 hybrid search: embeddings, Atlas indexes READY, `/recipes/search`, RAG + fallback, search UI, tests 127/127 pass, build OK |
| 2026-12-18 | **Project marked complete (v1.0).** |
