# Deploying NexStep to the cloud (Scope: Vercel + Render + Supabase)

When this is done, the website and the phone app work with the laptop **off**.

```
Browser ──► Vercel (website) ──/api──► Render (backend) ──► Supabase (PostgreSQL)
Phone app ───────────────────────────► Render ──────────┘
```

All three are on free plans. Free Render services sleep after 15 minutes with
no visitors; the first visit after that takes about 50 seconds to wake it.

## 1. Supabase: the database (you, about 5 minutes)

1. Sign up at https://supabase.com and create a project:
   - Name: `nexstep`
   - Region: **Southeast Asia (Singapore)**
   - Database password: choose a strong one and keep it safe.
2. When the project is ready, click **Connect** (top of the page) and copy the
   **Session pooler** connection string. It looks like:
   `postgresql://postgres.<ref>:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`
   Use the session pooler, not "Direct connection": Render cannot reach the
   direct address (it is IPv6-only).
3. Create the file `backend\.env.supabase` (git ignores it) with one line, with
   your real password in place of `[YOUR-PASSWORD]`:

   ```
   SUPABASE_DB_URL=postgresql://postgres.<ref>:<password>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
   ```

## 2. Copy the data (script, about a minute)

From the repo root:

```powershell
powershell -ExecutionPolicy Bypass -File deploy\migrate-to-supabase.ps1
```

It reads the local database (never changes it), copies everything into
Supabase, and compares the row count of every table on both sides. It refuses
to run if the Supabase database already has tables.

## 3. Render: the backend (you, about 10 minutes)

1. Sign up at https://render.com with GitHub.
2. **New → Blueprint**, pick the `Nexstep-FYP` repository. Render reads
   `render.yaml` and creates the `nexstep-api` service.
3. Render asks for the secret values. Fill them in:

   | Key | Value |
   |---|---|
   | `PG_PASSWORD` | your Supabase database password (host, user and database are already set) |
   | `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` | from `backend\.env` |
   | `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_API_VERSION` | from `backend\.env` |
   | `GOOGLE_TRANSLATE_API_KEY` | from `backend\.env` (leave empty if it is empty there) |

4. Click **Apply**. The first build takes a few minutes. Note the address, for
   example `https://nexstep-api.onrender.com`, and check
   `https://nexstep-api.onrender.com/api/health` shows `"status":"ok"` and
   `"database":{"status":"connected"}`.

## 4. Point the website and the app at Render

- `frontend/vercel.json`: change the `/api` rewrite destination to the Render
  address. Pushing to `main` redeploys the website.
- `mobile/eas.json` → `build.preview.env.EXPO_PUBLIC_API_URL`: the Render
  address. Then build a new APK:

  ```powershell
  cd mobile
  npx eas-cli build -p android --profile preview
  ```

## Your data after the move

The live data lives in **Supabase**. New sign-ups, profiles and saves go there,
not into the PostgreSQL on this laptop, which stays as it was on the day of the
copy. To look at live data:

- Supabase dashboard → **Table Editor** (or **SQL Editor**), or
- pgAdmin / any PostgreSQL client with the Session pooler details.

## Going back to the laptop

`GO_LIVE.bat` still works, but it serves the **local** database. Change the
`/api` rewrite in `frontend/vercel.json` back to the ngrok domain first, and
remember the local data is older than Supabase's.
