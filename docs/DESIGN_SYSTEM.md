# RencanaKita — Design System "Portal Berornamen"

## How the direction was chosen (2026-11-30)
1. **Stitch round 1** (A Emas Tenun, B Bata Senja, C Daun & Kunyit): rejected by the user as "terlalu template".
2. **Stitch round 2** with an explicit anti-template brief (D Peta Kontur, E Papan Proyek, F Koran Daerah): rejected too.
3. The user asked for real government websites as examples. Studied in the browser (patterns only, no logos or names copied):
   surabaya.go.id (teal band with local ornament, centred wordmark, pill search, fanned photo cards, panels with vertical labels,
   kecamatan map), jatimprov.go.id (search hero, tabbed services, agenda, documents), jakarta.go.id (service icon grid, data side menu),
   jogjaprov.go.id (large two-tone headline, ornament watermark, floating actions), semarangkota.go.id (floating white navbar),
   gov.uk and digital.go.jp (content-first lists). Some portals (Bappenas, Banyuwangi, data.go.id content) refused automated access;
   no attempt was made to get around that.
4. **Stitch round 3** from those patterns (G Portal Berornamen, H Portal Layanan Terpadu, I Portal Data Bersih). The user chose **G**.
   Stitch then generated sign-in, dashboard, programme list, activity detail, Gantt, simulator and phone screens in G
   (`docs/design/stitch-G-*.jpg`; rejected rounds in `docs/design/ditolak/`). Stitch HTML was a visual reference only. Dropped while
   translating: people photos, references to real regulations and systems (Perpres, SIPD, SAKIP), invented document numbers, NIP fields.

## Colour tokens (two colours + neutrals; source of truth `src/client/styles/app.css`)
| Token | Light | Dark | Use |
|---|---|---|---|
| teal (fills) | `#0F5C57` | `#167A73` | bands, active nav, primary buttons, "Selesai"/"Diverifikasi" chips, chart series 1 |
| teal-ink | `#0F5C57` | `#7CC4BA` | links, codes, focus ring |
| band | `#0F5C57` | `#0C3F3B` | ornament bands, footer |
| gold | `#D9A441` | `#D9A441` | emblem, hero search pill, "Terlambat" chip, today line, chart series 2 |
| gold-ink | `#8A6418` | `#E3B55A` | gold-coloured text on light surfaces |
| cream | `#F6EBD2` | `#F6EBD2` | small text on teal |
| page / surface / raised | `#F4F5F2` / `#FFFFFF` / `#EEF0EC` | `#121212` / `#1C1C1C` / `#262626` | neutral charcoal dark mode |
| ink / muted / line | `#1C2624` / `#55625F` / `#E1E5E0` | `#ECECEC` / `#A3A3A3` / `#303030` | text, borders |

Contrast (WCAG formula, recorded in the CSS header): white on teal 7.8; teal on white 7.8, on page 7.2; ink on white 15.5; muted on
white 6.4, on page 5.9; `#1A1A1A` on gold 7.7; cream on teal 6.6; gold-ink on white 5.4. Gold on teal is 3.5:1, so it is used only for
large text (the motto) and decoration. Dark: `#ECECEC` on `#121212` 15.9; muted on `#1C1C1C` 6.8; teal-ink on `#1C1C1C` 8.5; white on
`#167A73` 5.2; gold on `#1C1C1C` 7.6.

## Emblem (`public/brand/lambang.svg`)
Original drawing for the fictional Kabupaten Contoh, following the structure regional emblems use (PP 77/2007 and regional Perda:
picture, motto, colours): gold-rimmed teal shield; rising sun with five rays; two hills; terraced fields; a winding river; name plate
"KABUPATEN CONTOH"; ribbon "RENCANA BERSAMA, HASIL NYATA". Meanings are explained on the home page. No Garuda, no national symbols, no
real regency's emblem. `icon.svg` / `favicon.svg` is the shield without text; `logo.svg` pairs it with the wordmark.

## Type, shape, ornament
**Figtree** 400–800 (no earlier app uses it). Radius 10–26 px; panels 22 px with soft shadow. Ornament `public/img/ornamen.svg`: original
tone-on-tone terrace contours, river waves and grain marks, tiled on teal bands.

## Layout
- **Floating white navbar** (rounded, shadow) over a teal ornament band; centred links on wide screens; a top sheet menu below 1100 px.
  New in the portfolio (01 dark sidebar, 02 navy header + task bar, 03 pill bar, 04 icon rail, 05 maroon bar + bottom tabs).
- **Panels with vertical labels** (teal strip with rotated caps text and a gold dot); on phones the label moves to the top.
- Home: centred emblem + wordmark + motto + gold pill search, fan of four programme cards overlapping the band, figures, programmes with
  unit filter (GSAP Flip), interactive fictional kecamatan map, quick links, pinned quarter section, emblem meanings, call to action.
- Workspace: band header with actions, stat tiles with icon squares, pill tabs, tables that stack on phones, Gantt with a gold
  "Hari ini" line, simulator sliders with a sticky impact panel.

## Motion (user requirement: GSAP, Motion, Lenis, plus additions)
Lenis smooth scroll (synced to ScrollTrigger), GSAP ScrollTrigger + SplitText + Flip, Motion springs and `inView`, @formkit/auto-animate
for changing lists; details in `ARCHITECTURE.md`. All off under `prefers-reduced-motion`.

## Anti-slop check (2026-11-30)
`grep -E "radial-gradient|conic-gradient|linear-gradient|backdrop-filter"` over `src`, `scripts`, `public` and the pages finds two
`linear-gradient` uses, both neutral: the 1 px month grid lines of the Gantt track and the dark overlay on a custom sign-in image. No
gradient between hues, no glow. `999px` radius is used for pills and meters by choice (relaxed 2026-11-28 standard). The `app.css`
colour inventory contains only teal shades, gold shades and neutrals.
