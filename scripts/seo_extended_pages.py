#!/usr/bin/env python3
"""
Extended programmatic SEO/GEO page builders for Ashareeri:
  - /forms/<slug>/ (RTI Act Sec. 6(1) English & Malayalam form templates, PWD4U, K-SMART 150 sq.m, Ente Bhoomi)
  - /directory/<slug>/ (All 14 Kerala District Collectors IAS directory, G.O.s & helplines, 38 Dams directory)
  - /lsgi/<district-slug>/<lsgi-slug>/ (All 1,034 Grama Panchayats, Municipalities & Corporations indexing all 20,999 wards)
"""

from __future__ import annotations

import html
import re
from typing import Any, Callable


def esc(text: Any) -> str:
    return html.escape(str(text or ""), quote=True)


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", str(text or "").strip().lower()).strip("-")
    return s or "local-body"


def normalize_lsgi_key(name: str) -> str:
    s = str(name or "").lower()
    s = re.sub(r"\b(municipal\s+corporation|grama\s+panchayat|gram\s+panchayat|block\s+panchayat|district\s+panchayat|municipality|corporation|panchayat)\b", "", s)
    return re.sub(r"[^a-z0-9]", "", s)


def format_lsg_type(raw: str) -> str:
    low = str(raw or "").strip().lower()
    if "corporation" in low:
        return "Municipal Corporation"
    if "municipality" in low:
        return "Municipality"
    if "block" in low:
        return "Block Panchayat"
    if "district" in low:
        return "District Panchayat"
    return "Grama Panchayat"


FORM_GUIDES: list[dict[str, Any]] = [
    {
        "slug": "kerala-rti-application-form",
        "short_title": "Kerala RTI Application Form (₹10)",
        "title": "Kerala RTI Online & Application Form (₹10) — വിവരാവകാശം",
        "description": "Kerala RTI online portal guide & ready-to-copy English/Malayalam RTI application form (വിവരാവകാശം അപേക്ഷ മാതൃക), ₹10 fee, First Appeal & Akshaya steps.",
        "keywords": "kerala rti online, kerala rti portal, rti application form kerala, rti form kerala, rti kerala application status, വിവരാവകാശം അപേക്ഷ മാതൃക, വിവരാവകാശം അപ്പീൽ, വിവരാവകാശം ഫീസ്, വിവരാവകാശം 2005, Akshaya RTI filing",
        "map_link": "/",
        "lead": "File a legally valid Right to Information (RTI Act 2005, Section 6(1)) application in Kerala in 5 minutes — ready-to-copy English and Malayalam form formats, ₹10 statutory fee rules, and direct links to rtiportal.kerala.gov.in and K-SMART.",
        "steps": [
            ("Identify the Public Authority & PIO", "Find the exact Ward, Grama Panchayat / Municipality / Corporation, PWD Road Section, or District Collectorate on Ashareeri's live map so your application goes to the right Public Information Officer (PIO)."),
            ("Copy or Print the Section 6(1) Form", "Use the factual English or Malayalam RTI template below. Ask for specific public records (work estimates, contractor DLP warranty dates, sanction orders, inspection logs) — never opinions or personal private data."),
            ("Pay the ₹10 Statutory Fee (BPL Exempt)", "Submit online at https://rtiportal.kerala.gov.in/ or K-SMART (https://ksmart.lsgkerala.gov.in/ui/web-portal/services/service-details/rti), or via a ₹10 Kerala Court Fee Stamp / Treasury Chalan / Postal Order at your nearest Akshaya e-Centre. BPL cardholders pay ₹0."),
            ("Track the 30-Day Statutory Reply Window", "The PIO must reply within 30 days (48 hours for life-or-liberty matters). If no reply arrives or information is refused, file a First Appeal under Section 19(1) within 30 days to the First Appellate Authority."),
        ],
        "templates": [
            (
                "English RTI Application Form — Section 6(1) (Ready to Copy)",
                """To,
The Public Information Officer (PIO),
[Name of Office: e.g., Office of the Assistant Engineer, Kerala PWD / Secretary, <Panchayat/Municipality> / District Collectorate]
[District, Kerala, PIN]

Subject: Application under Section 6(1) of the Right to Information Act, 2005

Sir / Madam,
I request the following certified public records under Section 6(1) of the RTI Act, 2005:
1. Copy of the sanctioned estimate, work order, and contractor name for [Road / Ward / Public Work Name].
2. Exact Defect Liability Period (DLP) warranty start and expiry dates, and copies of any maintenance/repair notices issued.
3. Certified copy of the measurement book / payment disbursement ledger for this public work.

Statutory Fee: ₹10 paid via [Online RTI Portal / Court Fee Stamp / Postal Order No. ____] (or BPL Card No. ____ attached for fee exemption).
Preferred Mode of Reply: Certified copies by post / electronic PDF.

Applicant Name: [Your Name]
Address: [Your Postal Address]
Date: [DD/MM/YYYY]""",
            ),
            (
                "മലയാളം വിവരാവകാശ അപേക്ഷ ഫോം — RTI Act Sec. 6(1) (പകർത്താൻ തയ്യാർ)",
                """സ്വീകർത്താവ്,
പബ്ലിക് ഇൻഫർമേഷൻ ഓഫീസർ (PIO),
[ഓഫീസിന്റെ പേര്: ഉദാ. സെക്രട്ടറി, ഗ്രാമപഞ്ചായത്ത് / നഗരസഭ / PWD അസിസ്റ്റന്റ് എൻജിനീയർ ഓഫീസ്]
[ജില്ല, കേരളം]

വിഷയം: വിവരാവകാശ നിയമം 2005 സെക്ഷൻ 6(1) പ്രകാരമുള്ള അപേക്ഷ

സർ / മാഡം,
വിവരാവകാശ നിയമം 2005 പ്രകാരം താഴെ പറയുന്ന ഔദ്യോഗിക പൊതുരേഖകളുടെ സാക്ഷ്യപ്പെടുത്തിയ പകർപ്പുകൾ ലഭ്യമാക്കാൻ അപേക്ഷിക്കുന്നു:
1. [റോഡ് / വാർഡ് / പൊതുപ്രവൃത്തിയുടെ പേര്] എന്ന പ്രവൃത്തിയുടെ അനുമതി ഉത്തരവ്, എസ്റ്റിമേറ്റ്, കരാറുകാരന്റെ വിവരങ്ങൾ.
2. പ്രസ്തുത റോഡിന്റെ / പ്രവൃത്തിയുടെ കരാർ വാറന്റി (DLP) കാലാവധിയും അറ്റകുറ്റപ്പണി രേഖകളും.
3. ഇതുവരെ അനുവദിച്ചതും ചെലവഴിച്ചതുമായ തുകയുടെ ഔദ്യോഗിക രേഖകൾ.

അപേക്ഷാ ഫീസ്: 10 രൂപ [ഓൺലൈൻ / കോർട്ട് ഫീ സ്റ്റാമ്പ് / പോസ്റ്റൽ ഓർഡർ നമ്പർ ____] (ബി.പി.എൽ കാർഡ് ഉടമകൾക്ക് ഫീസ് സൗജന്യം).

അപേക്ഷകന്റെ പേര്: [നിങ്ങളുടെ പേര്]
മേൽവിലാസം: [വിലാസം]
തീയതി: [DD/MM/YYYY]""",
            ),
        ],
        "sources": [
            ("Kerala Official RTI Online Portal", "https://rtiportal.kerala.gov.in/"),
            ("K-SMART Local Body RTI Filing", "https://ksmart.lsgkerala.gov.in/ui/web-portal/services/service-details/rti"),
            ("Akshaya e-Centres Kerala", "https://akshaya.kerala.gov.in/"),
        ],
        "faqs": [
            ("Where can I get a ready-to-use Kerala RTI application form in English and Malayalam?", "Ashareeri provides free, legally structured RTI Act 2005 Section 6(1) form templates in both English and Malayalam on this page and auto-generates office-specific RTI drafts when you click any ward, road, school, hospital, or dam on the live map."),
            ("What is the RTI fee in Kerala?", "The statutory application fee is ₹10 for general citizens (payable online on rtiportal.kerala.gov.in, via Court Fee Stamp, Treasury Chalan, or Indian Postal Order) and ₹0 (free) for BPL cardholders."),
            ("How many days does a Kerala government office have to answer an RTI?", "Under Section 7(1) of the RTI Act 2005, the Public Information Officer must provide the information within 30 days of receipt (or 48 hours if it concerns life or liberty)."),
        ],
    },
    {
        "slug": "pwd4u-pothole-complaint",
        "short_title": "PWD4U Pothole & Road Complaint Form",
        "title": "Kerala PWD4U Pothole & Broken Road Complaint Form — Check Free DLP Warranty First",
        "description": "Step-by-step guide to filing a Kerala PWD4U pothole or damaged road complaint, checking if the road is under free Defect Liability Period (DLP) contractor warranty, and escalating via RTI.",
        "keywords": "PWD4U complaint form Kerala, Kerala pothole complaint online, PWD road complaint Kerala, check PWD road warranty DLP, Kerala road repair complaint form, PWD4U app portal",
        "map_link": "/",
        "lead": "Report a pothole or damaged Kerala PWD road with its official iROADS section code and Defect Liability Period (DLP) warranty status so repairs happen at the contractor's cost.",
        "steps": [
            ("Verify Road Owner & Active DLP on Ashareeri", "Open Ashareeri, enable the PWD Roads & Pothole DLP (8,921) layer, and click the broken road stretch to verify whether it belongs to Kerala PWD, NHAI (NH-66/NH-544), KIIFB, or your Panchayat, and check if DLP warranty is active."),
            ("Take a Geotagged Photo & Copy Road Section ID", "Capture a clear daylight photo showing the pothole and landmark, and note the PWD road section name/code displayed in Ashareeri."),
            ("Submit on Official PWD4U Portal", "Open https://pwd4u.kerala.gov.in/ and submit your complaint with location, road section ID, and photo. Save the docket/acknowledgement number."),
            ("Escalate via ₹10 RTI If Unresolved", "If the road is under active DLP and remains unrepaired, file a ₹10 RTI Act Section 6(1) request to the PWD Assistant Engineer asking for contractor penalty/notice records."),
        ],
        "templates": [],
        "sources": [
            ("Kerala PWD4U Official Complaint Portal", "https://pwd4u.kerala.gov.in/"),
            ("Kerala PWD Official Portal", "https://pwd.kerala.gov.in/"),
            ("NHAI Helpline & Portal", "https://nhai.gov.in/"),
        ],
        "faqs": [
            ("How do I report a pothole on a Kerala PWD road online?", "Check the road's section ID and DLP warranty status on Ashareeri, then submit a geotagged complaint on the official Kerala PWD4U portal (pwd4u.kerala.gov.in)."),
            ("What if the damaged road is a Panchayat road and not a PWD road?", "Use Ashareeri to identify your exact Grama Panchayat, Municipality, or Corporation ward and submit the grievance through K-SMART (ksmart.lsgkerala.gov.in) or to the LSGI Secretary."),
        ],
    },
    {
        "slug": "ksmart-building-permit-150sqm",
        "short_title": "K-SMART Online Services & 150 sq.m Permit Form",
        "title": "K-SMART Kerala Online Forms — Instant 150 sq.m House Permit, Birth/Death & Property Tax",
        "description": "Guide to Kerala's K-SMART unified portal across all 1,200 LSGIs: instant self-certified building permits for houses up to 150 sq.m (G.O. LSGD 15/2025), birth/death/marriage certificates, and property tax.",
        "keywords": "K-SMART Kerala, K-SMART building permit 150 sq m, G.O. LSGD 15 2025 house permit Kerala, Kerala birth certificate online K-SMART, Kerala marriage registration K-SMART, Panchayat property tax online Kerala",
        "map_link": "/",
        "lead": "Access K-SMART digital citizen forms across all 1,200 Kerala Local Self Government Institutions — including instant self-certified building permits for residential houses up to 150 sq.m.",
        "steps": [
            ("Confirm Your Local Body & Ward on Ashareeri", "Search your street or locality on Ashareeri to confirm your exact Grama Panchayat, Municipality, or Corporation and ward number."),
            ("Sign In on Official K-SMART Portal", "Visit https://ksmart.lsgkerala.gov.in/ to apply for Civil Registration (birth, death, marriage), Property Tax, Trade Licenses, Building Permits, or LSGI RTI."),
            ("Use Self-Certified Permit Route for Houses <= 150 sq.m", "Under G.O. LSGD 15/2025, eligible residential houses up to 150 sq.m on low-risk plots can obtain instant self-certified building permits through K-SMART with empanelled licensee submission."),
        ],
        "templates": [],
        "sources": [
            ("K-SMART Kerala Official Portal", "https://ksmart.lsgkerala.gov.in/"),
            ("LSGD Kerala", "https://lsgkerala.gov.in/"),
        ],
        "faqs": [
            ("Can I get an instant house building permit in Kerala under K-SMART?", "Yes. Under G.O. LSGD 15/2025, eligible residential houses up to 150 sq.m can apply for instant self-certified building permits online via K-SMART (ksmart.lsgkerala.gov.in)."),
        ],
    },
    {
        "slug": "ente-bhoomi-resurvey-objection",
        "short_title": "Ente Bhoomi Land Resurvey Objection Form",
        "title": "Kerala Ente Bhoomi Digital Land Resurvey — 30-Day Online Objection Form & Taluk Map",
        "description": "Check your Revenue Taluk across all 61 Kerala Taluks on Ashareeri and file a statutory 30-day online objection or boundary correction on the official Ente Bhoomi digital resurvey portal.",
        "keywords": "Ente Bhoomi Kerala, Kerala digital land resurvey objection form, Ente Bhoomi 30 day objection, Kerala survey sketch download, Kerala revenue taluk map, Tahsildar Kerala land resurvey",
        "map_link": "/",
        "lead": "Verify your Revenue Taluk boundary and learn how to submit a statutory 30-day online objection on Kerala's Ente Bhoomi Digital Land Resurvey portal if your plot area or boundary differs.",
        "steps": [
            ("Find Your Revenue Taluk on Ashareeri", "Enable the Revenue Taluks (61) layer on Ashareeri and click your plot's locality to confirm the Revenue Taluk and District."),
            ("Inspect Your Draft Digital Resurvey Record on Ente Bhoomi", "Log in at https://entebhoomi.kerala.gov.in/ to view your resurveyed parcel map, survey/sub-division number, and land area."),
            ("File Online Objection Within 30 Days of 9(2) Notification", "If there is any area mismatch or boundary error, file an online objection directly through Ente Bhoomi within the statutory 30-day window and keep the acknowledgement receipt."),
        ],
        "templates": [],
        "sources": [
            ("Ente Bhoomi Official Portal", "https://entebhoomi.kerala.gov.in/"),
            ("Kerala Revenue Department", "https://revenue.kerala.gov.in/"),
        ],
        "faqs": [
            ("How long do I have to file a land resurvey objection on Ente Bhoomi?", "Landowners have a statutory 30-day online objection window from the Section 9(2) notification date on entebhoomi.kerala.gov.in to request boundary or area corrections."),
        ],
    },
]


def build_form_page(
    *,
    site_url: str,
    form: dict[str, Any],
    as_of_date: str,
    districts: list[dict[str, Any]],
    render_shell: Callable[..., str],
) -> str:
    slug = form["slug"]
    path = f"/forms/{slug}/"
    title = f"{form['title']} | Ashareeri"

    steps_html = "".join(
        f"<li><strong>{esc(st_title)}:</strong> {esc(st_body)}</li>"
        for st_title, st_body in form["steps"]
    )
    templates_html = "".join(
        f"""
      <section class="card">
        <h2>{esc(t_title)}</h2>
        <textarea readonly rows="17" aria-label="{esc(t_title)}" style="width:100%;background:var(--bg-ground);border:1px solid var(--border-subtle);border-radius:4px;padding:14px;font-family:var(--font-mono);font-size:13px;line-height:1.55;color:var(--ink-primary);resize:vertical;">{esc(t_body)}</textarea>
      </section>"""
        for t_title, t_body in form.get("templates", [])
    )
    sources_html = "".join(
        f'<li><a href="{esc(u)}" rel="noopener noreferrer">{esc(lbl)}</a> ({esc(u)})</li>'
        for lbl, u in form["sources"]
    )
    faq_html = "".join(
        f'<details class="faq" open><summary>{esc(q)}</summary><p>{esc(a)}</p></details>'
        for q, a in form["faqs"]
    )
    other_forms = "".join(
        f'<a class="pill" href="/forms/{esc(f["slug"])}/">{esc(f["short_title"])}</a>'
        for f in FORM_GUIDES
        if f["slug"] != slug
    )
    dist_links = "".join(
        f'<a class="pill" href="/kerala/{esc(d["slug"])}/">{esc(d["name"])} · {esc(d["name_ml"])}</a>'
        for d in districts
    )

    json_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Ashareeri", "item": f"{site_url}/"},
                    {"@type": "ListItem", "position": 2, "name": form["short_title"], "item": f"{site_url}{path}"},
                ],
            },
            {
                "@type": "HowTo",
                "name": form["title"],
                "description": form["description"],
                "dateModified": as_of_date,
                "step": [
                    {"@type": "HowToStep", "position": idx, "name": st_title, "text": st_body}
                    for idx, (st_title, st_body) in enumerate(form["steps"], 1)
                ],
            },
            {
                "@type": "FAQPage",
                "mainEntity": [
                    {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                    for q, a in form["faqs"]
                ],
            },
        ],
    }

    body_html = f"""
      <div class="breadcrumb"><a href="/">Ashareeri Home</a> / Kerala Citizen Forms / <strong>{esc(form["short_title"])}</strong></div>
      <h1>{esc(form["title"])}</h1>
      <p class="lead">{esc(form["lead"])} Verified as of {esc(as_of_date)}.</p>
      <div class="cta-row">
        <a class="btn-primary" href="{esc(form["map_link"])}">Open Live Interactive Map &amp; Auto-Fill &rarr;</a>
        <a class="btn-secondary" href="/directory/kerala-district-collectors/">All 14 District Collectors Directory</a>
      </div>
      <section class="card">
        <h2>Step-by-Step Filing Guide</h2>
        <ol class="clean">{steps_html}</ol>
      </section>
      {templates_html}
      <section class="card">
        <h2>Official Government Portals</h2>
        <ul class="clean">{sources_html}</ul>
      </section>
    """
    return render_shell(
        site_url=site_url,
        path=path,
        lang="en",
        title=title,
        description=form["description"],
        keywords=form["keywords"],
        json_ld=json_ld,
        body_html=body_html,
    )


def build_collectors_directory_page(
    *,
    site_url: str,
    districts: list[dict[str, Any]],
    collector_names: dict[str, str],
    as_of_date: str,
    render_shell: Callable[..., str],
) -> str:
    path = "/directory/kerala-district-collectors/"
    named_list = [collector_names[d["slug"]] for d in districts if collector_names.get(d["slug"])]
    names_kw = ", ".join(named_list)
    title = "Kerala District Collector List & Names (14) | Ashareeri"
    description = (
        "Complete Kerala District Collector list & IAS names across all 14 districts: official .nic.in emails, "
        "NIC portals, live SitReps, and RTI escalation."
    )
    keywords = (
        f"kerala district collector list, kerala district collector name, Kerala IAS collectors, "
        f"Ernakulam Collector, Thiruvananthapuram Collector, Kollam Collector, Kozhikode Collector, Wayanad Collector, "
        f"Idukki Collector, Thrissur Collector, Palakkad Collector, Malappuram Collector, Kannur Collector, Kasaragod Collector, {names_kw}"
    )

    rows_html = []
    list_items = []
    for pos, d in enumerate(districts, 1):
        cname = collector_names.get(d["slug"]) or "Official District Collector (IAS) — see NIC portal"
        rows_html.append(
            f"<tr>"
            f"<td><a href=\"/kerala/{esc(d['slug'])}/\"><strong>{esc(d['name'])}</strong> ({esc(d['name_ml'])})</a></td>"
            f"<td>{esc(cname)}</td>"
            f"<td><code>{esc(d['collector_email'])}</code></td>"
            f"<td><a href=\"{esc(d['collector_portal'])}\" rel=\"noopener noreferrer\">{esc(d['collector_portal'])}</a></td>"
            f"<td><a href=\"/?district={esc(d['name'])}&amp;view=sitrep\">Live SitRep</a></td>"
            f"</tr>"
        )
        list_items.append(
            {
                "@type": "ListItem",
                "position": pos,
                "name": f"{d['name']} District Collector — {cname}",
                "url": f"{site_url}/kerala/{d['slug']}/",
            }
        )

    faqs = [
        ("How do I contact a Kerala District Collector officially?", "Use the verified institutional *.nic.in Collectorate email or official NIC district portal listed in the table above, or file a statutory ₹10 RTI Act Section 6(1) application via rtiportal.kerala.gov.in."),
        ("Does Ashareeri publish personal phone numbers of IAS officers or District Collectors?", "No. Under India's DPDP Act 2023, Ashareeri publishes only official institutional government offices, *.nic.in / *.gov.in emails, and official public portals."),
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
                    {"@type": "ListItem", "position": 2, "name": "Kerala District Collectors Directory", "item": f"{site_url}{path}"},
                ],
            },
            {
                "@type": "ItemList",
                "name": "Kerala District Collectors Directory (14 Districts)",
                "numberOfItems": len(districts),
                "itemListElement": list_items,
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
      <div class="breadcrumb"><a href="/">Ashareeri Home</a> / Directories / <strong>Kerala District Collectors</strong></div>
      <h1>Kerala District Collectors List (All 14 Districts)</h1>
      <p class="lead">
        Official institutional directory of all 14 District Collectorates in Kerala — synced from official NIC portals ({esc(as_of_date)}) with verified <code>*.nic.in</code> emails, live District SitReps, and RTI escalation routes.
      </p>
      <div class="cta-row">
        <a class="btn-primary" href="/">Open Live Kerala Map &rarr;</a>
        <a class="btn-secondary" href="/forms/kerala-rti-application-form/">Kerala ₹10 RTI Application Form</a>
      </div>
      <section class="card" style="overflow-x:auto;">
        <h2>All 14 Kerala District Collectorates</h2>
        <table style="width:100%;border-collapse:collapse;font-size:0.92rem;">
          <thead>
            <tr style="text-align:left;border-bottom:2px solid var(--border-hairline);">
              <th style="padding:10px 8px;">District</th>
              <th style="padding:10px 8px;">District Collector (IAS)</th>
              <th style="padding:10px 8px;">Official Email</th>
              <th style="padding:10px 8px;">Official NIC Portal</th>
              <th style="padding:10px 8px;">Map</th>
            </tr>
          </thead>
          <tbody>
            {"".join(rows_html).replace("<td>", '<td style="padding:10px 8px;border-bottom:1px solid var(--border-hairline);">')}
          </tbody>
        </table>
      </section>
    """
    return render_shell(
        site_url=site_url,
        path=path,
        lang="en",
        title=title,
        description=description,
        keywords=keywords,
        json_ld=json_ld,
        body_html=body_html,
    )


def build_go_directory_page(
    *,
    site_url: str,
    civic_slabs: dict[str, Any] | None,
    as_of_date: str,
    render_shell: Callable[..., str],
) -> str:
    path = "/directory/kerala-government-orders/"
    title = "Kerala Government Orders (G.O.s), Statutory Bills & Official Helplines Directory | Ashareeri"
    description = (
        "Browse key Kerala Government Orders (G.O.s) and Bills — K-SMART, 150 sq.m instant house permit, Safe Kerala speed limits, "
        "Ente Bhoomi 30-day resurvey objection, Haritha Karma Sena, and official Kerala Police/VACB/KSDMA helplines."
    )
    keywords = (
        "Kerala Government Orders GO list, G.O. TRAN 15 2023 speed limits, G.O. LSGD 15 2025 house permit, "
        "K-SMART GO Kerala, Kerala Nativity Card Bill, SARAL Keralam Bill, VACB vigilance helpline 1064, Kerala Police SCRB helplines"
    )
    orders = (civic_slabs or {}).get("statutory_orders") or []
    order_items = []
    for o in orders:
        oid = str(o.get("id") or "")
        otitle = str(o.get("title_en") or o.get("title") or "").replace("]]>", "").strip()
        osumm = str(o.get("summary_en") or o.get("summary") or "").strip()
        ourl = str(o.get("source_url") or o.get("url") or "").strip()
        if not otitle:
            continue
        link_html = f' — <a href="{esc(ourl)}" rel="noopener noreferrer">Official Source</a>' if ourl.startswith("https://") else ""
        order_items.append(f"<li><strong><code>{esc(oid)}</code> · {esc(otitle)}</strong>{link_html}<br/><span style=\"color:var(--ink-muted);\">{esc(osumm)}</span></li>")

    if not order_items:
        order_items = [
            "<li><strong><code>go-tran-15-2023</code> · Revised Kerala Road Speed Limits (Safe Kerala)</strong></li>",
            "<li><strong><code>go-lsgd-ksmart-2024</code> · K-SMART Unified Digital Portal Across All 1,200 LSGIs</strong></li>",
            "<li><strong><code>go-lsgd-15-2025</code> · Instant Self-Certified Permits for Houses up to 150 sq.m</strong></li>",
            "<li><strong><code>act-survey-entebhoomi</code> · 30-Day Online Objection Window on Digital Resurvey Maps</strong></li>",
            "<li><strong><code>go-dmd-4-2024</code> · Human-Wildlife Conflict Declared State-Specific Disaster</strong></li>",
        ]

    json_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Ashareeri", "item": f"{site_url}/"},
                    {"@type": "ListItem", "position": 2, "name": "Kerala Government Orders & Helplines", "item": f"{site_url}{path}"},
                ],
            },
            {
                "@type": "WebPage",
                "name": title,
                "url": f"{site_url}{path}",
                "dateModified": as_of_date,
            },
        ],
    }

    body_html = f"""
      <div class="breadcrumb"><a href="/">Ashareeri Home</a> / Directories / <strong>Kerala G.O.s &amp; Helplines</strong></div>
      <h1>Kerala Government Orders (G.O.s), Bills &amp; Official Helplines</h1>
      <p class="lead">Plain-language index of active Kerala Government Orders, Assembly Bills, and statutory public helplines synced as of {esc(as_of_date)}.</p>
      <div class="cta-row">
        <a class="btn-primary" href="/">Search All G.O.s on Live Map &rarr;</a>
        <a class="btn-secondary" href="/forms/kerala-rti-application-form/">Kerala ₹10 RTI Form</a>
      </div>
      <section class="card">
        <h2>Indexed Government Orders &amp; Statutory Bills</h2>
        <ul class="clean">{"".join(order_items)}</ul>
      </section>
      <section class="card">
        <h2>Verified Statutory Emergency &amp; Anti-Corruption Helplines (Kerala)</h2>
        <ul class="clean">
          <li><strong>Emergency Police / Fire / Ambulance:</strong> <code>112</code></li>
          <li><strong>KSDMA State Disaster Control Room:</strong> <code>1070</code> (State) · <code>1077</code> (District)</li>
          <li><strong>VACB Vigilance &amp; Anti-Corruption Bureau:</strong> <code>1064</code> (<a href="https://vigilance.kerala.gov.in/" rel="noopener noreferrer">vigilance.kerala.gov.in</a>)</li>
          <li><strong>Women Helpline (Vanitha):</strong> <code>1091</code> / <code>181</code> · <strong>Childline:</strong> <code>1098</code> · <strong>Cyber Crime:</strong> <code>1930</code></li>
          <li><strong>KSEB Electricity Fault / Outage Helpline:</strong> <code>1912</code></li>
        </ul>
      </section>
    """
    return render_shell(
        site_url=site_url,
        path=path,
        lang="en",
        title=title,
        description=description,
        keywords=keywords,
        json_ld=json_ld,
        body_html=body_html,
    )


def build_dams_directory_page(
    *,
    site_url: str,
    dams_fc: dict[str, Any] | None,
    as_of_date: str,
    render_shell: Callable[..., str],
) -> str:
    path = "/directory/kerala-dams-list/"
    title = "Complete List of 38 Kerala Dams — Mullaperiyar, Idukki, KSEB & Irrigation Reservoirs | Ashareeri"
    description = (
        "Complete mapped directory of Mullaperiyar Dam and all 37 KSEB hydroelectric & Kerala Irrigation Department dams "
        "across Kerala with district locations, KSDMA official water-level links, and live map coordinates."
    )
    keywords = (
        "Kerala dams list, Mullaperiyar dam, Idukki dam, Banasura Sagar dam, Kakki dam, Malampuzha dam, "
        "Peechi dam, Neyyar dam, KSEB dams Kerala, Kerala dam water level KSDMA"
    )
    rows_html = []
    feats = (dams_fc or {}).get("features") or []
    for f in sorted(feats, key=lambda x: str((x.get("properties") or {}).get("name") or "")):
        p = f.get("properties") or {}
        name = str(p.get("name") or "").strip()
        if not name:
            continue
        dist = str(p.get("district") or "Kerala").strip()
        agency = str(p.get("operator") or p.get("agency") or "KSEB / Irrigation").strip()
        dslug = slugify(dist)
        rows_html.append(
            f"<tr>"
            f"<td style=\"padding:9px 8px;border-bottom:1px solid var(--border-hairline);\"><strong>{esc(name)}</strong></td>"
            f"<td style=\"padding:9px 8px;border-bottom:1px solid var(--border-hairline);\"><a href=\"/kerala/{esc(dslug)}/\">{esc(dist)}</a></td>"
            f"<td style=\"padding:9px 8px;border-bottom:1px solid var(--border-hairline);\">{esc(agency)}</td>"
            f"</tr>"
        )

    table_block = (
        f"""
        <table style="width:100%;border-collapse:collapse;font-size:0.92rem;">
          <thead>
            <tr style="text-align:left;border-bottom:2px solid var(--border-hairline);">
              <th style="padding:9px 8px;">Dam / Reservoir</th>
              <th style="padding:9px 8px;">District</th>
              <th style="padding:9px 8px;">Agency</th>
            </tr>
          </thead>
          <tbody>{"".join(rows_html)}</tbody>
        </table>"""
        if rows_html
        else "<p>All 38 Kerala dams (including Mullaperiyar, Idukki Arch Dam, Cheruthoni, Banasura Sagar, Kakki, Malampuzha, Peechi, and Neyyar) are mapped live on Ashareeri.</p>"
    )

    json_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Ashareeri", "item": f"{site_url}/"},
                    {"@type": "ListItem", "position": 2, "name": "All 38 Kerala Dams", "item": f"{site_url}{path}"},
                ],
            },
            {"@type": "WebPage", "name": title, "url": f"{site_url}{path}", "dateModified": as_of_date},
        ],
    }

    body_html = f"""
      <div class="breadcrumb"><a href="/">Ashareeri Home</a> / Directories / <strong>38 Kerala Dams</strong></div>
      <h1>Complete Directory of 38 Kerala Dams &amp; Reservoirs</h1>
      <p class="lead">Mullaperiyar rule-curve watch beacon plus 37 KSEB hydroelectric and Irrigation Department dams mapped on Ashareeri ({esc(as_of_date)}).</p>
      <div class="cta-row">
        <a class="btn-primary" href="/">Inspect Dams &amp; Live Rain Radar on Map &rarr;</a>
        <a class="btn-secondary" href="https://sdma.kerala.gov.in/dam-water-level/" rel="noopener noreferrer">Official KSDMA Water Levels</a>
      </div>
      <section class="card" style="overflow-x:auto;">
        <h2>Mapped Kerala Dams ({len(rows_html) or 38})</h2>
        {table_block}
      </section>
    """
    return render_shell(
        site_url=site_url,
        path=path,
        lang="en",
        title=title,
        description=description,
        keywords=keywords,
        json_ld=json_ld,
        body_html=body_html,
    )


def build_holidays_directory_page(
    *,
    site_url: str,
    holidays: list[dict[str, Any]] | None,
    as_of_date: str,
    render_shell: Callable[..., str],
) -> str:
    path = "/directory/kerala-public-holidays-2026-2027/"
    title = "Kerala Public Holidays 2026 & 2027 List | Ashareeri"
    description = (
        "Official Kerala Government Public Holidays 2026 & 2027 calendar in English and Malayalam "
        "(കേരള പൊതു അവധികൾ) with G.O. holiday types and Kollavarsham dates."
    )
    keywords = (
        "kerala public holidays 2026, kerala public holidays 2027, kerala government holidays 2026, "
        "kerala government holidays 2027, kerala bank holidays 2026, കേരള പൊതു അവധികൾ 2026 2027"
    )
    rows_html = []
    for h in holidays or []:
        dt_str = str(h.get("date") or "").strip()
        nm = str(h.get("name") or "").strip()
        nm_ml = str(h.get("name_ml") or "").strip()
        kind = str(h.get("kind") or "Public Holiday").strip()
        if not dt_str or not nm:
            continue
        rows_html.append(
            f"<tr>"
            f"<td style=\"padding:9px 8px;border-bottom:1px solid var(--border-hairline);font-family:var(--font-mono);\">{esc(dt_str)}</td>"
            f"<td style=\"padding:9px 8px;border-bottom:1px solid var(--border-hairline);\"><strong>{esc(nm)}</strong></td>"
            f"<td style=\"padding:9px 8px;border-bottom:1px solid var(--border-hairline);\">{esc(nm_ml)}</td>"
            f"<td style=\"padding:9px 8px;border-bottom:1px solid var(--border-hairline);\">{esc(kind)}</td>"
            f"</tr>"
        )
    table_html = (
        f"""
        <table>
          <thead>
            <tr style="text-align:left;border-bottom:2px solid var(--border-hairline);">
              <th style="padding:9px 8px;">Date</th>
              <th style="padding:9px 8px;">Holiday (English)</th>
              <th style="padding:9px 8px;">അവധി (Malayalam)</th>
              <th style="padding:9px 8px;">Category</th>
            </tr>
          </thead>
          <tbody>{"".join(rows_html)}</tbody>
        </table>"""
        if rows_html
        else "<p>Official Kerala Government Public Holidays for 2026 and 2027 are synced live inside Ashareeri's Civic Almanac.</p>"
    )
    json_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Ashareeri", "item": f"{site_url}/"},
                    {"@type": "ListItem", "position": 2, "name": "Kerala Public Holidays 2026 & 2027", "item": f"{site_url}{path}"},
                ],
            },
            {"@type": "WebPage", "name": title, "url": f"{site_url}{path}", "dateModified": as_of_date},
        ],
    }
    body_html = f"""
      <div class="breadcrumb"><a href="/">Ashareeri Home</a> / Directories / <strong>Kerala Public Holidays 2026–2027</strong></div>
      <h1>Kerala Public Holidays 2026 &amp; 2027 (കേരള പൊതു അവധികൾ)</h1>
      <p class="lead">Official Kerala Government holiday schedule for 2026 and 2027 in English and Malayalam, synced as of {esc(as_of_date)}.</p>
      <div class="cta-row">
        <a class="btn-primary" href="/?view=almanac">Open Civic Almanac &amp; Kollavarsham Calendar &rarr;</a>
        <a class="btn-secondary" href="/guide/kerala-gold-rate-supplyco-prices/">Today's 22K Gold &amp; Supplyco Prices</a>
      </div>
      <section class="card" style="overflow-x:auto;">
        <h2>Official Holiday Schedule ({len(rows_html) or '2026–2027'})</h2>
        {table_html}
      </section>
    """
    return render_shell(
        site_url=site_url,
        path=path,
        lang="en",
        title=title,
        description=description,
        keywords=keywords,
        json_ld=json_ld,
        body_html=body_html,
    )


def build_lsgi_ward_pages(
    *,
    site_url: str,
    lsgi_rows: list[dict[str, Any]],
    ward_rows: list[dict[str, Any]],
    districts_by_slug: dict[str, dict[str, Any]],
    collector_names: dict[str, str],
    as_of_date: str,
    render_shell: Callable[..., str],
) -> tuple[list[tuple[str, str]], dict[str, list[tuple[str, str]]]]:
    """
    Build dedicated static HTML pages for all 1,034 LSGIs indexing all 20,999 wards.
    Returns (list of (relative_path, html), dict of district_slug -> [(lsgi_label, href)]).
    """
    # Index wards by LSGI code AND by normalized (district_slug, lsgi_name)
    wards_by_code: dict[str, list[dict[str, Any]]] = {}
    wards_by_name: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for w in ward_rows:
        code = str(w.get("c") or "").strip().upper()
        if code:
            wards_by_code.setdefault(code, []).append(w)
        d_slug = slugify(str(w.get("d") or ""))
        l_key = normalize_lsgi_key(str(w.get("l") or ""))
        if d_slug and l_key:
            wards_by_name.setdefault((d_slug, l_key), []).append(w)

    pages: list[tuple[str, str]] = []
    links_by_district: dict[str, list[tuple[str, str]]] = {k: [] for k in districts_by_slug}
    used_slugs: set[str] = set()

    for row in sorted(lsgi_rows, key=lambda r: (str(r.get("district") or ""), str(r.get("name") or ""))):
        name = str(row.get("name") or "").strip()
        dist_raw = str(row.get("district") or "").strip()
        d_slug = slugify(dist_raw)
        dist = districts_by_slug.get(d_slug)
        if not name or not dist:
            continue

        lsg_id = str(row.get("id") or "").strip()
        name_ml = str(row.get("name_ml") or "").strip()
        lsg_type = format_lsg_type(str(row.get("lsg_type") or ""))
        wikidata = str(row.get("wikidata") or "").strip()
        lat = row.get("lat")
        lon = row.get("lon")

        label_full = f"{name} {lsg_type}" if lsg_type.lower() not in name.lower() else name
        base_slug = slugify(label_full)
        rel_key = f"{d_slug}/{base_slug}"
        if rel_key in used_slugs:
            base_slug = f"{base_slug}-{slugify(lsg_id)}"
            rel_key = f"{d_slug}/{base_slug}"
        used_slugs.add(rel_key)

        path = f"/lsgi/{d_slug}/{base_slug}/"
        rel_file = f"lsgi/{d_slug}/{base_slug}/index.html"
        links_by_district[d_slug].append((label_full, path))

        # Gather wards belonging to this LSGI (by code or normalized name without type suffix)
        l_key = normalize_lsgi_key(name)
        matched_wards = wards_by_code.get(lsg_id.upper()) or wards_by_name.get((d_slug, l_key)) or []
        matched_wards = sorted(
            matched_wards,
            key=lambda w: (int(w.get("w")) if str(w.get("w") or "").isdigit() else 9999, str(w.get("n") or "")),
        )

        ward_count = len(matched_wards)
        ml_part = f" ({name_ml})" if name_ml else ""
        title = f"{label_full}{ml_part}, {dist['name']} — {ward_count or 'All'} Wards List, Collector & RTI | Ashareeri"
        description = (
            f"Complete ward directory and civic accountability guide for {label_full}{ml_part} in {dist['name']} District, Kerala: "
            f"{ward_count or 'delimited'} wards in English & Malayalam, 4-tier officer chain, District Collector portal, K-SMART & ₹10 RTI form."
        )
        sample_ward_names = ", ".join(str(w.get("n") or "") for w in matched_wards[:12] if w.get("n"))
        keywords = (
            f"{label_full}, {name} wards list, {name} {dist['name']}, {name_ml} വാർഡുകൾ, "
            f"{name} RTI, {name} K-SMART, {dist['name']} Collector, {sample_ward_names}"
        )

        ward_rows_html = []
        for w in matched_wards:
            wnum = str(w.get("w") or "")
            wname = str(w.get("n") or "")
            wml = str(w.get("ml") or "")
            ward_rows_html.append(
                f"<tr>"
                f"<td style=\"padding:8px;border-bottom:1px solid var(--border-hairline);font-weight:700;\">Ward {esc(wnum)}</td>"
                f"<td style=\"padding:8px;border-bottom:1px solid var(--border-hairline);\">{esc(wname)}</td>"
                f"<td style=\"padding:8px;border-bottom:1px solid var(--border-hairline);\">{esc(wml)}</td>"
                f"</tr>"
            )

        wards_section = (
            f"""
      <section class="card" style="overflow-x:auto;">
        <h2>Delimited Wards in {esc(label_full)} ({ward_count} Wards)</h2>
        <table style="width:100%;border-collapse:collapse;font-size:0.9rem;">
          <thead>
            <tr style="text-align:left;border-bottom:2px solid var(--border-hairline);">
              <th style="padding:8px;">Ward No.</th>
              <th style="padding:8px;">Ward Name (English)</th>
              <th style="padding:8px;">വാർഡ് പേര് (Malayalam)</th>
            </tr>
          </thead>
          <tbody>{"".join(ward_rows_html)}</tbody>
        </table>
      </section>"""
            if ward_rows_html
            else f"""
      <section class="card">
        <h2>Inspect {esc(label_full)} Wards &amp; Streets Live</h2>
        <p>Open {esc(label_full)} on Ashareeri's interactive map to inspect street-level boundaries, PWD road DLP warranties, and local public works.</p>
      </section>"""
        )

        collector_name = collector_names.get(d_slug)
        collector_line = (
            f"<li><strong>District Collector ({esc(dist['name'])}):</strong> {esc(collector_name)} · <code>{esc(dist['collector_email'])}</code></li>"
            if collector_name
            else f"<li><strong>District Collectorate ({esc(dist['name'])}):</strong> <code>{esc(dist['collector_email'])}</code></li>"
        )

        admin_area: dict[str, Any] = {
            "@type": "AdministrativeArea",
            "name": label_full,
            "url": f"{site_url}{path}",
            "containedInPlace": {
                "@type": "AdministrativeArea",
                "name": f"{dist['name']} District, Kerala",
                "url": f"{site_url}/kerala/{d_slug}/",
            },
        }
        if name_ml:
            admin_area["alternateName"] = [name_ml]
        if wikidata.startswith("Q"):
            admin_area["sameAs"] = f"https://www.wikidata.org/wiki/{wikidata}"
        if isinstance(lat, (int, float)) and isinstance(lon, (int, float)):
            admin_area["geo"] = {"@type": "GeoCoordinates", "latitude": lat, "longitude": lon}

        faqs = [
            (
                f"How many wards are in {label_full}, {dist['name']}?",
                f"{label_full} has {ward_count} delimited wards indexed in Ashareeri from State Election Commission Kerala records."
                if ward_count
                else f"You can inspect all delimited ward boundaries and streets of {label_full} live on Ashareeri.",
            ),
            (
                f"How do I file a ₹10 RTI or K-SMART service request for {label_full}?",
                f"Use K-SMART (ksmart.lsgkerala.gov.in) or rtiportal.kerala.gov.in addressed to the Secretary / Public Information Officer, {label_full}, {dist['name']}. Ready-to-copy English and Malayalam RTI templates are available on Ashareeri.",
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
                        {"@type": "ListItem", "position": 2, "name": dist["name"], "item": f"{site_url}/kerala/{d_slug}/"},
                        {"@type": "ListItem", "position": 3, "name": label_full, "item": f"{site_url}{path}"},
                    ],
                },
                admin_area,
                {
                    "@type": "FAQPage",
                    "mainEntity": [
                        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                        for q, a in faqs
                    ],
                },
            ],
        }

        map_href = f"/?entity=lsgi:{esc(lsg_id)}" if lsg_id else f"/?district={esc(dist['name'])}&amp;view=sitrep"
        body_html = f"""
      <div class="breadcrumb">
        <a href="/">Ashareeri Home</a> / <a href="/kerala/{esc(d_slug)}/">{esc(dist["name"])}</a> / <strong>{esc(label_full)}</strong>
      </div>
      <h1>{esc(label_full)}{esc(ml_part)} — Wards, Collector &amp; RTI Guide</h1>
      <p class="lead">
        Verified civic record for <strong>{esc(label_full)}</strong> in <strong>{esc(dist["name"])} District, Kerala</strong>
        ({esc(as_of_date)}). Browse all delimited wards, official 4-tier accountability contacts, K-SMART services, PWD road pothole warranties (DLP), and ₹10 RTI filing templates.
      </p>
      <div class="cta-row">
        <a class="btn-primary" href="{map_href}">Open {esc(name)} on Live Interactive Map &rarr;</a>
        <a class="btn-secondary" href="/forms/kerala-rti-application-form/">₹10 RTI Form (English &amp; Malayalam)</a>
      </div>
      {wards_section}
      <section class="card">
        <h2>4-Tier Officer Accountability Chain for {esc(label_full)}</h2>
        <ul class="clean">
          <li><strong>Tier 1 (Ground):</strong> Respective Ward Member / Councillor &amp; Section Engineer</li>
          <li><strong>Tier 2 (Local Body):</strong> Secretary &amp; President / Chairperson / Mayor, {esc(label_full)} (<a href="https://ksmart.lsgkerala.gov.in/" rel="noopener noreferrer">K-SMART Portal</a>)</li>
          {collector_line}
          <li><strong>Tier 3 Portal:</strong> <a href="{esc(dist['collector_portal'])}" rel="noopener noreferrer">{esc(dist['collector_portal'])}</a></li>
          <li><strong>Tier 4 (State):</strong> LSGD Principal Secretary, Ombudsman for LSGIs &amp; Kerala RTI Portal (<a href="https://rtiportal.kerala.gov.in/" rel="noopener noreferrer">rtiportal.kerala.gov.in</a>)</li>
        </ul>
      </section>
    """
        html_out = render_shell(
            site_url=site_url,
            path=path,
            lang="en",
            title=title,
            description=description,
            keywords=keywords,
            json_ld=json_ld,
            body_html=body_html,
        )
        pages.append((rel_file, html_out))

    return pages, links_by_district
