<div align="center">

<img src="frontend/public/assets/nexstep_logo_1786045525796.png" alt="NexStep logo" width="110" />

# NexStep

**AI-powered career and education guidance for Pakistani students, from Class 8 to university.**

[![Website](https://img.shields.io/badge/Website-live-2ea44f?logo=vercel)](https://nexstep-fyp.vercel.app)
[![API](https://img.shields.io/badge/API-online-2ea44f?logo=vercel)](https://nexstep-api.vercel.app/api/health)
[![Android](https://img.shields.io/badge/Android-APK-3DDC84?logo=android&logoColor=white)](https://expo.dev/accounts/muhammadabdurrehman/projects/nexstep-ai/builds/3a771343-6be2-435f-95b8-fa187f885c3d)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo)
![Node](https://img.shields.io/badge/Node.js-Express%20%2B%20TypeScript-339933?logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)

[Live website](https://nexstep-fyp.vercel.app) · [Android app](https://expo.dev/accounts/muhammadabdurrehman/projects/nexstep-ai/builds/3a771343-6be2-435f-95b8-fa187f885c3d) · [API health](https://nexstep-api.vercel.app/api/health)

</div>

---

## About

Many students in Pakistan choose a stream after Matric or a degree after FSc with little information
about where it leads, what it takes to get in, or how to pay for it. **NexStep** brings that guidance
into one place: an interest quiz, personalised career matches, roadmaps, merit and eligibility
calculators, university and scholarship search, and a bilingual (English / Urdu) AI counsellor.

NexStep is our Final Year Project. It is one codebase with three parts (a website, an Android/iOS
app and a shared backend) that all use the same accounts and the same database.

## Features

| Area | What students can do |
|---|---|
| **Discover** | RIASEC interest quiz, AI career recommendations, career comparison, degree-to-career outcomes |
| **Plan** | Step-by-step career roadmaps, skill-gap analysis, progress tracker, calendar and deadline alerts |
| **Choose a path** | Class 8 and Matric stream guidance, FSc mapper, merit calculator, entry-test preparation, TEVTA and free IT courses, transnational degree pathways |
| **Apply** | Search 100+ universities and 60+ scholarships with eligibility matching, plus a job portal, courses and a résumé builder |
| **Get help** | Urdu/English AI chatbot, voice assistant, AI mock interviews with feedback, mentorship and a community forum |
| **Run the platform** | Mentor portal, admin panel and analytics dashboard with role-based access |

The website and app work in **English and Urdu**, with right-to-left layout and on-demand translation.

## Architecture

```
          ┌──────────────────────────┐
Browser ─►│ nexstep-fyp.vercel.app   │── /api ──┐
          │ React + Vite website     │          │
          └──────────────────────────┘          ▼
                                     ┌──────────────────────────┐      ┌──────────────────────┐
                                     │ nexstep-api.vercel.app   │─────►│ Supabase PostgreSQL  │
Phone app (Expo / React Native) ────►│ Express + TypeScript API │      │ (Singapore)          │
                                     └──────────┬───────────────┘      └──────────────────────┘
                                                │
                                   Clerk (sign-in) · Google Gemini (AI) · Google Translate
```

- **Authentication:** Clerk for both web and mobile. The API checks every session token on the server.
- **AI:** Google Gemini powers the counsellor, mock-interview feedback and career explanations.
- **Hosting:** the website and API run on Vercel (the API is a serverless function in Singapore, next
  to the database). The live system does not depend on any team member's computer.

## Tech stack

| Layer | Technologies |
|---|---|
| Website | React 19, Vite 6, Tailwind CSS 4, React Router 7, i18next, Clerk, Vitest |
| Mobile | React Native 0.88, Expo SDK 58, Clerk Expo, Expo Speech / Audio, EAS Build |
| Backend | Node.js, Express 4, TypeScript, `pg`, express-rate-limit, Clerk Express, Google GenAI |
| Database | PostgreSQL 17 (Supabase in production, local PostgreSQL in development) |
| Data / ML | Python ranking scripts (`backend/ml`), data ingestion and seeding scripts |
| DevOps | Vercel, Supabase, Expo Application Services (EAS), GitHub |

## Repository structure

```
Nexstep-FYP/
├── backend/            Express + TypeScript API
│   ├── server.ts         entry point (routes, auth, security, error handling)
│   ├── src/              routes, services and static data
│   ├── db/               migrations and seeds
│   ├── scripts/          data tools, checks and tests
│   ├── ml/               Python ranking code
│   └── api/index.js      Vercel serverless entry
├── frontend/           React + Vite website
│   └── src/              pages (components/tabs), shared components, services, i18n
├── mobile/             React Native + Expo app
│   └── src/              screens, components, API client, config
├── deploy/             deployment guides and scripts (cloud and laptop)
├── RUN_WEBSITE.bat     start backend + website locally
├── RUN_BACKEND.bat     start only the backend
├── RUN_MOBILE.bat      start the app for Expo Go
├── BUILD_APK.bat       build an Android APK with EAS
├── INSTALL_APK.bat     install the APK on a phone over USB
└── GO_LIVE.bat         serve the live site from a laptop (fallback setup)
```

## Getting started (local development)

### Prerequisites

- Node.js 20 or newer
- PostgreSQL 15 or newer
- (Mobile) the Expo Go app on your phone, or Android Studio with an emulator

### Setup

```bash
git clone https://github.com/itzabdurrehman01/Nexstep-FYP.git
cd Nexstep-FYP

cd backend  && npm install && cd ..
cd frontend && npm install && cd ..
cd mobile   && npm install && cd ..
```

Create the settings files from their examples. They are git-ignored and must never be committed.

| File | Copy from | Contains |
|---|---|---|
| `backend/.env` | `backend/.env.example` | Database connection, Clerk secret key, Gemini and Translate API keys |
| `frontend/.env` | `frontend/.env.example` | Clerk publishable key, API URL |
| `mobile/.env` | `mobile/.env.example` | Clerk publishable key, API URL (`RUN_MOBILE.bat` writes it for you) |

### Run

On Windows, double-click **`RUN_WEBSITE.bat`**. It starts the backend and opens the website at
<http://localhost:5173>. Or run each part by hand:

```bash
cd backend  && npm run dev      # API on http://localhost:3001
cd frontend && npm run dev      # website on http://localhost:5173
cd mobile   && npx expo start   # scan the QR code with Expo Go
```

The backend writes the port it is using to `.nexstep-port`, so the website and mobile scripts find it
even when port 3001 is busy.

### Tests

```bash
cd backend  && npm test         # guardrail checks (authorisation, data authenticity, scoring)
cd frontend && npm test         # account-rule tests and Vitest suite
```

## Deployment

| Part | Where | How to update |
|---|---|---|
| Website | Vercel project `nexstep-fyp` (root `frontend`) | Push to `main`; Vercel builds it automatically |
| API | Vercel project `nexstep-api` (root `backend`, region `sin1`) | `cd backend` then `npx vercel deploy --prod` |
| Database | Supabase (Singapore), transaction pooler | `deploy/migrate-to-supabase.ps1` copies a local database into an empty project |
| Android app | Expo EAS | `cd mobile` then `npx eas-cli build -p android --profile preview` |

The full guide is in [`deploy/DEPLOY_CLOUD.md`](deploy/DEPLOY_CLOUD.md). For the laptop-hosted fallback
setup, see [`deploy/DEPLOY_LAPTOP.md`](deploy/DEPLOY_LAPTOP.md).

## Security

- Every protected API route checks the user's Clerk session on the server, and roles (student,
  mentor, admin) are enforced by the backend, not only by the user interface.
- CORS only allows the NexStep website. Rate limits protect the AI, translation and error-reporting
  endpoints.
- In production, error messages are generic, so no internal details leak.
- The website sends security headers (`X-Frame-Options`, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`) and is served only over HTTPS.
- Secrets live only in git-ignored `.env` files and in Vercel's encrypted environment variables.

## Team

| Member | Role | Main area |
|---|---|---|
| **Muhammad Abdur Rehman** | Backend and deployment | `backend/`, database, AI integration, cloud setup |
| **Areej Fatima** | Web frontend | `frontend/`, website pages, UI/UX, localisation |
| **Faria Ahmed** | Mobile app | `mobile/`, React Native screens, Android build |

## Roadmap

- Custom domain and production sign-in setup
- Online payment gateway for premium plans
- Google Play Store and Apple App Store releases
- Scheduled background jobs for deadline reminders

---

<div align="center">

Built as a Final Year Project by the NexStep team.

</div>
