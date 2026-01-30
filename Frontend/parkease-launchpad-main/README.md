# ParkEase Frontend

React + Vite + TypeScript UI for ParkEase.

## Run locally
```bash
cd Frontend/parkease-launchpad-main
npm install
npm run dev
```
App runs on http://localhost:8080

## API Base URL
If backend is not at the default URL, add an `.env`:
```
VITE_API_BASE_URL=http://localhost:5000/api
```

## Features
- Admin dashboard with analytics and CSV export
- Slot management: add, delete, change status (maintenance shown in yellow)
- User booking flow with JWT-based auth

## Tech
- Vite, React, TypeScript, Tailwind, shadcn/ui
