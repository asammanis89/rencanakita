# RencanaKita — Deployment (Spacefast)

> **DEPLOYED and verified 2026-11-30** — https://rencanakita-demo.space.fast/ (Space `rencanakita-demo`, team `ardha-team`, title
> "RencanaKita (Demo Portofolio)", public, `noindex`). Environment: `SETUP_TOKEN` (secret), `DEMO_MODE=true`, `DB_DIALECT=mysql`.
> Source: https://github.com/asammanis89/rencanakita

Procedure (same as the other projects):
```bash
cd projects/06-rencanakita
npm ci && npm run typecheck && npm test && npm run build      # build = vite build + worker bundle
npx spacefast publish ./dist --prebuilt --team ardha-team --slug rencanakita-demo --access public --noindex
npx spacefast spaces update --space rencanakita-demo --team ardha-team --name "RencanaKita (Demo Portofolio)"
node -e "process.stdout.write(require('crypto').randomBytes(24).toString('hex'))" > .setup-token   # git-ignored
npx spacefast env set SETUP_TOKEN --secret --value-from-stdin --space rencanakita-demo --team ardha-team < .setup-token
npx spacefast env set DEMO_MODE true --space rencanakita-demo --team ardha-team
npx spacefast env set DB_DIALECT mysql --space rencanakita-demo --team ardha-team
curl -X POST https://rencanakita-demo.space.fast/api/setup/seed -H "Authorization: Bearer $(cat .setup-token)" -H "X-Requested-With: fetch"
```
- `dist/` holds the static pages plus `dist/functions/api/[...rest].js` (the Hono worker, 543.8 KiB), which claims `/api/*`.
- GSAP, Motion, Lenis and auto-animate are bundled by Vite from npm; no CDN, so the CSP `script-src 'self'` holds.
- `public/_headers` sets CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex` and
  `Cache-Control: no-store` for `/app/*`. API responses add Hono `secureHeaders` and `Cache-Control: no-store`.
- `/api/setup/seed` migrates first and refuses with 409 when users exist (`?force=1` wipes and re-seeds). Without `SETUP_TOKEN` the
  setup endpoints answer 404. The seed computes the current quarter "as of today", so re-seeding later moves the demo forward.
- Re-seeding on MySQL deletes rows but does not reset `AUTO_INCREMENT`, so record ids change after every `?force=1`. The UI never
  hard-codes ids; an old link such as `/app/kegiatan.html?id=1` falls back to the programme list.
- Spacefast serves clean URLs (`/app/dashboard` for `/app/dashboard.html`); the app links to `.html` paths, both work.
- Spacefast injects an analytics script that calls `https://e.spacefast.net`; our CSP `connect-src` does not allow it, so the browser
  blocks that call and logs a CSP message. The app itself is unaffected; the block is kept on purpose (no third-party tracking).

## Verification (2026-11-30)
Seed → `{units: 6, users: 5, programs: 8, activities: 32, indicators: 34, reports: 96, files: 32, scenarios: 2}` on Spacefast MySQL.
`/api/health` → `{"status":"ok","app":"RencanaKita","demo":true}`.

30 live checks passed (script run from this machine): pages, emblem and ornament 200; CSP header; public summary (8 programmes,
32 activities, 12 kecamatan, simulated ceiling Rp157,85 M) without e-mails or notes; 401 without session; 403 without CSRF header;
OPD sees only its unit (8 activities) and gets 404 for a Dinkes activity; leader verify → 403; return without note → 422; Bappeda returns
a submitted TW4 report with a note; OPD sees the note, fixes the narrative on MySQL, uploads a PDF (201), HTML disguised as PNG → 415,
resubmits; two concurrent verifications → one 200 and one 409; event trail `draf > diajukan > dikembalikan > diajukan > diverifikasi`;
leader downloads the evidence as an attachment; dashboard, timeline, recap by unit (6 rows), scenarios; leader saving a scenario → 403.
The test changes were then removed by re-seeding (`?force=1`).

Live pages (home 1366 px, dashboard dark, timeline as leader, activity detail at 375 px dark as OPD) rendered in headless Chrome with no
horizontal overflow and no errors other than the blocked platform analytics call.
