## FreshBite AI – Smart Kitchen & Food Waste Reducer

problem statement -
    people ofter forget which groceries they have purchased , forget food expiry dates , throw away food that could have been used , struggle to decide what to cook with avaliable 
Solution - 
    help users to track their groceries , identify ingredients , nearing expiry and discover recipes using ingredients they aleady have 
##  DOCS
1. features - 
     Registration , Login, Add Grocery Items,  Expiry Tracking, AI Recipe Suggestions(Using RAG), 
2. architecture - 
    Tech Stack, System Overview, Backend Structure, Frontend Structure, Database Design(understanding), Authentication, API Routes(understanding).
3. Database design - 
    Database Overview, Collections, Entity Relationships, User Data Isolation, Indexing, Data Validation, Delete Rules, Seed Data, Database Optimization.
4. API design - 
    API Conventions, Response Format, Error Handling, Authentication, Auth Routes, User Routes, Grocery Routes, Expiry & Notifications, Recipe Routes, Health Check
5. Project status - 
    Milestones, Detailed Checklist, Key Decisions Log, Open Questions, Known Issues, Session Log.

##  Setup and installation instructions

### Prerequisites
Make sure you have the following installed:
- Node.js 20 or later
- npm
- MongoDB Atlas account
### Installation
1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd FreshBite-AI
   ```
2. Install all dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the root directory by copying `.env.example`:
   ```bash
   cp .env.example .env
   ```
4. Update the environment variables in `.env`, especially:
   - `MONGO_URI` – Your MongoDB Atlas connection string.
   - `JWT_SECRET` – A secret key used for authentication.
   Add the remaining values as required by the application.

Running the Application

Start both the frontend and backend in development mode:
```bash
npm run dev
```
- Frontend: `http://localhost:5180`
- Backend: `http://localhost:5000`
- Health Check: `http://localhost:5000/api/health`
 Running Tests
```bash
npm test
```
Creating a Production Build
```bash
npm run build
```
The production frontend build is generated in `client/dist`.

**Note:** The application checks the required environment variables when the server starts. Make sure your `.env` file is configured before running it. The database status will show as disconnected until a valid MongoDB connection is configured.

## Progress
- ✅ Project setup
- ✅ Authentication: register, login, logout (all devices), forgot password secured by a security question (no emails sent), change password, profile settings.
- ✅ Pantry: add, edit, mark used/discarded, restore and delete groceries; fresh / expiring soon / expired badges; search, filters and sorting.
- ✅ Expiry reminders: dashboard counts and "use these first" list, bell icon with reminders, once-a-day pop-up for expiring/expired items.
- ✅ AI recipes (Gemini): recipes from your own groceries, expiring items used first; diet and time options; save favourites, history.
- ✅ Recipe search: keywords + meaning (Atlas Search BM25 + Vector Search, merged with RRF). One-time setup: `npm run search:setup`.

**Status: v1.0 complete** (127 tests passing). Details in `docs/PROJECT_STATUS.md`.

## Screenshots
Images live in the [`screenshots/`](screenshots/) folder.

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