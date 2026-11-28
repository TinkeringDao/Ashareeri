import { useState } from "react";
import { ArrowUpRight, ChevronDown, GitBranch, UserCheck } from "lucide-react";
import { scrubPiiText } from "../lib/formatters";
import type { Language, PwdDlpDetails, SelectedEntity, StateSummary } from "../lib/types";

export interface HierarchyNode {
  tier: string;
  tierMl: string;
  role: string;
  roleMl: string;
  incumbent: string | null;
  incumbentNote?: string;
  duty: string;
  dutyMl: string;
  portalLabel: string;
  portalUrl: string;
}

const REPO_URL = "https://github.com/TinkeringDao/Ashareeri";

function findDistrictCollector(summary: StateSummary | null, district: string) {
  if (!district || !summary?.civic_indicators?.public_servants) return null;
  const norm = district.trim().toLowerCase();
  return (
    summary.civic_indicators.public_servants.district_collectors.find(
      (d) =>
        d.district.toLowerCase() === norm ||
        norm.includes(d.district.toLowerCase()) ||
        (norm.includes("trivandrum") && d.district === "Thiruvananthapuram") ||
        (norm.includes("kochi") && d.district === "Ernakulam") ||
        (norm.includes("calicut") && d.district === "Kozhikode"),
    ) ?? null
  );
}

function findCorporation(summary: StateSummary | null, name: string) {
  if (!name || !summary?.civic_indicators?.public_servants) return null;
  const norm = name.trim().toLowerCase();
  return (
    summary.civic_indicators.public_servants.corporations.find(
      (c) =>
        norm.includes(c.name.toLowerCase()) ||
        (norm.includes("trivandrum") && c.name === "Thiruvananthapuram") ||
        (norm.includes("cochin") && c.name === "Kochi") ||
        (norm.includes("calicut") && c.name === "Kozhikode"),
    ) ?? null
  );
}

/**
 * Pure public-seam resolver translating any clicked Kerala entity into its
 * Ward/Site -> Local Body/Division -> District -> State/Central statutory
 * public-servant accountability chain (strictly DPDP-scrubbed, zero personal mobiles).
 */
export function resolveAccountabilityChain(
  entity: SelectedEntity,
  dlp: PwdDlpDetails | null,
  summary: StateSummary | null,
): HierarchyNode[] {
  const district = entity.kind === "pwd-road" ? "" : entity.district;
  const dc = findDistrictCollector(summary, district);
  const dcNode: HierarchyNode = {
    tier: "Tier 3 · District",
    tierMl: "തലം 3 · ജില്ല",
    role: dc ? `District Collector & Magistrate, ${dc.district}` : "District Collector & District Magistrate",
    roleMl: dc ? `${dc.district} ജില്ലാ കളക്ടർ` : "ജില്ലാ കളക്ടർ",
    incumbent: dc?.collector ? scrubPiiText(dc.collector) : null,
    incumbentNote: dc?.collector ? "Verified GAD posting (confirm transfers on portal)" : "Verify current IAS posting on official portal",
    duty: "Heads district revenue, disaster management (DDMA), land acquisition & inter-departmental coordination.",
    dutyMl: "ജില്ലാ റവന്യൂ, ദുരന്തനിവാരണം (DDMA), ഭൂമി ഏറ്റെടുക്കൽ, വകുപ്പ് ഏകോപനം എന്നിവയുടെ തലവൻ.",
    portalLabel: dc ? `${dc.district} Collectorate (.nic.in)` : "Kerala GAD IAS Directory",
    portalUrl: dc?.portal ?? "https://gad.kerala.gov.in/",
  };

  if (entity.kind === "ward" || entity.kind === "lsgi" || entity.kind === "place") {
    const bodyName =
      entity.kind === "ward"
        ? `${entity.lsgiName} ${entity.lsgType}`
        : entity.kind === "lsgi"
          ? `${entity.name} ${entity.lsgType}`
          : entity.localBody || "Local Panchayat / Municipality / Corporation";
    const corp = findCorporation(summary, bodyName);
    const isCorp = bodyName.toLowerCase().includes("corp") || Boolean(corp);
    const wardTitle =
      entity.kind === "ward"
        ? `Ward ${entity.wardNo} (${entity.wardName}) Member / Councillor`
        : "Elected Ward Member / Councillor & LSGD Asst. Engineer";

    return [
      {
        tier: "Tier 1 · Ward / Street",
        tierMl: "തലം 1 · വാർഡ് / തെരുവ്",
        role: wardTitle,
        roleMl: entity.kind === "ward" ? `വാർഡ് ${entity.wardNo} കൗൺസിലർ / മെമ്പർ & LSGD എൻജിനീയർ` : "വാർഡ് മെമ്പർ / കൗൺസിലർ & LSGD എൻജിനീയർ",
        incumbent: null,
        incumbentNote: "Check elected ward roster on Local Body / SEC Kerala portal",
        duty: "Proposes ward road repairs, drains, Nilaavu LED streetlights & waste collection in Grama/Ward Sabha.",
        dutyMl: "വാർഡിലെ റോഡ്, ഓട, തെരുവുവിളക്ക്, മാലിന്യ സംസ്കരണ പ്രവൃത്തികൾ നിർദേശിക്കുകയും മേൽനോട്ടം വഹിക്കുകയും ചെയ്യുന്നു.",
        portalLabel: corp ? `${corp.name} Council Roster` : "SEC Kerala Elected Members",
        portalUrl: corp?.portal ?? "https://sec.kerala.gov.in/",
      },
      {
        tier: "Tier 2 · Local Body",
        tierMl: "തലം 2 · തദ്ദേശ സ്ഥാപനം",
        role: isCorp ? `Mayor & Corporation Secretary (SPIO), ${corp?.name ?? bodyName}` : `President / Chairperson & Secretary (SPIO), ${bodyName}`,
        roleMl: isCorp ? `മേയർ & കോർപ്പറേഷൻ സെക്രട്ടറി (SPIO)` : `പ്രസിഡന്റ് / ചെയർപേഴ്സൺ & സെക്രട്ടറി (SPIO)`,
        incumbent: corp?.mayor ? `Mayor: ${scrubPiiText(corp.mayor)}` : null,
        incumbentNote: corp ? `Verified ${corp.as_of} Mayor · Secretary is statutory SPIO for RTI` : "Secretary is the statutory SPIO & disbursing officer for Sulekha funds",
        duty: "Sanctions annual Sulekha plan funds, approves contractor bills, issues building permits & answers K-SMART RTIs.",
        dutyMl: "വാർഷിക സുലേഖ പദ്ധതി ഫണ്ടുകൾ അനുവദിക്കുകയും കരാർ തുക നൽകുകയും കെ-സ്മാർട്ട് വിവരാവകാശ മറുപടി നൽകുകയും ചെയ്യുന്ന അധികാരി.",
        portalLabel: corp ? `${corp.name} Official Portal` : "LSGD Sulekha / K-SMART",
        portalUrl: corp?.portal ?? "https://ksmart.lsgkerala.gov.in/",
      },
      dcNode,
      {
        tier: "Tier 4 · State & Ombudsman",
        tierMl: "തലം 4 · സംസ്ഥാനം & ഓംബുഡ്സ്മാൻ",
        role: "Principal Secretary (LSGD) & Ombudsman for Local Self Governments",
        roleMl: "തദ്ദേശ സ്വയംഭരണ പ്രിൻസിപ്പൽ സെക്രട്ടറി & LSGI ഓംബുഡ്സ്മാൻ",
        incumbent: null,
        incumbentNote: "Statutory appellate oversight for maladministration or audit objections",
        duty: "Oversees ₹17,741 Cr LSGD devolution grants, KSAD Local Fund Audit & statutory citizen complaints against local bodies.",
        dutyMl: "തദ്ദേശ ഫണ്ട് വിഹിതവും പ്രാദേശിക ഫണ്ട് പരിശോധനയും (ഓഡിറ്റ്) തദ്ദേശ സ്ഥാപനങ്ങളെക്കുറിച്ചുള്ള നിയമപരമായ പരാതികളും പരിശോധിക്കുന്നു.",
        portalLabel: "Ombudsman for LSGIs",
        portalUrl: "https://ombudsman.lsgkerala.gov.in/",
      },
    ];
  }

  if (entity.kind === "pwd-road") {
    return [
      {
        tier: "Tier 1 · Road Section & DLP",
        tierMl: "തലം 1 · PWD സെക്ഷൻ & കരാറുകാരൻ",
        role: "PWD Assistant Engineer (Section Office) & DLP Contractor",
        roleMl: "PWD അസിസ്റ്റന്റ് എൻജിനീയർ & DLP കരാറുകാരൻ",
        incumbent: dlp?.contractor
          ? scrubPiiText(`${dlp.contractor}${dlp.sectionOffice ? ` · ${dlp.sectionOffice}` : ""}`)
          : dlp?.sectionOffice
            ? scrubPiiText(dlp.sectionOffice)
            : null,
        incumbentNote: dlp?.dlpEndDate ? `Active warranty through ${dlp.dlpEndDate}` : "Live lookup from Kerala PWD iROADS register",
        duty: "Directly inspects road surface, enforces free pothole repair during DLP warranty & logs PWD4U tickets.",
        dutyMl: "റോഡ് പരിശോധനയും DLP കാലയളവിൽ സൗജന്യ കുഴി അടയ്ക്കലും ഉറപ്പാക്കുന്ന നേരിട്ടുള്ള ചുമതല.",
        portalLabel: "Kerala PWD RMMS Citizen",
        portalUrl: "https://pwdrmms.kerala.gov.in/citizen/",
      },
      {
        tier: "Tier 2 · Sub-Division & Division",
        tierMl: "തലം 2 · സബ്-ഡിവിഷൻ & ഡിവിഷൻ",
        role: "Assistant Executive Engineer (AEE) & Executive Engineer (EE, SPIO)",
        roleMl: "അസിസ്റ്റന്റ് എക്സിക്യൂട്ടീവ് എൻജിനീയർ & എക്സിക്യൂട്ടീവ് എൻജിനീയർ (SPIO)",
        incumbent: [dlp?.subDivision, dlp?.division].filter(Boolean).length
          ? scrubPiiText([dlp?.subDivision, dlp?.division].filter(Boolean).join(" / "))
          : null,
        incumbentNote: "Approves PRICE 3.0 measurements, running bills & contractor blacklisting",
        duty: "Supervises division road works, verifies bitumen quality tests & responds to State RTI Sec. 6(1) requests.",
        dutyMl: "ഡിവിഷൻ തല റോഡ് ഗുണനിലവാര പരിശോധനയും ബിൽ അനുമതിയും വിവരാവകാശ മറുപടിയും നൽകുന്നു.",
        portalLabel: "PRICE 3.0 PWD Dashboard",
        portalUrl: "https://price.kerala.gov.in/price3_pmu/inner_dashboard.htm",
      },
      {
        tier: "Tier 3 · State PWD Chief",
        tierMl: "തലം 3 · സംസ്ഥാന ചീഫ് എൻജിനീയർ",
        role: "Chief Engineer (PWD Roads) & Secretary, Public Works Department",
        roleMl: "ചീഫ് എൻജിനീയർ (പൊതുമരാമത്ത് നിരത്തുകൾ) & പൊതുമരാമത്ത് സെക്രട്ടറി",
        incumbent: null,
        incumbentNote: "State headquarters — Museum, Thiruvananthapuram",
        duty: "Controls statewide ₹7,527 Cr transport/roads budget, statewide maintenance policy & vigilance escalation.",
        dutyMl: "സംസ്ഥാനത്തെ റോഡ് ബജറ്റും അറ്റകുറ്റപ്പണി നയവും വിജിലൻസ് അന്വേഷണവും നിയന്ത്രിക്കുന്നു.",
        portalLabel: "Kerala PWD Portal",
        portalUrl: "https://pwd.kerala.gov.in/",
      },
    ];
  }

  if (entity.kind === "kiifb-project" || entity.kind === "kiifb-corridor") {
    const spv = entity.kind === "kiifb-project" ? entity.spv || entity.department : entity.contractor || "KRFB / PWD SPV";
    return [
      {
        tier: "Tier 1 · Executing SPV",
        tierMl: "തലം 1 · നിർവഹണ ഏജൻസി (SPV)",
        role: "Project Director / Executive Engineer (SPV)",
        roleMl: "പ്രോജക്ട് ഡയറക്ടർ / എക്സിക്യൂട്ടീവ് എൻജിനീയർ (SPV)",
        incumbent: spv ? scrubPiiText(spv) : null,
        incumbentNote: "Agency responsible for tendering, land handover & physical construction",
        duty: "Tenders work, supervises contractor milestones, certifies physical progress & fixes site delays.",
        dutyMl: "ടെൻഡർ, കരാർ മേൽനോട്ടം, നിർമാണ പുരോഗതി പരിശോധന എന്നിവയുടെ നേരിട്ടുള്ള ചുമതല.",
        portalLabel: "KIIFB GIS Tracker",
        portalUrl: "https://gis.kiifb.org/",
      },
      {
        tier: "Tier 2 · Funding & Inspection",
        tierMl: "തലം 2 · കിഫ്ബി (KIIFB) & പരിശോധന",
        role: "Chief Executive Officer (CEO) & Technical Inspection Wing (TIW), KIIFB",
        roleMl: "കിഫ്ബി സി.ഇ.ഒ & സാങ്കേതിക പരിശോധന വിഭാഗം",
        incumbent: "Kerala Infrastructure Investment Fund Board (KIIFB)",
        incumbentNote: "Statutory body chaired by Chief Minister & Finance Minister (Vice-Chair)",
        duty: "Appraises DPRs, releases milestone payments directly to contractors & audits construction quality.",
        dutyMl: "ഡി.പി.ആർ പരിശോധന, ഓരോ ഘട്ടത്തിലുമുള്ള തുക വിതരണം, ഗുണനിലവാര പരിശോധന എന്നിവ നടത്തുന്നു.",
        portalLabel: "KIIFB Official Portal",
        portalUrl: "https://kiifb.org/",
      },
      dcNode,
    ];
  }

  if (entity.kind === "dam" && entity.isMullaperiyar) {
    return [
      {
        tier: "Tier 1 · Inter-State Operation",
        tierMl: "തലം 1 · അണക്കെട്ട് നടത്തിപ്പ്",
        role: "Executive Engineer (Periyar Dam Special Division, TN WRD) & Kerala Liaison",
        roleMl: "എക്സിക്യൂട്ടീവ് എൻജിനീയർ (പെരിയാർ ഡാം ഡിവിഷൻ) & കേരള നിരീക്ഷണ സംഘം",
        incumbent: "TN Water Resources Dept. & Kerala Irrigation Dept. Joint Monitoring",
        duty: "Records hourly water levels (SC cap 142 ft), maintains instrumentation & executes CWC rule-curve gate openings.",
        dutyMl: "ഓരോ മണിക്കൂറിലും ജലനിരപ്പ് അളന്ന് രേഖപ്പെടുത്തുകയും കേന്ദ്ര ജല കമ്മീഷൻ സുരക്ഷാ പരിധി (Rule Curve) നടപ്പാക്കുകയും ചെയ്യുന്നു.",
        portalLabel: "KSDMA Live Dam Bulletin",
        portalUrl: "https://sdma.kerala.gov.in/dam-water-level/",
      },
      {
        tier: "Tier 2 · Statutory Safety Authority",
        tierMl: "തലം 2 · ദേശീയ അണക്കെട്ട് സുരക്ഷാ അതോറിറ്റി",
        role: "National Dam Safety Authority (NDSA) & Supervisory Committee",
        roleMl: "ദേശീയ അണക്കെട്ട് സുരക്ഷാ അതോറിറ്റി (NDSA) & മേൽനോട്ട സമിതി",
        incumbent: "Statutory Committee under Dam Safety Act, 2021 (MoJS / CWC)",
        duty: "Enforces Supreme Court orders (2014 & 2022), approves safety inspections & resolves TN–KL inter-state disputes.",
        dutyMl: "2021 ലെ അണക്കെട്ട് സുരക്ഷാ നിയമവും സുപ്രീം കോടതി ഉത്തരവുകളും നടപ്പാക്കുന്ന കേന്ദ്ര സമിതി.",
        portalLabel: "Ministry of Jal Shakti",
        portalUrl: "https://jalshakti-dowr.gov.in/",
      },
      dcNode,
    ];
  }

  if (entity.kind === "maritime") {
    return [
      {
        tier: "Tier 1 · Terminal / Port Office",
        tierMl: "തലം 1 · തുറമുഖം / ബോട്ട് ജെട്ടി ഓഫീസ്",
        role: "Port Conservator / Terminal Operations Officer",
        roleMl: "തുറമുഖ കൺസർവേറ്റർ / ടെർമിനൽ ഓഫീസർ",
        incumbent: scrubPiiText(entity.authority),
        duty: "Manages daily vessel berthing, ferry safety, lifejackets, jetty upkeep & harbour traffic notices.",
        dutyMl: "ബോട്ട്-കപ്പൽ സുരക്ഷ, ജെട്ടി പരിപാലനം, ദിവസേനയുള്ള സർവീസ് നിയന്ത്രണം.",
        portalLabel: "Official Port / Transit Portal",
        portalUrl: entity.sourceUrl,
      },
      {
        tier: "Tier 2 · Maritime / Transport Authority",
        tierMl: "തലം 2 · തുറമുഖ വകുപ്പ് / ജലഗതാഗത വകുപ്പ്",
        role:
          entity.subKind === "water-metro"
            ? "Managing Director, Kochi Water Metro Ltd (KMRL)"
            : entity.subKind === "jetty"
              ? "Director, State Water Transport Department (SWTD)"
              : "Chief Executive Officer, Kerala Maritime Board / Cochin Port Authority",
        roleMl:
          entity.subKind === "water-metro"
            ? "മാനേജിംഗ് ഡയറക്ടർ, കൊച്ചി വാട്ടർ മെട്രോ (KMRL)"
            : entity.subKind === "jetty"
              ? "ഡയറക്ടർ, സംസ്ഥാന ജലഗതാഗത വകുപ്പ് (SWTD)"
              : "തുറമുഖ വകുപ്പ് മേധാവി / കൊച്ചിൻ പോർട്ട് അതോറിറ്റി",
        incumbent: null,
        incumbentNote: "Subject to RTI Act 2005 for tariffs, safety audits & dredging contracts",
        duty: "Oversees public maritime infrastructure, coastal safety alerts (INCOIS / Coast Guard) & ferry procurement.",
        dutyMl: "തുറമുഖ വികസനം, ആഴം കൂട്ടൽ (Dredging) കരാറുകൾ, തീരദേശ സുരക്ഷാ ഏകോപനം എന്നിവ നിർവഹിക്കുന്നു.",
        portalLabel: "Kerala Maritime Board",
        portalUrl: "https://keralamaritimeboard.org/",
      },
      dcNode,
    ];
  }

  if (entity.kind === "airport" || entity.kind === "aircraft") {
    return [
      {
        tier: "Tier 1 · Airport / ATC Operations",
        tierMl: "തലം 1 · വിമാനത്താവള & ATC നിയന്ത്രണം",
        role: entity.kind === "airport" ? `Airport Director / MD, ${entity.name}` : "Air Traffic Control (ATC — Airports Authority of India)",
        roleMl: "വിമാനത്താവള ഡയറക്ടർ / വ്യോമഗതാഗത നിയന്ത്രണ വിഭാഗം (ATC - AAI)",
        incumbent: entity.kind === "airport" ? scrubPiiText(entity.category) : "Airports Authority of India (Southern Region)",
        duty: "Manages airspace separation, runway safety, passenger facilities & airport noise/land coordination.",
        dutyMl: "വ്യോമഗതാഗത നിയന്ത്രണം, റൺവേ സുരക്ഷ, യാത്രക്കാരുടെ സൗകര്യങ്ങൾ എന്നിവ കൈകാര്യം ചെയ്യുന്നു.",
        portalLabel: "Airports Authority of India",
        portalUrl: entity.kind === "airport" ? entity.sourceUrl : "https://www.aai.aero/",
      },
      {
        tier: "Tier 2 · Aviation Safety Regulator",
        tierMl: "തലം 2 · വ്യോമയാന സുരക്ഷാ അതോറിറ്റി",
        role: "Directorate General of Civil Aviation (DGCA) & Ministry of Civil Aviation",
        roleMl: "വ്യോമയാന മന്ത്രാലയവും സിവിൽ ഏവിയേഷൻ ഡയറക്ടറേറ്റും (DGCA)",
        incumbent: "Government of India (Central RTI Portal)",
        duty: "Enforces civil aviation safety rules, airline passenger rights (AirSewa) & incident investigations.",
        dutyMl: "വ്യോമയാന സുരക്ഷാ മാനദണ്ഡങ്ങളും യാത്രക്കാരുടെ അവകാശങ്ങളും (AirSewa) നിയന്ത്രിക്കുന്നു.",
        portalLabel: "DGCA / AirSewa",
        portalUrl: "https://www.dgca.gov.in/",
      },
    ];
  }

  if (entity.kind === "nhai-highway") {
    return [
      {
        tier: "Tier 1 · NHAI Project Unit (PIU)",
        tierMl: "തലം 1 · NHAI പ്രോജക്ട് ഡയറക്ടർ (PIU)",
        role: `Project Director (PIU — ${entity.routeCode})`,
        roleMl: `പ്രോജക്ട് ഡയറക്ടർ (NHAI PIU — ${entity.routeCode})`,
        incumbent: scrubPiiText(entity.authority),
        incumbentNote: "24x7 National Highway Emergency & Service Road Helpline: 1033",
        duty: "Supervises 6-lane construction packages, service roads, drainage, underpasses & concessionaire safety.",
        dutyMl: "ആറുവരി പാത നിർമാണം, സർവീസ് റോഡ്, ഓടകൾ, അടിപ്പാത സുരക്ഷ എന്നിവയുടെ നേരിട്ടുള്ള ചുമതല.",
        portalLabel: "NHAI Official Portal",
        portalUrl: "https://nhai.gov.in/",
      },
      {
        tier: "Tier 2 · Regional Office Kerala",
        tierMl: "തലം 2 · NHAI റീജിയണൽ ഓഫീസ് കേരള",
        role: "Regional Officer (NHAI Kerala, Thiruvananthapuram) & Land Acquisition Special Deputy Collector",
        roleMl: "NHAI റീജിയണൽ ഓഫീസർ (തിരുവനന്തപുരം) & ഭൂമി ഏറ്റെടുക്കൽ ഡെപ്യൂട്ടി കളക്ടർ",
        incumbent: null,
        incumbentNote: "Coordinates NHAI packages with Kerala's 25% land acquisition share",
        duty: "Resolves package delays, toll fee notifications & land-acquisition compensation disputes.",
        dutyMl: "നിർമാണ കാലതാമസം, ടോൾ നിരക്ക്, ഭൂമി ഏറ്റെടുക്കൽ നഷ്ടപരിഹാരം എന്നിവ ഏകോപിപ്പിക്കുന്നു.",
        portalLabel: "MoRTH / Central RTI",
        portalUrl: "https://rtionline.gov.in/",
      },
      {
        tier: "Tier 3 · Union Ministry",
        tierMl: "തലം 3 · കേന്ദ്ര ഉപരിതല ഗതാഗത മന്ത്രാലയം",
        role: "Secretary, Ministry of Road Transport & Highways (MoRTH, Govt. of India)",
        roleMl: "സെക്രട്ടറി, കേന്ദ്ര റോഡ് ഗതാഗത & ദേശീയപാത മന്ത്രാലയം (MoRTH)",
        incumbent: "Government of India (Central RTI Sec. 6(1))",
        duty: "Approves Bharatmala / National Highway capital sanctions, DPR modifications & national highway safety audits.",
        dutyMl: "ദേശീയപാത ബജറ്റ്, ഡി.പി.ആർ ഭേദഗതികൾ, സുരക്ഷാ ഓഡിറ്റുകൾ എന്നിവ അംഗീകരിക്കുന്നു.",
        portalLabel: "MoRTH Portal",
        portalUrl: "https://morth.nic.in/",
      },
    ];
  }

  if (entity.kind === "ksrtc") {
    return [
      {
        tier: "Tier 1 · Depot / Unit Officer",
        tierMl: "തലം 1 · KSRTC ഡിപ്പോ ഓഫീസർ (ATO)",
        role: `Assistant Transport Officer (ATO), ${entity.name}`,
        roleMl: `അസിസ്റ്റന്റ് ട്രാൻസ്പോർട്ട് ഓഫീസർ (ATO) — ${entity.district}`,
        incumbent: "KSRTC / KSRTC-SWIFT Unit Office",
        duty: "Controls daily trip schedules, bus dispatch, driver rosters, station upkeep & commuter grievances.",
        dutyMl: "ദിവസേനയുള്ള ബസ് സമയക്രമം, സർവീസ് ക്രമീകരണം, സ്റ്റാൻഡ് പരിപാലനം എന്നിവയുടെ നേരിട്ടുള്ള ചുമതല.",
        portalLabel: "KSRTC Swift Portal",
        portalUrl: "https://onlineksrtcswift.com/",
      },
      {
        tier: "Tier 2 · KSRTC Headquarters",
        tierMl: "തലം 2 · KSRTC ചെയർമാൻ & എം.ഡി",
        role: "Chairman & Managing Director (CMD), KSRTC (Transport Bhavan, TVM)",
        roleMl: "ചെയർമാൻ & മാനേജിംഗ് ഡയറക്ടർ (CMD), KSRTC",
        incumbent: "Kerala State Road Transport Corporation",
        duty: "Manages statewide fleet procurement, subsidy utilization, Swift operations & depot modernization.",
        dutyMl: "ബസ് വാങ്ങൽ, സർക്കാർ ധനസഹായ വിനിയോഗം, സ്വിഫ്റ്റ് പ്രവർത്തനങ്ങൾ എന്നിവ നിയന്ത്രിക്കുന്നു.",
        portalLabel: "KSRTC Official",
        portalUrl: "https://www.keralartc.com/",
      },
      dcNode,
    ];
  }

  if (entity.kind === "public-industry") {
    return [
      {
        tier: "Tier 1 · Facility / PSU Management",
        tierMl: "തലം 1 · സ്ഥാപന / പ്ലാന്റ് മേധാവി",
        role:
          entity.subKind === "waste"
            ? "Health Officer / Plant Engineer & Haritha Karma Sena Coordinator"
            : "Managing Director / Park Manager (PSU / KINFRA / KSIDC)",
        roleMl:
          entity.subKind === "waste"
            ? "ആരോഗ്യ വിഭാഗം ഓഫീസർ / മാലിന്യ പ്ലാന്റ് എൻജിനീയർ"
            : "മാനേജിംഗ് ഡയറക്ടർ / വ്യവസായ പാർക്ക് മേധാവി",
        incumbent: scrubPiiText(entity.authority),
        duty:
          entity.subKind === "waste"
            ? "Runs daily waste segregation, MCF/RRF or bio-mining operations & fire/leachate safety compliance."
            : "Manages public capital assets, factory production, employee welfare & annual statutory audit filings.",
        dutyMl:
          entity.subKind === "waste"
            ? "മാലിന്യം തരംതിരിക്കൽ, പ്ലാന്റ് സുരക്ഷ, മലിനജല സംസ്കരണം എന്നിവ നിർവഹിക്കുന്നു."
            : "പൊതുമേഖല സ്ഥാപനത്തിന്റെ പ്രവർത്തനവും വാർഷിക ഓഡിറ്റ് കണക്കുകളും കൈകാര്യം ചെയ്യുന്നു.",
        portalLabel: "Primary Agency Portal",
        portalUrl: entity.sourceUrl,
      },
      {
        tier: "Tier 2 · Environmental & Fiscal Oversight",
        tierMl: "തലം 2 · മലിനീകരണ നിയന്ത്രണ ബോർഡ് & ഓഡിറ്റ്",
        role:
          entity.subKind === "waste"
            ? "Executive Director, Suchitwa Mission & Kerala Pollution Control Board (KSPCB)"
            : "Board for Public Sector Transformation (BPT) & CAG Statutory Audit",
        roleMl:
          entity.subKind === "waste"
            ? "ശുചിത്വ മിഷൻ & കേരള മലിനീകരണ നിയന്ത്രണ ബോർഡ് (KSPCB)"
            : "പൊതുമേഖല പുനഃസംഘടന ബോർഡ് (BPT) & സി.എ.ജി ഓഡിറ്റ്",
        incumbent: null,
        incumbentNote: "Publishes annual PSU profit/loss review & environmental consent status",
        duty:
          entity.subKind === "waste"
            ? "Audits municipal solid waste compliance, air/water emissions & Suchitwa Mission grants."
            : "Audits taxpayer equity, profit/loss performance & industrial safety compliance across Kerala PSUs.",
        dutyMl:
          entity.subKind === "waste"
            ? "മാലിന്യ സംസ്കരണ നിലവാരവും മലിനീകരണ നിയന്ത്രണ അനുമതികളും പരിശോധിക്കുന്നു."
            : "പൊതുമേഖല ഫാക്ടറികളുടെ ലാഭ-നഷ്ട കണക്കുകളും നികുതിദായക നിക്ഷേപവും ഓഡിറ്റ് ചെയ്യുന്നു.",
        portalLabel: entity.subKind === "waste" ? "Suchitwa Mission" : "SPB Economic Review PSUs",
        portalUrl:
          entity.subKind === "waste"
            ? "https://suchitwamission.org/"
            : "https://spb.kerala.gov.in/economic-review/ER2024/43.php?pid=43",
      },
      dcNode,
    ];
  }

  if (entity.kind === "festival") {
    return [
      {
        tier: "Tier 1 · Statutory Board / Committee",
        tierMl: "തലം 1 · ദേവസ്വം ബോർഡ് / സംഘാടക സമിതി",
        role: "Devaswom Commissioner / Secretary (Statutory SPIO)",
        roleMl: "ദേവസ്വം കമ്മീഷണർ / സെക്രട്ടറി (SPIO)",
        incumbent: scrubPiiText(entity.category),
        incumbentNote: "Accounts audited by Kerala State Audit Dept. & Kerala High Court Devaswom Bench",
        duty: "Manages statutory board funds, temple/civic maintenance works, public tenders & crowd amenities.",
        dutyMl: "നിയമപരമായ ദേവസ്വം/പൊതു ഫണ്ടുകളും ടെൻഡറുകളും ഭക്തജന/പൊതു സൗകര്യങ്ങളും നിയന്ത്രിക്കുന്നു.",
        portalLabel: "Official Board Portal",
        portalUrl: entity.sourceUrl,
      },
      dcNode,
      {
        tier: "Tier 4 · Judicial & State Audit",
        tierMl: "തലം 4 · ഹൈക്കോടതി ദേവസ്വം ബെഞ്ച് & ഓഡിറ്റ്",
        role: "Kerala State Audit Dept. (KSAD) & High Court Devaswom Ombudsman",
        roleMl: "സംസ്ഥാന ഓഡിറ്റ് വകുപ്പ് & ഹൈക്കോടതി ദേവസ്വം ഓംബുഡ്സ്മാൻ",
        incumbent: null,
        duty: "Independently audits statutory Devaswom Board receipts, expenditures & gold/asset registers.",
        dutyMl: "ദേവസ്വം ബോർഡ് വരവ്-ചെലവ് കണക്കുകളും ആസ്തി രജിസ്റ്ററുകളും സ്വതന്ത്രമായി ഓഡിറ്റ് ചെയ്യുന്നു.",
        portalLabel: "Kerala High Court",
        portalUrl: "https://hckerala.gov.in/",
      },
    ];
  }

  // Default chain for Taluk, University, AI Camera, Dam, Ecology, Landslide
  const firstRole =
    entity.kind === "taluk"
      ? `Tahsildar & Taluk Land Survey Officer, ${entity.name} Taluk`
      : entity.kind === "university"
        ? `Registrar (Statutory SPIO) & Vice-Chancellor, ${entity.name}`
        : entity.kind === "ai-camera"
          ? `Regional Transport Officer (RTO) & Enforcement MVD, ${entity.district || "Kerala"}`
          : entity.kind === "dam"
            ? `Dam Safety Officer & Executive Engineer (${entity.source ?? "KSEB / Irrigation"})`
            : entity.kind === "ecology"
              ? `Agricultural Officer / Social Forestry Officer, ${entity.district}`
              : `District Geologist & DDMA Hazard Officer, ${entity.district}`;

  const firstRoleMl =
    entity.kind === "taluk"
      ? `${entity.name} താലൂക്ക് തഹസിൽദാർ & ഭൂസർവേ ഓഫീസർ`
      : entity.kind === "university"
        ? `രജിസ്ട്രാർ (SPIO) & വൈസ് ചാൻസലർ, ${entity.nameMl || entity.name}`
        : entity.kind === "ai-camera"
          ? `റീജിയണൽ ട്രാൻസ്പോർട്ട് ഓഫീസർ (RTO) & മോട്ടോർ വാഹന വകുപ്പ്, ${entity.district || "കേരളം"}`
          : entity.kind === "dam"
            ? `അണക്കെട്ട് സുരക്ഷാ ഓഫീസർ & എക്സിക്യൂട്ടീവ് എൻജിനീയർ (${entity.source ?? "KSEB / ജലസേചന വകുപ്പ്"})`
            : entity.kind === "ecology"
              ? `കൃഷി ഓഫീസർ / സോഷ്യൽ ഫോറസ്ട്രി ഓഫീസർ, ${entity.district}`
              : `ജില്ലാ ജിയോളജിസ്റ്റ് & ദുരന്തനിവാരണ ഓഫീസർ (DDMA), ${entity.district}`;

  return [
    {
      tier: "Tier 1 · Responsible Office",
      tierMl: "തലം 1 · ചുമതലയുള്ള ഓഫീസ്",
      role: firstRole,
      roleMl: firstRoleMl,
      incumbent: null,
      incumbentNote: "Designated statutory office & SPIO under RTI Act 2005",
      duty: "Primary frontline public servant accountable for records, field execution, safety & citizen grievances.",
      dutyMl: "രേഖകൾ, പ്രവൃത്തി നിർവഹണം, സുരക്ഷ, പൊതുജന പരാതി പരിഹാരം എന്നിവയുടെ പ്രാഥമിക ചുമതല.",
      portalLabel: "Official Portal",
      portalUrl: entity.kind === "taluk" ? "https://entebhoomi.kerala.gov.in/" : entity.sourceUrl,
    },
    dcNode,
    {
      tier: "Tier 4 · Appellate / RTI Oversight",
      tierMl: "തലം 4 · സംസ്ഥാന വിവരാവകാശ കമ്മീഷൻ",
      role: "State Department Secretary & Kerala State Information Commission",
      roleMl: "വകുപ്പ് സെക്രട്ടറി & കേരള സംസ്ഥാന വിവരാവകാശ കമ്മീഷൻ",
      incumbent: null,
      duty: "Handles second-appeal escalations if an SPIO denies public records beyond the 30-day statutory deadline.",
      dutyMl: "30 ദിവസത്തിനുള്ളിൽ വിവരാവകാശ മറുപടി ലഭിച്ചില്ലെങ്കിൽ അപ്പീൽ സമർപ്പിക്കേണ്ട പരമോന്നത അതോറിറ്റി.",
      portalLabel: "Kerala Info Commission",
      portalUrl: "https://rti.sic.kerala.gov.in/",
    },
  ];
}

interface AccountabilityTreeProps {
  entity: SelectedEntity;
  dlp: PwdDlpDetails | null;
  summary: StateSummary | null;
  lang: Language;
}

export function AccountabilityTree({ entity, dlp, summary, lang }: AccountabilityTreeProps) {
  const [expandedAll, setExpandedAll] = useState(false);
  const isMl = lang === "ml";
  const nodes = resolveAccountabilityChain(entity, dlp, summary);
  const visibleNodes = expandedAll ? nodes : nodes.slice(0, 2);
  const hiddenCount = Math.max(0, nodes.length - visibleNodes.length);

  const entityLabel =
    entity.kind === "ward"
      ? `Ward ${entity.wardNo} ${entity.wardName} (${entity.lsgiName})`
      : entity.kind === "pwd-road"
        ? entity.roadName
        : entity.kind === "aircraft"
          ? `Flight ${entity.callsign}`
          : entity.kind === "ai-camera" || entity.kind === "landslide"
            ? entity.location
            : entity.name;

  const updateUrl = `${REPO_URL}/issues/new?template=officer-change.yml&office_entity=${encodeURIComponent(entityLabel)}`;

  return (
    <section className="px-4 py-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
          <GitBranch className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          {isMl ? "ചുമതലയുള്ള പൊതുസേവക ശ്രേണി" : "Who Is Responsible (Accountability Chain)"}
        </span>
        <a
          href={updateUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
        >
          {isMl ? "മാറ്റം രേഖപ്പെടുത്തുക" : "Report transfer"}
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>

      {/* Architectural Visual Hierarchy Ladder — flat hairline connector rail */}
      <ol className="relative m-0 list-none space-y-0 p-0 pl-4 before:absolute before:bottom-3 before:left-[5px] before:top-2 before:w-[1.5px] before:bg-[var(--border-strong)]">
        {visibleNodes.map((node, idx) => (
          <li key={`${node.tier}-${idx}`} className="relative pb-3 last:pb-0.5">
            {/* Level Node Marker Dot */}
            <span
              aria-hidden="true"
              className="absolute -left-4 top-1.5 h-[11px] w-[11px] rounded-full border-2 border-[var(--bg-surface)]"
              style={{
                backgroundColor:
                  idx === 0 ? "var(--accent-primary)" : idx === 1 ? "var(--accent-earth-vivid)" : "var(--ink-muted)",
              }}
            />
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  {isMl ? node.tierMl : node.tier}
                </span>
                <a
                  href={node.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                >
                  <span>{node.portalLabel}</span>
                  <ArrowUpRight className="h-2.5 w-2.5" />
                </a>
              </div>
              <div className="text-[12.5px] font-semibold leading-snug text-[var(--ink-primary)]">
                {isMl ? node.roleMl : node.role}
              </div>
              {node.incumbent && (
                <div className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--accent-primary)]">
                  <UserCheck className="h-3 w-3 shrink-0" />
                  <span>{node.incumbent}</span>
                </div>
              )}
              {node.incumbentNote && (
                <div className="text-[10.5px] text-[var(--ink-muted)]">{node.incumbentNote}</div>
              )}
              <p className="m-0 text-[11.5px] leading-snug text-[var(--ink-secondary)]">
                {isMl ? node.dutyMl : node.duty}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpandedAll(true)}
          className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[11.5px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
        >
          <ChevronDown className="h-3.5 w-3.5" />
          {isMl
            ? `ജില്ലാ & സംസ്ഥാന മേൽനോട്ടം കൂടി കാണുക (+${hiddenCount})`
            : `Show District & State escalation chain (+${hiddenCount})`}
        </button>
      )}
    </section>
  );
}
