# NexStep in the cloud: Vercel + Supabase (laptop can be off)

```
Browser ──► nexstep-fyp.vercel.app (website) ──/api──► nexstep-api.vercel.app (backend) ──► Supabase (PostgreSQL)
Phone app ─────────────────────────────────────────►  nexstep-api.vercel.app ──────────┘
```

| Part | Where | Plan |
|---|---|---|
| Website | Vercel project `nexstep-fyp` (root `frontend`) | Hobby, free |
| Backend | Vercel project `nexstep-api` (root `backend`), function region Singapore (`sin1`) | Hobby, free |
| Database | Supabase project `nexstep`, Southeast Asia (Singapore) | Free |

The Scope names Render for the backend. Render now requires a credit card even
for free services, so the backend runs as a Vercel serverless function instead;
it needs no card and sits in the same region as the database.

## How the backend runs on Vercel

- `backend/api/index.js` loads the esbuild bundle (`dist/server.cjs`) and hands
  every request to the Express app. `backend/vercel.json` builds it, routes all
  paths to it, and pins it to Singapore.
- `server.ts` does not open a port when `VERCEL` is set.
- It connects through Supabase's **transaction pooler** (port 6543) with a pool
  of 3 per instance (`PG_POOL_MAX`), which suits serverless.
- `backend/.vercelignore` keeps `.env` files out of uploads.
- Background timers (deadline alerts) only run while an instance is warm.

## Settings (Vercel → nexstep-api → Settings → Environment Variables)

`NODE_ENV=production`, `PG_SSL=true`, `PG_POOL_MAX=3`, `TRUST_PROXY=1`,
`CORS_ORIGINS` / `PUBLIC_APP_URL` / `APP_URL` = `https://nexstep-fyp.vercel.app`,
`PG_HOST=aws-0-ap-southeast-1.pooler.supabase.com`, `PG_PORT=6543`,
`PG_USER=postgres.dbilmvienkcbeqvohjjz`, `PG_DATABASE=postgres`,
`GEMINI_MODEL`, `GEMINI_API_VERSION`, `CLERK_PUBLISHABLE_KEY`, and the secrets
`PG_PASSWORD`, `CLERK_SECRET_KEY`, `GEMINI_API_KEY`, `GOOGLE_TRANSLATE_API_KEY`
(stored as Sensitive).

## Deploying changes

- Website: push to `main` (Vercel builds `frontend`).
- Backend: from `backend\`, run `npx vercel deploy --prod`.
- Phone app: `cd mobile` then `npx eas-cli build -p android --profile preview`
  (`mobile/eas.json` already points at `https://nexstep-api.vercel.app`).

## Copying the database again

`deploy\migrate-to-supabase.ps1` copies the local database into an **empty**
Supabase database and compares every table's row count. It reads the Supabase
password from `backend\.env.supabase` (git ignores it).

## Your data

Live data is in **Supabase**, not the PostgreSQL on this laptop. View it in the
Supabase dashboard (Table Editor / SQL Editor) or connect pgAdmin with the
Session pooler details (host above, port 5432, user above, database `postgres`).

## Going back to the laptop

Point `/api` in `frontend/vercel.json` and `EXPO_PUBLIC_API_URL` in
`mobile/eas.json` back to the ngrok domain, then run `GO_LIVE.bat`. The local
data is older than Supabase's.
