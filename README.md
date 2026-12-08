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

Or run it from the repository root with `npm run dev:server` / `npm run seed`.

## Endpoints

- `GET  /api/health`
- `POST /api/auth/login`
- `GET  /api/dashboard/stats`
- `GET  /api/requisitions`
- `GET  /api/assets`
- `GET  /api/reports/summary`
- `POST /api/seed` (requires `x-seed-key`)

The full API table is in the root `README.md`.

## Deploy to Vercel (API project)

1. Push the repository to GitHub/GitLab/Bitbucket.
2. In Vercel choose **Add New → Project** and import the repository.
3. Set **Root Directory** to `server`.
4. Framework preset: **Other** (no build step). Vercel finds the functions in
   `server/api/index.js` and `server/api/[...path].js`.
5. Add environment variables:

   | Name | Value |
   | --- | --- |
   | `MONGODB_ATLAS_URL` | Your Atlas connection string |
   | `JWT_SECRET` | A long random secret |
   | `JWT_EXPIRES_IN` | `7d` (optional) |
   | `SEED_KEY` | A private seeding key (recommended) |
   | `NODE_ENV` | `production` |
   | `CLIENT_URL` | `https://your-client-project.vercel.app` (optional, reference only) |

6. Deploy. Note the production URL, for example
   `https://ict-inventory-api.vercel.app`.
7. Seed the database once:

   ```bash
   curl -X POST https://ict-inventory-api.vercel.app/api/seed \
     -H "x-seed-key: YOUR_SEED_KEY" \
     -H "Content-Type: application/json" \
     -d "{\"reset\":true}"
   ```

8. In the **client** Vercel project set
   `VITE_API_URL=https://ict-inventory-api.vercel.app/api` and redeploy.

> CORS reflects the requesting origin, so the separately deployed client can
> call this API without extra configuration. Set `CLIENT_URL` if you later want
> to restrict origins.

## MongoDB Atlas checklist

- Create a database user with read/write access.
- Allow Vercel to connect (quick demo: `0.0.0.0/0`; production: restrict IPs).
- Include the database name in the connection string (`/inventory`).
- URL-encode special characters in the password.
