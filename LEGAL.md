# Legal, Open-Data Licensing, Privacy, & Regulatory Policy (`Ashareeri`)

This document establishes the legal, open-data attribution, privacy, non-partisanship, and regulatory policy governing **Ashareeri**, published under [`TinkeringDao`](https://github.com/TinkeringDao).

---

## 1. Independent Non-Commercial, Non-Partisan Open-Source Project

Ashareeri is an **independent, non-commercial, non-partisan, community-developed free and open-source civic transparency platform** designed solely to organize and visualize publicly disclosed government expenditure, infrastructure works, legislative records, and open geospatial data for Kerala, India.

- **No Official Affiliation or Political Alignment:** Ashareeri is **not affiliated with, authorized by, sponsored by, or endorsed by** the Government of Kerala, the Government of India, any Local Self Government Institution (LSGI), any statutory authority, or any political party or coalition.
- **Indicative Referencing Only:** Official department names, portal names, scheme titles, and public agency designations are referenced strictly to identify the primary authoritative source of each public record (`Article 14(1)(c) of Regulation (EU) 2017/1001`, `15 U.S.C. § 1115(b)(4)`). Zero government emblems, official seals, or proprietary trademarks are claimed or redistributed as endorsements.

---

## 2. Public-Data Provenance & Third-Party Dataset Licenses

The `Apache-2.0` license in [`LICENSE`](./LICENSE) covers **original source code and documentation authored in this repository only**. External public datasets fetched at runtime or referenced by connectors remain governed by their respective licenses and statutory terms:

- **Government of India & Government of Kerala Open Data (`GODL-India` / `NDSAP` / `RTI Act, 2005 § 4`):** Official public-sector records retrieved from open portals (such as `data.gov.in`, `kerala.data.gov.in`, `egramswaraj.gov.in`, `lsgkerala.gov.in`, `kiifb.org`, `gis.kiifb.org`, `niyamasabha.org`, `pwdrmms.kerala.gov.in`, `price.kerala.gov.in`, `ksdi.kerala.gov.in`, and Government Orders) are published for public transparency under the National Data Sharing and Accessibility Policy (NDSAP), the Government Open Data License - India (GODL-India), and Section 4 proactive disclosure mandates of the Right to Information Act, 2005. Every record displayed by Ashareeri must preserve its source attribution, retrieval timestamp, and direct upstream URL.
- **OpenStreetMap (`ODbL 1.0`):** Map tiles, vector geometry, administrative boundaries, road networks, streetlamp locations, and community-mapped civic features derived from OpenStreetMap (including Mapathon Keralam contributions) are © OpenStreetMap contributors and governed by the **Open Database License (ODbL) 1.0**.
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

## Addendum: German Statutory References (Applicable to Residents of Germany)

For users, contributors, and maintainers residing or operating in Germany, the European Union directives and legal principles set forth above are implemented into German national law via the following corresponding statutory provisions:

- **Trademark Nominative Fair Use / Indication of Intended Purpose (`§ 23 Abs. 1 Nr. 3 MarkenG`, BGH `I ZR 6/10`):** Under Section 23(1) No. 3 of the German Trademark Act (*Markengesetz*), third-party designations may be referenced where necessary to indicate the factual source or compatibility of interoperable open-source software in compliance with honest practices.
- **Software Copyright, Observation, Interoperability, & Non-Circumvention (`§§ 69a Abs. 2 & 5, 69d Abs. 3, 69e, 69f Abs. 2, 69g Abs. 2, 95a UrhG`):** Under the German Copyright Act (*Urheberrechtsgesetz*), ideas, principles, data schemas, and functional interfaces are excluded from copyright protection (`§ 69a Abs. 2 Satz 2 UrhG`). Lawful observation (`§ 69d Abs. 3 UrhG`) and interoperability analysis (`§ 69e UrhG`) are statutorily protected, and no technological protection measure is circumvented.
- **IT Criminal Law Scope (`§§ 202a–202c, 303a StGB`):** All connectors access exclusively publicly published, non-access-restricted data endpoints and never defeat any access security mechanism (*Zugangssicherung*).
- **Gratuitous Open-Source Liability Standard (`§§ 521, 523, 524, 599, 600 BGB`):** Under the German Civil Code provisions governing the gratuitous provision of open-source software and documentation, statutory liability for simple negligence (*einfache Fahrlässigkeit*) and implied warranty defects is excluded.
