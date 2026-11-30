# RencanaKita — Database design

Migrations: `src/server/db/migrations.ts` (MySQL InnoDB utf8mb4 in production, SQLite locally). Every foreign key has an explicit
`ON DELETE`; filter/sort columns are indexed. Money is whole rupiah in `BIGINT` (simulated). Percentages and indicator values are `DOUBLE`.

| Table | Key columns | Notes |
|---|---|---|
| `units` | `code` UNIQUE, `name` UNIQUE | perangkat daerah (fictional) |
| `users` | `email` UNIQUE, `role` (admin/perencana/opd/pimpinan), `unit_id` FK RESTRICT | OPD accounts must have a unit |
| `sessions`, `rate_limits` | as in earlier apps | SHA-256 of the cookie token; login throttle |
| `programs` | `(year, code)` UNIQUE, `unit_id` FK RESTRICT | `P.01` … |
| `activities` | `(year, code)` UNIQUE, `program_id` FK RESTRICT, `unit_id` FK RESTRICT, `location`, `start_date`, `end_date`, `budget` | indexes on program, unit, dates |
| `indicators` | `activity_id` FK CASCADE, `name`, `unit_label`, `baseline`, `target`, `polarity` | naik / turun |
| `reports` | `(activity_id, year, quarter)` UNIQUE, `physical_pct`, `realization`, `narrative`, `obstacles`, `status`, `return_note`, `transition_token`, `created_by`, `submitted_at`, `verified_by`, `verified_at` | activity FK RESTRICT: an activity with reports cannot be deleted |
| `report_values` | PK `(report_id, indicator_id)`, `value` | indicator achievement per report |
| `report_files` | `report_id` FK CASCADE, `original_name`, `mime_type`, `size_bytes`, `sha256`, `content_base64` | evidence, ≤ 3 per report |
| `report_events` | `report_id` FK CASCADE, `actor_name`, `from_status`, `to_status`, `note` | history shown on the activity page |
| `scenarios` | `name` UNIQUE, `adjustments` (JSON text) | budget simulation |
| `activity_logs` | as in earlier apps | audit trail |

## Data inventory
Only synthetic work data: names of demo accounts, programme/activity texts, simulated rupiah, generated one-page PDFs as evidence.
No citizen data at all.

## Seed (`src/server/db/seed.ts`)
Deterministic, current year: 6 units, 5 accounts, 8 programmes, 32 activities over the 12 fictional kecamatan, 34 indicators, 96 reports (today: 82 verified, 9 submitted, 3 drafts, 2 returned),
quarterly reports up to today's quarter (past quarters verified; the current quarter mixes draft, submitted, verified and returned;
the current quarter is reported "as of today"), four activities seeded behind schedule (activities whose final report still awaits verification after their end date also count as late), small PDFs as evidence for every third report,
2 scenarios. Simulated ceilings total ≈ Rp157,9 miliar.
