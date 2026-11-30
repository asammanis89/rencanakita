# Open-Source Attributions — RencanaKita

Versions from `package-lock.json`, licences from each package's `package.json` (2026-11-30). Used as dependencies; no source copied.

## Runtime
| Package | Version | License | Used for |
|---|---|---|---|
| hono | 4.13.23 | MIT | API router |
| zod | 4.6.7 | MIT | Validation (browser + server) |
| bootstrap / bootstrap-icons / @popperjs/core | 5.3.9 / 1.13.2 / 2.11.8 | MIT | UI, icons, dropdowns |
| chart.js | 4.6.2 | MIT | Dashboard and recap charts |
| gsap (ScrollTrigger, SplitText, Flip) | 3.15.1 | GSAP Standard "No Charge" License (https://gsap.com/standard-license) | Scroll reveals, pinned section, word reveals, Flip transitions |
| motion | 14.14.0 | MIT | Spring hover/press, `inView` animations |
| lenis | 1.3.29 | MIT | Smooth scrolling |
| @formkit/auto-animate | 0.11.0 | MIT | List and table transitions |
| write-excel-file | 4.1.1 | MIT | Recap export |
| @fontsource/figtree | 5.3.0 | OFL-1.1 | Typeface |

## Development / test
vite (MIT), typescript (Apache-2.0), esbuild (MIT), vitest (MIT), tsx (MIT), @hono/node-server (MIT), mysql2 (MIT),
@cloudflare/workers-types (MIT OR Apache-2.0), @types/* (MIT).

## Tools
Node 22 `node:sqlite`; Python 3 standard library (`scripts/gen-pages.py`, one-off map generation); MariaDB 10.4 (GPL-2.0) for parity
tests; Google Stitch for design exploration; Spacefast CLI for deployment.

## Images
`public/brand/*.svg`, `public/favicon.svg` (fictional emblem and logo), `public/img/ornamen.svg` (ornament) and the kecamatan map in
`src/client/lib/map-data.ts` were drawn for this project.
