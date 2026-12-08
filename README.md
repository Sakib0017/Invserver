# ICT Inventory API (server)

Standalone Express + MongoDB API for the ICT Asset Inventory & Service Desk.
This folder is **its own Vercel project**. The React client lives one level up in
`../client` and is deployed separately.

## Local development

```bash
npm install
cp .env.example .env        # Windows: Copy-Item .env.example .env
npm run seed                # optional: reset and load demo data
npm run dev                 # http://localhost:5000/api
```

Or, if the original monorepo layout is still present, run it from the repository
root with `npm run dev:server` / `npm run seed`.

## Files Vercel uses

```text
server/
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

The `public/` folder is **required**. Without it Vercel fails with:

```text
Error: No Output Directory named "public" found after the Build completed.
```

`public/index.html` is a small landing page; the real API lives under `/api`.

## Deploy to Vercel (API project)

### Dashboard

1. Push the repository to GitHub/GitLab/Bitbucket.
2. In Vercel choose **Add New → Project** and import the repository.
3. **Root Directory**:
   - If the Vercel project is connected to the **repository root** (monorepo): `server`.
   - If this `server/` folder is its **own Git repository** (e.g. `Invserver`): leave Root Directory **empty**.
4. Framework preset: **Other**.
5. Build Command: **leave empty**.
6. Output Directory: **leave empty** (or `public`; `vercel.json` also sets it).
7. Install Command: default (`npm install`).
8. Add environment variables:

   | Name | Value |
   | --- | --- |
   | `MONGODB_ATLAS_URL` | Your Atlas connection string |
   | `JWT_SECRET` | A long random secret |
   | `JWT_EXPIRES_IN` | `7d` (optional) |
   | `SEED_KEY` | A private seeding key (recommended) |
   | `NODE_ENV` | `production` |
   | `CLIENT_URL` | `https://your-client-project.vercel.app` (optional) |

9. Deploy. The deployment URL should show the API landing page.
10. Verify: `https://your-api.vercel.app/api/health`.

### CLI (recommended if you deploy only the server)

```bash
cd server
vercel
vercel --prod
```

Run the command **inside `server/`**, not in the repository root.

### Seed the database

```bash
curl -X POST https://your-api.vercel.app/api/seed \
  -H "x-seed-key: YOUR_SEED_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"reset\":true}"
```

Then set the client project's `VITE_API_URL` to
`https://your-api.vercel.app/api` and redeploy the client.

## Troubleshooting

### `No Output Directory named "public" found`
The `server/public/` folder must exist in the uploaded project. This repo
contains `server/public/index.html`, so also make sure your `.vercelignore`
does **not** exclude `public/`.

Also confirm the **Root Directory** setting. If this folder is already its own
Git repository (`Invserver`), the Root Directory must stay **empty**. If you are
deploying the original monorepo, set it to `server`. If you deploy the repository
root by mistake, Vercel looks for the client's output and this error appears.

### Deployment shows `404: NOT_FOUND`
- If `/` is 404: the `public/` folder was not uploaded or the output directory
  is wrong.
- If `/api/health` is 404: the project is not using the right root directory, or
  the `api/` folder was excluded. Functions must be at
  `<root>/api/index.js` and `<root>/api/[...path].js`.
- If Vercel reports **The specified Root Directory "server" does not exist**, the
  repository is already the `server` folder (its own repo). Clear the Root
  Directory field in Vercel so it is empty.

### `FUNCTION_INVOCATION_FAILED` or 500 responses
1. Open the deployment logs in Vercel.
2. Check that `MONGODB_ATLAS_URL` and `JWT_SECRET` exist under
   **Settings → Environment Variables** for Production (and Preview).
3. In MongoDB Atlas, allow Vercel's connections under **Network Access**
   (`0.0.0.0/0` for a demo).
4. `/api/health` works without the database, so use it to confirm the function
   itself is running. It reports `database: "configured" | "missing"`.

### `Cannot find module '../src/app'`
The uploaded root is wrong. `api/index.js` and `api/[...path].js` must keep
their relative location: `<root>/api/` next to `<root>/src/`.

### `EADDRINUSE` (local only)
Vercel does not run `app.listen`. Locally, stop the old process or change
`PORT` in `server/.env`.
