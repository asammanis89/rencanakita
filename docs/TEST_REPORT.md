# RencanaKita — Test Report

Date: 2026-11-30 · Windows 10, Node 22.19 · All results below come from runs in this session.

## Automated
| Check | Result |
|---|---|
| `npm run typecheck` | ✔ 0 errors |
| `npm test` (SQLite) | ✔ **51 / 51** in 6 files — auth 14, plan 14, reports 8, theme-motion 7, site-overrides 5, normalize 3 |
| Same suite on MariaDB 10.4.32 (`TEST_MYSQL_URL`, isolated instance on 127.0.0.1:3307) | ✔ **51 / 51** |
| `npm run build` | ✔ worker 543.8 KiB |
| `npm audit` | ✔ 0 vulnerabilities |

### What the tests cover
- **Reports (8):** OPD drafts, updates, submits; Bappeda verifies and the activity's verified progress/realisation change; event trail
  `draf → diajukan → diverifikasi`; locked after submit (409); realisation above the ceiling, progress below the last verified quarter,
  out-of-range values and short narrative → 422; future quarter and foreign indicator ids → 422; OPD limited to its unit (404 for other
  units' activities and reports), managers cannot write reports (403); verify/return role checks, note required, concurrent double
  verification → one 200 and one 409, return after verification → 409; return with note, fix and resubmit (note cleared); evidence:
  three files, fourth → 422, HTML disguised as PNG → 415, delete, download for the leader, 404 for another unit; list filters and counts.
- **Plan (14):** computed activity status; programme list (OPD sees only P.01 and P.07); activity filters (status, keyword, literal `%`);
  programme/activity/indicator create with validation and duplicate 409, delete rules (with activities 409, with reports 409);
  OPD/leader writes 403; ceiling not below reported realisation; dashboard totals and OPD scope; timeline and recaps by programme, unit
  and kecamatan, export logged; scenarios within ±50 %, unknown programme 422, duplicate name 409, leader 403, ceilings untouched;
  public summary has aggregates only; seeded progress is monotonic; OPD accounts need a unit; demo accounts protected; units admin-only
  with in-use 409; setup token and demo reset.
- **Auth (14):** cookie flags, hashed session token, generic errors, throttling, deactivated accounts, OPD unit in `/auth/me`,
  `/auth/session`, health, logout, 401 on all workspace routes, CSRF header and foreign Origin, password change, audit entries.
- **Client units (15):** theme resolution, count-up parsing (also confirms the motion module loads with GSAP, Motion and Lenis imported),
  site-override image sniffing, date normalisation.

## Browser checks (headless Chrome with a temporary profile; screenshots inspected)
| Viewport | Pages | Result |
|---|---|---|
| 1366 px light | home, sign-in, dashboard, programmes, timeline, simulator, recap, reports | ✔ no console errors, no overflow (after fixes) |
| 1366 px dark | home, dashboard, recap, timeline | ✔ |
| 375 px and 320 px, light and dark | home, dashboard (OPD), activity detail, sign-in | ✔ no overflow (after fixes) |
| 375 px dark | timeline, simulator, recap, reports, programmes, users, units, log, site, account | ✔ |

UI flows run in the browser: Bappeda returns a TW4 report with a note → chip "Dikembalikan"; the DPUPR officer edits the narrative,
saves and resubmits → "Diajukan"; Bappeda verifies → "Diverifikasi"; a scenario with +20 % for P.04 is saved and selected (pagu skenario
Rp163,3 M); the home search "irigasi" leaves one programme card (GSAP Flip).

Issues found and fixed: map paths stuck invisible (GSAP `from` on SVG paths fought a CSS opacity transition → replaced by a Motion
`inView` entrance of the whole map); "Hari ini" label repeated on every Gantt row; screen-reader chart tables widened pages (tables
cannot shrink to 1 px → wrapped in a hidden div); pill tabs inside a flex header widened the home page on phones; navbar too wide at
320 px (logout moved into the sheet menu below 460 px); currency values wrapping; seed reported the current quarter as of its last day
(now "as of today").

## Live checks (https://rencanakita-demo.space.fast/, Spacefast MySQL)
✔ **30 / 30** live checks: report return → fix → resubmit → verify on MySQL, concurrent verification 200/409, evidence upload and
magic-byte refusal, unit scoping, role checks, public summary. Live pages rendered without errors. Details in `DEPLOYMENT.md`.
