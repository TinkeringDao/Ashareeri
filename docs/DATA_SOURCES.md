# Verified Public Data Sources Catalog

This document inventories publicly accessible, unauthenticated official Kerala and Union of India data sources verified for **Ashareeri**. Every connector adheres strictly to [`LEGAL.md`](../LEGAL.md): zero authentication bypass, zero CAPTCHA circumvention, polite rate-limited synchronization, mandatory upstream attribution, and zero private citizen PII.

---

## 1. Local Self Government (LSGD) & Public Finance

| Source | Official Endpoint | Access Tier | Data Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **Kerala LSGD Plan Progress Dashboard** | `https://lsgkerala.gov.in/plandashboard/plan/` (`POST /api/data/`) | Tier-1 (Global) | Daily-updated outlays, project counts (`FY 2017–18` to `2026–27`), 15th Finance Commission grants (`FCUnTied`/`FCTied`), and Treasury/Q-Bill queues across all 1,200 LSGIs (HTML + JSON) | RTI Act 2005 § 4 / Kerala Panchayat Raj & Municipality Acts |
| **Sulekha Plan Monitoring** | `https://plan.lsgkerala.gov.in/formulation/Public.aspx` | Tier-1 (Global) | Project-level allocations, expenditures, and DPC Project Sanction PDFs for every LSGI (`FY 2012–13` to `2026–27`) | RTI Act 2005 § 4 |
| **ISRO Bhuvan GeoMGNREGA** | `https://bhuvan-vec3.nrsc.gov.in/bhuvan/wms` & `bhuvan-app2.nrsc.gov.in/bhugram/` | Tier-1 (Global) | GPS-tagged rural works (`nrega_phase2`, Kerala `state_code=16`), work costs, completion dates, and 3-stage before/during/after photos (WMS/GeoJSON) | GODL-India / NDSAP |
| **Kerala State Audit Dept (KSAD & AIMS)** | `https://ksad.kerala.gov.in/` & `http://aims.ksad.kerala.gov.in/dashboard/` | Tier-1 (Global) | WP REST API, Consolidated Audit Report PDFs, LSGI audit closure status (`2004–2027`), and official `LGD Code <-> LB Code` crosswalk | RTI Act 2005 § 4 |
| **CAG India — Kerala Audit Reports** | `https://cag.gov.in/en/audit-report?state[]=77` | Tier-1 (Global) | State Finances (`gt=49`) and Local Bodies (`gt=51`) audit reports (HTML + PDF) | GODL-India / Constitutional Public Record |
| **Kerala State DataHub** | `https://datahub.kerala.gov.in/sector/{lsgd,finance,infrastructure}` | Tier-1 (Global) | Curated sector datasets and fiscal indicators | GoK Open Data |
| **eGramSwaraj (MoPR)** | `https://egramswaraj.gov.in/` (`geoTagging*Report.do`, `Elected*.do`) | Tier-2 (India Egress) | Geo-tagged GPDP works & Panchayat asset registries (Kerala `State=32`, zero-CAPTCHA endpoints only) | GODL-India / NDSAP |
| **Kerala State Budget & PFMS / OGD India** | `https://budget.kerala.gov.in/`, `https://pfms.gov.in/`, `https://api.data.gov.in/` | Tier-2 (India Egress) | Annual Financial Statements, Appendix IV LSGI allocations, scheme registries, OGD REST datasets (free official API key for `data.gov.in`) | GODL-India / NDSAP |

---

## 2. Roads, Pothole Accountability, Public Works, Tenders & Grants

| Source | Official Endpoint | Access Tier | Data Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **Kerala PWD iROADS™ Network & DLP API** | `https://pwdrmms.kerala.gov.in/citizen/kstp-network-sections/{z}/{x}/{y}.mvt` & `apipwdrmms.kerala.gov.in/.../defect-liability-period-details` | Tier-1 (Global) | `8,921` PWD road sections (`31,296 km` NH/SH/MDR) as Mapbox Vector Tiles + per-road Defect Liability Period (DLP), contractor, and AE/AEE/EE office metadata *(strip personal mobile numbers/emails in ETL)* | RTI Act 2005 § 4 |
| **Kerala PRICE 3.0 Analytics** | `https://price.kerala.gov.in/price3_pmu/inner_dashboard.htm` (`.htm` JSON endpoints) | Tier-1 (Global) | `17,066+` PWD DLP works JSON across 9 Kerala engineering departments (`PWD`, `LSGD`, `KWA`, `Irrigation`, etc.), AS/TS approvals (PC/LAC mapped), cost variances (`estimate_pac` vs `agreed_pac` vs `final_bill`), bill queues, MLA-ADS/LAC-ADF works | RTI Act 2005 § 4 |
| **KIIFB GIS & Project Status** | `https://gis.kiifb.org/` & `https://kiifb.org/prjStatus.jsp` | Tier-1 (Global) | `3,267` geolocated KIIFB projects + `699` MultiLineString road corridors with AS/FS/TS/LOA/Contract/Paid figures and progress *(normalize `MARKERS` Rupees-to-Crores unit quirk)* | RTI Act 2005 § 4 |
| **PMGSY GeoSadak (Rural Roads)** | GODL-India baseline datasets (`DRRP` Kerala extract) | Tier-1 (Static Baseline) | `34,766` Kerala rural road geometries, `283` PMGSY proposals, `30,940` habitations, `32,800` rural facilities | GODL-India |
| **Jal Jeevan Mission (JJM IMIS)** | `https://ejalshakti.gov.in/jjmreport/JJMIndia.aspx` | Tier-1 (Global) | Kerala (`State=32`) tap-water coverage & scheme JSON down to GP/Village/Habitation | GODL-India |
| **Kerala LIFE Mission / SBM-G / PMAY-U / MPLADS** | `lifemissionmis.kerala.gov.in`, `sbm.gov.in` (`State=16`), `pmaymis.gov.in`, `mplads.mospi.gov.in` (`STATE_ID=36`) | Tier-1 (Global) | District/LSGI housing progress, sanitation indicators, and MP constituency works JSON | GODL-India / RTI § 4 |
| **KRFB / RBDCK / K-Rail / KMRL / Vizhinjam / Sametham** | Official WordPress REST & public project pages (`krfb.org`, `web.rbdck.com`, `keralarail.com`, `corporate.kochimetro.org`, `vizhinjamport.in`, `sametham.kite.kerala.gov.in`) | Tier-1 (Global) | Major transport, bridge, rail, metro, port, and KIIFB school works | Public Statutory Disclosures |
| **e-Tenders Kerala (GePNIC) & CPPP / GeM** | `https://etenders.kerala.gov.in/nicgep/app` (`FrontEndTendersByOrganisation` — zero CAPTCHA) & `eprocure.gov.in` | Tier-2 (India Egress) | Live public procurement tenders across `566` Kerala organisations & central Kerala buyers (normalized to OCDS 1.1) | GODL-India / Public Procurement Transparency |

---

## 3. Legislation, Government Orders, Judicial Stays & Grievances

| Source | Official Endpoint | Access Tier | Data Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **Kerala Legislative Assembly (`niyamasabha.org`)** | `https://niyamasabha.org/codes/` & `klaproceedings.niyamasabha.org` | Tier-1 (Global) | 16th & 15th KLA Published/Passed/Committee Bills, Starred & Unstarred Q&As, Assurances Committee reports, `103` PAC reports, Subject Committees, `140` MLA profiles (HTML + direct PDFs) | Public Legislative Record (`Copyright Act § 52(1)(q)`) |
| **Digital Sansad & PRS Legislative Research** | `https://sansad.in/api_ls/*`, `sansad.in/api_rs/*`, `integration.rajyasabha.digital/*`, `prsindia.org` | Tier-1 (Global) | Unauthenticated JSON APIs for Kerala's 20 Lok Sabha MPs, Parliament bills (`10,099+`), DRSC/PAC reports, and 10-year Kerala Budget Analyses | Public Legislative Record / Attribution |
| **LSGD & Finance Government Orders** | `https://go.lsgkerala.gov.in/pages/orderGlance.php` & `https://finance.kerala.gov.in/` | Tier-1 (Global) | `31,476+` LSGD GOs/Circulars and Finance Department GOs (direct PDFs, zero CAPTCHA) | `Copyright Act § 52(1)(q)` |
| **Kerala Gazette (Part I & Extraordinary)** | `https://compose.kerala.gov.in/` & `CC0-1.0` Gazette index | Tier-1 (Index) | Statutory notifications, Acts, and land acquisition notices *(strictly exclude Part III private Heirship/Name Change notices)* | Public Official Gazette / CC0-1.0 Index |
| **Official Executive Manifesto Tracker** | `https://manifesto.kerala.gov.in/` | Tier-1 (Global) | Bilingual EN/ML policy promises *(strictly badged `Official Self-Reported Status`)* | Public Executive Disclosure |
| **Kerala High Court Judgments (AWS Open Data)** | `s3://indian-high-court-judgments` (`court=32_4/bench=highcourtofkerala`, `--no-sign-request`) | Tier-1 (Global) | Zero-CAPTCHA Parquet metadata + PDF tarballs; filtered strictly to public-interest `WP(C)` / `WP(PIL)` cases involving State/NHAI/PWD/KIIFB/KWA/KSEB explaining judicial stays | Open Public Judicial Record |
| **CMO & LSGD Aggregate Grievance Dashboards** | `https://cmo.kerala.gov.in/{dashboard,cmo-detailed,office-detailed,cmdrf-detailed}.php` & `dashboard.kerala.gov.in/e-services/` | Tier-1 (Global) | Zero-PII department/district aggregate grievance disposal & CMDRF statistics | RTI Act 2005 § 4 |
| **Kerala SIC Order Tracking & 3-Tier RTI Router** | `https://rti.sic.kerala.gov.in/ordertracking` + link-out to `rtionline.kerala.gov.in` (State), `ksmart.lsgkerala.gov.in/.../rti` (Local Bodies), `rtionline.gov.in` (Central) | Tier-1 (Global) | Public SIC appellate orders *(redact private appellant contact info)* + client-side RTI § 6(1) drafter | RTI Act 2005 |

---

## 4. Geospatial Maps, OSM, Streetlamps, Public Cameras & Civic Telemetry

| Source | Official Endpoint | Access Tier | Data Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **OpenStreetMap & Mapathon Keralam** | Geofabrik South India extract / Overpass API (`relation/2018151`) | Tier-1 (Global) | `494,079` roads, `20,050` bridges, `5,700` `street_lamp`, `1,034` LSGIs (`boundary=local_authority`), `15,144` schools, `8,658` government offices, `5,262` hospitals | **ODbL 1.0** *(isolated data layer)* |
| **K-SMART 2025 Delimitation Wards** | `https://wardmap.ksmart.live/` & `delimitation.lsgkerala.gov.in` | Tier-1 (Global) | `20,999` Tier-1 ward MultiPolygons with Malayalam names *(strict allowlist scrub of any surveyor metadata)* | Public Statutory Delimitation |
| **ISRO Bhuvan Kerala OGC WMS** | `bhuvan-vec1.nrsc.gov.in/bhuvan/wms` (`169` layers) & `bhuvan-vec3` (`82` layers) | Tier-1 (Global) | Cadastral, `kl_village2023`, road networks, all 9 Kerala AMRUT 1:4K cities, LULC, slope, GeoMGNREGA, NHAI | GODL-India / ISRO Bhuvan |
| **Nilaavu LED Streetlight MIS** | `https://nilaavu.lsgkerala.gov.in/mis/` (`POST State/URTypewisedata`) | Tier-1 (Global) | Unauthenticated JSON for individual Grama Panchayat & Municipality LED streetlight demand vs installation (`518,810` demands across Kerala) | RTI Act 2005 § 4 |
| **Safe Kerala AI Camera Registry (MVD / Keltron)** | Official MVD published registry (`704` fixed GPS units + `18` RLVD + `4` mobile = `726` total) | Tier-1 (Static Registry) | Official `KL-KEL-KMVD-*` camera IDs, types (`AICS`, `PVDS`, `SVDS`, `RLVD`), and GPS coordinates *(location metadata only — zero private video feeds)* | RTI Act 2005 § 4 |
| **KSPCB Real-Time Air Quality (CAAQMS)** | `POST https://keralapcb.glensserver.com/publicAmbientService/PublicDetails` | Tier-1 (Global) | Unauthenticated JSON covering all `18` Kerala monitoring stations across 24 ambient parameters | Public Environmental Disclosure |
| **K-Fi Free Public Wi-Fi** | `https://www.kfi.kerala.gov.in/api/nearby/` | Tier-1 (Global) | Unauthenticated JSON indexing `2,023` KSITM public Wi-Fi hotspots | GoK Public Service Directory |
| **KSDMA / KSEB Dams & NDMA SACHET Alerts** | `https://sdma.kerala.gov.in/dam-water-level/` & `https://sachet.ndma.gov.in/cap_public_website/rss/rss_kerala.xml` | Tier-1 (Global) | Daily storage/shutter status for `37` Kerala dams (17 KSEB + 20 Irrigation) + live bilingual CAP disaster alerts | Public Safety Disclosure |
| **KSDI / OpenSDI GeoNode** | `https://ksdi.kerala.gov.in/` & `https://opensdi.kerala.gov.in/` | Tier-2 (India Egress) | State GeoServer OWS/WMS/WFS civic infrastructure layers | GoK NSDI / GODL-India |

---

## 5. Strict Exclusions

- **Never Bypass Auth or CAPTCHA:** Portals requiring CAPTCHA (`eoffice.kerala.gov.in` GO search, `etenders.kerala.gov.in` historical AOC, `bhoomirashi.gov.in`, `judgments.ecourts.gov.in`, `egramswaraj.gov.in` ActionPlan/Accounting) or officer/citizen logins (`bims.treasury.kerala.gov.in`, `ksmart` private APIs, `pwd4u` private ticket queue) are linked out for manual verification rather than automated.
- **Zero Citizen PII:** Individual MGNREGA muster rolls, welfare pension beneficiary lookups, private Gazette Part III Heirship notices, surveyor phone numbers, and contractor personal mobile numbers/emails are stripped or excluded at ingestion.
- **Zero Private Cameras:** No unauthenticated IP-camera scanning or unauthorized video proxying; only officially published civic camera registries and explicitly public feeds are supported.
