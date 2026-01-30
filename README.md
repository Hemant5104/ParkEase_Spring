# ParkEase Parking Management System

A full-stack parking management app with a Spring Boot (MongoDB) backend and a React + Vite + TypeScript frontend.

## Tech Stack
- Backend: Spring Boot 3.2, Java 17+, MongoDB, JWT
- Frontend: React, Vite, TypeScript, Tailwind, shadcn/ui

## Project Structure
```
Backend/
Frontend/
  parkease-launchpad-main/
```

## Prerequisites
- Java 17+
- Maven 3.6+
- Node.js 18+
- MongoDB running locally on port 27017

## Setup & Run
### Backend
1. Update configuration (if needed): `Backend/src/main/resources/application.properties`
2. Optional environment file: `Backend/.env` for secrets (JWT, etc.)
3. Start the backend:
   ```bash
   cd Backend
   mvn spring-boot:run
   ```
   Backend runs on http://localhost:5000

### Frontend
1. Install deps and run dev server:
   ```bash
   cd Frontend/parkease-launchpad-main
   npm install
   npm run dev
   ```
   Frontend runs on http://localhost:8080

### Frontend API Base URL
If the backend is not on the default URL, set `VITE_API_BASE_URL` in an `.env` file at `Frontend/parkease-launchpad-main/`:
```
VITE_API_BASE_URL=http://localhost:5000/api
```

## Features
- Admin dashboard with analytics (most used slot, busiest day, peak time, revenue)
- CSV export for bookings, revenue (monthly/daily), slot usage, hourly distribution, bookings by day
- Slot management: add, delete, change status (maintenance shows yellow and blocks booking)
- Booking management with JWT auth

## Useful Endpoints
- Auth: `/api/auth/login`, `/api/auth/register`
- Slots: `/api/slots`, `/api/admin/slots`, `/api/admin/slots/{id}/status`, `/api/admin/slots/{id}` (DELETE)
- Bookings: `/api/bookings`, `/api/bookings/my-bookings`

## Deployment Notes
- Do not commit secrets (`Backend/.env`).
- Ensure MongoDB connection settings match your environment.
