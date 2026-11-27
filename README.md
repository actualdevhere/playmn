# Playmn

Web app for the Playmn platform and the Cubiq demo server, built with Vite, React and TypeScript.

Every page is generated from the design boards in `design/` so it matches the design exactly:

```bash
python3 scripts/convert-design.py
```

This writes `src/pages/*.tsx`, `src/routes.ts` and copies the images to `public/blob/`. Don't edit generated pages by hand; change the design and regenerate.

Routes: `/` Playmn landing, `/network`, `/servers`, `/ranked`, … (Playmn), `/admin/*` (super-admin), `/s/cubiq/*` (Cubiq site and admin), `/s/classic/*` (Classic template), `/design/*` (component sheets, phones, editor). `/pages` lists every page.

```bash
npm install
npm run dev
```

## Backend (Cloudflare)

`worker/index.ts` is the API (Cloudflare Worker) at `/api/*`; the database is D1 (`playmn`, schema in `migrations/`).

- Local: `npm run dev:api` (builds, migrates the local database, runs the Worker on :8787). `npm run dev` proxies `/api` to it.
- Deploy: `npm run deploy` applies new migrations to the live database, then deploys.
