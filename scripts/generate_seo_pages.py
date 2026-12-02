#!/usr/bin/env python3
"""
Static SEO, GEO (Generative Engine Optimization), and AEO page generator for Ashareeri.

Generates crawlable, zero-tracker, zero-PII static assets directly into the built web root:
  - robots.txt (search + AI crawler allowances + sitemap & llms.txt references)
  - sitemap.xml (with xhtml:link hreflang alternates for English & Malayalam)
  - llms.txt & llms-full.txt (llmstxt.org specification for AI search engines)
  - /ml/index.html (Malayalam hub page with atomic Unicode chillus)
  - /kerala/<district>/index.html (14 district civic reference & accountability pages)
  - /guide/<topic>/index.html (10 deep civic topic & keyword hub pages)

Works both with live synced datasets (`apps/web/public/data/*.json*`) and with deterministic
verified baselines when run in offline CI without live data sync.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import html
import json
import os
import pathlib
import re
import sys
from typing import Any

SCRIPTS_DIR = pathlib.Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from seo_extended_pages import (  # noqa: E402
    FORM_GUIDES,
    build_collectors_directory_page,
    build_dams_directory_page,
    build_form_page,
    build_go_directory_page,
    build_holidays_directory_page,
    build_lsgi_ward_pages,
)

DEFAULT_SITE_URL = "https://ashareeri.tinkeringdao.dev"
ZENODO_DOI_URL = "https://doi.org/10.5281/zenodo.24615300"
GITHUB_REPO_URL = "https://github.com/TinkeringDao/Ashareeri"
LAB_URL = "https://tinkeringdao.dev"
# Public IndexNow host-verification identifier (derived deterministically; not a secret)
INDEXNOW_PUBLIC_ID = hashlib.sha256(b"ashareeri-indexnow-public-v1").hexdigest()[:32]

# DPDP Act 2023 personal mobile phone guard (allows only statutory KSEB WhatsApp 9496001912 if explicitly whitelisted)
MOBILE_PHONE_RE = re.compile(r"(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)")

# Canonical 14 Kerala districts with verified LGD codes, coordinates, Malayalam names (atomic chillus),
# alternate spellings/keywords, and official institutional *.gov.in Collectorate portals/emails.
KERALA_DISTRICTS: list[dict[str, Any]] = [
    {
        "slug": "thiruvananthapuram",
        "name": "Thiruvananthapuram",
        "name_ml": "തിരുവനന്തപുരം",
        "aliases": ["Trivandrum", "TVM", "TRV", "Vizhinjam", "Technopark"],
        "lgd_code": 565,
        "lat": 8.5241,
        "lon": 76.9366,
        "collector_email": "dctvm.ker@nic.in",
        "collector_portal": "https://trivandrum.nic.in/",
        "highlights": "Kerala state capital, Secretariat, Vizhinjam International Seaport, TRV Airport, IISER TVM, IIST, Medical College Thiruvananthapuram, Neyyar & Peppara dams.",
    },
    {
        "slug": "kollam",
        "name": "Kollam",
        "name_ml": "കൊല്ലം",
        "aliases": ["Quilon", "KLM", "Ashtamudi", "Paravur", "Punalur"],
        "lgd_code": 559,
        "lat": 8.8932,
        "lon": 76.6141,
        "collector_email": "dcklm.ker@nic.in",
        "collector_portal": "https://kollam.nic.in/",
        "highlights": "Kollam Port, Ashtamudi backwaters & SWTD jetties, Thenmala dam, NH-66 & NH-744 corridors, TKM & Government Engineering/Medical campuses.",
    },
    {
        "slug": "pathanamthitta",
        "name": "Pathanamthitta",
        "name_ml": "പത്തനംതിട്ട",
        "aliases": ["PTA", "Sabarimala", "Thiruvalla", "Adoor", "Ranni", "Konni"],
        "lgd_code": 564,
        "lat": 9.2648,
        "lon": 76.7870,
        "collector_email": "dcpta.ker@nic.in",
        "collector_portal": "https://pathanamthitta.nic.in/",
        "highlights": "Pamba, Kakki & Moozhiyar dams, Travancore Devaswom Board corridors, Western Ghats landslide watch zones, KIIFB hill highways.",
    },
    {
        "slug": "alappuzha",
        "name": "Alappuzha",
        "name_ml": "ആലപ്പുഴ",
        "aliases": ["Alleppey", "ALP", "Kuttanad", "Cherthala", "Kayamkulam", "Chengannur"],
        "lgd_code": 554,
        "lat": 9.4981,
        "lon": 76.3388,
        "collector_email": "dcalp.ker@nic.in",
        "collector_portal": "https://alappuzha.nic.in/",
        "highlights": "Kuttanad below-sea-level polders, SWTD public boat jetties, Alappuzha Lighthouse, NH-66 coastal 6-lane bypass, NTPC Kayamkulam floating solar.",
    },
    {
        "slug": "kottayam",
        "name": "Kottayam",
        "name_ml": "കോട്ടയം",
        "aliases": ["KTM", "Pala", "Changanassery", "Vaikom", "Ettumanoor", "Kumarakom"],
        "lgd_code": 560,
        "lat": 9.5916,
        "lon": 76.5222,
        "collector_email": "dcktm.ker@nic.in",
        "collector_portal": "https://kottayam.nic.in/",
        "highlights": "Mahatma Gandhi University, IIIT Kottayam, Government Medical College Kottayam, Meenachil river basin, Western Ghats foothills landslide zones.",
    },
    {
        "slug": "idukki",
        "name": "Idukki",
        "name_ml": "ഇടുക്കി",
        "aliases": ["IDK", "Devikulam", "Thodupuzha", "Kattappana", "Mullaperiyar", "Painavu"],
        "lgd_code": 556,
        "lat": 9.8494,
        "lon": 76.9710,
        "collector_email": "dcidk.ker@nic.in",
        "collector_portal": "https://idukki.nic.in/",
        "highlights": "Mullaperiyar Dam rule curve watch, Idukki Arch Dam & Cheruthoni/Kulamavu reservoirs, Periyar Tiger Reserve, GSI Western Ghats landslide risk sites.",
    },
    {
        "slug": "ernakulam",
        "name": "Ernakulam",
        "name_ml": "എറണാകുളം",
        "aliases": ["Kochi", "Cochin", "EKM", "COK", "Aluva", "Kakkanad", "Edappally"],
        "lgd_code": 555,
        "lat": 9.9816,
        "lon": 76.2999,
        "collector_email": "dcekm.ker@nic.in",
        "collector_portal": "https://ernakulam.nic.in/",
        "highlights": "Kochi Water Metro terminals, Cochin International Airport (CIAL/COK) & solar farm, Cochin Port, INS Garuda, CUSAT, NH-66/NH-544 corridors.",
    },
    {
        "slug": "thrissur",
        "name": "Thrissur",
        "name_ml": "തൃശ്ശൂർ",
        "aliases": ["Trichur", "TSR", "Guruvayur", "Chalakudy", "Irinjalakuda", "Kodungallur"],
        "lgd_code": 566,
        "lat": 10.5276,
        "lon": 76.2144,
        "collector_email": "dctsr.ker@nic.in",
        "collector_portal": "https://thrissur.nic.in/",
        "highlights": "NH-544 (old NH-47) Kuthiran tunnel, Peechi/Chimoni/Sholayar/Poringalkuthu dams, Kerala Agricultural University, KUHS, Guruvayur & Cochin Devaswom.",
    },
    {
        "slug": "palakkad",
        "name": "Palakkad",
        "name_ml": "പാലക്കാട്",
        "aliases": ["Palghat", "PKD", "Ottapalam", "Chittur", "Mannarkkad", "Attappady"],
        "lgd_code": 563,
        "lat": 10.7867,
        "lon": 76.6548,
        "collector_email": "dcpkd.ker@nic.in",
        "collector_portal": "https://palakkad.nic.in/",
        "highlights": "IIT Palakkad, Malampuzha/Walayar/Mangalam/Parambikulam dams, Silent Valley & Attappady forest rights (FRA), NH-544 & Palakkad Gap rail-road corridor.",
    },
    {
        "slug": "malappuram",
        "name": "Malappuram",
        "name_ml": "മലപ്പുറം",
        "aliases": ["MLP", "Manjeri", "Tirur", "Perinthalmanna", "Nilambur", "Ponnani", "Kondotty"],
        "lgd_code": 562,
        "lat": 11.0510,
        "lon": 76.0711,
        "collector_email": "dcmlp.ker@nic.in",
        "collector_portal": "https://malappuram.nic.in/",
        "highlights": "Calicut International Airport (CCJ Karipur), University of Calicut, Ponnani port & lighthouse, Nilambur forests & landslide watch, NH-66 six-lane.",
    },
    {
        "slug": "kozhikode",
        "name": "Kozhikode",
        "name_ml": "കോഴിക്കോട്",
        "aliases": ["Calicut", "KKD", "Vadakara", "Koyilandy", "Beypore", "Thamarassery"],
        "lgd_code": 561,
        "lat": 11.2588,
        "lon": 75.7804,
        "collector_email": "dckkd.ker@nic.in",
        "collector_portal": "https://kozhikode.nic.in/",
        "highlights": "NIT Calicut (REC), IIM Kozhikode, Government Medical College Kozhikode, Beypore Port, Kakkayam dam, Thamarassery Ghat & NH-66 upgrades.",
    },
    {
        "slug": "wayanad",
        "name": "Wayanad",
        "name_ml": "വയനാട്",
        "aliases": ["WYD", "Kalpetta", "Sulthan Bathery", "Mananthavady", "Meppadi", "Mundakkai"],
        "lgd_code": 567,
        "lat": 11.6854,
        "lon": 76.1320,
        "collector_email": "dcwyd.ker@nic.in",
        "collector_portal": "https://wayanad.nic.in/",
        "highlights": "Banasura Sagar & Karapuzha dams, GSI Bhusanket Western Ghats landslide monitoring, Wayanad Wildlife Sanctuary, FRA tribal settlements, KVASU Pookode.",
    },
    {
        "slug": "kannur",
        "name": "Kannur",
        "name_ml": "കണ്ണൂർ",
        "aliases": ["Cannanore", "KNR", "CNN", "Thalassery", "Payyanur", "Mattannur", "Azhikkal"],
        "lgd_code": 557,
        "lat": 11.8745,
        "lon": 75.3704,
        "collector_email": "dcknr.ker@nic.in",
        "collector_portal": "https://kannur.nic.in/",
        "highlights": "Kannur International Airport (CNN), Azhikkal Port, Kannur University, Government Medical College Kannur (Pariyaram), Pazhassi dam, NH-66 six-lane.",
    },
    {
        "slug": "kasaragod",
        "name": "Kasaragod",
        "name_ml": "കാസർഗോഡ്",
        "aliases": ["KSD", "Kanhangad", "Nileshwar", "Bekal", "Uppala", "Manjeshwar"],
        "lgd_code": 558,
        "lat": 12.4996,
        "lon": 74.9869,
        "collector_email": "dcksd.ker@nic.in",
        "collector_portal": "https://kasaragod.nic.in/",
        "highlights": "Central University of Kerala, 200 MW Kasaragod Solar Park, Bekal & Kasaragod lighthouses, NH-66 northern gateway, Endosulfan & public health accountability.",
    },
]

BASELINE_COUNTS: dict[str, int] = {
    "lsgi_polygons": 1034,
    "taluks": 61,
    "wards_indexed": 20999,
    "universities": 50,
    "ecology_sites": 10,
    "festivals": 10,
    "airports": 5,
    "maritime_nodes": 31,
    "public_industry_sites": 22,
    "nhai_corridors": 5,
    "ksrtc_hubs": 14,
    "ksrtc_live_stops": 461,
    "ksrtc_live_routes": 24836,
    "ai_cameras": 696,
    "kiifb_projects": 3267,
    "kiifb_corridors": 699,
    "dams": 38,
    "aqi_stations": 9,
    "landslides": 213,
    "lighthouses": 13,
    "forest_sites": 21,
    "pwd_road_sections": 8921,
    "pwd_road_km": 31296,
    "price_dlp_works": 17066,
    "lsgd_fy26_projects": 93936,
    "lsgd_fy26_outlay_cr": 8654,
    "nilaavu_demand": 518810,
    "nilaavu_done": 363902,
    "schools_sametham": 15231,
}

TOPIC_GUIDES: list[dict[str, Any]] = [
    {
        "slug": "pwd-roads-pothole-warranty-dlp",
        "title": "NH-66 Kerala Route Map, PWD Roads & Pothole DLP Warranty",
        "short_title": "PWD Roads, NH-66 & Pothole DLP",
        "description": "NH-66 Kerala route map & completion status, NH-544, 8,921 PWD roads with free pothole DLP contractor warranty, KIIFB corridors & PWD4U complaints.",
        "keywords": "nh 66 kerala route map, nh 66 kerala completion status, kerala pwd road map, pothole warranty DLP Kerala, pwd4u app kerala, NH-544 old NH-47, KIIFB road corridors, iROADS Kerala",
        "map_link": "/",
        "lead": "Before paying twice for the same broken road, check who owns it and whether the contractor is legally required to repair potholes for free under the Defect Liability Period (DLP).",
        "sections": [
            (
                "How Road Ownership Works in Kerala",
                "Every road in Kerala falls under one of four public agencies: Kerala Public Works Department (PWD — 8,921 road sections spanning 31,296 km via iROADS), National Highways Authority of India (NHAI — NH-66 six-lane coastal highway, NH-544 formerly NH-47, and NH-744), KIIFB (699 upgraded highway corridors), or your Local Self Government Institution (Grama Panchayat, Municipality, or Corporation). Ashareeri maps all four side by side.",
            ),
            (
                "What Is Defect Liability Period (DLP) Pothole Warranty?",
                "Under Kerala PWD contracts (17,066 PRICE DLP works indexed), contractors must maintain newly built or resurfaced roads for a statutory warranty period (typically 6 months to 3 years depending on work type) at zero extra taxpayer cost. On Ashareeri, click any PWD road segment to inspect its active DLP status, section ID, responsible Assistant Engineer office, and direct PWD4U complaint portal link.",
            ),
            (
                "How to Report a Broken Road or Pothole Officially",
                "1) Open Ashareeri and enable the PWD Roads & Pothole DLP layer. 2) Click the damaged road stretch to copy the official road section code and DLP status. 3) Submit your geotagged photo on the official Kerala PWD4U portal or draft a ₹10 RTI Act Section 6(1) request asking for the contractor's DLP maintenance log.",
            ),
        ],
        "sources": [
            ("Kerala PWD4U Official Portal", "https://pwd4u.kerala.gov.in/"),
            ("Kerala PWD iROADS", "https://pwd.kerala.gov.in/"),
            ("NHAI National Highways", "https://nhai.gov.in/"),
            ("KIIFB GIS Portal", "https://gis.kiifb.org/"),
        ],
        "faqs": [
            ("How do I check if a Kerala PWD road is under pothole warranty (DLP)?", "Open Ashareeri at ashareeri.tinkeringdao.dev, turn on the PWD Roads & Pothole DLP layer, and click the road segment to inspect live iROADS Defect Liability Period status and official section details."),
            ("Who is responsible for potholes on NH-66 and NH-544 in Kerala?", "NH-66 (six-lane coastal highway) and NH-544 (formerly NH-47) are managed by the National Highways Authority of India (NHAI) under the Union Ministry of Road Transport and Highways (MoRTH)."),
            ("Does Ashareeri expose personal phone numbers of PWD contractors or engineers?", "No. Ashareeri strictly complies with India's DPDP Act 2023 and publishes only institutional government offices and official .gov.in / .nic.in portals."),
        ],
    },
    {
        "slug": "kerala-budget-tax-rupee",
        "title": "Where Every ₹100 of Kerala State Budget & Tax Money Goes (FY 2026–27)",
        "short_title": "Kerala State Budget & ₹100 Tax Breakdown",
        "description": "Plain-English and Malayalam breakdown of Kerala's FY 2026–27 Revised State Budget (₹2,27,567 Cr) into a single ₹100 note: salaries, pensions, interest, schools, hospitals, LSGIs, and KIIFB.",
        "keywords": "Kerala state budget 2026-27, Kerala tax rupee breakdown, Kerala finance budget ₹100, Kerala salaries pensions debt interest, Kerala public expenditure map, KIIFB budget, LSGD outlay",
        "map_link": "/?view=almanac",
        "lead": "State budget documents run into thousands of PDF pages. Ashareeri translates Kerala's FY 2026–27 Revised State Budget (₹2,27,567 Crore net expenditure) into how every ₹100 is actually spent.",
        "sections": [
            (
                "Committed Expenditure per ₹100",
                "Out of every ₹100 spent by the Government of Kerala, fixed upfront commitments account for ₹23.1 on government employee salaries, ₹15.6 on service pensions, and ₹15.1 on public debt interest payments — together absorbing roughly 72% of state revenue receipts.",
            ),
            (
                "Public Services, Local Bodies & Capital Works per ₹100",
                "The remaining share funds core citizen services: public schools and higher education (₹13.4), social welfare pensions (₹8.6), Local Self Government grants to Panchayats, Municipalities & Corporations (₹7.8 — supporting 93,936 LSGD Sulekha projects worth ₹8,654 Cr), public healthcare & hospitals (₹5.3), and agriculture & allied sectors (₹3.9).",
            ),
            (
                "Verify Against Official Finance & CAG Records",
                "Every budget line in Ashareeri links directly to official Kerala Finance Department budget documents, KIIFB GIS public project disclosures (3,267 works), and Comptroller and Auditor General (CAG) of India audit reports.",
            ),
        ],
        "sources": [
            ("Kerala Finance Department Budget", "https://budget.kerala.gov.in/"),
            ("CAG of India Kerala Audit Reports", "https://cag.gov.in/"),
            ("KIIFB Public Project Portal", "https://kiifb.org/"),
        ],
        "faqs": [
            ("How much of Kerala's budget goes to salaries, pensions, and loan interest?", "In Kerala's FY 2026–27 Revised Budget, salaries (₹23.1), service pensions (₹15.6), and loan interest (₹15.1) take ₹53.8 out of every ₹100 of net spending (around 72% of revenue receipts)."),
            ("How much does Kerala spend on schools and hospitals per ₹100?", "Education receives ₹13.4 per ₹100 and public health and hospitals receive ₹5.3 per ₹100, alongside KIIFB capital projects mapped directly on Ashareeri."),
        ],
    },
    {
        "slug": "kerala-wards-panchayats-lsgi",
        "title": "Kerala Ward Delimitation Map, K-SMART & Ente Bhoomi",
        "short_title": "Wards, Panchayats, K-SMART & Ente Bhoomi",
        "description": "Search 20,999 Kerala ward numbers & delimitation map, 1,034 Panchayats/Corporations, K-SMART birth/marriage portal, Ente Bhoomi map & Nilaavu LED.",
        "keywords": "kerala ward delimitation map, kerala ward number, kerala ward map, ksmart kerala birth certificate, ksmart kerala marriage certificate, ente bhoomi map, ente bhoomi land search, Nilaavu LED streetlights",
        "map_link": "/",
        "lead": "Find your exact Kerala ward, Grama Panchayat, Municipality, Corporation, and Revenue Taluk in English, Malayalam, or Manglish — and see which local office handles your street.",
        "sections": [
            (
                "20,999 Delimited Wards & 1,034 Local Bodies (LSGIs)",
                "Ashareeri reconciles five official administrative registries (LGD, State Election Commission Kerala, LSGD, Election, and Wikidata) so residents can search any ward or street across all 14 districts, including Grama Panchayats, Municipalities, and Municipal Corporations.",
            ),
            (
                "61 Revenue Taluks & Ente Bhoomi Digital Land Resurvey",
                "Switch on the Revenue Taluks layer to inspect your Taluk boundary, Tahsildar jurisdiction, and the statutory 30-day online objection window under Kerala's Ente Bhoomi Digital Land Resurvey programme.",
            ),
            (
                "Nilaavu LED Streetlights, K-SMART & Haritha Karma Sena",
                "Track district-by-district installation progress of Kerala's Nilaavu LED streetlight programme (363,902 installed out of 518,810 requested), access K-SMART unified digital services across all 1,200 LSGIs, and read current G.O.s including instant self-certified building permits for houses up to 150 sq.m.",
            ),
        ],
        "sources": [
            ("LSGD Kerala", "https://lsgkerala.gov.in/"),
            ("K-SMART Unified Portal", "https://ksmart.lsgkerala.gov.in/"),
            ("Ente Bhoomi Digital Resurvey", "https://entebhoomi.kerala.gov.in/"),
            ("State Election Commission Kerala", "https://sec.kerala.gov.in/"),
        ],
        "faqs": [
            ("How can I find my ward number and Panchayat in Kerala?", "Open Ashareeri, type your street name, locality, or pincode in English, Malayalam, or Manglish, or click directly on the map to see your delimited ward, Grama Panchayat / Municipality / Corporation, and 4-tier officer chain."),
            ("How do I file a land resurvey objection on Ente Bhoomi?", "Locate your Revenue Taluk on Ashareeri and follow the linked Ente Bhoomi portal within the statutory 30-day online objection window after resurvey notification."),
        ],
    },
    {
        "slug": "safe-kerala-ai-cameras-speed-limits",
        "title": "Kerala AI Camera Map (696) & Speed Limit for Bike / Car",
        "short_title": "Kerala AI Camera Map & Speed Limits",
        "description": "Kerala AI camera map (696 Safe Kerala locations), Kerala speed limit for bike (60 km/h) & cars on NH-544/NH-66 (G.O. TRAN 15/2023) & fine details.",
        "keywords": "kerala ai camera map, kerala ai camera fine details, kerala speed limit for bike, nh 544 kerala speed limit, kerala road speed limit malayalam, safe kerala project, Parivahan e-Challan Kerala",
        "map_link": "/",
        "lead": "Inspect all 696 official Safe Kerala AI traffic camera locations alongside Kerala Motor Vehicles Department (MVD) statutory speed limits — public location metadata only, zero video feeds.",
        "sections": [
            (
                "Official Kerala MVD Statutory Speed Limits (G.O. TRAN 15/2023)",
                "Kerala's revised statutory speed limits are: 100 km/h for passenger cars on 6-lane National Highways, 90 km/h on 4-lane NH, 85 km/h on 2-lane NH/State Highways, 60 km/h maximum for two-wheelers across highways, 50 km/h on city/municipal roads, and 30 km/h strictly in school and hospital zones.",
            ),
            (
                "696 Safe Kerala AI Camera Locations",
                "Ashareeri plots all 696 verified Safe Kerala AI camera coordinates across Thiruvananthapuram to Kasaragod so drivers and civic researchers can verify road safety enforcement zones, paired with BEVCO audited revenue and Police/Excise NDPS safety benchmarks.",
            ),
        ],
        "sources": [
            ("Kerala Motor Vehicles Department (MVD)", "https://mvd.kerala.gov.in/"),
            ("MoRTH Parivahan e-Challan", "https://echallan.parivahan.gov.in/"),
        ],
        "faqs": [
            ("How many Safe Kerala AI cameras are mapped on Ashareeri?", "Ashareeri maps 696 verified Safe Kerala AI traffic camera locations across all 14 districts of Kerala using public location metadata only."),
            ("What is the speed limit for two-wheelers and cars in Kerala?", "Under G.O.(P) 15/2023/TRAN, two-wheelers have a 60 km/h limit on highways and 50 km/h in city roads; cars are permitted up to 100 km/h on 6-lane NH and 30 km/h in school/hospital zones."),
        ],
    },
    {
        "slug": "kerala-dams-landslides-disaster",
        "title": "Kerala Dam Water Level Today, Rain Forecast & Landslides",
        "short_title": "Kerala Dam Water Levels & Rain Radar",
        "description": "Kerala dam water level today (Mullaperiyar, Idukki & 36 dams), live Kerala rain forecast & IMD Doppler radar, and 213 GSI landslide risk zones.",
        "keywords": "kerala dam water level today live, kerala idukki dam water level today, kerala mullaperiyar dam water level, മുല്ലപ്പെരിയാർ അണക്കെട്ട് ജലനിരപ്പ്, kerala rain forecast, kerala rain alert, kerala mazha alert, kerala landslide map",
        "map_link": "/",
        "lead": "Real-time monsoon and Western Ghats situational awareness for Kerala: 38 dams, 213 GSI landslide-prone sites, live IMD Doppler radar, and multi-model 14-district rainfall consensus.",
        "sections": [
            (
                "Mullaperiyar Watch Beacon & 38 Kerala Dams",
                "Inspect Mullaperiyar Dam's Supreme Court rule-curve benchmarks alongside 37 KSEB hydroelectric and Kerala Irrigation Department dams (including Idukki Arch Dam, Banasura Sagar, Kakki, Malampuzha, Peechi, and Neyyar) with direct KSDMA official dam water-level links.",
            ),
            (
                "213 GSI Bhusanket & KSDMA Landslide Risk Sites",
                "Toggle the GSI Landslide Risk Sites layer or activate Disaster Recon mode to highlight 213 Western Ghats landslide zones across Wayanad, Idukki, Kozhikode, Malappuram, Pathanamthitta, Kottayam, and Kannur alongside nearest hospitals, KSRTC evacuation hubs, and emergency helplines (112, KSDMA 1070 / 1077).",
            ),
            (
                "Live IMD Doppler Weather Radar & Multi-Model Consensus",
                "Ashareeri combines live IMD Kochi & Thiruvananthapuram Doppler radar overlays with real-time ECMWF, GFS, and ICON weather models cross-checked against ground airport METAR observations (VOTV, VOCI, VOCL, VOKN).",
            ),
        ],
        "sources": [
            ("KSDMA Dam Water Levels", "https://sdma.kerala.gov.in/dam-water-level/"),
            ("GSI Bhusanket Landslide Portal", "https://bhusanket.gsi.gov.in/"),
            ("IMD Mausam Kerala Radar", "https://mausam.imd.gov.in/"),
        ],
        "faqs": [
            ("Where can I check Kerala landslide risk zones on a map?", "Open Ashareeri and enable the GSI Landslide Risk Sites (213) layer or click Disaster Recon to inspect Western Ghats hazard zones and KSDMA alerts across all 14 districts."),
            ("Does Ashareeri show live rain radar over Kerala?", "Yes. Ashareeri overlays live IMD Doppler radar and multi-model (ECMWF/GFS/ICON) + airport METAR weather consensus across all 14 districts with zero login or ads."),
        ],
    },
    {
        "slug": "kerala-gold-rate-supplyco-prices",
        "title": "Kerala Gold Rate Today (22K) & Supplyco Price List Today",
        "short_title": "Kerala 22K Gold & Supplyco Price List",
        "description": "Kerala gold rate today 22 carat per gram & 8g Pavan alongside Supplyco subsidized price list today (സപ്ലൈകോ വില നിലവാരം) — Matta rice, coconut oil & dal.",
        "keywords": "kerala gold rate today 22 carat, kerala gold rate per gram, kerala swarnavila, supplyco price list today, സപ്ലൈകോ വില നിലവാരം, സപ്ലൈകോ സബ്സിഡി സാധനങ്ങൾ, Matta rice Supplyco rate, Kerala EcoStat prices",
        "map_link": "/?view=almanac",
        "lead": "Everyday household price benchmarks for Kerala in one ad-free view: 22K (916) Gold per 8g Pavan and gram alongside official Supplyco subsidized ration-card grocery prices.",
        "sections": [
            (
                "Kerala 22K (916) Gold Benchmarks",
                "View daily Kerala 22K gold rates per 8-gram Sovereign (Pavan) and per gram inside Ashareeri's Prices tab — refreshed automatically with zero popups, zero ads, and zero tracking cookies.",
            ),
            (
                "Supplyco Subsidized Ration-Shop Grocery Prices",
                "Compare Supplyco subsidized prices for essential Kerala household staples — Matta Rice, Jaya/Kuruva/Pachari Rice, Sugar, Sabari Coconut Oil, Toor Dal, Green Gram (Cherupayar), Black Gram (Uzhunnu), Bengal Gram (Kadala), and Dried Chillies — with direct verification links to Kerala EcoStat and Agmarknet market tables.",
            ),
        ],
        "sources": [
            ("Supplyco Kerala Civil Supplies", "https://supplycokerala.com/"),
            ("Kerala Economics & Statistics (EcoStat)", "https://ecostat.kerala.gov.in/"),
            ("Agmarknet Market Prices", "https://agmarknet.gov.in/"),
        ],
        "faqs": [
            ("Where can I check Supplyco subsidized grocery rates and Kerala 22K gold prices together?", "Open Ashareeri at ashareeri.tinkeringdao.dev and click the Civic Almanac / Prices tab to see daily 22K Pavan & gram gold rates alongside official Supplyco ration-card staple prices."),
        ],
    },
    {
        "slug": "kerala-rti-accountability-chain",
        "title": "Kerala 4-Tier Public Servant Accountability Chain & ₹10 RTI Act Sec. 6(1) Generator",
        "short_title": "4-Tier Officer Chain & ₹10 RTI Generator",
        "description": "See the exact 4-tier officer chain (Ward Member to District Collector & State Ombudsman) for any Kerala road, ward, or project, and generate a printable ₹10 RTI Act 2005 Section 6(1) request.",
        "keywords": "Kerala RTI online generator, RTI Act 2005 Section 6(1) Kerala, 4 tier accountability chain Kerala, Kerala District Collector email, Kerala State Information Commission, Akshaya e-District RTI, VACB vigilance helpline 1064",
        "map_link": "/",
        "lead": "Stop guessing which government office is responsible. Click any place in Kerala to view its 4-tier statutory officer hierarchy and copy a ready-to-file ₹10 RTI Act Section 6(1) draft.",
        "sections": [
            (
                "The 4-Tier Statutory Responsibility Chain",
                "Tier 1 (Ground Execution): Ward Member / Councillor or PWD/KSEB/KWA Section Engineer. Tier 2 (Local Body / Division): Panchayat Secretary, Municipal Chairperson, Corporation Mayor, or Executive Engineer. Tier 3 (District Oversight): District Collector (IAS) and District Planning Committee. Tier 4 (State Appellate & Audit): Department Principal Secretary, Ombudsman for LSGIs, Kerala State Information Commission (SIC), Vigilance & Anti-Corruption Bureau (VACB helpline 1064), and CAG.",
            ),
            (
                "How to File a ₹10 RTI Request in Kerala",
                "Select any ward, road, school, hospital, dam, or KIIFB project on Ashareeri, click 'Draft RTI Act Sec. 6(1) Request', copy the factual bilingual template, and submit online via the official Kerala RTI Portal (rtiportal.kerala.gov.in) or K-SMART, or via your nearest Akshaya e-Centre.",
            ),
        ],
        "sources": [
            ("Kerala Official RTI Portal", "https://rtiportal.kerala.gov.in/"),
            ("K-SMART RTI Online Portal", "https://ksmart.lsgkerala.gov.in/ui/web-portal/services/service-details/rti"),
            ("Akshaya e-Centres Kerala", "https://akshaya.kerala.gov.in/"),
            ("VACB Kerala Vigilance", "https://vigilance.kerala.gov.in/"),
        ],
        "faqs": [
            ("How much does it cost to file an RTI in Kerala?", "The statutory application fee under Kerala Right to Information Rules is ₹10 (exempt for BPL cardholders), payable online via rtiportal.kerala.gov.in or at Akshaya centres."),
            ("Does Ashareeri submit RTI applications on my behalf?", "No. Ashareeri generates a clean, factual RTI Act Section 6(1) draft locally in your browser with zero tracking, and links you directly to the official .gov.in portal."),
        ],
    },
    {
        "slug": "kerala-airports-flights-water-metro-ksrtc",
        "title": "Kochi Water Metro Map, KSRTC Swift & Live Kerala Flights",
        "short_title": "Water Metro, KSRTC Swift & Flights",
        "description": "Kochi Water Metro route map & stations, KSRTC Swift 14 hubs & 24,836 bus routes, live ADS-B flights over Kerala, TRV/COK/CCJ/CNN airports & 31 ports.",
        "keywords": "kochi water metro route, kochi water metro map, kochi water metro stations, ksrtc swift online booking, ksrtc swift bus routes, live flights over Kerala ADS-B, Cochin airport COK, Vizhinjam port map",
        "map_link": "/",
        "lead": "Real-time sky, sea, and public transit mobility across Kerala — from live ADS-B aircraft and 4 international airports to Kochi Water Metro terminals, Vizhinjam Seaport, and KSRTC Swift hubs.",
        "sections": [
            (
                "Live ADS-B Flights & 5 Kerala Airports / Air Stations",
                "Watch live aircraft altitude, speed, heading, and flight routes over Kerala and the Arabian Sea. Click Thiruvananthapuram (TRV), Cochin (COK / CIAL), Calicut (CCJ), Kannur (CNN), or INS Garuda Kochi for live 24-hour inbound/outbound boards and aviation oversight.",
            ),
            (
                "31 Ports, Kochi Water Metro, SWTD Jetties & 13 Lighthouses",
                "Explore Vizhinjam International Seaport, Cochin Port, Kollam, Beypore, Azhikkal, Kochi Water Metro terminals, State Water Transport Department (SWTD) ferry jetties, and 13 DGLL lighthouses with OpenSeaMap nautical marks.",
            ),
            (
                "KSRTC Swift Public Bus Network",
                "Inspect 14 district KSRTC Swift hubs, 461 live stops, and 24,836 bus routes with direct links to official KSRTC Swift booking and civic transport indicators.",
            ),
        ],
        "sources": [
            ("KSRTC Swift Official Portal", "https://onlineksrtcswift.com/"),
            ("Kerala Maritime Board", "https://keralamaritimeboard.org/"),
            ("Kochi Water Metro", "https://watermetro.co.in/"),
        ],
        "faqs": [
            ("Which Kerala airports have live arrival and departure boards on Ashareeri?", "Ashareeri covers all four international airports — Thiruvananthapuram (TRV), Cochin (COK / CIAL), Calicut (CCJ), and Kannur (CNN) — plus INS Garuda Kochi."),
        ],
    },
    {
        "slug": "kerala-universities-hospitals-kiifb",
        "title": "Kerala KIIFB Projects (3,267), 50 Public Universities, Medical Colleges, Solar & Forests",
        "short_title": "KIIFB Works, Universities, Solar & Forests",
        "description": "Explore 3,267 geolocated KIIFB schools, hospitals & bridges, 50 public universities (IIT/NIT/IIM/IISER/IIST, 14 Govt Medical & 10 Engg colleges), solar farms, Miyawaki forests & Devaswom boards.",
        "keywords": "KIIFB projects map Kerala, Kerala public universities list, Kerala government medical colleges map, Kerala government engineering colleges, IIT Palakkad NIT Calicut IIM Kozhikode, Kasaragod solar park, Miyawaki forests Kerala, Kerala Devaswom boards, FRA forest rights Kerala",
        "map_link": "/",
        "lead": "Every major public campus, KIIFB infrastructure project, renewable energy plant, protected forest, and statutory civic body in Kerala mapped with primary government records.",
        "sections": [
            (
                "3,267 KIIFB Public Works & 15,231 Sametham Schools",
                "Inspect geolocated KIIFB-funded government schools, medical college blocks, taluk hospitals, drinking water projects, stadiums, and bridges across all 14 districts — with sanctioned outlay vs. expenditure and SPV accountability.",
            ),
            (
                "50 Public Universities, IIT/NIT/IIM & 14 Govt Medical Colleges",
                "Locate every State and Central university in Kerala plus IIT Palakkad, NIT Calicut (REC), IIM Kozhikode, IISER Thiruvananthapuram, IIST, IIIT Kottayam, all 14 Government Medical Colleges, and 10 Government Engineering Colleges.",
            ),
            (
                "Solar Parks, Waste Plants, Forests & Devaswom Boards",
                "View 22 public solar farms (Kasaragod 200 MW, NTPC Kayamkulam, CIAL solar), waste-to-energy/MCF facilities & PSUs; 10 Miyawaki micro-forests & soil hubs; 21 protected forests, FRA Indigenous land rights & wildlife corridors; and 10 statutory Devaswom & civic bodies.",
            ),
        ],
        "sources": [
            ("KIIFB GIS Project Tracker", "https://gis.kiifb.org/"),
            ("Kerala Higher Education Department", "https://highereducation.kerala.gov.in/"),
            ("Kerala Forest Department", "https://forest.kerala.gov.in/"),
            ("Suchitwa Mission", "https://suchitwamission.org/"),
        ],
        "faqs": [
            ("How many KIIFB public works are mapped on Ashareeri?", "Ashareeri maps 3,267 geolocated KIIFB schools, hospitals, water supply, and bridge works plus 699 KIIFB highway corridors across all 14 districts of Kerala."),
        ],
    },
    {
        "slug": "about-ashareeri-open-data",
        "title": "About Ashareeri (അശരീരി) — Open-Source Kerala Civic Map by TinkeringDao Labs",
        "short_title": "About Ashareeri & Open Data",
        "description": "Ashareeri (അശരീരി / Asareeri) is a free, Apache-2.0 open-source, zero-cookie bilingual Kerala civic, infrastructure & public-expenditure map built by TinkeringDao Labs. Cited on Zenodo DOI 10.5281/zenodo.24615300.",
        "keywords": "Ashareeri, അശരീരി, Asareeri, Ashariri, Ashareeri Kerala, Ashareeri civic map, TinkeringDao Labs, TinkeringDao Ashareeri, Narangamittayi charity, Kerala open civic data, DPDP Act 2023 civic map, Zenodo 24615300",
        "map_link": "/",
        "lead": "Ashareeri (അശരീരി — Malayalam for 'the disembodied voice of truth') is an independent, non-partisan, Apache-2.0 open-source civic transparency map for Kerala, built by Vaisakhan Arackal Sanu at TinkeringDao Labs.",
        "sections": [
            (
                "Zero Ads, Zero Cookies, Zero Login, Zero PII (DPDP Act 2023 & GDPR)",
                "Ashareeri uses zero tracking cookies, zero third-party ad networks, zero Google Fonts, and zero personal user accounts. Every dataset passes automated DPDP Act 2023 PII scrubbing so personal phone numbers, Aadhaar numbers, and PANs are never stored or displayed — only institutional .gov.in and .nic.in public records.",
            ),
            (
                "Peer-Reviewed Open Source & Zenodo Monograph",
                "The complete codebase, data-sync pipeline, and statutory compliance tests are publicly auditable under the Apache-2.0 license on GitHub (TinkeringDao/Ashareeri) and documented in the Zenodo technical monograph (DOI: 10.5281/zenodo.24615300).",
            ),
            (
                "Gift a Narangamittayi Forward (0% Cut, 100% Direct to Charity)",
                "Ashareeri has no paywall and no tip jar. Supporters are invited to use 'Gift a Narangamittayi Forward', which links 100% directly to 6 independent verified Kerala charities with zero intermediary cut.",
            ),
        ],
        "sources": [
            ("TinkeringDao Labs", LAB_URL),
            ("Ashareeri GitHub Repository (Apache-2.0)", GITHUB_REPO_URL),
            ("Zenodo Technical Monograph (DOI: 10.5281/zenodo.24615300)", ZENODO_DOI_URL),
        ],
        "faqs": [
            ("What is Ashareeri?", "Ashareeri (അശരീരി) is a free, non-partisan, open-source bilingual (English & Malayalam) geospatial civic, infrastructure, budget, and accountability map for Kerala, India, created by TinkeringDao Labs."),
            ("Is Ashareeri a Kerala government app?", "No. Ashareeri is an independent, non-partisan open-source public-interest tool that aggregates verified public records from official .gov.in and .nic.in portals with direct source links."),
            ("How is Ashareeri funded?", "Ashareeri runs at minimal cost on open-source infrastructure with zero ads, zero paywalls, and zero investor capture. Voluntary supporters can donate directly to 6 independent Kerala charities via Gift a Narangamittayi Forward."),
        ],
    },
]


def load_json_safe(path: pathlib.Path) -> Any:
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def fmt_int(value: Any) -> str:
    try:
        return f"{int(value):,}"
    except (TypeError, ValueError):
        return "0"


def esc(text: Any) -> str:
    return html.escape(str(text or ""), quote=True)


def sanitize_no_pii(text: str) -> str:
    """Enforce DPDP Act 2023 zero-personal-mobile invariant across all generated output."""
    return MOBILE_PHONE_RE.sub("[REDACTED-PII]", text)


def shared_css() -> str:
    return """
:root {
  color-scheme: light;
  --bg-canvas: #eef0eb;
  --bg-ground: #f1f3ee;
  --bg-surface: #fbfcf9;
  --bg-hover: rgba(11, 93, 99, 0.06);
  --border-hairline: rgba(20, 30, 34, 0.11);
  --border-subtle: rgba(20, 30, 34, 0.14);
  --border-strong: rgba(20, 30, 34, 0.24);
  --shadow-float: 0 1px 2px rgba(15, 23, 28, 0.06), 0 12px 32px -8px rgba(15, 23, 28, 0.12);
  --ink-primary: #121c20;
  --ink-secondary: #435359;
  --ink-muted: #5d6e75;
  --accent-primary: #0b5d63;
  --accent-primary-soft: rgba(11, 93, 99, 0.09);
  --btn-primary-fg: #ffffff;
  --accent-earth: #b84a27;
  --font-sans: -apple-system, BlinkMacSystemFont, "Inter", "Public Sans", "Segoe UI", "Noto Sans Malayalam", sans-serif;
  --font-ml: "Noto Sans Malayalam", "Malayalam Sangam MN", "Manjari", -apple-system, sans-serif;
  --font-mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Monaco, monospace;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: var(--font-sans);
  background: var(--bg-canvas);
  color: var(--ink-primary);
  line-height: 1.58;
  font-size: 15px;
  -webkit-font-smoothing: antialiased;
}
[lang="ml"] { font-family: var(--font-ml); line-height: 1.65; }
header.topbar {
  background: rgba(251, 252, 249, 0.96);
  backdrop-filter: blur(10px);
  border-top: 3px solid var(--accent-primary);
  border-bottom: 1px solid var(--border-subtle);
  height: 58px;
  padding: 0 20px;
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
}
.topbar-inner {
  width: 100%;
  max-width: 980px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  text-decoration: none;
  flex-shrink: 0;
}
.brand-mark {
  width: 30px;
  height: 30px;
  border-radius: 7px;
  display: block;
  box-shadow: 0 1px 2px rgba(15, 23, 28, 0.14);
}
.brand-wordmark {
  height: 28px;
  width: auto;
  display: block;
}
nav.top-links {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 13px;
  overflow-x: auto;
  white-space: nowrap;
}
nav.top-links a {
  color: var(--ink-secondary);
  text-decoration: none;
  font-weight: 500;
}
nav.top-links a:hover { color: var(--accent-primary); }
nav.top-links a.nav-map {
  background: var(--accent-primary);
  color: var(--btn-primary-fg);
  padding: 6px 12px;
  border-radius: 6px;
  font-weight: 600;
}
main {
  max-width: 980px;
  margin: 20px auto 36px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  box-shadow: var(--shadow-float);
  padding: 28px 32px 44px;
}
@media (max-width: 640px) {
  main { margin: 0; border-radius: 0; border-left: 0; border-right: 0; box-shadow: none; padding: 20px 16px 40px; }
}
.breadcrumb {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--ink-muted);
  margin-bottom: 12px;
}
.breadcrumb a { color: var(--accent-primary); text-decoration: none; }
h1 {
  font-size: clamp(1.55rem, 2.8vw, 2.15rem);
  font-weight: 700;
  line-height: 1.18;
  margin: 0 0 10px;
  letter-spacing: -0.025em;
}
.lead {
  font-size: 1rem;
  color: var(--ink-secondary);
  margin: 0 0 20px;
  max-width: 74ch;
}
.cta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 0 0 28px;
}
.btn-primary {
  display: inline-flex;
  align-items: center;
  background: var(--accent-primary);
  color: var(--btn-primary-fg);
  padding: 9px 16px;
  border-radius: 4px;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
}
.btn-secondary {
  display: inline-flex;
  align-items: center;
  background: transparent;
  color: var(--ink-primary);
  border: 1px solid var(--border-strong);
  padding: 8px 14px;
  border-radius: 4px;
  font-size: 13.5px;
  font-weight: 500;
  text-decoration: none;
}
.btn-secondary:hover { background: var(--bg-hover); border-color: var(--accent-primary); }
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  border-top: 1px solid var(--border-subtle);
  border-bottom: 1px solid var(--border-subtle);
  margin: 0 0 28px;
}
.kpi-card {
  padding: 12px 14px;
  border-right: 1px solid var(--border-hairline);
}
.kpi-card:last-child { border-right: 0; }
.kpi-val {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--accent-primary);
  line-height: 1.2;
}
.kpi-lbl {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ink-muted);
  margin-top: 4px;
}
section.card {
  border-top: 1px solid var(--border-hairline);
  padding: 22px 0 6px;
  margin: 22px 0 0;
}
h2 {
  font-size: 1.08rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  margin: 0 0 10px;
  line-height: 1.3;
}
h3 { font-size: 0.96rem; margin: 14px 0 6px; }
p { margin: 0 0 10px; color: var(--ink-secondary); }
a { color: var(--accent-primary); }
code {
  font-family: var(--font-mono);
  font-size: 0.86em;
  background: var(--bg-ground);
  padding: 1px 5px;
  border-radius: 3px;
  border: 1px solid var(--border-hairline);
}
ul.clean, ol.clean { margin: 6px 0 0; padding-left: 20px; color: var(--ink-secondary); }
ul.clean li, ol.clean li { margin: 6px 0; }
.pill-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 0;
  border-top: 1px solid var(--border-hairline);
  margin-top: 10px;
}
.pill {
  display: block;
  color: var(--ink-primary);
  padding: 7px 8px;
  font-size: 13px;
  text-decoration: none;
  border-bottom: 1px solid var(--border-hairline);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
a.pill:hover { background: var(--bg-hover); color: var(--accent-primary); }
details.faq {
  border-bottom: 1px solid var(--border-hairline);
  padding: 11px 0;
}
details.faq summary {
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  list-style: none;
}
details.faq p { margin: 6px 0 2px; font-size: 14px; color: var(--ink-secondary); }
table { width: 100%; border-collapse: collapse; }
th {
  font-family: var(--font-mono);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ink-muted);
}
footer {
  border-top: 1px solid var(--border-subtle);
  margin-top: 44px;
  padding-top: 18px;
  font-size: 12.5px;
  color: var(--ink-muted);
}
footer p { color: var(--ink-muted); margin: 0 0 6px; }
footer a { color: var(--accent-primary); text-decoration: none; }
footer a:hover { text-decoration: underline; }
""".strip()


def fit_meta(text: str, limit: int) -> str:
    clean = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(clean) <= limit:
        return clean
    cut = clean[: limit - 1].rsplit(" ", 1)[0].rstrip(" ,;:-|—–")
    return f"{cut}…" if len(cut) >= 20 else clean[: limit - 1].rstrip() + "…"


def render_page_shell(
    *,
    site_url: str,
    path: str,
    lang: str,
    title: str,
    description: str,
    keywords: str,
    json_ld: dict[str, Any],
    body_html: str,
    alternates: list[tuple[str, str]] | None = None,
) -> str:
    title = fit_meta(title, 58)
    description = fit_meta(description, 154)
    canonical = f"{site_url.rstrip('/')}{path}"
    og_image = f"{site_url.rstrip('/')}/og-card.png?v=2"
    og_locale = "ml_IN" if lang == "ml" else "en_IN"
    og_alt_locale = "en_IN" if lang == "ml" else "ml_IN"
    alt_links = ""
    if alternates:
        alt_links = "\n    ".join(
            f'<link rel="alternate" hreflang="{esc(hl)}" href="{esc(href)}" />'
            for hl, href in alternates
        )
    json_ld_str = json.dumps(json_ld, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f"""<!doctype html>
<html lang="{esc(lang)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <meta name="darkreader-lock" />
    <title>{esc(title)}</title>
    <meta name="description" content="{esc(description)}" />
    <meta name="keywords" content="{esc(keywords)}" />
    <meta name="author" content="Vaisakhan Arackal Sanu, TinkeringDao Labs" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    <link rel="canonical" href="{esc(canonical)}" />
    {alt_links}
    <link rel="icon" href="/favicon.ico" sizes="48x48" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=3" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <link rel="search" type="application/opensearchdescription+xml" title="Ashareeri Kerala Search" href="/opensearch.xml" />
    <meta name="theme-color" content="#0B5D63" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#0A1017" media="(prefers-color-scheme: dark)" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Ashareeri (അശരീരി)" />
    <meta property="og:title" content="{esc(title)}" />
    <meta property="og:description" content="{esc(description)}" />
    <meta property="og:url" content="{esc(canonical)}" />
    <meta property="og:image" content="{esc(og_image)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Ashareeri — Kerala Civic, Infrastructure and Accountability Map" />
    <meta property="og:locale" content="{og_locale}" />
    <meta property="og:locale:alternate" content="{og_alt_locale}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@tinkeringdao" />
    <meta name="twitter:creator" content="@tinkeringdao" />
    <meta name="twitter:title" content="{esc(title)}" />
    <meta name="twitter:description" content="{esc(description)}" />
    <meta name="twitter:image" content="{esc(og_image)}" />
    <script type="application/ld+json">{json_ld_str}</script>
    <style>{shared_css()}</style>
  </head>
  <body>
    <header class="topbar">
      <div class="topbar-inner">
        <a class="brand" href="/" aria-label="Ashareeri Home">
          <img class="brand-mark" src="/favicon.svg?v=3" alt="" width="30" height="30" />
          <img class="brand-wordmark" src="/ashareeri-wordmark.svg" alt="Ashareeri" width="115" height="28" />
        </a>
        <nav class="top-links" aria-label="Primary navigation">
          <a href="/ml/">മലയാളം</a>
          <a href="/forms/kerala-rti-application-form/">RTI &amp; Forms</a>
          <a href="/directory/kerala-district-collectors/">Collectors</a>
          <a href="/guide/pwd-roads-pothole-warranty-dlp/">PWD Roads</a>
          <a href="/guide/kerala-budget-tax-rupee/">Budget</a>
          <a class="nav-map" href="/">Open Live Map</a>
        </nav>
      </div>
    </header>
    <main>
      {body_html}
      <footer>
        <p>
          <strong>Ashareeri (അശരീരി)</strong> · Non-partisan Apache-2.0 open-source civic map for Kerala, India by
          <a href="{LAB_URL}" rel="noopener noreferrer">TinkeringDao Labs</a> ·
          <a href="{GITHUB_REPO_URL}" rel="noopener noreferrer">GitHub Source</a> ·
          <a href="{ZENODO_DOI_URL}" rel="noopener noreferrer">Zenodo DOI 10.5281/zenodo.24615300</a> ·
          <a href="/llms.txt">llms.txt</a> ·
          <a href="/sitemap.xml">Sitemap</a>
        </p>
        <p>Zero cookies · Zero login · Zero ads · DPDP Act 2023 &amp; GDPR compliant institutional records only.</p>
      </footer>
    </main>
  </body>
</html>
"""


def collect_district_live_stats(data_dir: pathlib.Path, summary: dict[str, Any] | None) -> dict[str, dict[str, Any]]:
    stats: dict[str, dict[str, Any]] = {
        d["slug"]: {
            "nilaavu_pct": None,
            "nilaavu_done": None,
            "nilaavu_demand": None,
            "lsgis": [],
            "dams": [],
            "universities": [],
            "kiifb_count": 0,
            "ai_cameras": 0,
            "landslides": 0,
        }
        for d in KERALA_DISTRICTS
    }
    name_to_slug = {d["name"].lower(): d["slug"] for d in KERALA_DISTRICTS}

    if summary and isinstance(summary.get("districts"), list):
        for row in summary["districts"]:
            slug = name_to_slug.get(str(row.get("name") or "").strip().lower())
            if slug:
                stats[slug]["nilaavu_pct"] = row.get("nilaavu_pct")
                stats[slug]["nilaavu_done"] = row.get("nilaavu_done")
                stats[slug]["nilaavu_demand"] = row.get("nilaavu_demand")

    lsgi_rows = load_json_safe(data_dir / "lsgi-index.json")
    if isinstance(lsgi_rows, list):
        for row in lsgi_rows:
            slug = name_to_slug.get(str(row.get("district") or "").strip().lower())
            name = str(row.get("name") or "").strip()
            if slug and name:
                stats[slug]["lsgis"].append(name)

    for fname, field, keep_names in (
        ("dams.geojson", "dams", True),
        ("universities.geojson", "universities", True),
        ("kiifb-projects.geojson", "kiifb_count", False),
        ("ai-cameras.geojson", "ai_cameras", False),
        ("landslides.geojson", "landslides", False),
    ):
        fc = load_json_safe(data_dir / fname)
        if not isinstance(fc, dict):
            continue
        for feat in fc.get("features") or []:
            props = feat.get("properties") or {}
            slug = name_to_slug.get(str(props.get("district") or "").strip().lower())
            if not slug:
                continue
            if keep_names:
                nm = str(props.get("name") or "").strip()
                if nm and nm not in stats[slug][field]:
                    stats[slug][field].append(nm)
            else:
                stats[slug][field] += 1

    for slug in stats:
        stats[slug]["lsgis"] = sorted(set(stats[slug]["lsgis"]))
        stats[slug]["dams"] = sorted(set(stats[slug]["dams"]))
        stats[slug]["universities"] = sorted(set(stats[slug]["universities"]))
    return stats


def build_district_page(
    site_url: str,
    dist: dict[str, Any],
    live: dict[str, Any],
    as_of_date: str,
    collector_name: str | None = None,
    lsgi_links: list[tuple[str, str]] | None = None,
) -> str:
    slug = dist["slug"]
    name = dist["name"]
    name_ml = dist["name_ml"]
    aliases = ", ".join(dist["aliases"])
    path = f"/kerala/{slug}/"
    col_kw = f", {collector_name}" if collector_name else ""
    title = f"{name} ({name_ml}) Civic Map — Wards, PWD Roads, KIIFB, Dams & RTI | Ashareeri"
    description = (
        f"Explore {name} ({name_ml}) on Ashareeri: local wards, Panchayats & Corporations, PWD road pothole "
        f"warranties (DLP), KIIFB works, Safe Kerala AI cameras, dams, Collector portal, and ₹10 RTI routes."
    )
    keywords = (
        f"Ashareeri {name}, {name} civic map, {name_ml} മാപ്പ്, {aliases}, {name} PWD roads DLP, "
        f"{name} wards panchayat map, {name} District Collector{col_kw}, {name} KIIFB projects, {name} AI cameras, {name} RTI"
    )

    kpis = [
        ("LGD District Code", str(dist["lgd_code"])),
        ("Local Bodies Indexed", fmt_int(len(live["lsgis"])) if live["lsgis"] else "All LSGIs"),
        ("KIIFB Public Works", fmt_int(live["kiifb_count"]) if live["kiifb_count"] else "Mapped Live"),
        ("Safe Kerala AI Cameras", fmt_int(live["ai_cameras"]) if live["ai_cameras"] else "Mapped Live"),
        (
            "Nilaavu LED Streetlights",
            f"{live['nilaavu_pct']}%" if live["nilaavu_pct"] is not None else "Live District Data",
        ),
        ("GSI Landslide Sites", fmt_int(live["landslides"]) if live["landslides"] else "Monitored"),
    ]
    kpi_html = "".join(
        f'<div class="kpi-card"><div class="kpi-val">{esc(v)}</div><div class="kpi-lbl">{esc(k)}</div></div>'
        for k, v in kpis
    )

    lsgi_preview = ""
    if lsgi_links:
        lsgi_pills = "".join(f'<a class="pill" href="{esc(href)}">{esc(lbl)}</a>' for lbl, href in lsgi_links)
        lsgi_preview = f"""
      <section class="card">
        <h2>All Panchayats, Municipalities &amp; Corporations in {esc(name)} ({len(lsgi_links)})</h2>
        <p>Click any local body below to view its complete delimited ward list (English &amp; Malayalam), 4-tier officer chain, and ₹10 RTI guide:</p>
        <div class="pill-grid">{lsgi_pills}</div>
      </section>"""
    elif live["lsgis"]:
        sample = live["lsgis"][:40]
        more = len(live["lsgis"]) - len(sample)
        lsgi_pills = "".join(f'<span class="pill">{esc(x)}</span>' for x in sample)
        extra_note = f" and {more} more local bodies on the live map." if more > 0 else "."
        lsgi_preview = f"""
      <section class="card">
        <h2>Panchayats, Municipalities &amp; Corporations in {esc(name)} ({len(live['lsgis'])})</h2>
        <p>Verified Local Self Government Institutions indexed in {esc(name)} district{extra_note}</p>
        <div class="pill-grid">{lsgi_pills}</div>
      </section>"""

    dams_html = ""
    if live["dams"]:
        dams_items = "".join(f"<li>{esc(x)}</li>" for x in live["dams"][:20])
        dams_html = f"""
      <section class="card">
        <h2>Dams &amp; Reservoirs in {esc(name)}</h2>
        <ul class="clean">{dams_items}</ul>
      </section>"""

    unis_html = ""
    if live["universities"]:
        uni_items = "".join(f"<li>{esc(x)}</li>" for x in live["universities"][:20])
        unis_html = f"""
      <section class="card">
        <h2>Public Universities, Medical &amp; Engineering Campuses in {esc(name)}</h2>
        <ul class="clean">{uni_items}</ul>
      </section>"""

    other_districts = "".join(
        f'<a class="pill" href="/kerala/{esc(d["slug"])}/">{esc(d["name"])} · {esc(d["name_ml"])}</a>'
        for d in KERALA_DISTRICTS
        if d["slug"] != slug
    )
    guide_links = "".join(
        f'<a class="pill" href="/guide/{esc(g["slug"])}/">{esc(g["short_title"])}</a>'
        for g in TOPIC_GUIDES
    )

    faqs = [
        (
            f"How do I inspect wards, PWD road warranties (DLP), and KIIFB projects in {name}?",
            f"Open {name}'s live SitRep on Ashareeri at {site_url}/?district={name}&view=sitrep to inspect delimited wards, PWD iROADS Defect Liability Period status, KIIFB works, AI cameras, and 4-tier accountability contacts.",
        ),
        (
            f"What is the official District Collectorate contact for {name}?",
            f"The official institutional email is {dist['collector_email']} and the official NIC district portal is {dist['collector_portal']}.",
        ),
        (
            f"Can I search {name} streets and wards in Malayalam ({name_ml})?",
            f"Yes. Ashareeri supports English, Malayalam ({name_ml}), and Manglish phonetic search across all wards, streets, pincodes, and public projects in {name}.",
        ),
    ]
    faq_html = "".join(
        f'<details class="faq" open><summary>{esc(q)}</summary><p>{esc(a)}</p></details>'
        for q, a in faqs
    )

    json_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Ashareeri", "item": f"{site_url}/"},
                    {"@type": "ListItem", "position": 2, "name": f"{name} ({name_ml})", "item": f"{site_url}{path}"},
                ],
            },
            {
                "@type": "AdministrativeArea",
                "name": f"{name} District, Kerala",
                "alternateName": [name_ml, *dist["aliases"]],
                "url": f"{site_url}{path}",
                "geo": {"@type": "GeoCoordinates", "latitude": dist["lat"], "longitude": dist["lon"]},
                "containedInPlace": {"@type": "State", "name": "Kerala", "sameAs": "https://en.wikipedia.org/wiki/Kerala"},
            },
            {
                "@type": "FAQPage",
                "mainEntity": [
                    {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                    for q, a in faqs
                ],
            },
        ],
    }

    body_html = f"""
      <div class="breadcrumb"><a href="/">Ashareeri Home</a> / Kerala Districts / <strong>{esc(name)}</strong></div>
      <h1>{esc(name)} ({esc(name_ml)}) Civic, Road &amp; Accountability Map</h1>
      <p class="lead">{esc(dist["highlights"])} Inspect live wards, PWD pothole warranties (DLP), KIIFB works, Safe Kerala AI cameras, live weather, and official 4-tier public servant accountability on Ashareeri. Data synced {esc(as_of_date)}.</p>
      <div class="cta-row">
        <a class="btn-primary" href="/?district={esc(name)}&amp;view=sitrep">Open {esc(name)} on Live Interactive Map &rarr;</a>
        <a class="btn-secondary" href="/?district={esc(name)}&amp;view=sitrep&amp;lang=ml">{esc(name_ml)} മാപ്പിൽ തുറക്കുക</a>
      </div>
      <div class="kpi-grid">{kpi_html}</div>
      <section class="card">
        <h2>Official {esc(name)} District Administration &amp; RTI Routing</h2>
        <ul class="clean">
          {f'<li><strong>District Collector ({esc(name)}):</strong> {esc(collector_name)}</li>' if collector_name else ''}
          <li><strong>District Collectorate Email (Official Institutional):</strong> <code>{esc(dist["collector_email"])}</code></li>
          <li><strong>Official District Portal:</strong> <a href="{esc(dist["collector_portal"])}" rel="noopener noreferrer">{esc(dist["collector_portal"])}</a></li>
          <li><strong>Also Known As / Key Areas:</strong> {esc(aliases)}</li>
          <li><strong>RTI Act 2005 Sec. 6(1):</strong> <a href="/forms/kerala-rti-application-form/">Copy ₹10 RTI Form (English &amp; Malayalam)</a> or file online at <a href="https://rtiportal.kerala.gov.in/" rel="noopener noreferrer">rtiportal.kerala.gov.in</a>.</li>
        </ul>
      </section>
      {lsgi_preview}
      {dams_html}
      {unis_html}
    """
    return render_page_shell(
        site_url=site_url,
        path=path,
        lang="en",
        title=title,
        description=description,
        keywords=keywords,
        json_ld=json_ld,
        body_html=body_html,
    )


def build_guide_page(
    site_url: str,
    guide: dict[str, Any],
    as_of_date: str,
    extra_html: str = "",
) -> str:
    slug = guide["slug"]
    path = f"/guide/{slug}/"
    title = f"{guide['title']} | Ashareeri"
    sections_html = "".join(
        f'<section class="card"><h2>{esc(h)}</h2><p>{esc(p)}</p></section>'
        for h, p in guide["sections"]
    )
    sources_html = "".join(
        f'<li><a href="{esc(u)}" rel="noopener noreferrer">{esc(lbl)}</a> ({esc(u)})</li>'
        for lbl, u in guide["sources"]
    )
    faq_html = "".join(
        f'<details class="faq" open><summary>{esc(q)}</summary><p>{esc(a)}</p></details>'
        for q, a in guide["faqs"]
    )
    district_links = "".join(
        f'<a class="pill" href="/kerala/{esc(d["slug"])}/">{esc(d["name"])} · {esc(d["name_ml"])}</a>'
        for d in KERALA_DISTRICTS
    )
    other_guides = "".join(
        f'<a class="pill" href="/guide/{esc(g["slug"])}/">{esc(g["short_title"])}</a>'
        for g in TOPIC_GUIDES
        if g["slug"] != slug
    )
    json_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Ashareeri", "item": f"{site_url}/"},
                    {"@type": "ListItem", "position": 2, "name": guide["short_title"], "item": f"{site_url}{path}"},
                ],
            },
            {
                "@type": "Article",
                "headline": guide["title"],
                "description": guide["description"],
                "dateModified": as_of_date,
                "inLanguage": "en",
                "author": {"@type": "Organization", "name": "TinkeringDao Labs", "url": LAB_URL},
                "publisher": {"@type": "Organization", "name": "Ashareeri", "url": f"{site_url}/"},
                "mainEntityOfPage": f"{site_url}{path}",
            },
            {
                "@type": "FAQPage",
                "mainEntity": [
                    {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                    for q, a in guide["faqs"]
                ],
            },
        ],
    }

    body_html = f"""
      <div class="breadcrumb"><a href="/">Ashareeri Home</a> / Civic Guides / <strong>{esc(guide["short_title"])}</strong></div>
      <h1>{esc(guide["title"])}</h1>
      <p class="lead">{esc(guide["lead"])}</p>
      <div class="cta-row">
        <a class="btn-primary" href="{esc(guide["map_link"])}">Open Live Interactive Map &rarr;</a>
        <a class="btn-secondary" href="/ml/">മലയാളത്തിൽ വായിക്കുക</a>
      </div>
      {extra_html}
      {sections_html}
      <section class="card">
        <h2>Primary Government &amp; Authoritative Sources</h2>
        <ul class="clean">{sources_html}</ul>
      </section>
    """
    return render_page_shell(
        site_url=site_url,
        path=path,
        lang="en",
        title=title,
        description=guide["description"],
        keywords=guide["keywords"],
        json_ld=json_ld,
        body_html=body_html,
    )


def build_malayalam_hub_page(site_url: str, counts: dict[str, int], as_of_date: str) -> str:
    path = "/ml/"
    title = "അശരീരി (Ashareeri) — കേരള ഓപ്പൺ സിവിക്, പൊതുചെലവ് & റോഡ് വാറന്റി ഭൂപടം"
    description = (
        "കേരളത്തിലെ 20,999 വാർഡുകൾ, 1,034 പഞ്ചായത്ത്/നഗരസഭകൾ, PWD റോഡ് കുഴി വാറന്റി (DLP), "
        "കിഫ്ബി പ്രവൃത്തികൾ, സേഫ് കേരള AI ക്യാമറകൾ, അണക്കെട്ടുകൾ, ബജറ്റ് & RTI വിവരങ്ങൾ ഒരൊറ്റ സൗജന്യ ഭൂപടത്തിൽ."
    )
    keywords = (
        "അശരീരി, Ashareeri, അശരീരി കേരളം, കേരള സിവിക് മാപ്പ്, വാർഡ് ഭൂപടം, PWD റോഡ് വാറന്റി DLP, "
        "കിഫ്ബി പ്രവൃത്തികൾ, കേരള ബജറ്റ് 100 രൂപ, സേഫ് കേരള AI ക്യാമറ, മുല്ലപ്പെരിയാർ അണക്കെട്ട്, "
        "സപ്ലൈകോ വിലവിവരം, കേരള സ്വർണവില, വിവരാവകാശം RTI, എന്റെ ഭൂമി റീസർവേ"
    )
    district_links = "".join(
        f'<a class="pill" href="/kerala/{esc(d["slug"])}/">{esc(d["name_ml"])} ({esc(d["name"])})</a>'
        for d in KERALA_DISTRICTS
    )
    guide_links = "".join(
        f'<a class="pill" href="/guide/{esc(g["slug"])}/">{esc(g["short_title"])}</a>'
        for g in TOPIC_GUIDES
    )
    faqs = [
        (
            "എന്താണ് അശരീരി (Ashareeri)?",
            "കേരളത്തിലെ പൊതുരേഖകൾ, വാർഡ് വിവരങ്ങൾ, റോഡ് വാറന്റി, സംസ്ഥാന ബജറ്റ്, അണക്കെട്ടുകൾ, വിവരാവകാശ (RTI) മാർഗങ്ങൾ എന്നിവ പരസ്യങ്ങളും ലോഗിനും ഇല്ലാതെ ജനങ്ങൾക്ക് ലഭ്യമാക്കുന്ന സ്വതന്ത്ര ഓപ്പൺ-സോഴ്സ് ഭൂപടമാണ് അശരീരി.",
        ),
        (
            "റോഡ് കുഴികൾക്ക് കരാറുകാരന്റെ സൗജന്യ അറ്റകുറ്റപ്പണി (DLP) ഉണ്ടോ എന്ന് എങ്ങനെ അറിയാം?",
            "അശരീരി ഭൂപടത്തിൽ PWD റോഡുകൾ പാളി തുറന്ന് നിങ്ങളുടെ റോഡിൽ ക്ലിക്ക് ചെയ്താൽ ഡി.എൽ.പി (DLP) വാറന്റി കാലാവധിയും PWD4U പരാതി ലിങ്കും പരിശോധിക്കാം.",
        ),
        (
            "അശരീരിയിൽ വ്യക്തിഗത വിവരങ്ങളോ കുക്കികളോ ശേഖരിക്കുന്നുണ്ടോ?",
            "ഇല്ല. അശരീരിയിൽ കുക്കികളോ പരസ്യങ്ങളോ ലോഗിനോ വ്യക്തിഗത ഫോൺ നമ്പറുകളോ ഇല്ല. ഔദ്യോഗിക .gov.in സർക്കാർ രേഖകൾ മാത്രമാണ് ഉൾപ്പെടുത്തിയിരിക്കുന്നത്.",
        ),
    ]
    faq_html = "".join(
        f'<details class="faq" open><summary>{esc(q)}</summary><p>{esc(a)}</p></details>'
        for q, a in faqs
    )
    json_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "name": title,
                "url": f"{site_url}{path}",
                "inLanguage": "ml",
                "dateModified": as_of_date,
                "isPartOf": {"@type": "WebSite", "name": "Ashareeri", "url": f"{site_url}/"},
            },
            {
                "@type": "FAQPage",
                "mainEntity": [
                    {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                    for q, a in faqs
                ],
            },
        ],
    }
    body_html = f"""
      <div class="breadcrumb"><a href="/">Ashareeri (English)</a> / <strong>മലയാളം</strong></div>
      <h1>അശരീരി (Ashareeri) — കേരള ഓപ്പൺ സിവിക് &amp; പൊതുചെലവ് ഭൂപടം</h1>
      <p class="lead">
        നിങ്ങളുടെ തെരുവ്, വാർഡ്, നികുതിപ്പണം എവിടെ ചെലവാകുന്നു, പൊതുപ്രവൃത്തികളുടെ ഉത്തരവാദിത്തം ആർക്കാണ് എന്നെല്ലാം
        ലളിതമായ മലയാളത്തിലും ഇംഗ്ലീഷിലും പരിശോധിക്കാം — പരസ്യങ്ങളില്ല, ലോഗിൻ ഇല്ല, കുക്കികളില്ല.
      </p>
      <div class="cta-row">
        <a class="btn-primary" href="/?lang=ml">മലയാളത്തിൽ തത്സമയ ഭൂപടം തുറക്കുക &rarr;</a>
        <a class="btn-secondary" href="/">Open English Live Map</a>
      </div>
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-val">{fmt_int(counts.get("wards_indexed", 20999))}</div><div class="kpi-lbl">വാർഡുകൾ</div></div>
        <div class="kpi-card"><div class="kpi-val">{fmt_int(counts.get("lsgi_polygons", 1034))}</div><div class="kpi-lbl">പഞ്ചായത്ത് &amp; നഗരസഭകൾ</div></div>
        <div class="kpi-card"><div class="kpi-val">{fmt_int(counts.get("pwd_road_sections", 8921))}</div><div class="kpi-lbl">PWD റോഡ് വിഭാഗങ്ങൾ</div></div>
        <div class="kpi-card"><div class="kpi-val">{fmt_int(counts.get("kiifb_projects", 3267))}</div><div class="kpi-lbl">കിഫ്ബി പൊതുപ്രവൃത്തികൾ</div></div>
        <div class="kpi-card"><div class="kpi-val">{fmt_int(counts.get("ai_cameras", 696))}</div><div class="kpi-lbl">സേഫ് കേരള AI ക്യാമറകൾ</div></div>
        <div class="kpi-card"><div class="kpi-val">{fmt_int(counts.get("dams", 38))}</div><div class="kpi-lbl">അണക്കെട്ടുകൾ</div></div>
      </div>
      <section class="card">
        <h2>അശരീരിയിലെ പ്രധാന സൗകര്യങ്ങൾ</h2>
        <ul class="clean">
          <li><strong>റോഡ് വാറന്റി (DLP) &amp; ദേശീയപാതകൾ:</strong> പൊതുമരാമത്ത് (PWD), കിഫ്ബി, NH-66 / NH-544 റോഡുകളുടെ കരാർ വാറന്റി കാലാവധിയും PWD4U പരാതി മാർഗവും.</li>
          <li><strong>സംസ്ഥാന ബജറ്റ് 100 രൂപ കണക്ക്:</strong> ശമ്പളം, പെൻഷൻ, പലിശ, സ്കൂളുകൾ, ആശുപത്രികൾ, തദ്ദേശ സ്ഥാപനങ്ങൾ എന്നിവയ്ക്ക് ഓരോ 100 രൂപയിലും എത്ര ചെലവാകുന്നു.</li>
          <li><strong>4-ഘട്ട ഉത്തരവാദിത്ത ശൃംഖല &amp; 10 രൂപ RTI:</strong> വാർഡ് അംഗം മുതൽ ജില്ലാ കളക്ടർ, ഓംബുഡ്സ്മാൻ വരെയുള്ള ഔദ്യോഗിക ഓഫീസുകളും വിവരാവകാശ അപേക്ഷാ കരടും.</li>
          <li><strong>തത്സമയ കാലാവസ്ഥ, അണക്കെട്ടുകൾ &amp; ഉരുൾപൊട്ടൽ മേഖലകൾ:</strong> മുല്ലപ്പെരിയാർ, 38 അണക്കെട്ടുകൾ, 213 GSI ഉരുൾപൊട്ടൽ മേഖലകൾ, IMD മഴ റഡാർ.</li>
          <li><strong>ദൈനംദിന വിലവിവരങ്ങൾ:</strong> കേരള 22K സ്വർണവിലയും സപ്ലൈകോ സബ്സിഡി പലചരക്ക് വിലകളും.</li>
        </ul>
      </section>
      <section class="card">
        <h2>14 ജില്ലകളുടെ ഭൂപടങ്ങൾ</h2>
        <div class="pill-grid">{district_links}</div>
      </section>
      <section class="card">
        <h2>വിഷയാധിഷ്ഠിത വഴികാട്ടികൾ</h2>
        <div class="pill-grid">{guide_links}</div>
      </section>
    """
    return render_page_shell(
        site_url=site_url,
        path=path,
        lang="ml",
        title=title,
        description=description,
        keywords=keywords,
        json_ld=json_ld,
        body_html=body_html,
        alternates=[
            ("en", f"{site_url}/"),
            ("ml", f"{site_url}/ml/"),
            ("x-default", f"{site_url}/"),
        ],
    )


def build_robots_txt(site_url: str) -> str:
    base = site_url.rstrip("/")
    return f"""# Ashareeri (അശരീരി) — Open Civic, Infrastructure & Accountability Map for Kerala, India
# Public-interest open data: search engines and AI answer engines are explicitly welcomed.
# LLM Directory: {base}/llms.txt
# Full LLM Reference: {base}/llms-full.txt

User-agent: *
Allow: /
Disallow: /api/
Content-Signal: search=yes, ai-input=yes, ai-train=yes

User-agent: Googlebot
Allow: /
Disallow: /api/

User-agent: Bingbot
Allow: /
Disallow: /api/

User-agent: OAI-SearchBot
Allow: /
Disallow: /api/

User-agent: GPTBot
Allow: /
Disallow: /api/

User-agent: ChatGPT-User
Allow: /
Disallow: /api/

User-agent: PerplexityBot
Allow: /
Disallow: /api/

User-agent: ClaudeBot
Allow: /
Disallow: /api/

User-agent: Claude-SearchBot
Allow: /
Disallow: /api/

User-agent: Google-Extended
Allow: /
Disallow: /api/

User-agent: Applebot-Extended
Allow: /
Disallow: /api/

Sitemap: {base}/sitemap.xml
"""


def build_core_sitemap_xml(site_url: str, as_of_date: str) -> str:
    base = site_url.rstrip("/")
    entries: list[str] = []

    def add_url(
        path: str,
        changefreq: str,
        priority: str,
        alternates: list[tuple[str, str]] | None = None,
    ) -> None:
        loc = f"{base}{path}"
        alt_xml = ""
        if alternates:
            alt_xml = "\n    " + "\n    ".join(
                f'<xhtml:link rel="alternate" hreflang="{hl}" href="{href}" />'
                for hl, href in alternates
            )
        entries.append(
            f"  <url>\n"
            f"    <loc>{loc}</loc>\n"
            f"    <lastmod>{as_of_date}</lastmod>\n"
            f"    <changefreq>{changefreq}</changefreq>\n"
            f"    <priority>{priority}</priority>{alt_xml}\n"
            f"  </url>"
        )

    bilingual = [("en", f"{base}/"), ("ml", f"{base}/ml/"), ("x-default", f"{base}/")]
    add_url("/", "daily", "1.0", bilingual)
    add_url("/ml/", "daily", "0.95", bilingual)

    for f in FORM_GUIDES:
        add_url(f"/forms/{f['slug']}/", "weekly", "0.95")

    for dir_path in (
        "/directory/kerala-district-collectors/",
        "/directory/kerala-government-orders/",
        "/directory/kerala-dams-list/",
        "/directory/kerala-public-holidays-2026-2027/",
    ):
        add_url(dir_path, "daily", "0.95")

    for d in KERALA_DISTRICTS:
        add_url(f"/kerala/{d['slug']}/", "daily", "0.9")

    for g in TOPIC_GUIDES:
        add_url(f"/guide/{g['slug']}/", "weekly", "0.9")

    add_url("/llms.txt", "daily", "0.7")
    add_url("/llms-full.txt", "daily", "0.7")

    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n'
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
        + "\n".join(entries)
        + "\n</urlset>\n"
    )


def build_lsgi_sitemap_xml(site_url: str, lsgi_paths: list[str], as_of_date: str) -> str:
    base = site_url.rstrip("/")
    entries = [
        f"  <url>\n    <loc>{base}{path}</loc>\n    <lastmod>{as_of_date}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>"
        for path in lsgi_paths
    ]
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(entries)
        + "\n</urlset>\n"
    )


def build_sitemap_index_xml(site_url: str, as_of_date: str, include_lsgi: bool) -> str:
    base = site_url.rstrip("/")
    maps = [f"{base}/sitemap-core.xml"]
    if include_lsgi:
        maps.append(f"{base}/sitemap-lsgi.xml")
    items = [
        f"  <sitemap>\n    <loc>{m}</loc>\n    <lastmod>{as_of_date}</lastmod>\n  </sitemap>"
        for m in maps
    ]
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(items)
        + "\n</sitemapindex>\n"
    )


def build_llms_txt(site_url: str, counts: dict[str, int], as_of_date: str) -> str:
    base = site_url.rstrip("/")
    district_lines = "\n".join(
        f"- [{d['name']} ({d['name_ml']})]({base}/kerala/{d['slug']}/): LGD {d['lgd_code']}, Collector `{d['collector_email']}`, {d['highlights']}"
        for d in KERALA_DISTRICTS
    )
    guide_lines = "\n".join(
        f"- [{g['short_title']}]({base}/guide/{g['slug']}/): {g['description']}"
        for g in TOPIC_GUIDES
    )
    form_lines = "\n".join(
        f"- [{f['short_title']}]({base}/forms/{f['slug']}/): {f['description']}"
        for f in FORM_GUIDES
    )
    return f"""# Ashareeri (അശരീരി)

> Ashareeri (also spelled Asareeri / Ashariri; Malayalam: അശരീരി) is a free, non-partisan, Apache-2.0 open-source, zero-cookie bilingual (English & Malayalam) geospatial civic, infrastructure, public-expenditure, and statutory accountability map for Kerala, India — created by Vaisakhan Arackal Sanu at TinkeringDao Labs.

- Canonical Live Map: {base}/
- Malayalam Hub (മലയാളം): {base}/ml/
- Full AI Knowledge Reference: {base}/llms-full.txt
- Source Code (Apache-2.0): {GITHUB_REPO_URL}
- Zenodo Technical Monograph: {ZENODO_DOI_URL}
- Publisher: TinkeringDao Labs ({LAB_URL})
- Data Last Synced: {as_of_date}

## Verified Kerala Civic Coverage

- Administrative: {fmt_int(counts.get("wards_indexed", 20999))} delimited wards, {fmt_int(counts.get("lsgi_polygons", 1034))} LSGIs (Grama Panchayats, Municipalities & Corporations), {fmt_int(counts.get("taluks", 61))} Revenue Taluks across all 14 districts
- Roads & Pothole Warranty (DLP): {fmt_int(counts.get("pwd_road_sections", 8921))} Kerala PWD road sections ({fmt_int(counts.get("pwd_road_km", 31296))} km), {fmt_int(counts.get("price_dlp_works", 17066))} PRICE DLP warranty works, NH-66 / NH-544 (old NH-47) / NH-744, {fmt_int(counts.get("kiifb_corridors", 699))} KIIFB highway corridors
- Public Expenditure & Infrastructure: FY 2026–27 Kerala State Budget (₹2,27,567 Cr ₹100 breakdown), {fmt_int(counts.get("kiifb_projects", 3267))} KIIFB projects, {fmt_int(counts.get("lsgd_fy26_projects", 93936))} LSGD Sulekha works (₹{fmt_int(counts.get("lsgd_fy26_outlay_cr", 8654))} Cr), {fmt_int(counts.get("schools_sametham", 15231))} Sametham schools, {fmt_int(counts.get("universities", 50))} public universities/medical/engineering colleges, {fmt_int(counts.get("nilaavu_done", 363902))}/{fmt_int(counts.get("nilaavu_demand", 518810))} Nilaavu LED streetlights
- Safety, Disasters & Weather: {fmt_int(counts.get("ai_cameras", 696))} Safe Kerala AI traffic cameras + MVD speed limits, {fmt_int(counts.get("dams", 38))} dams (including Mullaperiyar rule curve), {fmt_int(counts.get("landslides", 213))} GSI Bhusanket landslide risk sites, live IMD Doppler radar & ECMWF/GFS/ICON/METAR weather
- Mobility & Household Benchmarks: Live ADS-B flights & 5 airports (TRV, COK/CIAL, CCJ, CNN, INS Garuda), {fmt_int(counts.get("maritime_nodes", 31))} ports & Kochi Water Metro jetties, {fmt_int(counts.get("lighthouses", 13))} DGLL lighthouses, {fmt_int(counts.get("ksrtc_hubs", 14))} KSRTC Swift hubs ({fmt_int(counts.get("ksrtc_live_stops", 461))} stops, {fmt_int(counts.get("ksrtc_live_routes", 24836))} routes), daily Kerala 22K gold & Supplyco subsidized grocery rates
- Privacy & Law: Zero cookies, zero ads, zero login, DPDP Act 2023 & GDPR compliant (institutional `.gov.in` / `.nic.in` records only), printable ₹10 RTI Act 2005 Section 6(1) generator

## Kerala Citizen Forms & Directories

{form_lines}
- [All 14 Kerala District Collectors (IAS) Directory]({base}/directory/kerala-district-collectors/): Official IAS Collector names, `.nic.in` emails, and NIC portals
- [Kerala Government Orders (G.O.s) & Helplines Directory]({base}/directory/kerala-government-orders/): Indexed G.O.s, Bills, VACB 1064, Police 112, KSDMA 1070/1077
- [Complete Directory of 38 Kerala Dams]({base}/directory/kerala-dams-list/): Mullaperiyar + 37 KSEB & Irrigation dams
- [Kerala Public Holidays 2026 & 2027 List]({base}/directory/kerala-public-holidays-2026-2027/): Official Kerala Government holidays in English & Malayalam

## Civic Topic Guides

{guide_lines}

## All 14 Kerala District Civic Pages

{district_lines}

## Open Machine-Readable Data Endpoints

- State Summary JSON: {base}/data/state-summary.json
- Statutory Orders, Migration, Police & Vigilance Slabs JSON: {base}/data/civic-slabs.json
- LSGI Index JSON: {base}/data/lsgi-index.json
"""


def build_llms_full_txt(
    site_url: str,
    counts: dict[str, int],
    district_stats: dict[str, dict[str, Any]],
    civic_slabs: dict[str, Any] | None,
    as_of_date: str,
) -> str:
    base = site_url.rstrip("/")
    header = build_llms_txt(site_url, counts, as_of_date)

    dist_rows = [
        "| District | Malayalam | LGD | Collector Email | Official Portal | LSGIs | KIIFB Works | AI Cameras | Dams | Live Map |",
        "|---|---|---|---|---|---:|---:|---:|---:|---|",
    ]
    for d in KERALA_DISTRICTS:
        st = district_stats[d["slug"]]
        dist_rows.append(
            f"| {d['name']} | {d['name_ml']} | {d['lgd_code']} | `{d['collector_email']}` | {d['collector_portal']} | "
            f"{len(st['lsgis']) or 'All'} | {st['kiifb_count'] or 'Live'} | {st['ai_cameras'] or 'Live'} | "
            f"{len(st['dams']) or 'Live'} | {base}/?district={d['name']}&view=sitrep |"
        )

    go_lines: list[str] = []
    if civic_slabs and isinstance(civic_slabs.get("statutory_orders"), list):
        for o in civic_slabs["statutory_orders"]:
            title = str(o.get("title_en") or o.get("title") or "").replace("]]>", "").strip()
            if title:
                go_lines.append(f"- `{o.get('id', '')}`: {title}")

    go_section = "\n".join(go_lines) if go_lines else (
        "- `go-tran-15-2023`: Revised Kerala Road Speed Limits (Safe Kerala)\n"
        "- `go-lsgd-ksmart-2024`: K-SMART Unified Digital Portal Across All 1,200 LSGIs\n"
        "- `go-lsgd-15-2025`: Instant Self-Certified Permits for Houses up to 150 sq.m\n"
        "- `go-dmd-4-2024`: Human-Wildlife Conflict Declared State-Specific Disaster\n"
        "- `act-survey-entebhoomi`: 30-Day Online Objection Window on Digital Resurvey Maps"
    )

    qa_blocks: list[str] = []
    for g in TOPIC_GUIDES:
        for q, a in g["faqs"]:
            qa_blocks.append(f"### Q: {q}\n{a}\n")

    return (
        header
        + "\n\n## District Directory Table (Official Institutional Contacts Only)\n\n"
        + "\n".join(dist_rows)
        + "\n\n## Indexed Kerala Government Orders (G.O.s) & Statutory Bills\n\n"
        + go_section
        + "\n\n## Canonical Q&A Reference for AI Search & Citation\n\n"
        + "\n".join(qa_blocks)
    )


def generate_all(
    data_dir: pathlib.Path,
    out_dir: pathlib.Path,
    site_url: str = DEFAULT_SITE_URL,
) -> dict[str, Any]:
    site_url = site_url.rstrip("/")
    summary = load_json_safe(data_dir / "state-summary.json")
    civic_slabs = load_json_safe(data_dir / "civic-slabs.json")
    as_of_date = (
        str(summary.get("as_of_date"))
        if isinstance(summary, dict) and summary.get("as_of_date")
        else dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    )
    counts = dict(BASELINE_COUNTS)
    if isinstance(summary, dict) and isinstance(summary.get("counts"), dict):
        for k, v in summary["counts"].items():
            if isinstance(v, (int, float)):
                counts[k] = int(v)

    district_stats = collect_district_live_stats(data_dir, summary if isinstance(summary, dict) else None)
    districts_by_slug = {d["slug"]: d for d in KERALA_DISTRICTS}

    collector_names: dict[str, str] = {}
    if isinstance(summary, dict):
        for col in (summary.get("civic_indicators") or {}).get("public_servants", {}).get("district_collectors") or []:
            d_slug = str(col.get("district") or "").strip().lower()
            cname = str(col.get("collector") or "").strip()
            if d_slug in districts_by_slug and cname:
                collector_names[d_slug] = cname

    lsgi_rows = load_json_safe(data_dir / "lsgi-index.json")
    ward_rows = load_json_safe(data_dir / "wards-index.json")
    dams_fc = load_json_safe(data_dir / "dams.geojson")

    lsgi_pages: list[tuple[str, str]] = []
    lsgi_links_by_district: dict[str, list[tuple[str, str]]] = {}
    if isinstance(lsgi_rows, list) and lsgi_rows:
        lsgi_pages, lsgi_links_by_district = build_lsgi_ward_pages(
            site_url=site_url,
            lsgi_rows=lsgi_rows,
            ward_rows=ward_rows if isinstance(ward_rows, list) else [],
            districts_by_slug=districts_by_slug,
            collector_names=collector_names,
            as_of_date=as_of_date,
            render_shell=render_page_shell,
        )

    out_dir.mkdir(parents=True, exist_ok=True)
    written: list[str] = []

    def write_file(rel: str, content: str) -> None:
        clean = sanitize_no_pii(content)
        target = out_dir / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(clean, encoding="utf-8")
        written.append(rel)

    write_file("robots.txt", build_robots_txt(site_url))
    write_file("sitemap-core.xml", build_core_sitemap_xml(site_url, as_of_date))
    if lsgi_pages:
        lsgi_url_paths = ["/" + rel.replace("index.html", "") for rel, _ in lsgi_pages]
        write_file("sitemap-lsgi.xml", build_lsgi_sitemap_xml(site_url, lsgi_url_paths, as_of_date))
    write_file("sitemap.xml", build_sitemap_index_xml(site_url, as_of_date, include_lsgi=bool(lsgi_pages)))
    write_file("llms.txt", build_llms_txt(site_url, counts, as_of_date))
    write_file("llms-full.txt", build_llms_full_txt(site_url, counts, district_stats, civic_slabs, as_of_date))
    write_file(f"{INDEXNOW_PUBLIC_ID}.txt", f"{INDEXNOW_PUBLIC_ID}\n")
    write_file("ml/index.html", build_malayalam_hub_page(site_url, counts, as_of_date))

    for dist in KERALA_DISTRICTS:
        write_file(
            f"kerala/{dist['slug']}/index.html",
            build_district_page(
                site_url,
                dist,
                district_stats[dist["slug"]],
                as_of_date,
                collector_name=collector_names.get(dist["slug"]),
                lsgi_links=lsgi_links_by_district.get(dist["slug"]),
            ),
        )

    ci = (summary.get("civic_indicators") or {}) if isinstance(summary, dict) else {}
    gold_rates = ci.get("gold_rates") or {}
    grocery_rates = ci.get("grocery_rates") or {}
    price_table_html = ""
    if isinstance(gold_rates, dict) and gold_rates.get("rate_22k_gram_inr"):
        price_table_html += (
            '<div class="kpi-grid">'
            f'<div class="kpi-card"><div class="kpi-val">₹{fmt_int(gold_rates.get("rate_22k_sovereign_8g_inr"))}</div><div class="kpi-lbl">22K Gold / 8g Pavan</div></div>'
            f'<div class="kpi-card"><div class="kpi-val">₹{fmt_int(gold_rates.get("rate_22k_gram_inr"))}</div><div class="kpi-lbl">22K Gold / 1 Gram</div></div>'
            f'<div class="kpi-card"><div class="kpi-val">{esc(gold_rates.get("as_of") or as_of_date)}</div><div class="kpi-lbl">Reference Date</div></div>'
            "</div>"
        )
    if isinstance(grocery_rates, dict) and isinstance(grocery_rates.get("items"), list) and grocery_rates["items"]:
        g_rows = "".join(
            f'<tr><td style="padding:8px;border-bottom:1px solid var(--border-hairline);"><strong>{esc(it.get("item"))}</strong></td>'
            f'<td style="padding:8px;border-bottom:1px solid var(--border-hairline);">{esc(it.get("item_ml"))}</td>'
            f'<td style="padding:8px;border-bottom:1px solid var(--border-hairline);">{esc(it.get("unit"))}</td>'
            f'<td style="padding:8px;border-bottom:1px solid var(--border-hairline);font-family:var(--font-mono);font-weight:700;">{esc(it.get("price_inr"))}</td></tr>'
            for it in grocery_rates["items"]
        )
        price_table_html += (
            '<section class="card" style="overflow-x:auto;">'
            "<h2>Supplyco Subsidized Price List Today (സപ്ലൈകോ വില നിലവാരം)</h2>"
            '<table><thead><tr style="text-align:left;border-bottom:2px solid var(--border-hairline);">'
            '<th style="padding:8px;">Item</th><th style="padding:8px;">മലയാളം</th><th style="padding:8px;">Unit</th><th style="padding:8px;">Subsidized Price</th>'
            f"</tr></thead><tbody>{g_rows}</tbody></table></section>"
        )

    for guide in TOPIC_GUIDES:
        extra = price_table_html if guide["slug"] == "kerala-gold-rate-supplyco-prices" else ""
        write_file(
            f"guide/{guide['slug']}/index.html",
            build_guide_page(site_url, guide, as_of_date, extra_html=extra),
        )

    for form in FORM_GUIDES:
        write_file(
            f"forms/{form['slug']}/index.html",
            build_form_page(
                site_url=site_url,
                form=form,
                as_of_date=as_of_date,
                districts=KERALA_DISTRICTS,
                render_shell=render_page_shell,
            ),
        )

    write_file(
        "directory/kerala-district-collectors/index.html",
        build_collectors_directory_page(
            site_url=site_url,
            districts=KERALA_DISTRICTS,
            collector_names=collector_names,
            as_of_date=as_of_date,
            render_shell=render_page_shell,
        ),
    )
    write_file(
        "directory/kerala-government-orders/index.html",
        build_go_directory_page(
            site_url=site_url,
            civic_slabs=civic_slabs if isinstance(civic_slabs, dict) else None,
            as_of_date=as_of_date,
            render_shell=render_page_shell,
        ),
    )
    write_file(
        "directory/kerala-dams-list/index.html",
        build_dams_directory_page(
            site_url=site_url,
            dams_fc=dams_fc if isinstance(dams_fc, dict) else None,
            as_of_date=as_of_date,
            render_shell=render_page_shell,
        ),
    )
    write_file(
        "directory/kerala-public-holidays-2026-2027/index.html",
        build_holidays_directory_page(
            site_url=site_url,
            holidays=ci.get("holidays_2026_2027") if isinstance(ci.get("holidays_2026_2027"), list) else None,
            as_of_date=as_of_date,
            render_shell=render_page_shell,
        ),
    )

    for rel, html_content in lsgi_pages:
        write_file(rel, html_content)

    return {
        "site_url": site_url,
        "as_of_date": as_of_date,
        "files_written": len(written),
        "lsgi_pages": len(lsgi_pages),
        "paths": written,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate static SEO/GEO pages, sitemap, robots.txt, and llms.txt for Ashareeri.")
    parser.add_argument("--data-dir", type=pathlib.Path, default=pathlib.Path("apps/web/public/data"))
    parser.add_argument("--out-dir", type=pathlib.Path, default=pathlib.Path("apps/web/dist"))
    parser.add_argument("--site-url", default=os.environ.get("PUBLIC_SITE_URL") or DEFAULT_SITE_URL)
    args = parser.parse_args()
    result = generate_all(args.data_dir, args.out_dir, args.site_url)
    print(f"Generated {result['files_written']} SEO/GEO files in {args.out_dir} for {result['site_url']} (as_of={result['as_of_date']})")


if __name__ == "__main__":
    main()
