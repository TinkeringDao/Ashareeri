# Ashareeri Visual Design System

Ashareeri resolves the core aesthetic tension of civic geospatial intelligence through a **Dual-Mode Design System**: an ultra-legible, high-sunlight **Civic Daylight** default engineered for everyday Kerala residents reading bilingual Malayalam/English ledgers on mobile screens, paired with a 1-click **Tactical OSINT** mode inspired by dark-canvas geospatial intelligence rooms—without gimmicky CRT scanlines, green phosphor washes, or heavy GPU/CPU shaders that degrade legibility or mobile battery life.

---

## 1. Non-Partisan Visual Neutrality Firewall

Because Ashareeri serves a politically polarized civic audience, **no Kerala political-front coalition hue may ever be used on non-electoral fiscal, infrastructure, or status maps**:

- **Forbidden on Civic / Fiscal Layers:** Coalition Red (`#EE0000`), Coalition Blue (`#0078FF`), Coalition Saffron (`#FF9933`), and Coalition Bright Green (`#33CC00`).
- **Choropleth Ramps:** Continuous fiscal utilization and infrastructure density ramps use strictly neutral, color-blind-safe sequential **Teal-Slate** and **Mineral Ochre-Umber** scales.

---

## 2. Dual-Mode Palette & Contrast Tokens (WCAG 2.1 AA / AAA Verified)

### Mode 1 — `Civic Daylight` (Default Layman Mode)

| Role | Token | Hex | Contrast vs Surface |
|---|---|---|---|
| Canvas (Mineral Lime-Ivory) | `--bg-canvas` | `#F5F6F2` | Base |
| Secondary Ground | `--bg-ground` | `#ECEFE9` | Base |
| Card / Sheet Surface | `--bg-surface` | `#FFFFFF` | `1px solid #D2D8CE` |
| Primary Ink (Deep Malabar Ink) | `--ink-primary` | `#141E22` | `16.96:1` (AAA) |
| Secondary Ink | `--ink-secondary` | `#435359` | `7.92:1` (AAA) |
| Primary Action (Vembanad Backwater Teal) | `--accent-primary` | `#0B5D63` | `7.61:1` (AAA) |
| Secondary Grounded Accent (Ferric Laterite) | `--accent-earth` | `#8E3B23` | `7.50:1` (AAA) |

### Mode 2 — `Tactical OSINT` (1-Click WorldView Mode)

| Role | Token | Hex | Contrast vs Surface |
|---|---|---|---|
| Canvas (Malabar Night Obsidian) | `--bg-canvas` | `#0A1017` | Base |
| HUD Panel Surface | `--bg-surface` | `#131C27` | `1px solid #243447` |
| Primary Ink (Signal Mist) | `--ink-primary` | `#EDF3F8` | `15.35:1` (AAA) |
| Secondary Ink | `--ink-secondary` | `#96A9BB` | `7.41:1` (AAA) |
| Primary Signal (Luminous Backwater Cyan) | `--accent-primary` | `#38D4DE` | `9.52:1` (AAA) |
| Earth Signal (Warm Laterite Glow) | `--accent-earth` | `#E87654` | `6.85:1` (AA+) |

---

## 3. Semantic Status Encoding (Okabe-Ito Color-Blind Safe)

Every public-works and accountability status combines **distinct hue (`ΔE >= 11.0` across Protanopia/Deuteranopia/Tritanopia)**, **icon**, **line dash pattern on map layers**, **dark casing on light map tiles**, and a **clickable plain-English/Malayalam explainer drawer**:

| Status | Daylight Pill (Text / Bg) | Tactical Pill (Text / Bg) | Map Geometry Cue |
|---|---|---|---|
| **Active DLP Warranty** | `#0B5D63` / `#E1F3F2` | `#5EE2E8` / `#0D2C31` | Solid 3px casing line |
| **Expired DLP** | `#5A4A12` / `#F7F1DA` | `#E6C96E` / `#2B2511` | Dashed `[4, 3]` line |
| **Completed / Verified** | `#165B33` / `#E2F4E9` | `#6CE09C` / `#0F2D1D` | Solid filled node |
| **Ongoing Work** | `#154C8A` / `#E3EEF9` | `#74B9FF` / `#10243C` | Animated subtle dash |
| **Bill Pending (Treasury)** | `#8A4500` / `#FBF0E1` | `#F5AE52` / `#33200B` | Amber ring marker |
| **Stalled / Return to SPV** | `#8E3B23` / `#FBEAE5` | `#F28466` / `#361710` | Double-stroke alert casing |
| **HC Stayed (`WP(C)`/`PIL`)** | `#5B2C7A` / `#F2E9F8` | `#CFA0F0` / `#261533` | Diamond judicial badge |
| **Official Self-Reported** | `#3F4D54` / `#EBF0F2` | `#B2C2CC` / `#1D2730` | Dotted outline provenance pill |

---

## 4. Bilingual Typography & Indian Numeral Rules

- **English UI & Body:** Self-hosted `Public Sans` (`14px`–`16px` body, minimum `12px` metadata, never `<11px` badges; sentence case—avoid tracked ALL-CAPS eyebrows).
- **Malayalam Script (`U+0D00–U+0D7F`):** Self-hosted `Noto Sans Malayalam` (`>= 14.5px` body, **`line-height: 1.68`**, `letter-spacing: 0`) paired with `Anek Malayalam` (`line-height: 1.42`) for headings so stacked conjuncts (*koottaksharam*) and vowel signs (*chihnam*) never clip.
- **Editorial Headings (English):** `Newsreader` for long-form civic summaries and provenance notices.
- **Metrics & Currency (`JetBrains Mono`, `font-variant-numeric: tabular-nums`):**
  - Always format INR using Indian grouping (`en-IN`, Latin digits across both EN and ML modes): `₹12.4 Cr`, `₹48.5 L`, `₹8,654.00 Cr`, with exact rupee figures (`₹12,43,80,000`) accessible via tooltip/tap-popover.
  - Missing upstream values render strictly as `—` (never fabricated `₹0` or `0%`).

---

## 5. Cartography, Responsive Layout & Brand Motion

- **MapLibre GL JS v5 Native Vector Styling:** Replaces heavy multi-pass GLSL shaders with native MapLibre 2-pass vector line casings/glow in Tactical OSINT mode, free Western Ghats `raster-dem` hillshade, and `usePageVisible` pause for background tabs.
- **Responsive Layout:**
  - **Desktop (`>=1024px`):** Full-bleed interactive map canvas with a quiet left search/layer rail (`320px`, collapsible) and a right contextual Civic Inspector drawer (`400px`) opening on ward/road/project selection.
  - **Mobile (`<768px`):** Full-screen map, `16px` top bilingual search bar (preventing iOS auto-zoom), `44×44px` minimum touch targets, and a 3-detent bottom sheet (`peek` / `half` / `full`) that automatically lifts MapLibre/OSM attribution above the sheet chrome.
- **Brand Motion Principles (`prefers-reduced-motion` compliant):** Minimal smooth geometric SVG marks animated via variable-width calligraphic draw-on and subtle follow-through settle (plays once on initial splash load; reduced-motion renders the final static SVG immediately).
