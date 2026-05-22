# Grading System

Web application for managing assignments, submissions, and grades. Students submit work, lecturers grade it, and admins manage users and subjects. Supports English, Russian, and Armenian.

**GitHub repository:** [https://github.com/sur417/graduating-system.git](https://github.com/sur417/graduating-system.git)

```bash
git clone https://github.com/sur417/graduating-system.git
cd graduating-system
```

---

## Stack

- **Backend:** FastAPI, SQLAlchemy, PostgreSQL, JWT auth
- **Frontend:** React, TypeScript, Vite, react-i18next
- **Domain:** [grading_system.am](https://grading_system.am)

---

## Quick start

1. **Backend:** See [RUN.md](RUN.md) — install dependencies, set `.env` (e.g. `DATABASE_URL`, `CORS_ORIGINS`), then run `uvicorn app.main:app --reload`.
2. **Frontend:** `cd frontend`, `npm install`, `npm run dev`. Open http://localhost:5173.
3. **Network & HTTPS:** See [docs/NETWORK_AND_HTTPS.md](docs/NETWORK_AND_HTTPS.md) for access from other devices and HTTPS (grading_system.am).

---

## Project structure

- `app/` — FastAPI backend (auth, student, lecturer, admin routers)
- `frontend/` — React + Vite frontend
- `docs/` — Documentation (network, HTTPS, etc.)
- `.env` — Backend config (do not commit secrets)
- `frontend/.env` — Frontend config (e.g. `VITE_API_URL` for production)
