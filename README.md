<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/ashareeri-motion-tactical.gif" />
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/ashareeri-motion-daylight.gif" />
    <img src="assets/brand/ashareeri-motion-daylight.gif" alt="Ashareeri — Kerala Open Civic & Public-Expenditure Ledger" width="640" />
  </picture>
</p>

# Ashareeri

**Open-source civic transparency and public-expenditure geospatial ledger for Kerala, India.**

Ashareeri consolidates scattered, publicly available government disclosures—from Union and State allocations down to Kerala's 14 districts, 140 Legislative Assembly constituencies, 20 Lok Sabha constituencies, 152 Block Panchayats, 941 Grama Panchayats, 87 Municipalities, 6 Municipal Corporations, and 20,999 Tier-1 wards—onto a single searchable, bilingual (**English / Malayalam**) OpenStreetMap-backed geospatial dashboard.

## Core Principles

- **Strictly Non-Partisan, Primary-Source Only:** No news aggregation, opinion, or editorial commentary. Every project, tender, road warranty, bill, legislative record, or public camera entry links directly to its authoritative upstream government record with exact retrieval and `as_of` dates. Official executive progress trackers are explicitly labeled as **Official Self-Reported Status** alongside independent statutory records.
- **Follow the Taxpayer Rupee:** Connect legislative promises, Assembly Q&As, Government Orders (Administrative & Technical Sanctions), e-tenders, contractor Defect Liability Periods (DLP), treasury bill queues, physical/financial progress, audit reports, corporate CSR, and judicial stay orders into one auditable timeline.
- **Dual-Mode Layman + OSINT Experience:** Built on **MapLibre GL JS v5**, **`@deck.gl/maplibre`**, and **OpenStreetMap PMTiles** with zero paid map API keys—defaulting to a high-sunlight **Civic Daylight** interface with crisp Malayalam/English legibility and offering a 1-click **Tactical OSINT** dark-map mode.
- **Passive Public Data & Zero Citizen PII:** All connectors access strictly unauthenticated, CAPTCHA-free public disclosures (RTI Act 2005 § 4, GODL-India, ODbL 1.0) with strict schema allowlisting to comply with India's Digital Personal Data Protection Act, 2023 (DPDP Act).

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Geospatial engine, Kerala 5-key Rosetta Stone, 4-stack Point-in-Polygon resolver, OCDS 1.1 ledger schema, and two-tier ingestion architecture.
- [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) — Complete verified catalog of **70+ public Kerala & Union data sources** across 8 civic transparency planes (LSGD/Finance, Roads/Works/Tenders, Legislation/GOs/Courts/RTI, OSM/Streetlamps/Cameras/Telemetry, Essential Services [Education/Health/Supplyco/Power/Water/Mobility], Environment/Quarries/CRZ/Landslides/CSR/PSUs, and free Sentinel-2/Panoramax verification).
- [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) — Dual-Mode (`Civic Daylight` + `Tactical OSINT`) tokens, WCAG AA/AAA & Okabe-Ito status system, political-hue neutrality firewall, and bilingual Malayalam/English typography rules.

## Phased Build Roadmap

1. **Phase 1 — Ward & Road Accountability Map:** Zero-key MapLibre v5 globe-to-ward client, 5-key Kerala geographic Rosetta Stone, PII-scrubbed 2025 ward PMTiles, PWD iROADS + PRICE 3.0 DLP road accountability inspector, KIIFB project/corridor overlay, and Safe Kerala AI camera registry.
2. **Phase 2 — LSGD, Essential Services & Rural Expenditure Ledger:** Daily LSGD Plan Dashboard & 15th Finance Commission sync, Sulekha project & DPC sanction index, Bhuvan GeoMGNREGA GPS assets, Nilaavu LED streetlights, PMGSY rural roads, Sametham schools, eHealth/Supplyco/Irrigation/NWDP, JJM/LIFE/MPLADS/SBM, and KSAD/CAG audits.
3. **Phase 3 — Legislation, Promises, Environment, Courts & RTI Workbench:** KLA bills/assurances/Q&As, LSGD & Finance GOs, Gazette index, NCSCM CRZ/wetlands, GSI landslides, DMG KOMPAS quarries, PARIVESH EC/FC, CSRXchange, CMDRF, AWS Open Data Kerala High Court `WP(C)`/`PIL` stays, Sentinel-2/Panoramax verification, and 3-tier client-side RTI Section 6(1) drafter.
4. **Phase 4 — India-Region Tender & Live Civic Telemetry Sync:** Automated India-egress sync for geo-fenced NIC/GePNIC/eGramSwaraj/KSDI/UDISE+/IGR feeds, MCA corporate contractor lookup (`data.gov.in`), and live KSPCB AQI / KSDMA dam / NDMA alert overlays.

## Repository Status

Ashareeri is currently transitioning from **Phase 0 (empirical public-data verification, architecture & design system specification)** into **Phase 1 implementation**. Contributions must follow [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

---

*Independent, non-commercial, non-partisan open-source civic software. Not affiliated with or endorsed by the Government of Kerala, the Government of India, or any political organization. See [`LEGAL.md`](LEGAL.md) and [`LICENSE`](LICENSE) for licensing, data attribution, and statutory safe-harbor notices.*
