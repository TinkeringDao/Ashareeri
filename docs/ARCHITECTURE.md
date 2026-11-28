# Ashareeri System Architecture

## 1. Design Philosophy

Ashareeri is designed as a **zero-API-key, edge-cached, strictly non-partisan civic geospatial platform** capable of rendering smoothly on desktop and mid-range mobile browsers across Kerala without placing direct scraping load on public government servers.

```text
+------------------------------------------------------------------------------+
|                   ASHAREERI WEB CLIENT (Apache-2.0 SPA)                      |
|  React 19 + TypeScript + Vite + Tailwind v4 + Bilingual i18n (EN / ML)       |
|  +----------------------------------+  +----------------------------------+  |
|  | MapEngine (Deep Module)          |  | Civic Inspector & Ledger HUD     |  |
|  | - MapLibre GL JS v5              |  | - Bilingual Search (EN / ML)     |  |
|  |   (3D Globe -> Mercator z0..z22) |  | - 4-Stack Spatial Context Drawer |  |
|  | - Free Raster-DEM 3D Terrain     |  | - PWD DLP & Contractor Inspector |  |
|  | - PMTiles Vector Basemap         |  | - LSGI / KIIFB / OCDS Ledger     |  |
|  |   (+ OpenFreeMap / Satellite)    |  | - GO / Gazette / HC Stay Links   |  |
|  | - @deck.gl/maplibre Overlay      |  | - Client-Side RTI Sec. 6 Helper  |  |
|  | - Panoramax / KartaView Strip    |  | - Mandatory Source Provenance    |  |
|  +-----------------+----------------+  +----------------------------------+  |
+--------------------+---------------------------------------------------------+
                     | HTTPS (Static JSON / HTTP Range PMTiles / DuckDB-Parquet)
+--------------------v---------------------------------------------------------+
|                STATIC EDGE CDN & API GATEWAY (Zero-Serverless Lock-In)       |
|  - PMTiles Archives: kerala-basemap, kerala-admin-2025, kerala-roads,        |
|    kerala-civic (AI cameras, streetlights, K-Fi, dams, CAAQMS)               |
|  - Pre-Built Per-LSGI JSON Ledgers & Bilingual FTS Index                     |
|  - Strict 2xx-Only Edge Cache + Socket-Level Rate Limiting                   |
|  - Server-Registered Media Proxy (/api/v1/media/:id, pinned allowlist only;  |
|    ZERO arbitrary ?url= SSRF proxy parameters)                               |
+--------------------+---------------------------------------------------------+
                     | Polite Scheduled Batch Sync (>=1.5s/req, ETag/Hash Diff)
                     | Mandatory DPDP Act 2023 Allowlist PII Scrubber
                     | Automated Unit-Sanity & Factual-Copy Validation
+--------------------v---------------------------------------------------------+
|               TWO-TIER PASSIVE PUBLIC DATA INGESTION                         |
|  - Tier-1 (Global Egress): Plan Dashboard, Sulekha, PWD iROADS, PRICE 3.0,   |
|    KIIFB GIS, Bhuvan GeoMGNREGA/WMS, Niyamasabha, Digital Sansad, LSGD GOs,  |
|    Nilaavu, KSPCB AQI, K-Fi, KSDMA/KSEB Dams, AWS Open Data Kerala HC        |
|  - Tier-2 (India Egress): e-Tenders Kerala (GePNIC zero-CAPTCHA org feed),   |
|    eGramSwaraj GeoTag, KSDI/OpenSDI OGC layers, Budget Portal, OGD API       |
+------------------------------------------------------------------------------+
```

---

## 2. Geospatial Engine & Zoom Continuity

- **MapLibre GL JS v5 + `@deck.gl/maplibre` + PMTiles:** Provides continuous zoom from a statewide 3D globe perspective (`z0–z6`) directly down to individual panchayat wards, culverts, streetlights, and road sections (`z18–z22`) with native Malayalam (`name:ml`) vector labels, free 3D Western Ghats terrain (`raster-dem`), and zero commercial tile API keys.
- **Height-Banded Level-of-Detail (LOD):**
  - `z6–z9` (State/District): District fiscal choropleths, KIIFB road corridors, dam storage, CAAQMS air quality.
  - `z10–z12` (LAC/LSGI): 1,034 Tier-1 LSGI polygons, Sulekha/Nilaavu completion rings, PWD highway networks, Safe Kerala AI camera clusters.
  - `z13–z15` (Ward): 20,999 K-SMART 2025 ward boundaries, PMGSY rural roads, GeoMGNREGA project pins, PWD DLP road segments.
  - `z16–z22` (Street): Individual OSM road surface/smoothness tags, streetlights (`highway=street_lamp`), K-Fi hotspots, and open street-level photos (Panoramax / KartaView).

---

## 3. The Kerala Rosetta Stone & Four-Stack Point-in-Polygon Resolver

Kerala civic datasets use **three conflicting district numbering orders** and **non-nested administrative/electoral hierarchies**:

- **District IDs:** LSGD/SEC/Nilaavu run South → North (`01` Thiruvananthapuram .. `14` Kasaragod); Census 2011 and ECI run North → South (`01`/`588` Kasaragod .. `14`/`601` Thiruvananthapuram); National LGD runs alphabetically (`554` Alappuzha .. `567` Wayanad; State Code `32`).
- **State Codes across Portals:** LGD / JJM = `32`; MGNREGA / Bhuvan / SBM-G = `16`; ECI = `S11`; MPLADS e-Sakshi = `36`; CAG = `77`; eCourts High Court of Kerala = `32_4`.
- **Canonical 5-Key LSGI Dimension (`dim_lsgi`):** Every Local Self Government Institution joins deterministically across `sec_lsgi_code` (6-char, e.g. `G14009`), `sulekha_lsgi_code` (7-char, e.g. `G140102`), `sulekha_lb_id` (int), `lgd_code` (int, e.g. `221285`), `mgnrega_panchayat_code` (10-char), and `osm_relation_id` (OSM `boundary=local_authority` + `admin_level=8`).
- **Four Parallel Orthogonal Spatial Stacks:** Because Assembly Constituencies (140 LACs) and Parliamentary Constituencies (20 PCs) cross District borders (e.g., Kothamangalam LAC lies in Ernakulam District but belongs to Idukki PC) and Revenue Villages (`1,533+`) do not nest 1:1 with Grama Panchayats (`941`), any map click `(lat, lon)` runs four independent Point-in-Polygon lookups:
  1. **LSG Governance Stack:** 2025 Ward (`20,999`) → Tier-1 LSGI (`1,034`) → Block (`152`) → District (`14`).
  2. **Revenue Stack:** Revenue Village (`1,533+`) → Mapped Taluk (`61` OSM polygons / `78` statutory taluks) → District (`14`).
  3. **Electoral Stack:** Assembly Constituency (`140` LAC → MLA) + Parliamentary Constituency (`20` PC → MP).
  4. **Infrastructure & Hazard Stack:** River Basin / Monitored Dam (`38` incl. Mullaperiyar Watch) / KSPCB CAAQMS AQI (`9`) / Safe Kerala AI Camera (`696`) / Public Universities, Medical & Engineering Campuses (`50`).

---

## 4. Unified Public-Works & Accountability Schema (`OCDS 1.1`)

All capital works, road repairs, tenders, and grants normalize into two core tables:

1. **`roads_network` (LineString / MultiLineString → PMTiles):** Merges Kerala PWD iROADS (`8,921` NH/SH/MDR sections), PMGSY DRRP (`34,766` rural roads), KIIFB transport corridors (`699`), and OSM road geometry (`494,079` ways) with `owner_agency`, `accountability_status` (`ACTIVE_DLP`, `EXPIRED_DLP`, `UNDER_CONSTRUCTION`, `ROUTINE_MAINT`), `dlp_end_date`, `contractor_name`, and official PWD division/section contact.
2. **`public_works_ocds` (Parquet + Per-LSGI JSON):** Normalizes Sulekha, PRICE 3.0, KIIFB, GePNIC, GeM, GeoMGNREGA, JJM, LIFE Mission, SBM-G, PMAY-U, and MPLADS/MLALADS records with `ocid`, `scheme_tag`, `amounts_inr` (`as_sanctioned`, `ts_sanctioned`, `estimate_pac`, `agreed_pac`, `final_bill_paid`), milestone dates, `status_raw`, `status_normalized`, `provenance_class`, `source_url`, and `as_of_date`.

---

## 5. Security, Privacy, Neutrality & Licensing Invariants

- **Two-Tier Passive Public Data Ingestion (Strict Private-Key Air-Gap):**
  - **Tier-1 (Public / Zero-Key Global Egress):** Runs openly in CI or locally with **zero paid or private API keys** against unauthenticated `.gov.in` endpoints (`Plan Dashboard`, `Sulekha`, `PWD iROADS`, `PRICE 3.0`, `KIIFB GIS`, `Bhuvan`, `Niyamasabha`, `Sansad`, `LSGD GOs`, `Nilaavu`, `KSPCB`, `K-Fi`, `KSDMA`, `AWS Kerala HC`).
  - **Tier-2 (Private Out-of-Repo Runner -> Static R2 Artifacts):** Optional collectors requiring India-region egress or private user-funded API credentials (such as `DATA_GOV_IN_API_KEY`, private cloud ingestion tokens, or R2 write keys) execute **strictly on an isolated private runner outside the public client and Git repository**. The private runner scrubs all output through `@ashareeri/compliance` and publishes **only static, key-free `.pmtiles` / `.json` artifacts** to Cloudflare R2 (EU jurisdiction bucket, `.r2.dev` disabled, served behind custom-domain Cache Rules and per-IP WAF rate limits). Browser bundles (`VITE_*`) and public Git history **never** contain API tokens or R2 write credentials.
- **Peer-Verified Ground-Truth Layer (`Verified Field Check`):** Alongside immutable **`Official Portal Record`** values, citizens may submit structured physical observations (`SURFACE_DAMAGED`, `UNPAVED`, `WORK_NOT_VISIBLE_AT_GPS`, `STREETLIGHT_OUT`, `WATERLOGGING`, `IN_PROGRESS`, `VERIFIED_INTACT`) backed by auto-blurred **Panoramax** street imagery (`api.panoramax.xyz` / `panoramax.openstreetmap.fr`). Entries require a cryptographically signed **2-of-N District Verifier Quorum** (`data/verifiers/VERIFIERS.json`), reject all free-text commentary, auto-decay after **90 days** (or upon a newer official completion date), freeze during **48-hour pre-election silence windows** (`RPA 1951 § 126`), and compile into static data artifacts with zero user database.
- **Unit & Snapshot Integrity Assertions:** Automated tests enforce unit consistency (for example, normalizing fields published in Rupees vs Crores) and forbid merging financial snapshots from different `as_of_date` vintages without explicit provenance tags.
- **Factual Neutrality Gate:** All UI labels, status pills, and documentation remain strictly empirical (`DLP Active until YYYY-MM-DD`, `Return to SPV`, `Bill Pending`, `Official Self-Reported Status`) with zero partisan or defamatory phrasing.
- **Code vs. Data License Separation:** Source code in this repository is licensed under `Apache-2.0`. External open datasets (OpenStreetMap `ODbL 1.0`, `GODL-India`, `CC BY 4.0`, `CC0-1.0`) are compiled as separate data artifacts accompanied by a runtime `ATTRIBUTION.json` manifest displayed in-app.
- **Zero-Cookie Edge Health & Observability (`GDPR Art. 13` / `TTDSG § 25`):** Operational health and performance diagnostics rely strictly on `GET /api/health` (verifying static dataset vintage `retrieved_at <= 24h`), `Server-Timing: edge;dur=<ms>` response headers, bounded route-bucket edge logs (`classifyApiRouteBucket`, stripping all query parameters, coordinates, path IDs, IP addresses, and user-agents), and aggregate server-side CDN counters — with zero browser cookies and zero client-side JavaScript analytics beacons.
