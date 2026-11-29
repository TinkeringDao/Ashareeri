# Ashareeri Brand & Motion Guidelines

**Mark Name:** `Humanist a` (Sculpted Lowercase Aperture)  
**License:** `Apache-2.0` (see [`../../LICENSE`](../../LICENSE))

---

## 1. Symbol Meaning

- **Aperture (`#141E22` / `#EDF3F8`):** A sculpted lowercase `a` whose rounded bowl acts as a transparent civic lens.
- **Origin Dot (`#B84A27` / `#E87654`, Ferric Laterite):** The citizen and local ward at the center of the record.
- **Beacon Dot (`#0E7C7B` / `#38D4DE`, Vembanad Backwater Teal):** The verified public record opening cleanly outward.

---

## 2. Master Files

| File | Purpose |
|---|---|
| `ashareeri-wordmark.svg` | Primary bespoke calligraphic full wordmark (`Civic Daylight`, pure vector paths, zero `<text>`) |
| `ashareeri-wordmark-tactical.svg` | Reversed full calligraphic wordmark (`Tactical OSINT`, optically thinned `4%`) |
| `ashareeri-wordmark-mono-black.svg` / `white.svg` | Monochrome full calligraphic wordmark variants |
| `ashareeri-mark.svg` | Standalone `Humanist a` aperture icon for square avatars & badges (`Civic Daylight`) |
| `ashareeri-mark-tactical.svg` | Reversed standalone `Humanist a` symbol (`Tactical OSINT`, optically thinned `4%`) |
| `ashareeri-mark-small.svg` | Optical small-size cut (`16–32 px`, weighted `+14%` for browser favicons) |
| `ashareeri-mark-mono-black.svg` / `white.svg` | Single-color print, watermark, and high-contrast monochrome uses |
| `ashareeri-pop-wordmark-light.svg` / `-dark.svg` | Animated pop-art comic-cloud hero wordmarks (`#FFE600` puff, `#FF1E8E` origin dot, `#00B8FF` live beacon) |
| `ashareeri-motion.html` | Interactive standalone browser motion study |
| `../icons/` | Production `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `maskable-512.png`, `site.webmanifest` |

---

## 3. Clear Space, Scale & Color Rules

- **Clear Space:** Maintain minimum padding equal to the diameter of the central origin dot (`37` units on the `256×256` grid) on all four sides.
- **Minimum Size:** `16 × 16 px` digital (use `ashareeri-mark-small.svg` below `32 px`); `12 mm` print.
- **Approved Backgrounds:** Mineral Lime-Ivory (`#F5F6F2`), Pure White (`#FFFFFF`), Malabar Night Obsidian (`#0A1017`), or HUD Surface (`#131C27`).
- **Misuse:** Never recolor the mark in Kerala political-front hues (`#EE0000`, `#0078FF`, `#FF9933`, `#33CC00`), never stretch or rotate the mark, never add drop shadows or neon blur halos, and never loop the splash reveal continuously inside an active map view.

---

## 4. Motion Choreography Specification

1. **Staging Order (`1700 ms` splash / `600 ms` header reveal):**
   - `0–22%`: Laterite origin dot pops at the aperture center (`easeOutBack`).
   - `12–64%`: Calligraphic bowl uncoils counter-clockwise around the origin dot with subtle dying brush sway (`easeInOutCubic`).
   - `48–84%`: Right stem glides smoothly downward and flicks outward.
   - `72–96%`: Vembanad Teal truth beacon settles with elastic follow-through (`easeOutBack`).
   - `58–94%`: Wordmark settles horizontally into alignment (`easeOutExpo`).
2. **Accessibility (`prefers-reduced-motion: reduce`):** Skip animation immediately and render the exact verified static SVG (Final Frame Contract).
