# Legal, Open-Data Licensing, Privacy, & Regulatory Policy (`Ashareeri`)

This document establishes the legal, open-data attribution, privacy, non-partisanship, defensive prior-art, and regulatory policy governing **Ashareeri**, published by **[TinkeringDao Labs](https://tinkeringdao.dev)** under [`TinkeringDao`](https://github.com/TinkeringDao).

---

## 1. Independent Non-Commercial, Non-Partisan Open-Source Project

Ashareeri is an **independent, non-commercial, non-partisan, community-developed free and open-source civic transparency platform** designed solely to organize and visualize publicly disclosed government expenditure, infrastructure works, legislative records, and open geospatial data for Kerala, India.

- **No Official Affiliation or Political Alignment:** Ashareeri is **not affiliated with, authorized by, sponsored by, or endorsed by** the Government of Kerala, the Government of India, any Local Self Government Institution (LSGI), any statutory authority, or any political party or coalition.
- **Indicative Referencing Only:** Official department names, portal names, scheme titles, and public agency designations are referenced strictly to identify the primary authoritative source of each public record (`Article 14(1)(c) of Regulation (EU) 2017/1001`, `15 U.S.C. § 1115(b)(4)`). Zero government emblems, official seals, or proprietary trademarks are claimed or redistributed as endorsements.

---

## 2. Public-Data Provenance & Third-Party Dataset Licenses

The `Apache-2.0` license in [`LICENSE`](./LICENSE) covers **original source code and documentation authored in this repository only**. External public datasets fetched at runtime or referenced by connectors remain governed by their respective licenses and statutory terms:

- **Government of India & Government of Kerala Open Data (`GODL-India` / `NDSAP` / `RTI Act, 2005 § 4`):** Official public-sector records retrieved from open portals (such as `data.gov.in`, `kerala.data.gov.in`, `egramswaraj.gov.in`, `lsgkerala.gov.in`, `kiifb.org`, `gis.kiifb.org`, `niyamasabha.org`, `pwdrmms.kerala.gov.in`, `price.kerala.gov.in`, `ksdi.kerala.gov.in`, `mausam.imd.gov.in`, and Government Orders) are published for public transparency under the National Data Sharing and Accessibility Policy (NDSAP), the Government Open Data License - India (GODL-India), and Section 4 proactive disclosure mandates of the Right to Information Act, 2005. Every record displayed by Ashareeri must preserve its source attribution, retrieval timestamp, and direct upstream URL.
- **Meteorological & Satellite Open Imagery (`IMD` & `© EUMETSAT`):** Live Doppler weather radar (`sri`, `caz`, `ppi`, `pac`, `vp2`) and INSAT-3DR sector scans are sourced from the India Meteorological Department (`mausam.imd.gov.in` under `GODL-India`). Indian Ocean Data Coverage (`msg_iodc`) geostationary satellite imagery cropped over Kerala and the Lakshadweep Sea is sourced via EUMETSAT View WMS (`view.eumetsat.int`) under the **EUMETSAT Data Policy** (`© EUMETSAT`).
- **OpenStreetMap (`ODbL 1.0`):** Map tiles, vector geometry, administrative boundaries, road networks, streetlamp locations, and community-mapped civic features derived from OpenStreetMap (including Mapathon Keralam contributions) are © OpenStreetMap contributors and governed by the **Open Database License (ODbL) 1.0**.
- **Wikimedia Commons & Panoramax Open Photographs (`CC BY-SA` / `CC BY` / `CC0`):** Landmark and street-level POI thumbnails are referenced strictly as open-licensed external URLs (`upload.wikimedia.org`, `thumb.wikimedia.org`, `panoramax.openstreetmap.fr`) with zero binary media stored in this repository, preserving creator attribution, license short-name, and source description links on every card.
- **Third-Party Open-Source Software:** Any reusable library or reference pattern incorporated into Ashareeri is strictly verified for `Apache-2.0` / `MIT` / `BSD` license compatibility, with full copyright notices preserved in `NOTICE` or package metadata.

---

## 3. Passive Public-Access Boundary & Non-Circumvention

Ashareeri connectors operate **strictly within lawful, passive, unauthenticated public-access boundaries** (`Directive 2009/24/EC`, `17 U.S.C. § 1201`, `18 U.S.C. § 1030 (CFAA)`, and India's `Information Technology Act, 2000 §§ 43, 66`):

- **Zero Authentication Bypass or CAPTCHA Circumvention:** Connectors never bypass login walls, circumvent CAPTCHAs or anti-bot challenges, exploit private internal endpoints, or scrape unauthorized portals.
- **Rate-Limited & Respectful Sync:** Public portals are accessed exclusively via cached, rate-limited, polite batch synchronization or official open APIs/WMS/WFS feeds to avoid placing excessive load on civic infrastructure.
- **Public Cameras & Infrastructure Safety:** Camera layers display **only** officially published public camera registries (e.g., statutory traffic/AI camera location lists or OSM `man_made=surveillance` nodes) and officially public live streams explicitly published for public viewing. Scanning private IP ranges, accessing unsecured private CCTV devices, or publishing restricted security-sensitive facility details is strictly prohibited.

---

## 4. Citizen Privacy & Zero Personal Data (`DPDP Act, 2023` & `GDPR`)

Ashareeri tracks **public funds, institutional performance, and public assets—never private citizens**:

- **Zero Citizen PII:** Connectors and datasets must strictly exclude private citizen names, Aadhaar numbers, phone numbers, residential addresses, bank account details, or personal grievance petitioner identities (for example, when aggregating public grievance or welfare scheme statistics, only anonymized aggregate counts or institutional public-works metadata are retained).
- **Compliance Alignment:** Data pipelines are designed to comply with India's **Digital Personal Data Protection Act, 2023 (DPDP Act)** and the **EU General Data Protection Regulation (`Regulation (EU) 2016/679`)**. Any inadvertent inclusion of personal data in an upstream public source must be redacted prior to ingestion and may be reported via [`SECURITY.md`](./SECURITY.md) for immediate removal.

---

## 5. Non-Commercial Open-Source Software Exemption (`Regulation (EU) 2024/2847` & `Directive (EU) 2024/2853`)

- **EU Cyber Resilience Act Exemption (`Regulation (EU) 2024/2847`, Recitals 15 & 18; `Art. 2(5)`; `Art. 3(13)-(14)`):** This repository is developed, maintained, and supplied strictly as non-commercial free and open-source software outside the course of any commercial activity.
- **EU Product Liability Directive Exemption (`Directive (EU) 2024/2853`, `Art. 2(2)` & Recitals 14, 15, 24):** Strict product liability under this Directive does not apply to free and open-source software supplied outside commercial activity. Any party hosting, deploying, or redistributing Ashareeri commercially does so under its own legal responsibility.

---

## 6. AS IS Warranty Disclaimer & Data Accuracy Notice

ALL SOURCE CODE, PARSERS, MAPS, AND DOCUMENTATION PUBLISHED IN THIS REPOSITORY ARE PROVIDED **"AS IS"**, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF ACCURACY, COMPLETENESS, MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.

- **Upstream Authoritative Verification:** Upstream government portals may contain clerical errors, delayed updates, or schema changes. Ashareeri is an informational transparency tool, not an official legal or accounting record. Users relying on any figure for journalism, audit, litigation, or RTI filings must verify the linked primary government source directly.

---

## 7. Zero-Cookie Architecture, IP-Stripped Edge Diagnostics (`§ 25 TDDDG` & `GDPR Art. 13`), & Operator Notice (`§ 5 DDG` / `§ 18 MStV`)

- **Zero Cookies, Zero Cross-Session Profiling, Self-Hosted Assets Only:** Any official public web deployment of Ashareeri operates with **zero tracking cookies**, **zero persistent `localStorage` tracking identifiers (`§ 25 TDDDG`)**, **zero Session Replay**, **`Referrer-Policy: no-referrer`** (preventing outbound clicks to `.gov.in` portals from leaking which ward or project a citizen inspected), and **strictly self-hosted web fonts** (forbidding remote Google Fonts connections in accordance with *LG München I, 20.01.2022, Az. 3 O 17493/20*).
- **IP-Stripped Crash & Performance Diagnostics (`GDPR Art. 6(1)(f)`):** To diagnose WebGL/MapLibre rendering crashes, Core Web Vitals regressions, CSP violations, and aggregate civic layer/upstream API reliability without tracking citizens, the official instance transmits minimal, allowlist-sanitized telemetry (`$exception`, `$web_vitals`, `$csp_violation`, `ashareeri_map_ready`, `ashareeri_client_fetch_issue`, `ashareeri_edge_api_issue`, `ashareeri_data_fetch_summary`, `ashareeri_jank_summary`, `ashareeri_search_health`, macro 14-district exploration `ashareeri_district_explored`, and coarse layer/locale toggles—strictly excluding GPS coordinates, ward/LSGI/asset IDs, search queries, and RTI draft text) exclusively via same-origin Cloudflare Pages endpoints (`POST /api/telemetry-ingest` and `POST /api/csp-report`, preserving `Content-Security-Policy: connect-src 'self'`). The edge proxy strips the visitor's IP address (`$ip: null`, `$geoip_disable: true`, no `CF-Connecting-IP` or `X-Forwarded-For` forwarded), attaches only coarse country/state subdivision codes (`country_code`, `region_code`), enforces stateless personless processing (`$process_person_profile: false`), and writes sanitized diagnostics to **PostHog EU Cloud (`eu.i.posthog.com`, Frankfurt am Main, Germany)** alongside aggregate **Cloudflare Edge Observability** (disabled automatically on self-hosted or government forks when `POSTHOG_PROJECT_KEY` is unset or `VITE_DISABLE_TELEMETRY=true`).
- **Minimal Technical Edge Transit (`GDPR Art. 6(1)(f)`):** When served via static edge infrastructure (Cloudflare Pages and EU-jurisdiction Cloudflare R2 object storage, certified under the EU–U.S. Data Privacy Framework) or when fetching public map tiles (`OpenFreeMap`, `Esri World Imagery`, `AWS Terrarium`, `Panoramax`), transient client IP addresses are processed strictly in memory for TLS termination, HTTP Range delivery, and DDoS rate-limiting, with persistent raw visitor IP access logs disabled.
- **Public Deployment Imprint & Privacy Notice (`§ 5 DDG` / `GDPR Art. 13`):** The official web instance operated by TinkeringDao Labs links directly from its primary bottom status bar and `About` panel to the operator's [`Impressum`](https://tinkeringdao.dev/impressum/) and [`Datenschutzerklärung`](https://tinkeringdao.dev/datenschutz/) (`*.ashareeri.pages.dev` preview deployments remain access-restricted).

---

## 8. Peer-Verified Field Checks, Election-Silence Freeze (`RPA 1951 § 126`), & Notice-and-Action (`EU DSA Art. 6, 7 & 16`)

- **Two-Column Truth Separation (Zero Editorial Adoption):** Community ground-truth observations (`Verified Field Check`) never overwrite upstream government disclosures (`Official Portal Record`). Both records are displayed side by side with explicit timestamps and provenance badges.
- **Controlled Factual Enums & Mandatory Panoramax Anonymization:** Field checks accept **only** predefined physical condition enums (`SURFACE_DAMAGED`, `UNPAVED`, `WORK_NOT_VISIBLE_AT_GPS`, `STREETLIGHT_OUT`, `WATERLOGGING`, `IN_PROGRESS`, `VERIFIED_INTACT`), GPS coordinates within `50 m` of the asset, and picture UUIDs hosted on pinned **Panoramax** instances where irreversible AI face and vehicle license-plate blurring and EXIF stripping are verified. Free-text prose commentary is technically rejected at schema level (`BNS § 356` & German *Zueigenmachen* safeguard), and approved entries require a signed **2-of-N District Verifier Quorum** (`submitter != verifier_1 != verifier_2`).
- **90-Day Staleness Decay & Election-Silence Freeze:** Field checks older than **90 days** or predating a newer official completion date automatically transition to `Historical — Needs Re-Verification`. Merging new field checks is frozen for any constituency inside a **48-hour pre-poll silence window** under Section 126 of India's Representation of the People Act, 1951.
- **Notice-and-Action & Correction Procedure (`EU DSA Art. 16` — `<= 72h` Triage):** Any public authority, contractor, or citizen may submit a structured repair update, clerical correction, or legal notice via the repository's **Record Correction / DSA Art. 16** template (or privately via [`SECURITY.md`](./SECURITY.md) if personal data is involved). Substantiated notices receive provisional masking or correction within **72 hours**.

---

## 9. Open Patent License (`Apache-2.0 § 3`) & Defensive Prior-Art Publication (*Sperrveröffentlichung*)

- **Express Patent Grant & Defensive Litigation Termination (`Apache-2.0`, Section 3):** Subject to the terms of [`LICENSE`](./LICENSE), each contributor grants a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable patent license to make, have made, use, offer to sell, sell, import, and otherwise transfer the Work. Pursuant to Section 3 of `Apache-2.0`, if any entity institutes patent litigation alleging that the Work or a Contribution incorporated within the Work constitutes direct or contributory patent infringement, all patent licenses granted to that entity under this License terminate as of the date such litigation is filed.
- **Multi-Anchor Defensive Prior-Art Disclosure (`Art. 54(2) EPC`, `§ 3 Abs. 1 PatG`, `35 U.S.C. § 102(a)(1)`, `Indian Patents Act, 1970 §§ 13, 25`):** Ashareeri's architecture, algorithms, and verification invariants are published as open state-of-the-art prior art via CERN Zenodo DOIs [`10.5281/zenodo.24615300`](https://doi.org/10.5281/zenodo.24615300) (`TD-TR-2026-02` technical monograph accompanied by a DigiCert `RFC 3161` SHA-512 cryptographic timestamp token, Policy OID `2.16.840.1.114412.7.1`) and [`10.5281/zenodo.24615302`](https://doi.org/10.5281/zenodo.24615302) (`v0.1.0` software release archive), Software Heritage (`SWHID`) content-addressed Git archival, and SSH-signed Git tags to establish an immutable public priority date preventing proprietary patent enclosure by third parties.

---

## Addendum: German Statutory References (Applicable to Residents of Germany)

For users, contributors, and maintainers residing or operating in Germany, the European Union directives and legal principles set forth above are implemented into German national law via the following corresponding statutory provisions:

- **Trademark Nominative Fair Use / Indication of Intended Purpose (`§ 23 Abs. 1 Nr. 3 MarkenG`, BGH `I ZR 6/10`):** Under Section 23(1) No. 3 of the German Trademark Act (*Markengesetz*), third-party designations may be referenced where necessary to indicate the factual source or compatibility of interoperable open-source software in compliance with honest practices.
- **Software Copyright, Observation, Interoperability, & Non-Circumvention (`§§ 69a Abs. 2 & 5, 69d Abs. 3, 69e, 69f Abs. 2, 69g Abs. 2, 95a UrhG`):** Under the German Copyright Act (*Urheberrechtsgesetz*), ideas, principles, data schemas, and functional interfaces are excluded from copyright protection (`§ 69a Abs. 2 Satz 2 UrhG`). Lawful observation (`§ 69d Abs. 3 UrhG`) and interoperability analysis (`§ 69e UrhG`) are statutorily protected, and no technological protection measure is circumvented.
- **IT Criminal Law Scope (`§§ 202a–202c, 303a StGB`):** All connectors access exclusively publicly published, non-access-restricted data endpoints and never defeat any access security mechanism (*Zugangssicherung*).
- **Gratuitous Open-Source Liability Standard (`§§ 521, 523, 524, 599, 600 BGB`):** Under the German Civil Code provisions governing the gratuitous provision of open-source software and documentation, statutory liability for simple negligence (*einfache Fahrlässigkeit*) and implied warranty defects is excluded.
