# Modules

Each folder is one module of the modular monolith (see docs/ARCHITECTURE.md §3):

| Module    | Phase | Responsibility                                  |
|-----------|-------|-------------------------------------------------|
| `auth`    | 2     | signup, login, logout, password reset/change    |
| `users`   | 2     | profile (name, timezone)                        |
| `pantry`  | 3     | grocery item CRUD                               |
| `expiry`  | 4     | summary counts, notifications / reminders       |
| `recipes` | 5–6   | AI suggestions, hybrid search, saved recipes    |

**File layout per module:** `routes.js → controller.js → service.js → repository.js → model.js`, plus `validation.js` and `index.js`.

**Rules**
1. Export only the router and service functions from `index.js`.
2. Never import another module's `model` or `repository`. Call its **service**.
3. `userId` always comes from `req.user.id` (the verified token), never from the request.
4. Every repository query on user data includes `userId`.
