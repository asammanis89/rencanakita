# RencanaKita — API contract

Base `/api`. JSON in/out (multipart for evidence). Cookie `rencanakita_session` (HttpOnly, SameSite=Lax, 8 h). Every write needs
`X-Requested-With: fetch`; an `Origin` header, when present, must match the host. Errors: `{"message", "errors"?: {field: [msg]}}` with
400/401/403/404/409/413/415/422/429. Roles: `admin`, `perencana`, `opd`, `pimpinan` (managers = admin + perencana). All money values
are **simulated** whole rupiah.

## Shapes
```ts
Activity = { id, code: 'P.01.02', name, year, program_id, program_code, program_name, unit_id, unit_code, unit_name, location,
  start_date, end_date, budget, progress /* latest verified % */, realization /* latest verified Rp */, verified_quarter|null,
  status: 'belum_mulai'|'berjalan'|'selesai'|'terlambat' /* computed */ }
Program = { id, code, name, description, unit_id, unit_name, activities, budget, realization, progress /* budget-weighted */, late }
Report = { id, activity_id, quarter: 'TW1'..'TW4', physical_pct, realization, narrative, obstacles|null,
  status: 'draf'|'diajukan'|'diverifikasi'|'dikembalikan', return_note|null }
```

## Public
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{status, app: 'RencanaKita', demo}` |
| GET | `/public/summary` | aggregates only: totals, status counts, quarter series, programme list (code, name, unit, activities, budget, progress), kecamatan list |

## Auth
`POST /auth/login` · `POST /auth/logout` · `GET /auth/me` (includes `unit_id`, `unit_name`) · `GET /auth/session` (200, user or null) ·
`POST /auth/password`.

## Master data (session; OPD sees only its unit's activities)
| Method | Path | Roles |
|---|---|---|
| GET | `/units` | all (with activity and user counts) |
| POST, PUT, DELETE | `/units`, `/units/:id` | admin; in use → 409 |
| GET | `/programs` | all; current year with budget-weighted progress |
| POST, PUT, DELETE | `/programs`, `/programs/:id` | managers; `{code: 'P.01', name, description, unit_id}`; duplicate 409; with activities 409 |
| GET | `/activities?q&program_id&unit_id&status` | all |
| GET | `/activities/:id` | all (OPD: own unit) — + `indicators[]` (with latest verified value), `reports[]` per quarter, `can_report`, `can_manage` |
| POST, PUT, DELETE | `/activities`, `/activities/:id` | managers; `{program_id, code: 'P.01.02', name, unit_id, location, start_date, end_date, budget}`; ceiling ≥ reported realisation; with reports → 409 |
| POST | `/activities/:id/indicators` | managers; `{name, unit_label, baseline, target, polarity}` |
| PUT, DELETE | `/indicators/:id` | managers |

## Reports
| Method | Path | Roles |
|---|---|---|
| GET | `/reports?status&quarter&unit_id&page` | all (OPD own unit) — + `counts` per status; submitted first |
| GET | `/reports/:id` | all (scoped) — + `values`, `files`, `events`, `can_edit`, `can_verify` |
| PUT | `/reports/activity/:activityId/:quarter` | OPD of the unit; `{physical_pct, realization, narrative, obstacles, values: {indicatorId: number}}`; 201 new / 200 update; 409 when submitted/verified; 422 future quarter, decreasing values, above ceiling |
| POST | `/reports/:id/submit` | OPD of the unit |
| POST | `/reports/:id/verify` | managers; only `diajukan`; race → 409 |
| POST | `/reports/:id/return` | managers; `{note}` ≥ 10 chars |
| POST | `/reports/:id/files` | OPD of the unit, editable report; multipart `file`; max 3 |
| GET, DELETE | `/reports/files/:fileId` | GET: anyone who may see the report (attachment, nosniff); DELETE: OPD while editable |

## Insights
| Method | Path | Roles |
|---|---|---|
| GET | `/dashboard` | all (OPD scoped) — totals, by unit, by programme, quarter series, late activities, pending reports |
| GET | `/timeline?unit_id` | all — activities with dates, progress, status |
| GET | `/recap?group=program|unit|location&all=1` | all — groups; `all=1` adds activity rows for export and writes an audit entry |
| GET | `/scenarios` | all |
| POST, PUT, DELETE | `/scenarios`, `/scenarios/:id` | managers; `{name, description, adjustments: {programId: -50..50}}` |

## Admin and setup
`/users` (admin; OPD needs `unit_id`), `/activity-logs` (admin), `/setup/migrate`, `/setup/seed[?force=1]` (Bearer `SETUP_TOKEN`, 404
without it), `/setup/demo-reset` (admin, `DEMO_MODE=true`).
