# Tarka HRMS Integration (consolidated)

This project contains ONE backend and ONE frontend. The manager enhancement is already in `client/`.

## Folder structure
- `backend/` — Express API
- `client/` — Next.js frontend with Employee and Manager routes

## Start backend (Terminal 1)
From this project root:
```bash
cd backend
npm install
npm run dev
```
The backend defaults to `http://localhost:5050` unless `PORT` is set in `backend/.env`.

## Start frontend (Terminal 2)
From this same project root:
```bash
cd client
npm install
npm run dev
```
Open the URL printed by Next.js (usually `http://localhost:3000`).

`client/.env.local` is configured to:
```env
NEXT_PUBLIC_API_URL=http://localhost:5050/api
```
If you change the backend port, update this URL and restart the frontend.

## Important
- Run only this `backend/` and this `client/`.
- Do not run another nested manager-enhancement backend or client.
- Keep `backend/.env` private; do not commit it to GitHub.
- Confirm the PostgreSQL settings in `backend/.env` match your local database.
