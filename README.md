# NexStep — career and education guidance for Pakistani students

Final Year Project. One repository, three apps that share one backend and one PostgreSQL database.

```
Nexstep-FYP/
├── backend/      API server — Express + TypeScript + PostgreSQL (port 3001)
├── frontend/     Website — React + Vite (port 5173)
├── mobile/       Android / iOS app — React Native + Expo
├── RUN_WEBSITE.bat   start the backend and the website
├── RUN_BACKEND.bat   start only the backend
├── RUN_MOBILE.bat    start the mobile app for Expo Go
├── BUILD_APK.bat     build an installable Android APK
└── INSTALL_APK.bat   install that APK on a phone over USB
```

## Who works where

| Folder | Owner | What is inside |
|---|---|---|
| `backend/` | Muhammad Abdur Rehman | `server.ts` (entry point), `src/routes` (API), `src/services`, `src/data`, `db/` (migrations, seeds), `scripts/` (data tools and tests), `ml/` (Python ranking code) |
| `frontend/` | Areej Fatima | `src/components/tabs` (one file per page), `src/components` (shared parts), `src/config`, `src/services`, `src/utils` |
| `mobile/` | Faria Ahmed | `src/screens` (one file per screen), `src/components`, `src/api` (calls to the backend), `src/config`, `android/` |

## First-time setup

1. Install Node.js 20+ and PostgreSQL.
2. Install packages in each app: run `npm install` inside `backend`, `frontend` and `mobile`.
3. Settings files (never committed):
   - `backend/.env` — copy `backend/.env.example`, fill in the database and keys
     (teammates using the shared database: see `TEAM_DB_ACCESS.md`, kept outside the repo).
   - `frontend/.env` — copy `frontend/.env.example`.
   - `mobile/.env` — copy `mobile/.env.example` (`RUN_MOBILE.bat` also writes it).
4. Double-click `RUN_WEBSITE.bat`. The website opens at http://localhost:5173.

The backend writes the port it is using to `.nexstep-port` in this folder; the website and the
APK scripts read it from there, so they find the backend even if port 3001 is busy.
