## FreshBite AI – Smart Kitchen & Food Waste Reducer

problem statement -
    people ofter forget which groceries they have purchased , forget food expiry dates , throw away food that could have been used , struggle to decide what to cook with avaliable 
Solution - 
    help users to track their groceries , identify ingredients , nearing expiry and discover recipes using ingredients they aleady have 

1. features - 
     Registration , Login, Add Grocery Items,  Expiry Tracking, AI Recipe Suggestions(Using RAG), 
2. architecture - 
    Tech Stack, System Overview, Backend Structure, Frontend Structure, Database Design(understanding), Authentication, API Routes(understanding).
3. Database design - 
    Database Overview, Collections, Entity Relationships, User Data Isolation, Indexing, Data Validation, Delete Rules, Seed Data, Database Optimization.
4. API design - 
    API Conventions, Response Format, Error Handling, Authentication, Auth Routes, User Routes, Grocery Routes, Expiry & Notifications, Recipe Routes, Health Check
5. Project setup ✅ - 
    server (Express, modular monolith) + client (React, Vite, Tailwind), env config, health check.

## Getting started
Prerequisites: Node.js 20+, a MongoDB Atlas cluster.
```
npm run install:all
copy server/.env.example → server/.env   (fill MONGO_URI, JWT_SECRET)
copy client/.env.example → client/.env
npm run dev        # server :5000, client :5173
npm test           # server tests
```