# RencanaKita — Architecture

Same platform shape as apps 01–05: static Vite pages + one Hono worker on Spacefast Functions + Space DB through the D1-style `Db`
interface. This document covers what is specific to programme monitoring.

```mermaid
flowchart LR
  P[Public portal index.html + masuk.html] -->|/api/public/summary, /api/auth| W[Hono app src/server/app.ts]
  A[Workspace app/*.html] -->|/api, cookie, X-Requested-With: fetch| W
  W --> R[routes: master (units, programmes, activities, indicators), reports, insights (dashboard, timeline, recap, scenarios, public), users, activity, setup]
  R --> S[services/plan.ts: unit scope, verified progress, computed status, report transitions]
  S --> D[(Db: Space DB MySQL in production, node:sqlite locally, mysql2 for parity tests)]
```

## Data rules
- **Verified progress only.** `ACTIVITY_SELECT` joins each activity to its latest report with status `diverifikasi` (highest quarter).
  Dashboards, the public summary, recaps and the Gantt use that value; submitted or draft reports never move the numbers.
- **Computed activity status** (`activityStatus()` in `src/shared/constants.ts`): `selesai` at 100 %, `belum_mulai` before the start
  date, `terlambat` after the end date below 100 %, else `berjalan`. Nothing is stored, so status cannot drift from the data.
- **Budget-weighted progress** (`weightedProgress()`): programme, unit, kecamatan and year totals weight each activity by its simulated
  ceiling.
- **Unit scope** (`unitScope()`): `opd` users see and report only activities of their unit; other units' activities and reports answer 404.

## Report workflow (`routes/reports.ts`)
```
(none) ─PUT─▶ draf ─submit─▶ diajukan ─verify─▶ diverifikasi (locked)
                       ▲          └─return (note)─▶ dikembalikan ─PUT/submit─┘
```
- `PUT /reports/activity/:id/:quarter` creates or updates the draft (OPD of the owning unit only; quarter must have started). Progress
  and realisation are cumulative and may not fall below the last verified quarter; realisation may not exceed the ceiling; indicator
  values must belong to the activity. UNIQUE `(activity_id, year, quarter)` prevents duplicates under concurrency.
- Status changes use `transitionReport()`: one batch with `UPDATE … WHERE status IN (allowed)` plus an event insert that selects a fresh
  random token back; reading the token afterwards tells whether this request won (409 otherwise). Tested with two concurrent verifications.
- Evidence: ≤ 3 files per report, PDF/JPEG/PNG ≤ 2 MB by magic bytes, only while the report is editable; downloads are logged.

## Budget simulation
`scenarios` stores `{programme id: percent}` (−50…+50). The simulator page computes the scenario totals in the browser from programme
ceilings; the API validates ranges and programme ids and never changes `activities.budget`. Every rupiah in the UI carries a
"simulasi" label.

## Front end
- `scripts/gen-pages.py` writes 2 public and 12 workspace pages. `lib/layout.ts` renders the floating navbar (public or workspace), the
  phone sheet menu and the teal footer, then starts theme, motion, overflow menus and site overrides.
- `lib/motion.ts`: **Lenis** smooth scroll driven by the GSAP ticker (`lenis.on('scroll', ScrollTrigger.update)`, `gsap.ticker.add`,
  `lagSmoothing(0)`); **GSAP** ScrollTrigger batches, SplitText word reveals, Flip (`flipUpdate()` for the programme grid and list),
  count-up, ornament parallax, pinned quarter section on the home page; **Motion** `hover`/`press` springs and `inView` meter fills and map
  entrance; **auto-animate** on `[data-auto-animate]` lists. Under `prefers-reduced-motion` Lenis is not created and nothing animates.
- `lib/map-data.ts`: the fictional 12-kecamatan map (jittered 4×3 grid with shared borders).
- Exports run in the browser (`write-excel-file`): recap sheet + activity sheet, each labelled as simulated data.
