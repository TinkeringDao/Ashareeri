# Verified Public Data Sources Catalog

This document inventories publicly accessible, unauthenticated official Kerala and Union of India data sources verified for **Ashareeri** across **8 civic transparency planes**. Every connector adheres strictly to [`LEGAL.md`](../LEGAL.md): zero authentication bypass, zero CAPTCHA circumvention, polite rate-limited synchronization, mandatory upstream attribution, and strict DPDP Act 2023 allowlist PII scrubbing.

---

## 1. Local Self Government (LSGD) & Public Finance

| Source | Official Endpoint | Access Tier | Verified Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **Kerala LSGD Plan Progress Dashboard** | `https://lsgkerala.gov.in/plandashboard/plan/` (`POST /api/data/`) | Tier-1 (Global) | Daily outlays & project counts (`FY 2017–18` to `2026–27`), 15th Finance Commission grants (`FCUnTied`/`FCTied`), and Treasury/Q-Bill queues across all 1,200 LSGIs (HTML + JSON) | RTI Act 2005 § 4 |
| **Sulekha Plan Monitoring** | `https://plan.lsgkerala.gov.in/formulation/Public.aspx` | Tier-1 (Global) | Project-level allocations, expenditures, and 5-page DPC Project Sanction PDFs for every LSGI (`FY 2012–13` to `2026–27`) | RTI Act 2005 § 4 |
| **ISRO Bhuvan GeoMGNREGA** | `https://bhuvan-vec3.nrsc.gov.in/bhuvan/wms` & `bhuvan-app2.nrsc.gov.in/bhugram/` | Tier-1 (Global) | GPS-tagged rural works (`nrega_phase2`, Kerala `state_code=16`), work costs, completion dates, and 3-stage photos (WMS/GeoJSON) | GODL-India / NDSAP |
| **KSAD & AIMS Audit Dashboard** | `https://ksad.kerala.gov.in/` & `http://aims.ksad.kerala.gov.in/dashboard/` | Tier-1 (Global) | WP REST API, 40 Consolidated Audit Report PDFs, LSGI audit closure (`2004–27`), and official `LGD Code <-> LB Code` crosswalk | RTI Act 2005 § 4 |
| **CAG India — Kerala Audit Reports** | `https://cag.gov.in/en/audit-report?state[]=77` | Tier-1 (Global) | State Finances (`gt=49`) and Local Bodies (`gt=51`) audit PDFs | GODL-India / Public Record |
| **Kerala State DataHub** | `https://datahub.kerala.gov.in/sector/{lsgd,finance,infrastructure}` | Tier-1 (Global) | Curated sector datasets and fiscal indicators | GoK Open Data |
| **eGramSwaraj / Budget / PFMS / OGD** | `egramswaraj.gov.in` (GeoTag/Elected only), `budget.kerala.gov.in`, `pfms.gov.in`, `api.data.gov.in` | Tier-2 (India Egress) | Geo-tagged GPDP works (`State=32`), Annual Financial Statements, Appendix IV LSGI allocations, scheme registries, OGD REST datasets | GODL-India / NDSAP |

---

## 2. Roads, Pothole Accountability, Public Works, Tenders & Grants

| Source | Official Endpoint | Access Tier | Verified Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **Kerala PWD iROADS™ Network & DLP API** | `https://pwdrmms.kerala.gov.in/citizen/kstp-network-sections/{z}/{x}/{y}.mvt` & `apipwdrmms.kerala.gov.in/.../defect-liability-period-details` | Tier-1 (Global) | `8,921` PWD road sections (`31,296 km` NH/SH/MDR) as MVT tiles + per-road DLP warranty, contractor, and AE/AEE/EE office metadata *(strip personal mobile/email in ETL)* | RTI Act 2005 § 4 |
| **Kerala PRICE 3.0 Analytics** | `https://price.kerala.gov.in/price3_pmu/inner_dashboard.htm` | Tier-1 (Global) | `17,066+` PWD DLP works JSON across 9 Kerala engineering departments, AS/TS approvals (PC/LAC mapped), cost variance (`estimate_pac` vs `agreed_pac` vs `final_bill`), pending bill queues, MLA-ADS/LAC-ADF | RTI Act 2005 § 4 |
| **KIIFB GIS & Project Status** | `https://gis.kiifb.org/` & `https://kiifb.org/prjStatus.jsp` | Tier-1 (Global) | `3,267` geolocated KIIFB projects + `699` MultiLineString road corridors with AS/FS/TS/LOA/Contract/Paid figures *(normalize `MARKERS` Rupees-to-Crores unit quirk)* | RTI Act 2005 § 4 |
| **PMGSY GeoSadak (Rural Roads)** | GODL-India baseline datasets (`DRRP` Kerala extract) | Tier-1 (Baseline) | `34,766` rural road geometries, `283` PMGSY proposals, `30,940` habitations, `32,800` rural facilities | GODL-India |
| **Central & State Scheme JSON Feeds** | `ejalshakti.gov.in` (JJM `State=32`, WQMIS labs), `lifemissionmis.kerala.gov.in`, `sbm.gov.in` (`State=16`), `pmaymis.gov.in`, `mplads.mospi.gov.in` (`STATE_ID=36`) | Tier-1 (Global) | Tap-water FHTC coverage down to habitation, LIFE housing, sanitation, and MP constituency works JSON | GODL-India / RTI § 4 |
| **Transport & Agency Feeds** | `krfb.org`, `web.rbdck.com`, `keralarail.com`, `corporate.kochimetro.org`, `vizhinjamport.in` | Tier-1 (Global) | Major road, bridge, rail, metro, and port works via WP REST / public pages | Public Statutory Disclosures |
| **e-Tenders Kerala (GePNIC) & CPPP / GeM** | `https://etenders.kerala.gov.in/nicgep/app` (`FrontEndTendersByOrganisation` — zero CAPTCHA) & `eprocure.gov.in` | Tier-2 (India Egress) | Live public procurement tenders across `566` Kerala organisations & central Kerala buyers (normalized to OCDS 1.1) | GODL-India |

---

## 3. Legislation, Government Orders, Judicial Stays & Grievances

| Source | Official Endpoint | Access Tier | Verified Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **Kerala Legislative Assembly (`niyamasabha.org`)** | `https://niyamasabha.org/codes/` & `klaproceedings.niyamasabha.org` | Tier-1 (Global) | 16th & 15th KLA Bills, Starred & Unstarred Q&As, Assurances Committee, `103` PAC reports, Subject Committees, `140` MLA profiles (HTML + direct PDFs) | `Copyright Act § 52(1)(q)` |
| **Digital Sansad & PRS India** | `https://sansad.in/api_ls/*`, `sansad.in/api_rs/*`, `integration.rajyasabha.digital/*`, `prsindia.org` | Tier-1 (Global) | Unauthenticated JSON APIs for Kerala's 20 Lok Sabha MPs, `10,099+` Parliament bills, DRSC/PAC reports, and 10-year Kerala Budget Analyses | Public Legislative Record |
| **LSGD & Finance Government Orders** | `https://go.lsgkerala.gov.in/pages/orderGlance.php` & `https://finance.kerala.gov.in/` | Tier-1 (Global) | `31,476+` LSGD GOs/Circulars and Finance Department GOs (direct PDFs, zero CAPTCHA) | `Copyright Act § 52(1)(q)` |
| **Kerala Gazette (Part I & Extraordinary)** | `https://compose.kerala.gov.in/` & `CC0-1.0` index | Tier-1 (Index) | Statutory notifications, Acts, and land acquisition notices *(strictly exclude Part III private Heirship/Name Change notices)* | Public Official Gazette / CC0-1.0 |
| **Executive Manifesto Tracker** | `https://manifesto.kerala.gov.in/` | Tier-1 (Global) | Bilingual EN/ML policy promises *(strictly badged `Official Self-Reported Status`)* | Public Executive Disclosure |
| **Kerala High Court Judgments (AWS Open Data)** | `s3://indian-high-court-judgments` (`court=32_4/bench=highcourtofkerala`, `--no-sign-request`) | Tier-1 (Global) | Zero-CAPTCHA Parquet metadata + PDF tarballs filtered strictly to public-interest `WP(C)` / `WP(PIL)` cases explaining judicial stays | Public Judicial Record |
| **CMO & LSGD Aggregate Grievances + 3-Tier RTI** | `cmo.kerala.gov.in/{dashboard,cmo-detailed,office-detailed,cmdrf-detailed}.php`, `rti.sic.kerala.gov.in/ordertracking`, link-outs to `rtionline.kerala.gov.in`, `ksmart.lsgkerala.gov.in/.../rti`, `rtionline.gov.in` | Tier-1 (Global) | Zero-PII aggregate grievance disposal & CMDRF tables, SIC appellate orders *(redact private appellant info)*, and client-side RTI § 6(1) router | RTI Act 2005 |

---

## 4. Geospatial Maps, OSM, Streetlamps, Public Cameras & Telemetry

| Source | Official Endpoint | Access Tier | Verified Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **OpenStreetMap & Mapathon Keralam** | Geofabrik South India extract / Overpass (`relation/2018151`) | Tier-1 (Global) | `494,079` roads, `20,050` bridges, `5,700` `street_lamp`, `1,034` LSGIs (`boundary=local_authority`), `15,144` schools, `8,658` govt offices, `5,262` hospitals, `1,710` quarries, `847` police stations | **ODbL 1.0** *(isolated data layer)* |
| **K-SMART 2025 Delimitation Wards** | `https://wardmap.ksmart.live/` & `delimitation.lsgkerala.gov.in` | Tier-1 (Global) | `20,999` Tier-1 ward MultiPolygons with Malayalam names *(strict allowlist scrub of surveyor metadata)* | Public Statutory Delimitation |
| **ISRO Bhuvan Kerala OGC WMS** | `bhuvan-vec1` (`169` layers) & `bhuvan-vec3` (`82` layers) | Tier-1 (Global) | Cadastral, `kl_village2023`, road networks, all 9 Kerala AMRUT 1:4K cities, LULC, slope, GeoMGNREGA, NHAI | GODL-India |
| **Nilaavu LED Streetlight MIS** | `https://nilaavu.lsgkerala.gov.in/mis/` (`POST State/URTypewisedata`) | Tier-1 (Global) | Unauthenticated JSON for per-LSGI LED streetlight demand vs installation (`518,810` demands across Kerala) | RTI Act 2005 § 4 |
| **Safe Kerala AI Camera Registry (MVD / Keltron)** | Official MVD published registry (`704` fixed GPS + `18` RLVD + `4` mobile = `726` total) | Tier-1 (Registry) | Official `KL-KEL-KMVD-*` IDs, camera types, and GPS coordinates *(location metadata only — zero private video streams)* | RTI Act 2005 § 4 |
| **KSPCB AQI, K-Fi Wi-Fi, Dams & NDMA Alerts** | `keralapcb.glensserver.com/publicAmbientService/PublicDetails` (`18` stations), `kfi.kerala.gov.in/api/nearby/` (`2,023` hotspots), `sdma.kerala.gov.in/dam-water-level/` (`37` dams), `sachet.ndma.gov.in/.../rss_kerala.xml` | Tier-1 (Global) | Live unauthenticated JSON/XML environmental, connectivity, dam-storage, and bilingual disaster alert feeds | Public Safety / Environmental Disclosures |
| **KSDI / OpenSDI GeoNode** | `https://ksdi.kerala.gov.in/` & `https://opensdi.kerala.gov.in/` | Tier-2 (India Egress) | State GeoServer OWS/WMS/WFS civic infrastructure layers | GoK NSDI / GODL-India |

---

## 5. Essential Public Services (Education, Health, Food, Power, Water & Mobility)

| Source | Official Endpoint | Access Tier | Verified Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **Sametham KITE School Data Bank** | `https://sametham.kite.kerala.gov.in/search/districtWiseSchools/{1..14}` | Tier-1 (Global) | `15,231+` Kerala schools (`12,760` LP/UP/HS, `2,082` HSE, `389` VHSE, `141` KIIFB ₹5 Cr schools) with 11-digit UDISE code, WGS84 GPS, LSGI/LAC/PC, and `51` infrastructure indicators *(strip HM personal mobile)* | RTI Act 2005 § 4 |
| **eHealth Kerala & KMSCL Medical Supply** | `https://dashboard.ehealth.kerala.gov.in/index.php/Init/*` & `https://kmscl.kerala.gov.in/KMSCL/` | Tier-1 (Global) | `1,167` live govt hospitals, aggregate UHID/OP/IP & ABDM stats, and KMSCL medicine procurement tenders | RTI Act 2005 § 4 |
| **Supplyco REST API & Kerala AePDS** | `https://supplycokerala.com/api/{outlets,tenders,projects}` & `https://epos.kerala.gov.in/` (`dist_allot_price.action`, `NFSA_Sale.jsp`, `fps_device.action`) | Tier-1 (Global) | `1,652` Supplyco outlets + tenders, district grain allotments & FPS counts *(HARD-BLOCK `FPS_Trans_Details.jsp` ration-card PII; strip dealer/store personal mobiles)* | RTI Act 2005 § 4 |
| **NPP Power & Kerala Irrigation e-Monit** | `https://npp.gov.in/dashBoard/getBMapData` (`state_id=32`), `https://dashboard.irrigation.kerala.gov.in/`, `https://kwa.kerala.gov.in/wp-json/wp/v2/posts` | Tier-1 (Global) | `20` monitored Kerala power stations + daily CEA reports, `15,719` irrigation works (AS/Expenditure), and KWA notices | GODL-India / RTI § 4 |
| **NWDP / NWIC Water CKAN v3** | `https://nwdp.nwic.gov.in/api/3/action/package_search?q=kerala` | Tier-1 (Global) | `46` Kerala water datasets including well-level monthly groundwater CSV (GPS + village), hourly river telemetry, and GeoJSON waterbodies | GODL-India |
| **Public Mobility, Vahan Analytics & EV Chargers** | `https://kochimetro.org/opendata/KMRLOpenData.zip` (GTFS), `https://watermetro.co.in/` (`10` terminals + ridership), `assets.onlineksrtcswift.com/api/resource/*` (`463` stops / `24,944` edges), `analytics.parivahan.gov.in/.../?stateCode=KL`, `beeindia.gov.in` (`1,393` KL EV chargers), `vfpck.org/market_price.asp` | Tier-1 (Global) | Bilingual Metro GTFS, Water Metro ridership, KSRTC network, Kerala RTO vehicle/EV/revenue aggregates, EV chargers, and 19 agricultural market price feeds | GODL-India / Open Transit Data |
| **UDISE+, ABDM HFR, KSEB, SLNP, Waste & India-WRIS** | `api.udiseplus.gov.in`, `facility.abdm.gov.in`, `sha.kerala.gov.in`, `kseb.in`, `slnp.eeslindia.org`, `sanitation.kerala.gov.in`, `assessment.suchitwamission.org`, `indiawris.gov.in` | Tier-2 (India Egress) | National school KPIs, health facility registry, KASP hospitals, KSEB/SLNP streetlights, MCF/RRF/Haritha Karma Sena waste facilities, WRIS hydrology | GODL-India / RTI § 4 |
| **SLDC Kerala Daily System Statistics** | `https://sldckerala.com/index.php?id=1` (generation & net import) & `index.php?id=7` (reservoir storage) | Tier-1 (Global) | Previous-day Kerala hydel/thermal/IPP generation and net import (MU), statewide hydel storage, and per-reservoir FRL, level, storage % and generation capability for KSEB dams (HTML tables) | RTI Act 2005 § 4 |

---

## 6. Environment, Quarries, Coastal Zones, Landslides, CSR, PSUs & Land

| Source | Official Endpoint | Access Tier | Verified Scope & Format | License / Legal Basis |
|---|---|---|---|---|
| **NCSCM `CZMP_Kerala` & Wetlands ArcGIS REST** | `https://gisportal.ncscm.res.in/` | Tier-1 (Global) | `33` live vector layers: `286,341` coastal survey plots, `13,687` CRZ-IA, `4,854` CRZ-IB, `2,508` NDZ, `493` Hazard Lines, `1,404` Kerala wetland polygons, `17` major/Ramsar wetlands, `16` coastal ESA layers | MoEFCC / GODL-India |
| **GSI Bhusanket Landslide API & KSDMA** | `https://bhusanket.gsi.gov.in/ArcGis_Api_Integration/LandslideControllerA/GetData?state=Kerala` & `sdma.kerala.gov.in` | Tier-1 (Global) | `3,381` geolocated Kerala landslides JSON + Wayanad PDNA + Flood KML | GSI / Public Safety Record |
| **DMG KOMPAS Public Quarry Suite & PARIVESH** | `https://portal.dmg.kerala.gov.in/` (`LocateYourQuarry.nic`, `alpermitdist.nic`, `todaysepass.nic`, `mineralAvailability.nic`), `cpc.parivesh.nic.in`, `environmentclearance.nic.in` | Tier-1 (Global) | Live quarry locator, daily e-pass & mineral permits across 14 districts *(strip phone/email/address on `mineralAvailability.nic`; skip CAPTCHA `alpermit.nic`)* + EC/FC proposals & EAC minutes | RTI Act 2005 § 4 / MoEFCC |
| **NASA FIRMS & Global Forest Watch** | `firms.modaps.eosdis.nasa.gov` (zero-key CSVs) & GFW dynamic raster tiles (`umd_tree_cover_loss`, `gfw_integrated_alerts`) | Tier-1 (Global) | Active fire/thermal anomalies & daily deforestation alert tiles over Kerala Western Ghats | CC0 / CC BY 4.0 |
| **Corporate CSR (`csrxchange.gov.in`) & CMDRF** | `https://csrxchange.gov.in/Frontend/*` & `https://donation.cmdrf.kerala.gov.in/` | Tier-1 (Global) | Unauthenticated JSON for `₹616.57 Cr` Kerala CSR spend (`3,937` live projects, 14-district breakdown) + zero-PII CMDRF disaster receipt/allotment ledgers & GOs | MCA / GoK Public Disclosure |
| **Kerala PSUs, PEARL Land MIS & Police Aggregates** | `spb.kerala.gov.in` (ER2024 7 PSU tables), `pearl.registration.kerala.gov.in/mis/mis_public_redis.php`, `entebhoomi.kerala.gov.in`, `keralapolice.gov.in`, `ncrb.mha.gov.in` | Tier-1 (Global) | State PSU financial tables, property registration MIS, resurvey villages, and aggregate crime/road-accident/expenditure statistics | RTI Act 2005 § 4 |
| **Electoral Affidavits (Form 26)** | Primary link-out to `affidavit.eci.gov.in` + structured non-commercial reference via ADR `myneta.info` | Tier-1 (Attribution) | Official ECI Form 26 declared assets/liabilities/pending cases for 140 MLAs & 20 MPs *(strict verbatim Form 26 attribution & presumption-of-innocence banner)* | ECI Public Statutory Affidavit |
| **IGR Fair Value of Land, RIAB/BPT & GSI Bhukosh** | `igr.kerala.gov.in`, `riab.kerala.gov.in`, `bhukosh.gsi.gov.in`, `keralaczma.gov.in` | Tier-2 (India Egress) | Official survey-level Fair Value of Land, PSU portal, full geology WMS | GoK / GSI Public Data |

---

## 7. Open Satellite & Street-Level Ground-Truth Verification (`$0`)

| Source | Official Endpoint | Access Tier | Verified Scope & Format | License |
|---|---|---|---|---|
| **Sentinel-2 L2A & Sentinel-1 SAR (STAC)** | `https://earth-search.aws.element84.com/v1/search` & `https://planetarycomputer.microsoft.com/api/stac/v1/search` | Tier-1 (Global) | `1,229` low-cloud 10m Sentinel-2 optical scenes + `190` monsoon-penetrating Sentinel-1 SAR scenes + 30m Copernicus DEM over Kerala for temporal before/after infrastructure checks | Copernicus Open Data (Free) |
| **OpenAerialMap** | `https://api.openaerialmap.org/` | Tier-1 (Global) | `8` high-resolution Kerala orthomosaics (down to `5 cm` GSD) | CC BY 4.0 |
| **Panoramax & Wikimedia Commons GeoSearch** | `https://api.panoramax.xyz/api/search` & `commons.wikimedia.org/w/api.php` | Tier-1 (Global) | `500` verified Kerala street-level photos + live MVT coverage tiles + `500+` geo-tagged public infrastructure photos per city | CC BY-SA 4.0 / CC BY |

---

## 8. Strict Exclusions & DPDP Act 2023 Red Lines

- **Zero Auth or CAPTCHA Bypass:** CAPTCHA-gated forms (`eoffice.kerala.gov.in` GO search, `etenders.kerala.gov.in` `WebTenderStatusLists`, `bhoomirashi.gov.in`, `judgments.ecourts.gov.in`, `egramswaraj.gov.in` ActionPlan/Accounting, `alpermit.nic`, `kys.udiseplus.gov.in`, `ngodarpan.gov.in`) and login portals (`bims.treasury.kerala.gov.in`, `ksmart` private APIs, `irad.parivahan.gov.in/webapp/`, `pwd4u` ticket queue) are linked out for manual human inspection only.
- **Hard-Blocked Citizen PII:** Never ingest `epos.kerala.gov.in/FPS_Trans_Details.jsp` (exposes household Ration Card Numbers), MGNREGA worker muster rolls / Social Audit Formats 3–4, Sevana individual pension searches, or Kerala Gazette Part III Heirship/Name Change notices.
- **Mandatory Allowlist Field Scrubbing:** Strip `Surveyor`/`Mob_No` from ward GeoJSONs, personal mobile numbers/Gmail addresses from PWD/DLP, DMG `mineralAvailability.nic`, Sametham Headmaster contacts, Supplyco store mobiles, and ePOS dealer rows prior to artifact storage.
- **Zero Private Cameras:** Display only officially published civic camera registries and explicitly public feeds.
