# השיעורים של דורית

אפליקציית ווב לניהול שיעורים פרטיים: לוח שבועי (ראשון, שלישי, חמישי), תלמידים, סימון תשלום בסוף שיעור, טבלת תשלומים חודשית ושנתית, תזכורות בוואטסאפ ורשימת ממתינים.

- Hosting: a Cloudflare Worker with static assets (`wrangler.jsonc`), deployed by Workers Builds from this repository. KV binding `DATA` is created automatically on the first deploy.
- Static app: `public/index.html` (one file, RTL Hebrew, installable to the home screen).
- API: `src/worker.js` routes `/api/*` to the handlers in `functions/api/`. Every call needs the header `x-code` equal to the secret `ACCESS_CODE`. 10 wrong codes from one IP lock it out for 15 minutes.
- Data: KV keys `d:<collection>:<id>`; collections `students, slots, lessons, off, prepay, settings`. A daily snapshot `bk:<date>` is kept for 30 days, and `GET /api/backup` downloads everything.

## Setup on Cloudflare (once)
1. Workers & Pages → Create application → From Git repository → this repository → Deploy (defaults).
2. The Worker → Settings → Variables and Secrets → Add → type Secret, name `ACCESS_CODE`, value = the login code → Deploy.

Pushes to `main` deploy automatically (Workers Builds). If builds stop, check Settings → Builds for a "disconnected from your Git account" notice and re-grant the Cloudflare GitHub app access to this repository.

## Local development
```
npm install
npm run dev     # http://localhost:8788, code 1234, local simulated KV
npm test
```
