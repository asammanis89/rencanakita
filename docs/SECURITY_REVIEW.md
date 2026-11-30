# RencanaKita — Security Review

Self-review 2026-11-30. Shared baseline as in apps 01–05 (server-side sessions with hashed tokens, PBKDF2, CSRF guard, parameterised
SQL, escaping `html` template, CSP, demo-account protection, generic errors, audit log). Specific to programme monitoring:

| Risk | Control | Evidence |
|---|---|---|
| Unauthenticated access | all workspace routes behind `requireAuth`; public surface is `/health`, `/auth/login|session`, `/public/summary` (aggregates) | tests (401 per route) |
| OPD staff reading or reporting other units' work (IDOR) | `unitScope()` on every activity/report query; other units' activities, reports and evidence answer 404 | tests |
| Privilege escalation | managers only for programmes, activities, indicators, verification, scenarios; admin only for units, users, log; leader read-only | tests (403 matrix) |
| Double verification / lost update | report transitions guarded by `WHERE status IN (…)` + token read-back (409); UNIQUE `(activity_id, year, quarter)` | tests (concurrent verify) |
| Manipulated progress | progress/realisation cannot drop below the last verified quarter, realisation cannot exceed the ceiling, future quarters refused, indicator ids checked against the activity; verified reports locked | tests |
| Hiding spending by lowering a ceiling | `PUT /activities/:id` refuses a ceiling below reported realisation | tests |
| Malicious evidence files | magic-byte check (PDF/JPEG/PNG, 415), ≤ 2 MB (413), ≤ 3 files, sanitised names, SHA-256; served as attachment with `nosniff`, `private, no-store` | tests |
| Misleading budget figures | every rupiah labelled "simulasi"; exports carry a simulated-data line; scenarios never touch ceilings | tests, review |
| Impersonating a real regency | fictional Kabupaten Contoh, original emblem (no Garuda or real emblem), demo banner on every page, no real regulation numbers | review |
| CSRF, credential attacks, session theft, demo vandalism, Tampilan Situs, XSS, audit secrets | same controls and tests as apps 04–05 | tests, review |
| Smooth-scroll library | Lenis is a local npm dependency (no CDN), so CSP `script-src 'self'` still holds | build output |

## Accepted risks
- `/public/summary` reveals programme names, units and simulated figures by design (transparency is the point of the portal).
- Rate limits key on the client IP (`cf-connecting-ip`, else first `x-forwarded-for`); only login is throttled in this app.
- Evidence is stored base64 in the database (no object storage on Spacefast Functions).
- `POST /api/setup/demo-reset` wipes and re-seeds (admin, `DEMO_MODE=true` only).

`npm audit`: 0 vulnerabilities (2026-11-30).
