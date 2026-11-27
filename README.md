# Ashareeri

**Open-source civic transparency and public-expenditure geospatial ledger for Kerala, India.**

Ashareeri aggregates scattered, publicly available government disclosures—from Union and State allocations down to Kerala's 14 districts, 140 Assembly constituencies, 152 Block Panchayats, 941 Grama Panchayats, 87 Municipalities, 6 Municipal Corporations, and individual wards—onto a single, searchable OpenStreetMap-backed map and plain-language explorer.

## Core Principles

- **Strictly Non-Partisan, Primary-Source Only:** No editorializing, opinion, or news aggregation. Every project, tender, bill, road work, camera location, or grievance statistic links directly back to its official government record, Government Order (GO), statutory disclosure, or OpenStreetMap feature.
- **Follow the Taxpayer Rupee:** Unify public promises, legislative bills and assurances, administrative sanctions, e-tenders, contractor defect liability periods, physical/financial progress, and stalled-project bottlenecks into one auditable timeline.
- **Layman-First Accessibility:** Built so any resident of Kerala can search their panchayat, municipality, ward, or street on an interactive map, inspect ongoing and historical works, check road/pothole/streetlight accountability, and locate the exact official grievance or RTI channel.
- **100% Open Source & Passive Public Data:** Source code is licensed under Apache-2.0. All datasets are sourced exclusively from lawful public open-data portals, RTI Section 4 proactive disclosures, and OpenStreetMap (ODbL 1.0), with zero personal citizen PII.

## Scope & Data Planes (Research Phase)

1. **Local Self Government (LSGD) & Public Finance:** Sulekha plan monitoring, eGramSwaraj GPDP works and geo-tagged assets, MGNREGA works, 15th Finance Commission grants, Kerala State Budget, and CAG/Local Fund audit disclosures.
2. **Roads, Public Works, Tenders & Grants:** Kerala PWD road registers, Defect Liability Period (DLP) boards, PWD4U complaints, PRICE estimates, KIIFB infrastructure tracker, e-Tenders Kerala, NHAI/PMGSY rural roads, Smart Cities (Thiruvananthapuram & Kochi), AMRUT, Jal Jeevan Mission, and MPLADS/MLALADS works.
3. **Legislation, Promises & Accountability:** Kerala Niyamasabha bills (introduced, committee, passed, pending, lapsed), Assembly assurances and Q&A, Government Orders (`go.kerala.gov.in`), Kerala Gazette, State Planning Board reviews, Ombudsman orders, and RTI Section 4/6 pathways.
4. **Geospatial & Civic Infrastructure:** OpenStreetMap and Mapathon Keralam roads, road-surface tags, administrative boundaries (crosswalked to LGD codes), streetlights (`highway=street_lamp` & Nilavu LED registries), published public traffic/AI camera registries, and public utility/disaster telemetry (KSDMA/dam levels/AQI).

## Repository Status

This repository is currently in the **initial architecture and public-data verification phase**. Connector specifications, schema contracts, and the web geospatial client will follow as data-source validation completes.

---

*Independent, non-commercial open-source civic software. Not affiliated with or endorsed by the Government of Kerala, the Government of India, or any political organization. See [`LEGAL.md`](LEGAL.md) and [`LICENSE`](LICENSE) for licensing, data attribution, and statutory safe-harbor notices.*
