# Ashareeri

**Open-source civic transparency and public-expenditure geospatial ledger for Kerala, India.**

Ashareeri consolidates scattered, publicly available government disclosures—from Union and State allocations down to Kerala's 14 districts, 140 Legislative Assembly constituencies, 20 Lok Sabha constituencies, 152 Block Panchayats, 941 Grama Panchayats, 87 Municipalities, 6 Municipal Corporations, and 20,999 Tier-1 wards—onto a single searchable, bilingual (**English / Malayalam**) OpenStreetMap-backed geospatial dashboard.

## Core Principles

- **Strictly Non-Partisan, Primary-Source Only:** No news aggregation, opinion, or editorial commentary. Every project, tender, road warranty, bill, legislative record, or public camera entry links directly to its authoritative upstream government record with exact retrieval and `as_of` dates. Official executive progress trackers are explicitly labeled as **Official Self-Reported Status** alongside independent statutory records.
- **Follow the Taxpayer Rupee:** Connect legislative promises, Assembly Q&As, Government Orders (Administrative & Technical Sanctions), e-tenders, contractor Defect Liability Periods (DLP), treasury bill queues, physical/financial progress, audit reports, and judicial stay orders into one auditable timeline.
- **Layman-First Map Exploration:** Seamless 3D globe-to-ward-to-street zoom built on **MapLibre GL JS v5**, **`@deck.gl/maplibre`**, and **OpenStreetMap PMTiles**—running with zero paid map API keys and crisp Malayalam (`name:ml`) labeling.
- **Passive Public Data & Zero Citizen PII:** All connectors access strictly unauthenticated, CAPTCHA-free public disclosures (RTI Act 2005 § 4, GODL-India, ODbL 1.0) with strict schema allowlisting to comply with India's Digital Personal Data Protection Act, 2023 (DPDP Act).

## Verified Public Data Planes

See [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the complete verified endpoint catalog, licensing boundaries, and technical architecture.

| Civic Plane | Primary Authoritative Sources | Granularity |
|---|---|---|
| **Local Self Government (LSGD) & Public Finance** | Kerala LSGD Plan Dashboard (`lsgkerala.gov.in/plandashboard/plan/`), Sulekha (`plan.lsgkerala.gov.in`), Bhuvan GeoMGNREGA (`nrega_phase2` + 3-stage photos), KSAD AIMS Audit Dashboard, CAG Kerala Audit Reports, Kerala DataHub, eGramSwaraj | 1,200 LSGIs, 23,612 gazetted wards, GPS asset level |
| **Roads, Pothole Accountability & Public Works** | Kerala PWD iROADS vector tiles (`8,921` sections / `31,296 km`) + DLP API, Kerala PRICE 3.0 (`17,066+` DLP works, cost variances, bill queues), KIIFB GIS (`3,267` projects + `699` road corridors), PMGSY DRRP (`34,766` rural roads), e-Tenders Kerala (GePNIC), JJM, LIFE Mission, MPLADS, SBM-G | Individual road section, corridor, habitation, ward |
| **Legislation, Government Orders, Courts & RTI** | 16th & 15th Kerala Legislative Assembly (`niyamasabha.org` bills, Q&As, Assurances, PAC reports), Digital Sansad JSON APIs, PRS India, LSGD & Finance GOs (`31,476+` orders), Kerala Gazette (Part I/Extraordinary), Kerala High Court Judgments (AWS Open Data Registry `WP(C)`/`PIL`), CMO Aggregate Grievance Dashboard, 3-Tier RTI Filing Router | State, 140 LACs, 20 PCs, Department, Project |
| **OSM Basemap, Streetlamps, Public Cameras & Telemetry** | OpenStreetMap & Mapathon Keralam (`494,079` roads, `5,700` streetlamps, `1,034` LSGIs), K-SMART 2025 Delimitation Wards, ISRO Bhuvan OGC WMS (`254` Kerala layers), Nilaavu LED Streetlight MIS (`518,810` demands), Safe Kerala MVD AI Camera Registry (`726` units), KSPCB Real-Time AQI (`18` stations), K-Fi Free Wi-Fi (`2,023` hotspots), KSDMA/KSEB Dam Levels (`37` dams), NDMA SACHET CAP Alerts | Street, pole, camera coordinate, ward, river basin |

## Phased Build Roadmap

1. **Phase 1 — Ward & Road Accountability Map:** Zero-key MapLibre v5 globe-to-ward client, 5-key Kerala geographic Rosetta Stone, PII-scrubbed 2025 ward PMTiles, PWD iROADS + PRICE 3.0 DLP road accountability inspector, KIIFB project/corridor overlay, and Safe Kerala AI camera registry.
2. **Phase 2 — LSGD & Rural Expenditure Ledger:** Daily LSGD Plan Dashboard & 15th Finance Commission sync, Sulekha project & DPC sanction index, Bhuvan GeoMGNREGA GPS assets, Nilaavu LED streetlight ward tracker, PMGSY rural roads, JJM/LIFE/MPLADS/SBM feeds, and KSAD/CAG audit links.
3. **Phase 3 — Legislation, Promises, Legal Stays & RTI Workbench:** KLA bills/assurances/Q&As, LSGD & Finance GOs, Gazette index, AWS Open Data Kerala High Court `WP(C)`/`PIL` stay tracker, CMO aggregate grievance stats, and client-side RTI Section 6(1) drafter routed to State, K-SMART (Local Body), or Central RTI portals.
4. **Phase 4 — India-Region Tender & Live Civic Telemetry Sync:** Automated India-egress sync for geo-fenced NIC/GePNIC/eGramSwaraj/KSDI feeds, MCA corporate contractor lookup (`data.gov.in`), and live KSPCB AQI / KSDMA dam / NDMA alert overlays.

## Repository Status

Ashareeri is currently transitioning from **Phase 0 (empirical public-data discovery & architecture specification)** into **Phase 1 implementation**. Contributions must follow [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

---

*Independent, non-commercial, non-partisan open-source civic software. Not affiliated with or endorsed by the Government of Kerala, the Government of India, or any political organization. See [`LEGAL.md`](LEGAL.md) and [`LICENSE`](LICENSE) for licensing, data attribution, and statutory safe-harbor notices.*
