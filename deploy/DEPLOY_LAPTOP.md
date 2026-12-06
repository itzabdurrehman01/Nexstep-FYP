# Deploying NexStep: laptop backend + ngrok + Vercel (Option B)

The website is hosted on **Vercel**, as the Scope document says. The backend and
the PostgreSQL database keep running on this laptop, and a free **ngrok** static
domain makes the backend reachable from the internet. Cost: nothing.

```
Browser ──► Vercel (website)  ──/api──►  ngrok domain ──► laptop: backend :3001 ──► PostgreSQL
Phone app ───────────────────────────►  ngrok domain ──┘
```

The site works only while the laptop is on, plugged in and running the backend
and ngrok.

## One-time setup

### 1. ngrok (about 10 minutes)

1. Sign up at https://ngrok.com (free plan).
2. In the dashboard open **Domains** and claim your free static domain, for
   example `nexstep-fyp.ngrok-free.app`. It never changes, so the website and the
   APK keep working after restarts.
3. Download ngrok for Windows from https://ngrok.com/download, unzip it, and put
   `ngrok.exe` somewhere on your PATH.
4. Copy your authtoken from the dashboard and run once:

   ```powershell
   ngrok config add-authtoken <your-token>
   ```

### 2. Point the website at your domain

In `frontend/vercel.json`, replace `YOUR-NGROK-DOMAIN.ngrok-free.app` with your
domain. Commit and push.

### 3. Vercel (about 10 minutes)

1. Sign in at https://vercel.com with GitHub and choose **Add New → Project**.
2. Import the `Nexstep-FYP` repository.
3. Set **Root Directory** to `frontend`. Vercel detects Vite; keep the default
   build command (`npm run build`) and output folder (`dist`).
4. Add one environment variable: `VITE_CLERK_PUBLISHABLE_KEY` (the same value as in
   `frontend/.env`).
5. Click **Deploy**. Note your address, for example `https://nexstep-fyp.vercel.app`.

Every push to `main` redeploys the website automatically.

### 4. Laptop settings

- Windows Settings → System → Power → set **Sleep** to *Never* when plugged in.
- PostgreSQL must start with Windows (it does by default as a service).

## Every time you go live

Double-click **`GO_LIVE.bat`** in the repo root. It checks that PostgreSQL is
running, refuses to start if the **development** backend (`RUN_WEBSITE.bat` /
`RUN_BACKEND.bat`) is holding port 3001, keeps a live backend or tunnel that is
already running, and finishes by testing the public link. Or run it by hand:

```powershell
powershell -ExecutionPolicy Bypass -File deploy\start-laptop.ps1 -NgrokDomain nexstep-fyp.ngrok-free.app -SiteUrl https://nexstep-fyp.vercel.app
```

The script builds the backend and opens two windows: the backend in production
mode, and the ngrok tunnel. Keep both open. It sets these for that run only
(`backend/.env` is not changed):

| Variable | Value | Why |
|---|---|---|
| `NODE_ENV` | `production` | Strict CORS, safe error messages, HSTS, production rate limits |
| `PG_SSL` | `false` | The local database does not use SSL |
| `TRUST_PROXY` | `2` | Rate limits count each visitor, not the tunnel |
| `CORS_ORIGINS`, `PUBLIC_APP_URL`, `APP_URL` | your Vercel address | Allowed origin and links in emails |

## Check it works

1. `https://<your-ngrok-domain>/api/health` shows `"status":"ok"`.
2. Open the Vercel address, browse Universities and Scholarships.
3. Sign in with Google and open the dashboard.
4. Take the AI interest quiz once. It takes about 25 seconds; make sure it does not
   time out through Vercel.
5. Sign in to the admin portal (`/#/admin`) and check the System health card.

If Google sign-in fails on the Vercel address, open the Clerk dashboard and add
the Vercel address under the development instance's allowed origins / domains.

## Phone app (APK with Expo EAS)

The cloud build does not see `mobile/.env`, so give it the two public values. In
`mobile/eas.json`, under `build → preview → env`, add:

```json
"EXPO_PUBLIC_API_URL": "https://<your-ngrok-domain>",
"EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY": "<same value as in mobile/.env>"
```

Then:

```powershell
cd mobile
npx eas-cli login
npx eas-cli build -p android --profile preview
```

EAS gives you a link to download the APK. It is signed with an EAS-managed key,
not `debug.keystore`.

## Demo-day checklist

- [ ] Laptop plugged in, sleep off, internet connected
- [ ] PostgreSQL running
- [ ] `deploy\start-laptop.ps1` running (backend window and ngrok window open)
- [ ] `/api/health` on the ngrok domain says ok
- [ ] Website loads and Google sign-in works
- [ ] One AI chat message answers (Gemini key working)

If either window closes, the website loads but shows no data, and the phone app
cannot sign in. Deadline alerts and emails run only while the backend is up.

## Moving off the laptop later

Nothing in the code is tied to the laptop. To move to always-on hosting, put the
database on Supabase (as in the Scope), run the backend on a host such as Render
with the same environment variables (`PG_SSL=true` for Supabase), and change the
domain in `frontend/vercel.json` and `EXPO_PUBLIC_API_URL`.
