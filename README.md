# FreshBite AI – Smart Kitchen & Food Waste Reducer

FreshBite AI is a web app that helps people **track their groceries, catch food before it expires, and cook with what they already have**.

**The problem:** people often forget which groceries they bought, lose track of expiry dates, throw away food that could have been used, and struggle to decide what to cook with what's in the kitchen.

**The solution:** FreshBite AI keeps a personal pantry for every user, highlights items that are expiring soon, reminds you about them, and uses AI (Google Gemini) to suggest recipes built from your own groceries, using the items closest to expiry first.

**Status:** v1.0 complete · 127 automated tests passing · source on GitHub: [Rupalikur1802/FreshBite_AI](https://github.com/Rupalikur1802/FreshBite_AI)

---

## Table of contents
1. [Features](#features)
2. [Technologies used](#technologies-used)
3. [Application architecture](#application-architecture)
4. [Setup and installation](#setup-and-installation)
5. [Running the application](#running-the-application)
6. [Testing](#testing)
7. [Screenshots](#screenshots)
8. [AI development experience: using Code0](#ai-development-experience-using-code0)
9. [Project documentation](#project-documentation)

---

## Features

### 1. Accounts & security
- Register, log in, log out, and **log out from all devices**.
- Login session stored in a secure **httpOnly cookie** (JWT); passwords hashed with **bcrypt**.
- **Forgot password without emails:** answer your security question (*"What was the name of your first school?"*) to set a new password. Wrong answers and unknown emails get the same message, and **5 wrong answers lock the reset for 15 minutes**.
- Settings: change name, timezone, password and security answer.
- **Every user only ever sees their own data.**

### 2. Grocery tracking (pantry)
- Add items with **name, quantity, unit, category, expiry date** and notes; edit, delete, **mark as used or discarded**, and restore.
- Colour-coded expiry badges: 🟢 **Fresh**, 🟠 **Expiring soon** (0–3 days), 🔴 **Expired**, worked out in each user's own timezone.
- Tabs (All / Expiring soon / Expired / Used-Discarded), search (singular/plural aware), category filter, sorting and pagination.

### 3. Expiry tracking & reminders
- Dashboard with counts (Total, Fresh, Expiring soon, Expired) and a **"Use these first"** list.
- **Bell icon** with reminders like *"Milk expires tomorrow"*, unread badge and *mark all as read*.
- **Once-a-day pop-up** after login listing expiring and expired items.
- Reminders clean themselves up when an item is used, deleted or its date changes.

### 4. AI recipe suggestions (Gemini)
- One click: Gemini suggests 1–5 recipes **from your own groceries**, prioritising items about to expire.
- Each recipe shows the name, description, time, servings, ingredients from your pantry (expiring ones highlighted), extra ingredients to buy, and **step-by-step instructions**.
- Options: Vegetarian / Vegan / Jain / Gluten-free, maximum cooking time, number of recipes.
- Save favourites, recipe history, delete.

### 5. Smart recipe search (RAG)
- **Hybrid search:** keyword search (**BM25**, MongoDB Atlas Search) plus meaning search (**cosine similarity**, Atlas Vector Search on Gemini embeddings), merged with **Reciprocal Rank Fusion**.
- Search modes: Hybrid / Keywords / Meaning, with diet filters.
- **RAG:** similar saved recipes are given to the AI as inspiration for new suggestions.
- **Fallback:** if the AI is unavailable, matching recipes you already have are shown instead of an error.

---

## Technologies used

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS 4, React Router 7, Axios, lucide-react, react-hot-toast |
| Backend | Node.js 20+, Express 5 (modular monolith), Zod validation, Helmet, CORS, express-rate-limit |
| Database | MongoDB Atlas with Mongoose 8, **Atlas Search** (BM25) and **Atlas Vector Search** |
| AI | Google Gemini via `@google/genai`: `gemini-3.5-flash-lite` (recipes, JSON output), `gemini-embedding-001` (1536-dim embeddings) |
| Auth | JWT in httpOnly cookie, bcryptjs, token versioning for "log out everywhere" |
| Testing | Vitest, Supertest, mongodb-memory-server (in-memory MongoDB; AI and Atlas Search are mocked) |
| Dev tooling | nodemon, concurrently, **Code0 VS Code extension** (AI-assisted planning and development) |

---

## Application architecture

FreshBite AI is a **MERN modular monolith**: one Express server split into feature modules, and one React single-page app.

```
┌──────────────────────────┐   HTTPS (httpOnly cookie)   ┌────────────────────────────────────────┐
│  React + Tailwind (SPA)  │ ──────────────────────────▶ │        Express modular monolith        │
│  pages · components      │ ◀────────────────────────── │  shared: config, db, auth middleware,  │
│  AuthContext · bell UI   │            JSON             │  validation, errors, rate limits       │
└──────────────────────────┘                             │  modules: auth · users · pantry ·      │
                                                         │           expiry · recipes             │
                                                         └───────────────┬──────────────┬─────────┘
                                         ┌───────────────────────────────▼──┐   ┌───────▼────────┐
                                         │          MongoDB Atlas           │   │   Gemini API   │
                                         │ users · groceryitems ·           │   │ recipes (JSON) │
                                         │ notifications · recipes          │   │ + embeddings   │
                                         │ Atlas Search (BM25) +            │   └────────────────┘
                                         │ Vector Search (cosine)           │
                                         └──────────────────────────────────┘
```

**Key design points**
- **Modules** (`server/src/modules/`): `auth`, `users`, `pantry`, `expiry`, `recipes`. Each has routes → controller → service → repository → model; modules talk to each other only through services.
- **Per-user data isolation:** the user id always comes from the verified token, and every database query and search is filtered by it.
- **Recipe flow:** pantry items (expiring first) → hybrid search for similar recipes (RAG) → Gemini with a strict JSON schema → validation → link ingredients to pantry items → embed and save.

```
FreshBite AI/
├── client/          React app (pages, components, context, hooks, api)
├── server/
│   ├── src/         Express app: shared/ + modules/
│   └── scripts/     search index setup, embedding backfill
├── tests/           Vitest + Supertest tests
├── docs/            Features, architecture, database, API, project status
├── screenshots/     App screenshots
└── package.json     One package for server + client
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATABASE.md](docs/DATABASE.md), [docs/API.md](docs/API.md).

---

## Setup and installation

### Prerequisites
- Node.js 20 or later, and npm
- A MongoDB Atlas account (free M0 cluster is enough)
- A Google AI Studio API key for Gemini (free tier works)

### Installation
1. **Clone the repository**
   ```bash
   git clone https://github.com/Rupalikur1802/FreshBite_AI.git
   cd FreshBite_AI
   ```
2. **Install dependencies** (one install for server and client)
   ```bash
   npm install
   ```
3. **Create your `.env`** from the example
   ```bash
   cp .env.example .env
   ```
4. **Fill in `.env`:**
   | Variable | Value |
   |---|---|
   | `MONGO_URI` | Atlas connection string **including the database name**, e.g. `…mongodb.net/freshbite?retryWrites=true&w=majority` |
   | `JWT_SECRET` | a long random string (at least 32 characters) |
   | `GEMINI_API_KEY` | your Google AI Studio key |
   | `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
   | `CLIENT_URL` | `http://localhost:5180` |
5. **Create the search indexes** (once per database)
   ```bash
   npm run search:setup
   ```
   This creates the Atlas Search and Vector Search indexes and waits until both are ready.

---

## Running the application

```bash
npm run dev
```
- Website: **http://localhost:5180**
- API: http://localhost:5000 (health check: http://localhost:5000/api/health)

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs all 127 tests |
| `npm run build` | Production build of the website (`client/dist`) |
| `npm start` | Starts the API without auto-reload |
| `npm run search:setup` | Creates/updates the Atlas search indexes |
| `npm run embed:missing` | Adds embeddings to recipes that don't have one yet |

> The server checks your `.env` at startup and stops with a clear list of anything missing.

**Quick tour:** register → add a few groceries (one expiring tomorrow, one expired) → see the dashboard, bell and badges → **Recipes → Get recipes** → try searching recipes by keyword and by meaning.

---

## Testing

**127 automated tests, all passing** (`npm test`). They run against an in-memory MongoDB, and **never call the real Gemini API** (the AI and Atlas Search are mocked), so they cost nothing and work offline.

| Test file | Tests | Covers |
|---|---|---|
| `tests/health.test.js` | 3 | health check, 404 and error format |
| `tests/auth.test.js` | 30 | signup, login, logout-all, security question, reset lockout, change password |
| `tests/users.test.js` | 4 | profile updates |
| `tests/pantry.test.js` | 32 | grocery CRUD, expiry status, timezones, filters, **data isolation** |
| `tests/expiry.test.js` | 21 | dashboard summary, reminders, clean-up, **data isolation** |
| `tests/recipes.test.js` | 18 | AI suggestions, validation, history, **data isolation** |
| `tests/search.test.js` | 19 | RRF ranking, search filters, RAG, fallback, embeddings |

---

## Screenshots

| Register | Login |
|---|---|
| ![Register](screenshots/register.png) | ![Login](screenshots/login.png) |

| Dashboard | My Groceries |
|---|---|
| ![Dashboard](screenshots/dashboard.png) | ![Groceries](screenshots/groceries.png) |

| Add item | Reminders |
|---|---|
| ![Add item](screenshots/add-item.png) | ![Reminders](screenshots/reminders.png) |

| AI Recipes | Recipe search |
|---|---|
| ![AI Recipes](screenshots/recipes.png) | ![Recipe search](screenshots/search.png) |

| Settings | |
|---|---|
| ![Settings](screenshots/settings.png) | |

---

## AI development experience: using Code0

I built FreshBite AI with **Code0 (Code-Zero)**, an AI coding agent that runs inside VS Code (powered by Claude). I described what I wanted in plain language and made the decisions; Code0 helped design, plan, write, test and document the code.

### How I worked with Code0
1. **Design first.** Before any code, we wrote the design documents together: features, architecture, database design, API design and a project status tracker (all in [`docs/`](docs/)).
2. **Plan → approve → build.** For every phase, Code0 wrote a plan (what will change, which files, risks, how it will be verified) and **waited for me to approve it** in the Code0 panel. Small, clearly named changes were made directly.
3. **Questions for real decisions.** When something was my call (for example, how password reset should work without email), Code0 asked me with clear options instead of guessing.
4. **Tasks with evidence.** Each plan was split into tasks. Code0 marked each task done only with proof, such as *"`npm test`: 108/108 passed"*. It could only run the commands I approved in the plan.
5. **Honest reporting.** It told me what didn't work or was skipped (for example, the bundle-size warning and npm audit warnings) and kept them in [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md).

### Specific tasks where I used Code0

1. **Designing the system before coding.** Code0 turned my idea into a feature spec, a modular-monolith architecture, a MongoDB schema with per-user data isolation and search indexes, and a full REST API design. These documents then guided every build phase.

2. **Building authentication and later securing password reset.** Code0 planned and built signup, login, JWT cookies, logout-everywhere and tests (Phase 2). When I decided I didn't want emails, it **warned me that an email-only reset lets anyone take over an account**, asked me to choose an approach, and later built the security-question reset with a 15-minute lockout after 5 wrong answers.

3. **Debugging the AI recipe error.** When recipes failed with *"The AI could not create recipes"*, Code0 reproduced the exact Gemini call and found the real cause: the model in my `.env` (`gemini-2.5-flash`) was no longer available to new users. It confirmed that `gemini-3.5-flash-lite` worked, and then spotted that I had pasted the setting twice (`GEMINI_MODEL=GEMINI_MODEL=…`).

4. **Catching a shared-database problem.** Before building search, Code0 checked my Atlas setup and found FreshBite was writing into the default `test` database, **shared with another project's `users` and `notifications` collections**. It explained the risk, and I moved FreshBite to its own `freshbite` database.

5. **Building hybrid search with RAG (Phase 6).** Code0 implemented BM25 + vector search with Reciprocal Rank Fusion, a script that creates the Atlas indexes and waits until they're ready, embeddings for each recipe, RAG context for the AI, and a fallback when the AI is down. It also noticed that the tests could have used my real Gemini key and changed the setup so tests never spend quota.

### What I learned
- Planning and approving each phase kept the project organised and made every change easy to review.
- Code0 was most useful when it **checked things for real** (running the actual API call, inspecting the database) instead of assuming.
- I stayed in control of the decisions (stack, features, security trade-offs, what to skip), while Code0 handled the detailed implementation, tests and documentation.

---

## Project documentation

| Document | Contents |
|---|---|
| [docs/FEATURES.md](docs/FEATURES.md) | Feature specification |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Tech stack, modules, auth/session design, search and AI flow |
| [docs/DATABASE.md](docs/DATABASE.md) | Collections, indexes, data isolation, seeding design |
| [docs/API.md](docs/API.md) | REST API: endpoints, request/response formats, errors |
| [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) | Milestones, checklist, decisions log, known issues, session log |

**Possible future work:** seed a public recipe library, email or two-step login for password recovery, smaller website bundle, deployment.
