# Open-Source Attributions — DesaHub

Versions from `package-lock.json`, licences from each package's `package.json` in `node_modules` (2026-11-30).
Used as dependencies under their licences; no source copied.

## Runtime
| Package | Version | License | Used for |
|---|---|---|---|
| hono | 4.13.23 | MIT | API router (worker + Node) |
| zod | 4.6.7 | MIT | Validation (shared by browser and server) |
| bootstrap / bootstrap-icons / @popperjs/core | 5.3.9 / 1.13.2 / 2.11.8 | MIT | UI, icons, dropdowns |
| chart.js | 4.6.2 | MIT | Dashboard chart |
| jspdf | 4.2.1 | MIT | Letter PDF in the browser |
| qrcode | 1.5.4 | MIT | Verification QR code (generated locally, no external service) |
| write-excel-file | 4.1.1 | MIT | Outgoing-letter register export |
| @fontsource/lexend, @fontsource/public-sans | 5.3.0 / 5.3.0 | OFL-1.1 | Typefaces (headings, body) |
| gsap (+ ScrollTrigger) | 3.15.1 | GSAP Standard "No Charge" License (https://gsap.com/standard-license) | Page motion |

## Development / test
vite 8.4.0 (MIT), typescript 7.0.2 (Apache-2.0), esbuild 0.28.2 (MIT), vitest 5.1.2 (MIT), tsx 4.23.15 (MIT),
@hono/node-server 2.1.11 (MIT), mysql2 3.24.6 (MIT), @types/qrcode 1.5.6 (MIT), @cloudflare/workers-types (MIT OR Apache-2.0),
@types/bootstrap (MIT), @types/node (MIT).

## Tools
Node 22 built-in `node:sqlite` (local database and tests). Python 3 standard library (`scripts/gen-pages.py`).
MariaDB 10.4 from XAMPP (GPL-2.0) for parity tests. Google Stitch (design exploration). Spacefast CLI for deployment.

## Images
| File | Source | Note |
|---|---|---|
| `public/img/sawah.webp` | cropped from an illustration generated with Google Stitch for this project | AI-generated, not a photo of a real place; captioned on the pages |
| `public/favicon.svg`, `public/brand/*.svg` | drawn for this project | — |
