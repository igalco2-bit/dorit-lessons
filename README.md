# השיעורים של דורית

אפליקציית ווב לניהול שיעורים פרטיים: לוח שבועי (ראשון, שלישי, חמישי), תלמידים, סימון תשלום בסוף שיעור, טבלת תשלומים חודשית ושנתית, תזכורות בוואטסאפ ורשימת ממתינים.

- Hosting: Cloudflare Pages + Pages Functions + KV (binding `DATA`).
- Static app: `public/index.html` (one file, RTL Hebrew, installable to the home screen).
- API: `functions/api/` — every call needs the header `x-code` equal to the secret `ACCESS_CODE`. 10 wrong codes from one IP lock it out for 15 minutes.
- Data: KV keys `d:<collection>:<id>`; collections `students, slots, lessons, off, prepay, settings`. A daily snapshot `bk:<date>` is kept for 30 days, and `GET /api/backup` downloads everything.

## Setup on Cloudflare (once)
1. Storage & Databases → KV → Create a namespace, e.g. `dorit-lessons`.
2. Workers & Pages → Create → Pages → Import an existing Git repository → pick this repository. Framework preset: None. Build command: empty. Build output directory: `public`. Save and deploy.
3. The Pages project → Settings → Bindings → Add → KV namespace. Variable name `DATA`, namespace `dorit-lessons`.
4. Settings → Variables and Secrets → Add → Secret named `ACCESS_CODE` with the login code.
5. Deployments → retry the latest deployment so the binding and secret apply.

## Local development
```
npm install
npm run dev     # http://localhost:8788, code 1234, local simulated KV
npm test
```
