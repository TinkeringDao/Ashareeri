<p align="center">
  <a href="https://ashareeri.tinkeringdao.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/brand/ashareeri-pop-wordmark-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="assets/brand/ashareeri-pop-wordmark-light.svg" />
      <img src="assets/brand/ashareeri-pop-wordmark-light.svg" alt="Ashareeri — Kerala Civic, Infrastructure and Public-Expenditure Atlas" width="480" />
    </picture>
  </a>
</p>

<h1 align="center">Ashareeri (അശരീരി)</h1>

<p align="center">
  <strong>Zero-login, cookie-free civic, infrastructure, and public-expenditure atlas for Kerala — in plain English and Malayalam.</strong>
</p>

<p align="center">
  <a href="https://ashareeri.tinkeringdao.dev"><img src="https://img.shields.io/badge/Live_Map-ashareeri.tinkeringdao.dev-0b5d63" alt="Open Live Map" /></a>
  <a href="#narangamittayi"><img src="https://img.shields.io/badge/Narangamittayi-100%25_Direct_to_Charity-d97706" alt="100% Direct to Charity" /></a>
  <a href="https://github.com/TinkeringDao/Ashareeri/actions/workflows/ci.yml"><img src="https://github.com/TinkeringDao/Ashareeri/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/TinkeringDao/Ashareeri/actions/workflows/security.yml"><img src="https://github.com/TinkeringDao/Ashareeri/actions/workflows/security.yml/badge.svg" alt="Security" /></a>
  <a href="https://doi.org/10.5281/zenodo.24615300"><img src="https://zenodo.org/badge/DOI/10.5281/zenodo.24615300.svg" alt="Zenodo DOI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
</p>

<p align="center">
  <a href="https://ashareeri.tinkeringdao.dev">Open Live Map</a> ·
  <a href="#capabilities">Capabilities</a> ·
  <a href="#run-locally">Run Locally</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="https://github.com/TinkeringDao/Ashareeri/issues/new?template=data-correction.yml">Fix a Public Record</a> ·
  <a href="docs/CONTRIBUTING.md">Student &amp; Contributor Guide</a>
</p>

---

Public records across Kerala — road contractor warranties, ward boundaries, live power demand, dam rule curves, deposit insurance rules, and state budget allocations — are already public, but scattered across dozens of separate portals and PDFs. **Ashareeri** reconciles them onto one MapLibre GL v5 civic atlas covering **`20,999` wards** (`1,034` local bodies and `78` taluks), **`22` switchable layers**, a **15-tool desktop rail**, and a **4-pillar mobile dock** (`Money`, `Safety`, `Report`, `GovOps`) with zero accounts, zero cookies, and direct primary `.gov.in` citations.

<p align="center">
  <a href="https://ashareeri.tinkeringdao.dev">
    <img src="docs/screenshots/01-civic-daylight-overview.jpg" alt="Ashareeri statewide Civic Daylight view with 22 switchable layers and 15-tool citizen rail" width="100%" />
  </a>
</p>

<a id="capabilities"></a>
## Capabilities

### 1. Wards, Roads, Power Grid & Rail Corridors

- **Wards, Satellite Plot Checks & PWD Road Warranties:** Search any street or ward in English, Manglish (`Fort Kochi`, `Edappally`), or Malayalam (`ഫോർട്ട് കൊച്ചി`); toggle hybrid satellite labels + OpenSeaMap seamarks; run 1-click plot checks (`IGR Fair Value`, `Ente Bhoomi`, `K-SMART`, `KSDMA`); and inspect `8,921` Kerala PWD road sections (`31,296 km`), `699` KIIFB corridors, NH-66 / NH-544, `696` Safe Kerala AI cameras, and active **Defect Liability Period (`DLP`)** contractor warranties.
- **Live Power Grid & `IST`-Animated 3D Rail:** Track **Vidyut PRAVAH** 15-minute MW demand, **SLDC Kerala** daily consumption & KSEB hydel reservoir storage, domestic KSERC bill slabs, and `12` mapped 400/220 kV substations — alongside OSM broad-gauge rail tracks, `34` stations (with GRP/RPF & `139` contacts), `IST`-scheduled 3D trains, and `14` KSRTC Swift hubs.

<p align="center">
  <img src="docs/screenshots/02-fort-kochi-ward-satellite-plot-check.jpg" alt="Ward 1 Fort Kochi hybrid satellite view and plot check" width="49%" />
  <img src="docs/screenshots/03-roads-pwd-warranty-kiifb-kochi.jpg" alt="Kochi PWD road warranties, NH-66, and KIIFB corridors" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/04-kseb-live-power-grid-reservoirs.jpg" alt="SLDC and Vidyut PRAVAH live Kerala power grid and hydel reservoirs" width="49%" />
  <img src="docs/screenshots/08-rail-tracks-3d-trains-kochi.jpg" alt="Kochi rail tracks, 3D train 16603, and Ernakulam Junction ERS inspector" width="49%" />
</p>

### 2. Citizen Finance, State Budget & Everyday Prices

- **Deposit Safety, `₹100` Budget Breakdown & Prices:** Compare sovereign-backed (`Post Office`, `Treasury TSB`), **RBI DICGC `₹5 Lakh`-insured** banks, and uninsured `PACS` deposits alongside verified public rates (`RBI Repo`, `SCSS`, `KSFE`, `PPF`) and `IGR`/`MVD` tax slabs; inspect Kerala's **FY 2026–27 State Budget (`₹2,27,567 Cr`)** per `₹100` of spending; and check daily Kerala `22K` gold (*Pavan*) + **Supplyco** subsidized grocery rates.

<p align="center">
  <img src="docs/screenshots/05-citizen-finance-deposit-safety-ladder.jpg" alt="3-tier Deposit Safety Ladder and verified public interest rates" width="49%" />
  <img src="docs/screenshots/07-state-budget-100-rupee-breakdown.jpg" alt="FY 2026-27 Kerala State Budget per 100 rupees" width="49%" />
</p>

### 3. Tactical Sky/Sea OSINT, Dam Safety & Bilingual Malayalam Mode

- **Live ADS-B Flights, Maritime EEZ & Disaster Triage:** Switch to **Tactical OSINT Dark Mode** for 3-upstream ADS-B flight tracking (`TRV`, `COK`, `CCJ`, `CNN`), `31` ports/harbours, `10` Kochi Water Metro terminals, `13` DGLL lighthouses, and **Global Fishing Watch (`GFW v3`)** Kerala EEZ activity. Activate **3D Disaster Triage** for **Mullaperiyar (`142 ft` rule-curve watch)**, `38` dam alert tiers, `212` GSI/KSDMA landslide sites, IMD `10m` Doppler radar (`TVM`/`Kochi`), and full `smc/mlmorph`-verified **Malayalam + Kollavarsham** map/UI mode.

<p align="center">
  <img src="docs/screenshots/09-tactical-sky-ports-cial-flights.jpg" alt="Tactical OSINT Dark mode over Cochin International Airport CIAL" width="49%" />
  <img src="docs/screenshots/10-safety-dams-mullaperiyar-3d.jpg" alt="Mullaperiyar Dam 3D terrain watch and hydel storage" width="49%" />
</p>

### 4. District SitReps, Grievance Routers, `₹10` RTI & 6-Hour Feed Monitor

- **GovOps SitReps, Help Routers & RTI Kit:** Print 1-page **`A4` District SitReps** across all 14 districts (KIIFB SPV bottlenecks, SCRB/VACB/CAG disclosures, statutory G.O.s); route street complaints in 3 seconds (`PWD4U`, `KSEB 1912`, `KWA 1916`, `K-SMART`, `Vimukthi` de-addiction & `NDPS Sec. 64A`, `VACB 1064`, `KASP` hospitals); draft pre-addressed **`₹10` (`₹0` BPL) bilingual RTI applications**; and monitor `20` autonomous 6-hour data feeds + live `.gov.in` portal uptime.

<p align="center">
  <img src="docs/screenshots/13-district-govops-sitrep-kiifb.jpg" alt="Printable A4 District SitRep and KIIFB bottleneck bars" width="49%" />
  <img src="docs/screenshots/15-pipeline-monitor-portal-uptime.jpg" alt="Autonomous 6-hour pipeline monitor and GoK portal uptime" width="49%" />
</p>

<a id="narangamittayi"></a>
> **Gift a Narangamittayi Forward (`0%` Cut):** Ashareeri runs zero ads and collects zero donations. Its charity-forward drawer links directly to the official `80G` / `FCRA` / `501(c)(3)` portals of **Pallium India**, **Alpha Palliative Care**, **ASHWINI**, **Aravind Eye Care**, **Seva Foundation**, and **The Satsang Foundation**.

<a id="run-locally"></a>
## Run Locally

Prerequisites: **Bun** (or Node.js 20+), **npm**, and **Python 3.10+**.

```bash
python3 scripts/sync_phase1_data.py              # Sync verified public datasets into apps/web/public/data/
cd apps/web && bun install && bun run dev        # Start local dev server on http://127.0.0.1:5173/

# Verification suite (compliance kernel + web typecheck, unit tests, and static build)
npm --prefix ../../packages/compliance test
bun run typecheck && bun run test && bun run build
```

<a id="architecture"></a>
## Architecture & Safeguards

- **Web Client (`apps/web/`)** — React 19, TypeScript, Tailwind CSS v4, and MapLibre GL JS v5 over OpenFreeMap vector tiles, Esri World Imagery hybrid street labels, AWS Terrarium 3D elevation, Okabe-Ito color-blind-safe markers, and client-side Manglish + Malayalam chillu search across `25,000+` entities.
- **Compliance & Quorum Kernel (`packages/compliance/`)** — Zero-dependency TypeScript package enforcing allowlist-first DPDP Act 2023 / GDPR PII scrubbing, bilingual factual neutrality checks, hijacked-domain denylisting, 2 MiB streaming caps, and 2-of-N District Verifier Quorum validation (`<= 50 m` Panoramax proximity, 90-day decay, 48h pre-poll freeze).
- **SSRF-Hardened Edge Proxy (`functions/api/`)** — 19 pinned Cloudflare Pages Function routes with `redirect: "manual"`, 3xx & HTML-masquerade rejection, canonical cache keys, and IP-stripped (`$ip: null`) crash/Web Vitals ingest.
- **Static Atlas & Standalone Self-Hosting (`scripts/generate_seo_pages.py`)** — Emits `1,074+` PII-scrubbed static HTML/JSON/XML pages (`1,034` LSGI pages, `/llms.txt`, split sitemaps). Builds run standalone on any static host (`Nginx` / `Apache`) with `0` outbound telemetry when `POSTHOG_PROJECT_KEY` is unset (`VITE_DISABLE_TELEMETRY=true`).

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — 5-key Kerala administrative reconciliation (`LGD` / `SEC` / `LSGD` / `Election` / `Wikidata`), edge caching, and security boundaries.
- [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) — Catalog of 70+ Kerala State and Union public datasets, open licenses, and retired-domain denylist.
- [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) — Civic Daylight and Tactical OSINT tokens and color-blind-safe palette.
- [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) · [`CITATION.cff`](CITATION.cff) · [`TRANSPARENCY_LOG.md`](TRANSPARENCY_LOG.md) · [`LEGAL.md`](LEGAL.md)

## Contributors

- **Eldhose ([@Vikk20](https://github.com/Vikk20))** — SLDC Kerala sync timeout fix ([#156](https://github.com/TinkeringDao/Ashareeri/pull/156))

---

*Maintained by **[TinkeringDao Labs](https://tinkeringdao.dev)** (`hello@tinkeringdao.dev`) under [`Apache-2.0`](LICENSE). Independent, non-commercial, non-partisan open-source software; not affiliated with the Government of Kerala or the Government of India.*
