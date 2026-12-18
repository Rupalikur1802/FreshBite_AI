# FreshBite AI — Features Document

**Tagline:** A Smart Kitchen & Food Waste Reducer
**Stack:** MERN (MongoDB, Express.js, React, Node.js) + an AI model for recipe generation

---

## 1. Problem Statement

People often:
- forget which groceries they have bought
- forget food expiry dates
- throw away food that could have been used
- struggle to decide what to cook with what they have

## 2. Solution

FreshBite AI helps users **track groceries**, **see which ingredients are close to expiry**, and **find recipes that use ingredients they already have**, with priority on items that will expire soon.

---

## 3. Features

### 3.0 Authentication

#### 3.0.1 Registration
- Fields: **Name**, **Email**, **Password**, **Confirm Password**, **Security question** ("What was the name of your first school?")
- Validation:
  - All fields required
  - Valid email format
  - Email must be unique
  - Password at least 8 characters, with a letter and a number
  - Password and Confirm Password must match
- Passwords and the security answer are hashed with **bcrypt** before saving
- On success: redirect to Login (or log the user in automatically)

#### 3.0.2 Login
- Fields: **Email**, **Password**
- On success: issue a **JWT**, store it on the client, redirect to Dashboard
- On failure: show "Invalid email or password"

#### 3.0.3 Session & Protection
- Protected routes (Dashboard, Groceries, Recipes) need a valid JWT
- Backend `auth` middleware checks the token on every protected API
- **Logout** clears the token and redirects to Login
- Each user sees only their own data

#### 3.0.4 Forgot Password (no emails)
- Fields: **Email**, **answer to the security question**, **New password**, **Confirm**
- Answer is checked ignoring capital letters and extra spaces
- Wrong answer / unknown email give the same message; 5 wrong answers lock reset for 15 minutes
- On success: password changed, all devices logged out, redirect to Login
- Security answer can be set or changed in **Settings** (current password required)

---

### 3.1 Add Grocery Items

- Form fields:
  | Field        | Type     | Rules                                                  |
  |--------------|----------|--------------------------------------------------------|
  | Item Name    | Text     | Required                                               |
  | Quantity     | Number + unit (pcs, kg, g, L, ml) | Required, > 0                 |
  | Expiry Date  | Date     | Required                                               |
  | Category     | Dropdown | Vegetables, Fruits, Dairy, Meat & Seafood, Grains & Bakery, Beverages, Snacks, Spices & Condiments, Frozen, Other |
- Users can **edit** and **delete** items
- Users can mark an item as **Used** (removed from the active list)

---

### 3.2 Expiry Tracking

- **All Groceries view**: list or cards with name, quantity, category and expiry date
- **Status by days left:**
  | Status         | Condition                 | Highlight |
  |----------------|---------------------------|-----------|
  | Fresh          | More than 3 days left     | Green     |
  | Expiring Soon  | 0–3 days left             | Orange    |
  | Expired        | Expiry date has passed    | Red       |
- **Filters / tabs:** All, Expiring Soon, Expired; filter by Category
- **Sorting:** nearest expiry first (default)
- **In-app reminder alerts:**
  - Banner or notification panel on the Dashboard after login, e.g. "3 items expire within 3 days" or "2 items have expired"
  - Notification bell with a count badge
  - Alert links to the "Use these first" recipe suggestions

---

### 3.3 AI Recipe Suggestions

- Takes the user's **available (non-expired) groceries** automatically
- **Prioritizes ingredients close to expiry** (sent to the AI as "must use" items)
- Generates **3–5 recipe suggestions**, each with:
  - Recipe name
  - Short description
  - Ingredients used from the pantry
  - Extra ingredients needed (if any)
  - Cooking time
  - Step-by-step cooking instructions (expandable, "View Recipe")
- "Regenerate" button for new suggestions
- AI response requested as **structured JSON** so the frontend can render it reliably
- API key kept **only on the backend** (never exposed to the browser)

---

## 4. Pages

| Page            | Route            | Access    |
|-----------------|------------------|-----------|
| Register        | `/register`      | Public    |
| Login           | `/login`         | Public    |
| Dashboard       | `/dashboard`     | Protected |
| My Groceries    | `/groceries`     | Protected |
| Add/Edit Item   | `/groceries/new`, `/groceries/:id/edit` | Protected |
| AI Recipes      | `/recipes`       | Protected |

**Dashboard:** summary counts (Total, Expiring Soon, Expired), reminder alerts, quick "Add Item" and "Get Recipes" buttons.

---

## 5. Data Models (MongoDB)

**User**
```
name: String (required)
email: String (required, unique, lowercase)
password: String (required, hashed)
createdAt, updatedAt
```

**GroceryItem**
```
user: ObjectId -> User (required)
name: String (required)
quantity: Number (required)
unit: String (pcs | kg | g | L | ml)
category: String (enum, see 3.1)
expiryDate: Date (required)
status: String (active | used)   default: active
createdAt, updatedAt
```
> "Expiring Soon" and "Expired" are **computed** from `expiryDate`, not stored.

---

## 6. API Endpoints

**Auth**
| Method | Endpoint             | Description          |
|--------|----------------------|----------------------|
| POST   | `/api/auth/register` | Register new user    |
| POST   | `/api/auth/login`    | Login, returns JWT   |
| GET    | `/api/auth/me`       | Current user (protected) |

**Groceries** (all protected)
| Method | Endpoint                      | Description                     |
|--------|-------------------------------|---------------------------------|
| GET    | `/api/groceries`              | List items (`?status=expiring|expired&category=`) |
| POST   | `/api/groceries`              | Add item                        |
| PUT    | `/api/groceries/:id`          | Update item                     |
| DELETE | `/api/groceries/:id`          | Delete item                     |
| PATCH  | `/api/groceries/:id/used`     | Mark item as used               |
| GET    | `/api/groceries/alerts`       | Expiring-soon / expired counts and items |

**Recipes** (protected)
| Method | Endpoint                 | Description                              |
|--------|--------------------------|------------------------------------------|
| POST   | `/api/recipes/suggest`   | Generate AI recipes from user's pantry   |

---

## 7. Proposed Folder Structure

```
FreshBite AI/
├── client/                 # React (Vite)
│   └── src/
│       ├── api/            # axios instance + API calls
│       ├── components/
│       ├── context/        # AuthContext
│       ├── pages/
│       └── App.jsx
└── server/                 # Node + Express
    ├── config/             # db connection
    ├── controllers/
    ├── middleware/         # auth middleware
    ├── models/
    ├── routes/
    ├── .env                # MONGO_URI, JWT_SECRET, AI_API_KEY (not committed)
    └── server.js
```

---

## 8. Build Order

1. **Authentication**: Register, Login, JWT, protected routes
2. **Add Grocery Items**: CRUD
3. **Expiry Tracking**: status highlighting, filters, dashboard alerts
4. **AI Recipe Suggestions**

## 9. Future Enhancements (out of scope for v1)
- Receipt / barcode / photo scanning to add items
- Email or push notifications
- Waste and savings statistics
- Dietary preferences (veg, Jain, allergies)
- Shopping list and shared household pantry
