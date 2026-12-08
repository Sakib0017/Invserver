# ICT Inventory API (server)

Standalone Express + MongoDB API for the ICT Asset Inventory & Service Desk.
This folder is **its own Vercel project** (Git repo `Sakib0017/Invserver`). The
React client lives in `../invclient` and is deployed separately.

See `../VERCEL_DEPLOY.md` for the complete two-project deployment walkthrough.

## Local development

```bash
npm install
cp .env.example .env        # Windows: Copy-Item .env.example .env
npm run seed                # optional: reset and load demo data
npm run dev                 # http://localhost:5000/api
```

`npm run seed` needs `MONGODB_ATLAS_URL`. The API itself also loads a `.env`
from the repository root as a fallback.

## Files Vercel uses

```text
Invserver/
├── api/
│   ├── index.js          # serverless function for /api
│   └── [...path].js      # serverless function for /api/*
├── public/
│   └── index.html        # landing page served at /
├── src/                  # Express app, models, routes...
├── server.js             # exports the Express app (zero-config entry)
├── vercel.json
└── package.json
```

The `public/` folder is required. Without it Vercel fails with:

```text
Error: No Output Directory named "public" found after the Build completed.
```

`public/index.html` is a small landing page; the real API lives under `/api`.

## Deploy to Vercel

### Dashboard

1. Push this folder to its GitHub repository.
2. In Vercel choose **Add New → Project** and import `Sakib0017/Invserver`.
3. **Root Directory:** leave **empty** — the repository root is this folder.
4. Framework preset: **Other**.
5. Build Command: **leave empty**.
6. Output Directory: **leave empty** (or `public`; `vercel.json` sets it).
7. Install Command: default (`npm install`).
8. Add environment variables:

   | Name | Required | Value |
   | --- | --- | --- |
   | `MONGODB_ATLAS_URL` | Yes | Atlas connection string |
   | `JWT_SECRET` | Yes | A long random secret |
   | `JWT_EXPIRES_IN` | No | `7d` |
   | `SEED_KEY` | Yes for seeding | A private seeding key |
   | `CLIENT_URL` | No | `https://your-client.vercel.app` |

   Also allow Vercel in MongoDB Atlas → **Network Access**
   (`0.0.0.0/0` for a demo).

9. Deploy, then open `https://your-api.vercel.app/api/health`.

The health check reports which configuration is present:

```json
{
  "ok": true,
  "database": "configured",
  "jwtSecret": "configured",
  "seeding": "enabled"
}
```

In production, missing `JWT_SECRET` makes sign-in return **503** with a clear
message, and missing `SEED_KEY` disables `/api/seed` (**403**). This prevents
the demo secrets from being used on a public deployment.

### CLI

```bash
cd Invserver
vercel login
vercel --prod
```

Run the command inside `Invserver/`.

### Seed the database

```bash
curl -X POST https://your-api.vercel.app/api/seed \
  -H "x-seed-key: YOUR_SEED_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"reset\":true}"
```

Demo logins created by the seed:

- Admin — `admin@ictinv.com` / `Admin@123`
- Technician — `tech@ictinv.com` / `Tech@123`
- Employee — `employee@ictinv.com` / `Emp@123`

Then set the client project's `VITE_API_URL` to
`https://your-api.vercel.app/api` and redeploy the client.

## Troubleshooting

### `No Output Directory named "public" found`
The `public/` folder must exist and be uploaded. This repo contains
`public/index.html`, so also make sure `.vercelignore` does not exclude
`public/`.

Check the **Root Directory** setting. If this folder is already its own Git
repository, the Root Directory must stay **empty**. If you deploy the parent
workspace by mistake, Vercel looks for the client's output and this error
appears.

### Deployment shows `404: NOT_FOUND`
- If `/` is 404: `public/` was not uploaded or the output directory is wrong.
- If `/api/health` is 404: the root directory is wrong, or the `api/` folder was
  excluded. Functions must be at `<root>/api/index.js` and
  `<root>/api/[...path].js`.
- If Vercel reports **The specified Root Directory "server" does not exist**,
  the repository is already this folder. Clear the Root Directory field.

### `FUNCTION_INVOCATION_FAILED` or 500 responses
1. Open the deployment logs in Vercel.
2. Check `MONGODB_ATLAS_URL` and `JWT_SECRET` under
   **Settings → Environment Variables** for Production.
3. In MongoDB Atlas, allow Vercel's connections under **Network Access**.
4. `/api/health` works without the database, so use it to confirm the function
   itself is running.

### `Cannot find module '../src/app'`
The uploaded root is wrong. `api/index.js` and `api/[...path].js` must keep
their relative location: `<root>/api/` next to `<root>/src/`.

### `EADDRINUSE` (local only)
Vercel does not run `app.listen`. Locally, stop the old process or change
`PORT` in `.env`.
