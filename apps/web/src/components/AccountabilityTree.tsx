import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  GitBranch,
  Mail,
  Phone,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { formatDistrictMl, scrubPiiText } from "../lib/formatters";
import type { Language, PwdDlpDetails, SelectedEntity, StateSummary } from "../lib/types";

export interface HierarchyNode {
  tier: string;
  tierMl: string;
  role: string;
  roleMl: string;
  incumbent: string | null;
  incumbentMl?: string | null;
  incumbentNote?: string;
  incumbentNoteMl?: string;
  duty: string;
  dutyMl: string;
  /** Strictly institutional public office email (*.gov.in / *.nic.in) — never private emails */
  officeEmail?: string;
  /** Strictly official public control room / helpline — never personal mobile numbers */
  helpline?: string;
  /** Optional direct official roster URL for Ward / Panchayat elected members */
  rosterUrl?: string;
  rosterLabel?: string;
  rosterLabelMl?: string;
  portalLabel: string;
  portalLabelMl?: string;
  portalUrl: string;
}

const REPO_URL = "https://github.com/TinkeringDao/Ashareeri";

const DISTRICT_COLLECTORATE_EMAIL: Record<string, string> = {
  Thiruvananthapuram: "dctvm.ker@nic.in",
  Kollam: "dcklm.ker@nic.in",
  Pathanamthitta: "dcpta.ker@nic.in",
  Alappuzha: "dcalp.ker@nic.in",
  Kottayam: "dcktm.ker@nic.in",
  Idukki: "dcidk.ker@nic.in",
  Ernakulam: "dcekm.ker@nic.in",
  Thrissur: "dctsr.ker@nic.in",
  Palakkad: "dcpkd.ker@nic.in",
  Malappuram: "dcmlp.ker@nic.in",
  Kozhikode: "dckzd.ker@nic.in",
  Wayanad: "dcwyd.ker@nic.in",
  Kannur: "dcknr.ker@nic.in",
  Kasaragod: "dcksd.ker@nic.in",
};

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
 * Pure public-seam resolver translating any clicked Kerala entity into its ordered
 * bottom-to-top accountability chain:
 *   Index 0 = Frontline / Ward / Site Level (Tier 1)
 *   Index N-1 = Highest Oversight / State / Union Level (Tier 3–4)
 * Strictly DPDP Act 2023 compliant: verified institutional emails (*.gov.in/*.nic.in),
 * official helplines, and official elected-member directories only (zero personal mobiles).
 */
export function resolveAccountabilityChain(
  entity: SelectedEntity,
  dlp: PwdDlpDetails | null,
  summary: StateSummary | null,
): HierarchyNode[] {
  const district = entity.kind === "pwd-road" ? "" : entity.district;
  const dc = findDistrictCollector(summary, district);
  const dcDistMl = dc ? formatDistrictMl(dc.district) : "";
  const dcEmail = dc ? DISTRICT_COLLECTORATE_EMAIL[dc.district] : undefined;
  const dcNode: HierarchyNode = {
    tier: "Level 3 · District",
    tierMl: "തലം 3 · ജില്ല",
    role: dc ? `District Collector & Magistrate, ${dc.district}` : "District Collector & District Magistrate",
    roleMl: dc ? `${dcDistMl} ജില്ലാ കളക്ടർ` : "ജില്ലാ കളക്ടർ",
    incumbent: dc?.collector ? scrubPiiText(dc.collector) : null,
    incumbentNote: dc?.collector ? "Verified GAD posting (confirm transfers on portal)" : "Verify current IAS posting on official portal",
    incumbentNoteMl: dc?.collector ? "ഔദ്യോഗിക GAD നിയമനം (സ്ഥലംമാറ്റം പോർട്ടലിൽ പരിശോധിക്കുക)" : "നിലവിലെ ഐ.എ.എസ് നിയമനം ഔദ്യോഗിക പോർട്ടലിൽ പരിശോധിക്കുക",
    duty: "Heads district revenue, disaster management (DDMA), FRA District Committee & inter-departmental coordination.",
    dutyMl: "ജില്ലാ റവന്യൂ, ദുരന്തനിവാരണം (DDMA), ഭൂമി ഏറ്റെടുക്കൽ, വകുപ്പ് ഏകോപനം എന്നിവയുടെ തലവൻ.",
    officeEmail: dcEmail,
    helpline: "1077 (District Control Room)",
    portalLabel: dc ? `${dc.district} Collectorate (.nic.in)` : "Kerala GAD IAS Directory",
    portalLabelMl: dc ? `${dcDistMl} കളക്ടറേറ്റ്` : "കേരള GAD ഡയറക്ടറി",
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
        : "Elected Ward / Panchayat Member & LSGD Asst. Engineer";

    return [
      {
        tier: "Level 1 · Ward / Panchayat Member",
        tierMl: "തലം 1 · വാർഡ് / പഞ്ചായത്ത് മെമ്പർ",
        role: wardTitle,
        roleMl: entity.kind === "ward" ? `വാർഡ് ${entity.wardNo} മെമ്പർ / കൗൺസിലർ & LSGD എൻജിനീയർ` : "വാർഡ് / പഞ്ചായത്ത് മെമ്പർ & LSGD എൻജിനീയർ",
        incumbent: null,
        incumbentNote: "Official elected member roster on Local Body / LSGD Kerala directory",
        incumbentNoteMl: "തിരഞ്ഞെടുക്കപ്പെട്ട വാർഡ് / പഞ്ചായത്ത് മെമ്പറുടെ ഔദ്യോഗിക വിവരം LSGD / SEC ഡയറക്ടറിയിൽ ലഭ്യം",
        duty: "Proposes ward road repairs, drains, Nilaavu LED streetlights & Haritha Karma Sena waste collection in Grama/Ward Sabha.",
        dutyMl: "വാർഡിലെ റോഡ്, ഓട, തെരുവുവിളക്ക്, മാലിന്യ സംസ്കരണ പ്രവൃത്തികൾ നിർദേശിക്കുകയും മേൽനോട്ടം വഹിക്കുകയും ചെയ്യുന്നു.",
        helpline: "155300 (Kerala Citizen Call Centre) · 0471-2525444 (Akshaya)",
        rosterUrl: corp?.portal ?? "https://lsgkerala.gov.in/",
        rosterLabel: corp ? `${corp.name} Ward Councillors Directory` : "LSGD Panchayat / Ward Members Directory",
        rosterLabelMl: corp ? `${formatDistrictMl(corp.name)} കൗൺസിലർ പട്ടിക` : "LSGD വാർഡ് / പഞ്ചായത്ത് മെമ്പർ ഡയറക്ടറി",
        portalLabel: "K-SMART Citizen Services",
        portalLabelMl: "കെ-സ്മാർട്ട് സേവനങ്ങൾ",
        portalUrl: "https://ksmart.lsgkerala.gov.in/",
      },
      {
        tier: "Level 2 · Local Body (Panchayat / Corp)",
        tierMl: "തലം 2 · തദ്ദേശ സ്ഥാപനം",
        role: isCorp ? `Mayor & Corporation Secretary (SPIO), ${corp?.name ?? bodyName}` : `Panchayat President / Chairperson & Secretary (SPIO), ${bodyName}`,
        roleMl: isCorp
          ? `${corp ? formatDistrictMl(corp.name) : ""} മേയർ & കോർപറേഷൻ സെക്രട്ടറി (SPIO)`.trim()
          : "പഞ്ചായത്ത് പ്രസിഡന്റ് / ചെയർപേഴ്സൺ & സെക്രട്ടറി (SPIO)",
        incumbent: corp?.mayor ? `Mayor: ${scrubPiiText(corp.mayor)}` : null,
        incumbentMl: corp?.mayor ? `മേയർ: ${scrubPiiText(corp.mayor)}` : null,
        incumbentNote: corp ? `Verified ${corp.as_of} Mayor · Secretary is statutory SPIO for RTI` : "Secretary is the statutory SPIO & disbursing officer for Sulekha funds",
        incumbentNoteMl: corp
          ? `ഔദ്യോഗിക ${corp.as_of} മേയർ · വിവരാവകാശ (RTI) ചുമതല സെക്രട്ടറിക്കാണ്`
          : "സുലേഖ ഫണ്ട് വിതരണവും വിവരാവകാശ (RTI) മറുപടിയും സെക്രട്ടറിയുടെ ചുമതലയാണ്",
        duty: "Sanctions annual Sulekha plan funds, approves contractor bills, issues building permits & answers K-SMART RTIs.",
        dutyMl: "സുലേഖ ഫണ്ട് അനുവദിക്കലും, കരാർ ബിൽ പാസാക്കലും, കെ-സ്മാർട്ട് വിവരാവകാശ മറുപടിയും നൽകുന്ന അധികാരി.",
        helpline: "155300 (LSGD / K-SMART Helpdesk)",
        rosterUrl: "https://plan.lsgkerala.gov.in/formulation/Public.aspx",
        rosterLabel: "Sulekha Local Body Works & Contacts",
        rosterLabelMl: "സുലേഖ തദ്ദേശ പ്രവൃത്തികളും ഓഫീസും",
        portalLabel: corp ? `${corp.name} Official Portal` : "LSGD Kerala Portal",
        portalLabelMl: corp ? `${formatDistrictMl(corp.name)} പോർട്ടൽ` : "LSGD കേരള പോർട്ടൽ",
        portalUrl: corp?.portal ?? "https://lsgkerala.gov.in/",
      },
      dcNode,
      {
        tier: "Level 4 · State & LSGI Ombudsman",
        tierMl: "തലം 4 · സംസ്ഥാനം & ഓംബുഡ്സ്മാൻ",
        role: "Principal Secretary (LSGD) & Ombudsman for Local Self Governments",
        roleMl: "തദ്ദേശ സ്വയംഭരണ പ്രിൻസിപ്പൽ സെക്രട്ടറി & LSGI ഓംബുഡ്സ്മാൻ",
        incumbent: null,
        incumbentNote: "Statutory appellate oversight for maladministration or audit objections",
        incumbentNoteMl: "ഭരണവീഴ്ചയ്ക്കും ഓഡിറ്റ് തടസ്സങ്ങൾക്കുമുള്ള നിയമപരമായ അപ്പീൽ അതോറിറ്റി",
        duty: "Oversees ₹17,741 Cr LSGD devolution grants, KSAD Local Fund Audit & statutory citizen complaints against local bodies.",
        dutyMl: "തദ്ദേശ ഫണ്ട് വിഹിതവും ലോക്കൽ ഫണ്ട് ഓഡിറ്റും തദ്ദേശ സ്ഥാപനങ്ങൾക്കെതിരായ നിയമപരമായ പരാതികളും പരിശോധിക്കുന്നു.",
        helpline: "1076 (CMO Public Grievance)",
        portalLabel: "Ombudsman for LSGIs",
        portalLabelMl: "തദ്ദേശ ഓംബുഡ്സ്മാൻ",
        portalUrl: "https://ombudsman.lsgkerala.gov.in/",
      },
    ];
  }

  if (entity.kind === "forest") {
    const distMl = formatDistrictMl(entity.district);
    return [
      {
        tier: "Level 1 · Forest Range & RRT",
        tierMl: "തലം 1 · ഫോറസ്റ്റ് റേഞ്ച് & RRT",
        role: `Range Forest Officer (RFO) & Rapid Response Team, ${entity.district}`,
        roleMl: `റേഞ്ച് ഫോറസ്റ്റ് ഓഫീസർ (RFO) & RRT — ${distMl}`,
        incumbent: scrubPiiText(entity.authority),
        incumbentNote: "Frontline forest protection, wildlife rescue, solar fencing & Indigenous hamlet liaison",
        incumbentNoteMl: "വനസംരക്ഷണം, വന്യജീവി പ്രതിരോധം, സോളാർ വേലി, ഗോത്ര ഊര് ഏകോപനം",
        duty: "Handles immediate wildlife conflict response, boundary patrol, encroachment reporting & ex-gratia spot verification.",
        dutyMl: "വന്യജീവി സംഘർഷ അടിയന്തര ഇടപെടൽ, അതിർത്തി സംരക്ഷണം, നഷ്ടപരിഹാര പരിശോധന എന്നിവയുടെ നേരിട്ടുള്ള ചുമതല.",
        helpline: "1800-425-4733 (24x7 Kerala Forest & Wildlife Helpline)",
        portalLabel: "Kerala Forest Portal",
        portalLabelMl: "കേരള വനം വകുപ്പ് പോർട്ടൽ",
        portalUrl: "https://forest.kerala.gov.in/",
      },
      {
        tier: "Level 2 · Forest Division & Tribal Dev.",
        tierMl: "തലം 2 · DFO & ഗോത്ര വികസന ഓഫീസർ",
        role: `Divisional Forest Officer (DFO / Wildlife Warden) & ITDP Tribal Development Officer`,
        roleMl: "ഡിവിഷണൽ ഫോറസ്റ്റ് ഓഫീസർ (DFO) & ITDP ട്രൈബൽ ഡെവലപ്മെന്റ് ഓഫീസർ",
        incumbent: null,
        incumbentNote: "Statutory SPIO for forest division works, EFL notices & tribal welfare funds",
        incumbentNoteMl: "വനമേഖല പ്രവൃത്തികൾ, EFL നോട്ടീസ്, ഗോത്ര ക്ഷേമ ഫണ്ടുകൾ എന്നിവയുടെ SPIO",
        duty: "Approves hanging solar fences/trenches, processes wildlife compensation, executes eviction orders & tribal development works.",
        dutyMl: "സോളാർ വേലി/കിടങ്ങ് നിർമാണം, നഷ്ടപരിഹാര വിതരണം, കയ്യേറ്റ ഒഴിപ്പിക്കൽ, ഗോത്ര ക്ഷേമ പദ്ധതികൾ നടപ്പാക്കുന്നു.",
        helpline: "1800-425-4733 (Forest) · 1077 (DDMA)",
        portalLabel: "Tribal Dev. Dept Portal",
        portalLabelMl: "ഗോത്ര വികസന വകുപ്പ്",
        portalUrl: "https://stdd.kerala.gov.in/",
      },
      dcNode,
      {
        tier: "Level 4 · State Forest Head (HoFF)",
        tierMl: "തലം 4 · ചീഫ് ഫോറസ്റ്റ് കൺസർവേറ്റർ (PCCF)",
        role: "Principal Chief Conservator of Forests (HoFF) & Chief Wildlife Warden, Kerala",
        roleMl: "പ്രിൻസിപ്പൽ ചീഫ് കൺസർവേറ്റർ ഓഫ് ഫോറസ്റ്റ്സ് (HoFF) & ചീഫ് വൈൽഡ്‌ലൈഫ് വാർഡൻ",
        incumbent: "Forest Headquarters — Vazhuthacaud, Thiruvananthapuram",
        incumbentMl: "വനം ആസ്ഥാനം — വഴുതക്കാട്, തിരുവനന്തപുരം",
        duty: "Statewide command for 11,521 km² forest land, Wildlife Protection Act orders, ESZ notifications & KSDMA conflict disaster response.",
        dutyMl: "11,521 ച.കി.മീ വനഭൂമി, വന്യജീവി സംരക്ഷണ ഉത്തരവുകൾ, ESZ വിജ്ഞാപനം, ദുരന്തനിവാരണ ഏകോപനം എന്നിവ നിയന്ത്രിക്കുന്നു.",
        officeEmail: "pccf.for@kerala.gov.in",
        helpline: "1800-425-4733 (Toll-Free 24x7)",
        portalLabel: "Kerala Forest HQ",
        portalLabelMl: "വനം ആസ്ഥാനം പോർട്ടൽ",
        portalUrl: "https://forest.kerala.gov.in/",
      },
    ];
  }

  if (entity.kind === "pwd-road") {
    return [
      {
        tier: "Level 1 · Road Section & DLP",
        tierMl: "തലം 1 · PWD സെക്ഷൻ & കരാറുകാരൻ",
        role: "PWD Assistant Engineer (Section Office) & DLP Contractor",
        roleMl: "PWD അസിസ്റ്റന്റ് എൻജിനീയർ & DLP കരാറുകാരൻ",
        incumbent: dlp?.contractor
          ? scrubPiiText(`${dlp.contractor}${dlp.sectionOffice ? ` · ${dlp.sectionOffice}` : ""}`)
          : dlp?.sectionOffice
            ? scrubPiiText(dlp.sectionOffice)
            : null,
        incumbentNote: dlp?.dlpEndDate ? `Active warranty through ${dlp.dlpEndDate}` : "Live lookup from Kerala PWD iROADS register",
        incumbentNoteMl: dlp?.dlpEndDate ? `${dlp.dlpEndDate} വരെ സൗജന്യ അറ്റകുറ്റപ്പണി വാറന്റി` : "കേരള PWD iROADS രജിസ്റ്ററിൽ നിന്നുള്ള തത്സമയ വിവരം",
        duty: "Directly inspects road surface, enforces free pothole repair during DLP warranty & logs PWD4U tickets.",
        dutyMl: "റോഡ് പരിശോധനയും DLP കാലയളവിൽ സൗജന്യ കുഴി അടയ്ക്കലും ഉറപ്പാക്കുന്ന നേരിട്ടുള്ള ചുമതല.",
        officeEmail: dlp?.officeEmail && /(?:gov|nic)\.in$/i.test(dlp.officeEmail) ? dlp.officeEmail : undefined,
        helpline: "1800-425-7771 (PWD Toll-Free / PWD4U)",
        portalLabel: "Kerala PWD RMMS Citizen",
        portalLabelMl: "കേരള PWD RMMS പോർട്ടൽ",
        portalUrl: "https://pwdrmms.kerala.gov.in/citizen/",
      },
      {
        tier: "Level 2 · Sub-Division & Division",
        tierMl: "തലം 2 · സബ്-ഡിവിഷൻ & ഡിവിഷൻ",
        role: "Assistant Executive Engineer (AEE) & Executive Engineer (EE, SPIO)",
        roleMl: "അസിസ്റ്റന്റ് എക്സിക്യൂട്ടീവ് എൻജിനീയർ & എക്സിക്യൂട്ടീവ് എൻജിനീയർ (SPIO)",
        incumbent: [dlp?.subDivision, dlp?.division].filter(Boolean).length
          ? scrubPiiText([dlp?.subDivision, dlp?.division].filter(Boolean).join(" / "))
          : null,
        incumbentNote: "Approves PRICE 3.0 measurements, running bills & contractor blacklisting",
        incumbentNoteMl: "PRICE 3.0 അളവുകൾ, ബിൽ അനുമതി, കരാറുകാരുടെ നടപടികൾ എന്നിവ കൈകാര്യം ചെയ്യുന്നു",
        duty: "Supervises division road works, verifies bitumen quality tests & responds to State RTI Sec. 6(1) requests.",
        dutyMl: "ഡിവിഷൻ തല റോഡ് ഗുണനിലവാര പരിശോധനയും ബിൽ അനുമതിയും വിവരാവകാശ മറുപടിയും നൽകുന്നു.",
        portalLabel: "PRICE 3.0 PWD Dashboard",
        portalLabelMl: "PRICE 3.0 ഡാഷ്‌ബോർഡ്",
        portalUrl: "https://price.kerala.gov.in/price3_pmu/inner_dashboard.htm",
      },
      {
        tier: "Level 3 · State PWD Chief",
        tierMl: "തലം 3 · സംസ്ഥാന ചീഫ് എൻജിനീയർ",
        role: "Chief Engineer (PWD Roads) & Secretary, Public Works Department",
        roleMl: "ചീഫ് എൻജിനീയർ (PWD റോഡ്സ്) & പൊതുമരാമത്ത് സെക്രട്ടറി",
        incumbent: null,
        incumbentNote: "State headquarters — Museum, Thiruvananthapuram",
        incumbentNoteMl: "സംസ്ഥാന ആസ്ഥാനം — മ്യൂസിയം, തിരുവനന്തപുരം",
        duty: "Controls statewide ₹7,527 Cr transport/roads budget, statewide maintenance policy & vigilance escalation.",
        dutyMl: "സംസ്ഥാനതല റോഡ് ബജറ്റും അറ്റകുറ്റപ്പണി നയവും വിജിലൻസ് പരിശോധനയും നിയന്ത്രിക്കുന്നു.",
        helpline: "1076 (CMO Grievance)",
        portalLabel: "Kerala PWD Portal",
        portalLabelMl: "കേരള PWD പോർട്ടൽ",
        portalUrl: "https://pwd.kerala.gov.in/",
      },
    ];
  }

  if (entity.kind === "kiifb-project" || entity.kind === "kiifb-corridor") {
    const spv = entity.kind === "kiifb-project" ? entity.spv || entity.department : entity.contractor || "KRFB / PWD SPV";
    return [
      {
        tier: "Level 1 · Executing SPV",
        tierMl: "തലം 1 · നിർവഹണ ഏജൻസി (SPV)",
        role: "Project Director / Executive Engineer (SPV)",
        roleMl: "പ്രോജക്ട് ഡയറക്ടർ / എക്സിക്യൂട്ടീവ് എൻജിനീയർ (SPV)",
        incumbent: spv ? scrubPiiText(spv) : null,
        incumbentNote: "Agency responsible for tendering, land handover & physical construction",
        incumbentNoteMl: "ടെൻഡർ, ഭൂമി കൈമാറ്റം, നേരിട്ടുള്ള നിർമാണം എന്നിവയുടെ ചുമതലയുള്ള ഏജൻസി",
        duty: "Tenders work, supervises contractor milestones, certifies physical progress & fixes site delays.",
        dutyMl: "ടെൻഡർ, കരാർ മേൽനോട്ടം, നിർമാണ പുരോഗതി പരിശോധന എന്നിവയുടെ നേരിട്ടുള്ള ചുമതല.",
        portalLabel: "KIIFB GIS Tracker",
        portalLabelMl: "കിഫ്ബി GIS ട്രാക്കർ",
        portalUrl: "https://gis.kiifb.org/",
      },
      {
        tier: "Level 2 · Funding & Inspection",
        tierMl: "തലം 2 · കിഫ്ബി (KIIFB) & പരിശോധന",
        role: "Chief Executive Officer (CEO) & Technical Inspection Wing (TIW), KIIFB",
        roleMl: "കിഫ്ബി സി.ഇ.ഒ & സാങ്കേതിക പരിശോധനാ വിഭാഗം",
        incumbent: "Kerala Infrastructure Investment Fund Board (KIIFB)",
        incumbentMl: "കേരള ഇൻഫ്രാസ്ട്രക്ചർ ഇൻവെസ്റ്റ്മെന്റ് ഫണ്ട് ബോർഡ് (കിഫ്ബി)",
        incumbentNote: "Statutory body chaired by Chief Minister & Finance Minister (Vice-Chair)",
        incumbentNoteMl: "മുഖ്യമന്ത്രി ചെയർമാനും ധനമന്ത്രി വൈസ് ചെയർമാനുമായ നിയമപരമായ ബോർഡ്",
        duty: "Appraises DPRs, releases milestone payments directly to contractors & audits construction quality.",
        dutyMl: "ഡി.പി.ആർ പരിശോധന, ഘട്ടം ഘട്ടമായുള്ള ഫണ്ട് വിതരണം, ഗുണനിലവാര ഓഡിറ്റ് എന്നിവ നടത്തുന്നു.",
        portalLabel: "KIIFB Official Portal",
        portalLabelMl: "കിഫ്ബി ഔദ്യോഗിക പോർട്ടൽ",
        portalUrl: "https://kiifb.org/",
      },
      dcNode,
    ];
  }

  if (entity.kind === "dam" && entity.isMullaperiyar) {
    return [
      {
        tier: "Level 1 · Inter-State Operation",
        tierMl: "തലം 1 · അണക്കെട്ട് നടത്തിപ്പ്",
        role: "Executive Engineer (Periyar Dam Special Division, TN WRD) & Kerala Liaison",
        roleMl: "എക്സിക്യൂട്ടീവ് എൻജിനീയർ (പെരിയാർ ഡാം ഡിവിഷൻ) & കേരള നിരീക്ഷണ സംഘം",
        incumbent: "TN Water Resources Dept. & Kerala Irrigation Dept. Joint Monitoring",
        incumbentMl: "തമിഴ്‌നാട് ജലവിഭവ വകുപ്പും കേരള ജലസേചന വകുപ്പും സംയുക്ത നിരീക്ഷണം",
        duty: "Records hourly water levels (SC cap 142 ft), maintains instrumentation & executes CWC rule-curve gate openings.",
        dutyMl: "മണിക്കൂർ തോറുമുള്ള ജലനിരപ്പ് രേഖപ്പെടുത്തലും സി.ഡബ്ല്യു.സി റൂൾ കർവ് നടപ്പാക്കലും.",
        helpline: "1070 (KSDMA State) · 1077 (Idukki Control Room)",
        portalLabel: "KSDMA Live Dam Bulletin",
        portalLabelMl: "KSDMA അണക്കെട്ട് ബുള്ളറ്റിൻ",
        portalUrl: "https://sdma.kerala.gov.in/dam-water-level/",
      },
      {
        tier: "Level 2 · Statutory Safety Authority",
        tierMl: "തലം 2 · ദേശീയ അണക്കെട്ട് സുരക്ഷാ അതോറിറ്റി",
        role: "National Dam Safety Authority (NDSA) & Supervisory Committee",
        roleMl: "നാഷണൽ ഡാം സേഫ്റ്റി അതോറിറ്റി (NDSA) & മേൽനോട്ട സമിതി",
        incumbent: "Statutory Committee under Dam Safety Act, 2021 (MoJS / CWC)",
        incumbentMl: "ഡാം സുരക്ഷാ നിയമം 2021 പ്രകാരമുള്ള കേന്ദ്ര മേൽനോട്ട സമിതി",
        duty: "Enforces Supreme Court orders (2014 & 2022), approves safety inspections & resolves TN–KL inter-state disputes.",
        dutyMl: "2021-ലെ ഡാം സുരക്ഷാ നിയമവും സുപ്രീം കോടതി ഉത്തരവുകളും നടപ്പാക്കുന്ന കേന്ദ്ര സമിതി.",
        portalLabel: "Ministry of Jal Shakti",
        portalLabelMl: "കേന്ദ്ര ജലശക്തി മന്ത്രാലയം",
        portalUrl: "https://jalshakti-dowr.gov.in/",
      },
      dcNode,
    ];
  }

  if (entity.kind === "maritime") {
    if (entity.subKind === "lighthouse") {
      return [
        {
          tier: "Level 1 · Lighthouse Station",
          tierMl: "തലം 1 · ലൈറ്റ്ഹൗസ് സ്റ്റേഷൻ",
          role: `Head Lightkeeper / Station Officer, ${entity.name}`,
          roleMl: `ലൈറ്റ്ഹൗസ് സ്റ്റേഷൻ ഓഫീസർ — ${entity.nameMl || entity.name}`,
          incumbent: scrubPiiText(entity.authority),
          duty: "Maintains coastal optical/DGPS navigation beacons, fog/radar aids & mariner safety advisories.",
          dutyMl: "തീരദേശ ലൈറ്റ്ഹൗസ് പ്രകാശ സംവിധാനം, നാവിക സുരക്ഷാ സിഗ്നലുകൾ എന്നിവ പരിപാലിക്കുന്നു.",
          portalLabel: "DGLL Official Portal",
          portalLabelMl: "DGLL ഔദ്യോഗിക പോർട്ടൽ",
          portalUrl: entity.sourceUrl || "https://www.dgll.nic.in/",
        },
        {
          tier: "Level 2 · Regional Directorate (Kochi)",
          tierMl: "തലം 2 · DGLL കൊച്ചി റീജിയണൽ ഡയറക്ടറേറ്റ്",
          role: "Director (Lighthouses & Lightships), Cochin Directorate (DGLL)",
          roleMl: "ഡയറക്ടർ (DGLL കൊച്ചി ഡയറക്ടറേറ്റ്)",
          incumbent: "Ministry of Ports, Shipping & Waterways (GoI)",
          incumbentMl: "കേന്ദ്ര തുറമുഖ-കപ്പൽ ഗതാഗത മന്ത്രാലയം",
          duty: "Supervises all 13 Kerala & Lakshadweep coastal lighthouses, vessel traffic services & Central RTI disclosures.",
          dutyMl: "കേരള-ലക്ഷദ്വീപ് തീരത്തെ 13 ലൈറ്റ്ഹൗസുകളുടെ ഭരണവും കേന്ദ്ര വിവരാവകാശ മറുപടികളും കൈകാര്യം ചെയ്യുന്നു.",
          portalLabel: "Central RTI Online",
          portalLabelMl: "കേന്ദ്ര RTI പോർട്ടൽ",
          portalUrl: "https://rtionline.gov.in/",
        },
        dcNode,
      ];
    }
    return [
      {
        tier: "Level 1 · Terminal / Port Office",
        tierMl: "തലം 1 · തുറമുഖം / ബോട്ട് ജെട്ടി ഓഫീസ്",
        role: "Port Conservator / Terminal Operations Officer",
        roleMl: "പോർട്ട് കൺസർവേറ്റർ / ടെർമിനൽ ഓഫീസർ",
        incumbent: scrubPiiText(entity.authority),
        duty: "Manages daily vessel berthing, ferry safety, lifejackets, jetty upkeep & harbour traffic notices.",
        dutyMl: "ബോട്ട്/കപ്പൽ സുരക്ഷ, ജെട്ടി പരിപാലനം, ദൈനംദിന സർവീസ് നിയന്ത്രണം.",
        portalLabel: "Official Port / Transit Portal",
        portalLabelMl: "തുറമുഖ / ജലഗതാഗത പോർട്ടൽ",
        portalUrl: entity.sourceUrl,
      },
      {
        tier: "Level 2 · Maritime / Transport Authority",
        tierMl: "തലം 2 · മാരിടൈം ബോർഡ് / ജലഗതാഗത വകുപ്പ്",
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
              : "കേരള മാരിടൈം ബോർഡ് / കൊച്ചിൻ പോർട്ട് അതോറിറ്റി",
        incumbent: null,
        incumbentNote: "Oversees public maritime tariffs, vessel safety audits & coastal navigation",
        incumbentNoteMl: "ബോട്ട്/കപ്പൽ സുരക്ഷാ ഓഡിറ്റുകളും തുറമുഖ വികസനവും നിയന്ത്രിക്കുന്നു",
        duty: "Oversees public maritime infrastructure, coastal safety alerts (INCOIS / Coast Guard) & ferry procurement.",
        dutyMl: "തുറമുഖ വികസനം, ഡ്രഡ്ജിംഗ് കരാറുകൾ, തീരദേശ സുരക്ഷാ ഏകോപനം എന്നിവ നിർവഹിക്കുന്നു.",
        portalLabel: "Kerala Maritime Board",
        portalLabelMl: "കേരള മാരിടൈം ബോർഡ്",
        portalUrl: "https://keralamaritimeboard.org/",
      },
      dcNode,
    ];
  }

  if (entity.kind === "train") {
    return [
      {
        tier: "Level 1 · Division Operations (RailMadad 139)",
        tierMl: "തലം 1 · റെയിൽവേ ഡിവിഷൻ (റെയിൽമദദ് 139)",
        role: "Divisional Railway Manager (Thiruvananthapuram / Palakkad Division)",
        roleMl: "ഡിവിഷണൽ റെയിൽവേ മാനേജർ (തിരുവനന്തപുരം / പാലക്കാട്)",
        incumbent: "Southern Railway · Indian Railways",
        incumbentMl: "സതേൺ റെയിൽവേ · ഇന്ത്യൻ റെയിൽവേ",
        incumbentNote: "Operates Kerala broad-gauge passenger rail services & station passenger amenities",
        incumbentNoteMl: "കേരളത്തിലെ റെയിൽവേ സർവീസുകളും സ്റ്റേഷൻ സൗകര്യങ്ങളും നിയന്ത്രിക്കുന്നു",
        duty: "Handles train punctuality, coach cleanliness, medical/security emergencies (Helpline 139), and official NTES live running status.",
        dutyMl: "ട്രെയിൻ സമയനിഷ്ഠ, കോച്ച് ശുചിത്വം, സുരക്ഷ/മെഡിക്കൽ സഹായം (ഹെൽപ്‌ലൈൻ 139), ഔദ്യോഗിക NTES ലൈവ് സ്റ്റാറ്റസ് എന്നിവ നിർവഹിക്കുന്നു.",
        helpline: "139",
        portalLabel: "RailMadad 139",
        portalLabelMl: "റെയിൽമദദ് 139",
        portalUrl: "https://railmadad.indianrailways.gov.in/",
      },
    ];
  }

  if (entity.kind === "maritime-activity") {
    return [
      {
        tier: "Level 1 · Maritime Search, Rescue & EEZ Patrol",
        tierMl: "തലം 1 · ഇന്ത്യൻ കോസ്റ്റ് ഗാർഡ് (MRCC കൊച്ചി)",
        role: "Indian Coast Guard — Maritime Rescue Coordination Centre (Kochi)",
        roleMl: "ഇന്ത്യൻ കോസ്റ്റ് ഗാർഡ് — MRCC കൊച്ചി",
        incumbent: "Ministry of Defence · GoI",
        incumbentMl: "പ്രതിരോധ മന്ത്രാലയം · കേന്ദ്ര സർക്കാർ",
        incumbentNote: "Monitors India's Exclusive Economic Zone (EEZ), dark vessels & offshore emergencies",
        incumbentNoteMl: "ഇന്ത്യയുടെ EEZ കടൽമേഖല, AIS ഇല്ലാത്ത കപ്പലുകൾ, കടൽ സുരക്ഷ എന്നിവ നിരീക്ഷിക്കുന്നു",
        duty: "24x7 Maritime distress, suspicious offshore vessel reporting & coastal security coordination (Toll-free 1554).",
        dutyMl: "24x7 കടൽ രക്ഷാപ്രവർത്തനം, സംശയാസ്പദ കപ്പലുകളുടെ വിവരശേഖരണം, തീരദേശ സുരക്ഷ (ടോൾ-ഫ്രീ 1554).",
        helpline: "1554",
        portalLabel: "Indian Coast Guard",
        portalLabelMl: "ഇന്ത്യൻ കോസ്റ്റ് ഗാർഡ്",
        portalUrl: "https://indiancoastguard.gov.in/",
      },
      {
        tier: "Level 2 · State Coastal Policing & Fisheries",
        tierMl: "തലം 2 · കേരള കോസ്റ്റൽ പോലീസ് & ഫിഷറീസ്",
        role: "ADGP Coastal Security / Director of Fisheries, Kerala",
        roleMl: "കോസ്റ്റൽ പോലീസ് / ഫിഷറീസ് ഡയറക്ടറേറ്റ്, കേരളം",
        incumbent: "Government of Kerala",
        incumbentMl: "കേരള സർക്കാർ",
        incumbentNote: "Coordinates territorial waters (12 NM) policing, fishing permits & harbour vigilance",
        incumbentNoteMl: "12 നോട്ടിക്കൽ മൈൽ തീരക്കടൽ സുരക്ഷയും മത്സ്യബന്ധന നിയന്ത്രണവും ഏകോപിപ്പിക്കുന്നു",
        duty: "Enforces Kerala Marine Fishing Regulation Act (KMFR) & coastal police station patrols (Emergency 112 / 1093).",
        dutyMl: "കേരള മറൈൻ ഫിഷിംഗ് നിയമം നടപ്പാക്കലും തീരദേശ പോലീസ് പട്രോളിംഗും (ഹെൽപ്‌ലൈൻ 112 / 1093).",
        helpline: "1093",
        portalLabel: "Kerala Fisheries",
        portalLabelMl: "കേരള ഫിഷറീസ്",
        portalUrl: "https://fisheries.kerala.gov.in/",
      },
    ];
  }

  if (entity.kind === "airport" || entity.kind === "aircraft") {
    return [
      {
        tier: "Level 1 · Airport / ATC Operations",
        tierMl: "തലം 1 · വിമാനത്താവള & ATC നിയന്ത്രണം",
        role: entity.kind === "airport" ? `Airport Director / MD, ${entity.name}` : "Air Traffic Control (ATC — Airports Authority of India)",
        roleMl: "എയർപോർട്ട് ഡയറക്ടർ / എയർ ട്രാഫിക് കൺട്രോൾ (AAI)",
        incumbent: entity.kind === "airport" ? scrubPiiText(entity.category) : "Airports Authority of India (Southern Region)",
        incumbentMl: entity.kind === "airport" ? (entity.nameMl || entity.name) : "എയർപോർട്ട്സ് അതോറിറ്റി ഓഫ് ഇന്ത്യ (AAI)",
        duty: "Manages airspace separation, runway safety, passenger facilities & airport noise/land coordination.",
        dutyMl: "വ്യോമഗതാഗത നിയന്ത്രണം, റൺവേ സുരക്ഷ, യാത്രക്കാരുടെ സൗകര്യങ്ങൾ എന്നിവ കൈകാര്യം ചെയ്യുന്നു.",
        portalLabel: "Airports Authority of India",
        portalLabelMl: "എയർപോർട്ട് അതോറിറ്റി പോർട്ടൽ",
        portalUrl: entity.kind === "airport" ? entity.sourceUrl : "https://www.aai.aero/",
      },
      {
        tier: "Level 2 · Aviation Safety Regulator",
        tierMl: "തലം 2 · വ്യോമയാന സുരക്ഷാ അതോറിറ്റി",
        role: "Directorate General of Civil Aviation (DGCA) & Ministry of Civil Aviation",
        roleMl: "ഡയറക്ടറേറ്റ് ജനറൽ ഓഫ് സിവിൽ ഏവിയേഷൻ (DGCA)",
        incumbent: "Government of India (Civil Aviation)",
        incumbentMl: "കേന്ദ്ര വ്യോമയാന മന്ത്രാലയം (DGCA / AirSewa)",
        duty: "Enforces civil aviation safety rules, airline passenger rights (AirSewa) & incident investigations.",
        dutyMl: "വ്യോമയാന സുരക്ഷാ മാനദണ്ഡങ്ങളും യാത്രക്കാരുടെ അവകാശങ്ങളും (AirSewa) നിയന്ത്രിക്കുന്നു.",
        portalLabel: "DGCA / AirSewa",
        portalLabelMl: "DGCA / എയർസേവ",
        portalUrl: "https://www.dgca.gov.in/",
      },
    ];
  }

  if (entity.kind === "nhai-highway") {
    return [
      {
        tier: "Level 1 · NHAI Project Unit (PIU)",
        tierMl: "തലം 1 · NHAI പ്രോജക്ട് ഡയറക്ടർ (PIU)",
        role: `Project Director (PIU — ${entity.routeCode})`,
        roleMl: `പ്രോജക്ട് ഡയറക്ടർ (NHAI PIU — ${entity.routeCode})`,
        incumbent: scrubPiiText(entity.authority),
        incumbentNote: "24x7 National Highway Emergency & Service Road Helpline: 1033",
        incumbentNoteMl: "24x7 ദേശീയപാത അടിയന്തര & സർവീസ് റോഡ് ഹെൽപ്‌ലൈൻ: 1033",
        duty: "Supervises 6-lane construction packages, service roads, drainage, underpasses & concessionaire safety.",
        dutyMl: "ആറുവരി പാത നിർമാണം, സർവീസ് റോഡ്, ഓടകൾ, അടിപ്പാത സുരക്ഷ എന്നിവയുടെ നേരിട്ടുള്ള ചുമതല.",
        helpline: "1033 (24x7 NHAI Toll-Free Helpline)",
        portalLabel: "NHAI Official Portal",
        portalLabelMl: "NHAI ഔദ്യോഗിക പോർട്ടൽ",
        portalUrl: "https://nhai.gov.in/",
      },
      {
        tier: "Level 2 · Regional Office Kerala",
        tierMl: "തലം 2 · NHAI റീജിയണൽ ഓഫീസ് കേരള",
        role: "Regional Officer (NHAI Kerala, Thiruvananthapuram) & Land Acquisition Special Deputy Collector",
        roleMl: "NHAI റീജിയണൽ ഓഫീസർ (തിരുവനന്തപുരം) & ഭൂമി ഏറ്റെടുക്കൽ ഡെപ്യൂട്ടി കളക്ടർ",
        incumbent: null,
        incumbentNote: "Coordinates NHAI packages with Kerala's 25% land acquisition share",
        incumbentNoteMl: "കേരളത്തിന്റെ 25% ഭൂമി ഏറ്റെടുക്കൽ വിഹിതവും NHAI പാക്കേജുകളും ഏകോപിപ്പിക്കുന്നു",
        duty: "Resolves package delays, toll fee notifications & land-acquisition compensation disputes.",
        dutyMl: "നിർമാണ കാലതാമസം, ടോൾ നിരക്ക്, ഭൂമി ഏറ്റെടുക്കൽ നഷ്ടപരിഹാരം എന്നിവ ഏകോപിപ്പിക്കുന്നു.",
        portalLabel: "MoRTH / Central RTI",
        portalLabelMl: "കേന്ദ്ര RTI പോർട്ടൽ",
        portalUrl: "https://rtionline.gov.in/",
      },
      {
        tier: "Level 3 · Union Ministry",
        tierMl: "തലം 3 · കേന്ദ്ര ഉപരിതല ഗതാഗത മന്ത്രാലയം",
        role: "Secretary, Ministry of Road Transport & Highways (MoRTH, Govt. of India)",
        roleMl: "സെക്രട്ടറി, കേന്ദ്ര റോഡ് ഗതാഗത & ദേശീയപാത മന്ത്രാലയം (MoRTH)",
        incumbent: "Government of India (Central RTI Sec. 6(1))",
        incumbentMl: "കേന്ദ്ര സർക്കാർ (MoRTH)",
        duty: "Approves Bharatmala / National Highway capital sanctions, DPR modifications & national highway safety audits.",
        dutyMl: "ദേശീയപാത ബജറ്റ്, ഡി.പി.ആർ ഭേദഗതികൾ, സുരക്ഷാ ഓഡിറ്റുകൾ എന്നിവ അംഗീകരിക്കുന്നു.",
        portalLabel: "MoRTH Portal",
        portalLabelMl: "MoRTH പോർട്ടൽ",
        portalUrl: "https://morth.nic.in/",
      },
    ];
  }

  if (entity.kind === "ksrtc") {
    return [
      {
        tier: "Level 1 · Depot / Unit Officer",
        tierMl: "തലം 1 · KSRTC ഡിപ്പോ ഓഫീസർ (ATO)",
        role: `Assistant Transport Officer (ATO), ${entity.name}`,
        roleMl: `അസിസ്റ്റന്റ് ട്രാൻസ്പോർട്ട് ഓഫീസർ (ATO) — ${formatDistrictMl(entity.district)}`,
        incumbent: "KSRTC / KSRTC-SWIFT Unit Office",
        incumbentMl: "KSRTC / KSRTC-സ്വിഫ്റ്റ് യൂണിറ്റ് ഓഫീസ്",
        duty: "Controls daily trip schedules, bus dispatch, driver rosters, station upkeep & commuter grievances.",
        dutyMl: "പ്രതിദിന ബസ് ഷെഡ്യൂളുകൾ, സർവീസ് മുടക്കം, സ്റ്റാൻഡ് പരിപാലനം എന്നിവയുടെ നേരിട്ടുള്ള ചുമതല.",
        portalLabel: "KSRTC Swift Portal",
        portalLabelMl: "KSRTC സ്വിഫ്റ്റ് പോർട്ടൽ",
        portalUrl: "https://onlineksrtcswift.com/",
      },
      {
        tier: "Level 2 · KSRTC Headquarters",
        tierMl: "തലം 2 · KSRTC ചെയർമാൻ & എം.ഡി",
        role: "Chairman & Managing Director (CMD), KSRTC (Transport Bhavan, TVM)",
        roleMl: "ചെയർമാൻ & മാനേജിംഗ് ഡയറക്ടർ (CMD), KSRTC",
        incumbent: "Kerala State Road Transport Corporation",
        incumbentMl: "കേരള സ്റ്റേറ്റ് റോഡ് ട്രാൻസ്പോർട്ട് കോർപറേഷൻ",
        duty: "Manages statewide fleet procurement, subsidy utilization, Swift operations & depot modernization.",
        dutyMl: "ബസ് വാങ്ങൽ, സർക്കാർ ധനസഹായ വിനിയോഗം, സ്വിഫ്റ്റ് പ്രവർത്തനങ്ങൾ എന്നിവ നിയന്ത്രിക്കുന്നു.",
        portalLabel: "KSRTC Official",
        portalLabelMl: "KSRTC വെബ്സൈറ്റ്",
        portalUrl: "https://www.keralartc.com/",
      },
      dcNode,
    ];
  }

  if (entity.kind === "public-industry" && entity.subKind === "substation") {
    // KSEB grid assets follow the electricity-sector ladder, not the PSU factory / BPT chain.
    return [
      {
        tier: "Level 1 · KSEB Section / Division",
        tierMl: "തലം 1 · KSEB സെക്ഷൻ / ഡിവിഷൻ",
        role: "Assistant Engineer (Electrical Section) / Executive Engineer (Transmission Division)",
        roleMl: "അസിസ്റ്റന്റ് എൻജിനീയർ (ഇലക്ട്രിക്കൽ സെക്ഷൻ) / എക്സിക്യൂട്ടീവ് എൻജിനീയർ (ട്രാൻസ്മിഷൻ ഡിവിഷൻ)",
        incumbent: scrubPiiText(entity.authority),
        duty: "Handles local supply interruptions, line and transformer faults, and planned maintenance shutdowns.",
        dutyMl: "പ്രാദേശിക വൈദ്യുതി മുടക്കം, ലൈൻ/ട്രാൻസ്ഫോർമർ തകരാർ, ആസൂത്രിത അറ്റകുറ്റപ്പണി എന്നിവ കൈകാര്യം ചെയ്യുന്നു.",
        helpline: "1912 (KSEB 24×7)",
        portalLabel: "Know Your Section",
        portalLabelMl: "സെക്ഷൻ ഓഫീസ് കണ്ടെത്തുക",
        portalUrl: "https://kseb.in/knowsection",
      },
      {
        tier: "Level 2 · KSEB Circle / Zone",
        tierMl: "തലം 2 · KSEB സർക്കിൾ / സോൺ",
        role: "Deputy Chief Engineer (Electrical Circle) / Chief Engineer (Transmission)",
        roleMl: "ഡെപ്യൂട്ടി ചീഫ് എൻജിനീയർ (ഇലക്ട്രിക്കൽ സർക്കിൾ) / ചീഫ് എൻജിനീയർ (ട്രാൻസ്മിഷൻ)",
        incumbent: null,
        incumbentNote: "Approves substation capacity augmentation, TransGrid 2.0 and RDSS works",
        incumbentNoteMl: "സബ്‌സ്റ്റേഷൻ ശേഷി വർധന, ട്രാൻസ്ഗ്രിഡ് 2.0, RDSS പ്രവൃത്തികൾ അംഗീകരിക്കുന്നു",
        duty: "Plans feeder and substation upgrades and reviews repeated interruptions across the circle.",
        dutyMl: "ഫീഡർ/സബ്‌സ്റ്റേഷൻ നവീകരണം ആസൂത്രണം ചെയ്യുകയും ആവർത്തിക്കുന്ന മുടക്കങ്ങൾ അവലോകനം ചെയ്യുകയും ചെയ്യുന്നു.",
        portalLabel: "Know Your Outage",
        portalLabelMl: "വൈദ്യുതി മുടക്കം അറിയുക",
        portalUrl: "https://kseb.in/knowoutage",
      },
      {
        tier: "Level 3 · KSEB Ltd Corporate Office",
        tierMl: "തലം 3 · KSEB ലിമിറ്റഡ് കോർപ്പറേറ്റ് ഓഫീസ്",
        role: "Chairman & Managing Director, KSEB Ltd (Vydyuthi Bhavanam, Thiruvananthapuram)",
        roleMl: "ചെയർമാൻ & മാനേജിംഗ് ഡയറക്ടർ, KSEB ലിമിറ്റഡ് (വൈദ്യുതി ഭവനം, തിരുവനന്തപുരം)",
        incumbent: "Kerala State Electricity Board Ltd",
        incumbentMl: "കേരള സംസ്ഥാന വൈദ്യുതി ബോർഡ് ലിമിറ്റഡ്",
        duty: "Sets statewide capital investment, power purchase and grid reliability targets.",
        dutyMl: "സംസ്ഥാനതല മൂലധന നിക്ഷേപം, വൈദ്യുതി വാങ്ങൽ, ഗ്രിഡ് വിശ്വാസ്യത ലക്ഷ്യങ്ങൾ നിശ്ചയിക്കുന്നു.",
        portalLabel: "KSEB Official",
        portalLabelMl: "KSEB വെബ്സൈറ്റ്",
        portalUrl: "https://kseb.in/",
      },
      {
        tier: "Level 4 · Grievance & Regulator",
        tierMl: "തലം 4 · പരാതി പരിഹാരം & റെഗുലേറ്റർ",
        role: "CGRF → Electricity Ombudsman → Kerala State Electricity Regulatory Commission (KSERC)",
        roleMl: "CGRF → ഇലക്ട്രിസിറ്റി ഓംബുഡ്സ്മാൻ → കേരള സംസ്ഥാന വൈദ്യുതി റെഗുലേറ്ററി കമ്മീഷൻ (KSERC)",
        incumbent: null,
        incumbentNote: "Statutory consumer grievance forum, appellate ombudsman and tariff regulator",
        incumbentNoteMl: "നിയമപരമായ ഉപഭോക്തൃ പരാതി ഫോറം, അപ്പീൽ ഓംബുഡ്സ്മാൻ, താരിഫ് റെഗുലേറ്റർ",
        duty: "Hears unresolved supply complaints and enforces Supply Code standards of performance.",
        dutyMl: "പരിഹരിക്കാത്ത വൈദ്യുതി പരാതികൾ കേൾക്കുകയും സപ്ലൈ കോഡ് സേവന നിലവാരം ഉറപ്പാക്കുകയും ചെയ്യുന്നു.",
        portalLabel: "CGRF (KSEB)",
        portalLabelMl: "CGRF (KSEB)",
        portalUrl: "https://cgrf.kseb.in/",
        rosterUrl: "https://keralaeo.org/",
        rosterLabel: "Electricity Ombudsman",
        rosterLabelMl: "ഇലക്ട്രിസിറ്റി ഓംബുഡ്സ്മാൻ",
      },
    ];
  }

  if (entity.kind === "public-industry") {
    return [
      {
        tier: "Level 1 · Facility / PSU Management",
        tierMl: "തലം 1 · സ്ഥാപന / പ്ലാന്റ് മേധാവി",
        role:
          entity.subKind === "waste"
            ? "Health Officer / Plant Engineer & Haritha Karma Sena Coordinator"
            : "Managing Director / Park Manager (PSU / KINFRA / KSIDC)",
        roleMl:
          entity.subKind === "waste"
            ? "ഹെൽത്ത് ഓഫീസർ / മാലിന്യ പ്ലാന്റ് എൻജിനീയർ"
            : "മാനേജിംഗ് ഡയറക്ടർ / ഇൻഡസ്ട്രിയൽ പാർക്ക് മാനേജർ",
        incumbent: scrubPiiText(entity.authority),
        duty:
          entity.subKind === "waste"
            ? "Runs daily waste segregation, MCF/RRF or bio-mining operations & fire/leachate safety compliance."
            : "Manages public capital assets, factory production, employee welfare & annual statutory audit filings.",
        dutyMl:
          entity.subKind === "waste"
            ? "മാലിന്യ വേർതിരിക്കൽ, സംസ്കരണ പ്ലാന്റ് സുരക്ഷ, ലീച്ചേറ്റ് നിയന്ത്രണം എന്നിവ നിർവഹിക്കുന്നു."
            : "പൊതുമേഖലാ സ്ഥാപനത്തിന്റെ പ്രവർത്തനവും വാർഷിക ഓഡിറ്റ് കണക്കുകളും കൈകാര്യം ചെയ്യുന്നു.",
        portalLabel: "Primary Agency Portal",
        portalLabelMl: "ഔദ്യോഗിക ഏജൻസി പോർട്ടൽ",
        portalUrl: entity.sourceUrl,
      },
      {
        tier: "Level 2 · Environmental & Fiscal Oversight",
        tierMl: "തലം 2 · മലിനീകരണ നിയന്ത്രണ ബോർഡ് & ഓഡിറ്റ്",
        role:
          entity.subKind === "waste"
            ? "Executive Director, Suchitwa Mission & Kerala Pollution Control Board (KSPCB)"
            : "Board for Public Sector Transformation (BPT) & CAG Statutory Audit",
        roleMl:
          entity.subKind === "waste"
            ? "ശുചിത്വ മിഷൻ & കേരള മലിനീകരണ നിയന്ത്രണ ബോർഡ് (KSPCB)"
            : "പൊതുമേഖലാ പുനഃസംഘടനാ ബോർഡ് (BPT) & സി.എ.ജി ഓഡിറ്റ്",
        incumbent: null,
        incumbentNote: "Publishes annual PSU profit/loss review & environmental consent status",
        incumbentNoteMl: "വാർഷിക PSU ലാഭ-നഷ്ട അവലോകനവും മലിനീകരണ നിയന്ത്രണ അനുമതികളും പ്രസിദ്ധീകരിക്കുന്നു",
        duty:
          entity.subKind === "waste"
            ? "Audits municipal solid waste compliance, air/water emissions & Suchitwa Mission grants."
            : "Audits taxpayer equity, profit/loss performance & industrial safety compliance across Kerala PSUs.",
        dutyMl:
          entity.subKind === "waste"
            ? "മാലിന്യ സംസ്കരണ നിലവാരവും മലിനീകരണ നിയന്ത്രണ അനുമതികളും പരിശോധിക്കുന്നു."
            : "പൊതുമേഖലാ ഫാക്ടറികളുടെ ലാഭ-നഷ്ട കണക്കുകളും നികുതിദായക നിക്ഷേപവും ഓഡിറ്റ് ചെയ്യുന്നു.",
        portalLabel: entity.subKind === "waste" ? "Suchitwa Mission" : "SPB Economic Review PSUs",
        portalLabelMl: entity.subKind === "waste" ? "ശുചിത്വ മിഷൻ" : "സാമ്പത്തിക അവലോകനം",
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
        tier: "Level 1 · Statutory Board / Committee",
        tierMl: "തലം 1 · ദേവസ്വം ബോർഡ് / സംഘാടക സമിതി",
        role: "Devaswom Commissioner / Secretary (Statutory SPIO)",
        roleMl: "ദേവസ്വം കമ്മീഷണർ / സെക്രട്ടറി (SPIO)",
        incumbent: scrubPiiText(entity.category),
        incumbentNote: "Accounts audited by Kerala State Audit Dept. & Kerala High Court Devaswom Bench",
        incumbentNoteMl: "സംസ്ഥാന ഓഡിറ്റ് വകുപ്പും കേരള ഹൈക്കോടതി ദേവസ്വം ബെഞ്ചും കണക്കുകൾ ഓഡിറ്റ് ചെയ്യുന്നു",
        duty: "Manages statutory board funds, temple/civic maintenance works, public tenders & crowd amenities.",
        dutyMl: "നിയമപരമായ ദേവസ്വം/പൊതു ഫണ്ടുകളും ടെൻഡറുകളും ഭക്തജന/പൊതു സൗകര്യങ്ങളും നിയന്ത്രിക്കുന്നു.",
        portalLabel: "Official Board Portal",
        portalLabelMl: "ബോർഡ് വെബ്സൈറ്റ്",
        portalUrl: entity.sourceUrl,
      },
      dcNode,
      {
        tier: "Level 4 · Judicial & State Audit",
        tierMl: "തലം 4 · ഹൈക്കോടതി ദേവസ്വം ബെഞ്ച് & ഓഡിറ്റ്",
        role: "Kerala State Audit Dept. (KSAD) & High Court Devaswom Ombudsman",
        roleMl: "സംസ്ഥാന ഓഡിറ്റ് വകുപ്പ് & ഹൈക്കോടതി ദേവസ്വം ഓംബുഡ്സ്മാൻ",
        incumbent: null,
        duty: "Independently audits statutory Devaswom Board receipts, expenditures & gold/asset registers.",
        dutyMl: "ദേവസ്വം ബോർഡ് വരവ്-ചെലവ് കണക്കുകളും ആസ്തി രജിസ്റ്ററുകളും സ്വതന്ത്രമായി ഓഡിറ്റ് ചെയ്യുന്നു.",
        portalLabel: "Kerala High Court",
        portalLabelMl: "കേരള ഹൈക്കോടതി",
        portalUrl: "https://hckerala.gov.in/",
      },
    ];
  }

  if (entity.kind === "university") {
    const cat = entity.category.toLowerCase();
    const isMedical = cat.includes("medical college");
    const isEngg = cat.includes("engineering college");
    const isCentralIni =
      cat.includes("national importance") ||
      cat.includes("central") ||
      cat.includes("isro") ||
      cat.includes("csir") ||
      cat.includes("dbt") ||
      cat.includes("autonomous research") ||
      entity.id === "u-sctimst" ||
      entity.id === "u-rgcb" ||
      entity.id === "u-niist";

    if (isMedical) {
      return [
        {
          tier: "Level 1 · Medical College & Hospital",
          tierMl: "തലം 1 · മെഡിക്കൽ കോളേജ് & ആശുപത്രി",
          role: `Principal & Medical Superintendent (SPIO), ${entity.name}`,
          roleMl: `പ്രിൻസിപ്പൽ & മെഡിക്കൽ സൂപ്രണ്ട് (SPIO) — ${entity.nameMl || entity.name}`,
          incumbent: null,
          incumbentNote: "Frontline institutional authority for MBBS/PG admissions, hospital wards & patient care",
          incumbentNoteMl: "MBBS/PG പ്രവേശനം, ആശുപത്രി വാർഡുകൾ, ചികിത്സാ സൗകര്യങ്ങൾ എന്നിവയുടെ പ്രാഥമിക ചുമതല",
          duty: "Manages teaching hospital operations, NMC faculty compliance, free public care & campus RTI disclosures.",
          dutyMl: "ആശുപത്രി പ്രവർത്തനം, NMC മാനദണ്ഡങ്ങൾ, സൗജന്യ പൊതു ചികിത്സ, വിവരാവകാശ രേഖകൾ എന്നിവ കൈകാര്യം ചെയ്യുന്നു.",
          helpline: "1056 (DISHA Health Helpline)",
          portalLabel: "College Portal",
          portalLabelMl: "കോളേജ് പോർട്ടൽ",
          portalUrl: entity.sourceUrl,
        },
        {
          tier: "Level 2 · State Medical Directorate & KUHS",
          tierMl: "തലം 2 · മെഡിക്കൽ വിദ്യാഭ്യാസ ഡയറക്ടറേറ്റ് (DME) & KUHS",
          role: "Director of Medical Education (DME Kerala) & Registrar, KUHS",
          roleMl: "ഡയറക്ടർ ഓഫ് മെഡിക്കൽ എജ്യുക്കേഷൻ (DME) & KUHS രജിസ്ട്രാർ",
          incumbent: "DME Kerala (Thiruvananthapuram) & KUHS (Thrissur)",
          incumbentMl: "മെഡിക്കൽ വിദ്യാഭ്യാസ ഡയറക്ടറേറ്റ് & ആരോഗ്യ സർവകലാശാല (KUHS)",
          duty: "Oversees all 14 Kerala Government Medical Colleges, KEAM/NEET seat allotment, faculty postings & clinical standards.",
          dutyMl: "സംസ്ഥാനത്തെ 14 ഗവ. മെഡിക്കൽ കോളേജുകളുടെ ഭരണവും സീറ്റ് അലോട്ട്മെന്റും നിയമനങ്ങളും നിയന്ത്രിക്കുന്നു.",
          portalLabel: "DME Kerala Portal",
          portalLabelMl: "DME കേരള പോർട്ടൽ",
          portalUrl: "https://dme.kerala.gov.in/",
        },
        dcNode,
        {
          tier: "Level 4 · Health Secretary & State Info Commission",
          tierMl: "തലം 4 · ആരോഗ്യ വകുപ്പ് സെക്രട്ടറി & വിവരാവകാശ കമ്മീഷൻ",
          role: "Principal Secretary (Health & Family Welfare) & Kerala State Information Commission",
          roleMl: "ആരോഗ്യ വകുപ്പ് പ്രിൻസിപ്പൽ സെക്രട്ടറി & സംസ്ഥാന വിവരാവകാശ കമ്മീഷൻ",
          incumbent: null,
          duty: "Statewide medical education funding, NMC compliance escalation & statutory RTI second-appeal authority.",
          dutyMl: "സംസ്ഥാനതല മെഡിക്കൽ വിദ്യാഭ്യാസ ബജറ്റും വിവരാവകാശ അപ്പീലുകളും കൈകാര്യം ചെയ്യുന്നു.",
          portalLabel: "Kerala Info Commission",
          portalLabelMl: "വിവരാവകാശ കമ്മീഷൻ",
          portalUrl: "https://rti.sic.kerala.gov.in/",
        },
      ];
    }

    if (isEngg) {
      return [
        {
          tier: "Level 1 · Engineering College Campus",
          tierMl: "തലം 1 · എൻജിനീയറിംഗ് കോളേജ്",
          role: `Principal (Statutory SPIO), ${entity.name}`,
          roleMl: `പ്രിൻസിപ്പൽ (SPIO) — ${entity.nameMl || entity.name}`,
          incumbent: null,
          incumbentNote: "Campus authority for KEAM admissions, labs, hostels & public grants",
          incumbentNoteMl: "KEAM പ്രവേശനം, ലാബുകൾ, ഹോസ്റ്റൽ, പൊതു ഫണ്ടുകൾ എന്നിവയുടെ ചുമതല",
          duty: "Supervises academic departments, AICTE/NBA accreditation, student scholarships & campus RTI disclosures.",
          dutyMl: "വിഭാഗീയ പ്രവർത്തനം, AICTE/NBA അംഗീകാരം, സ്കോളർഷിപ്പ്, വിവരാവകാശ മറുപടി എന്നിവ നൽകുന്നു.",
          portalLabel: "College Portal",
          portalLabelMl: "കോളേജ് പോർട്ടൽ",
          portalUrl: entity.sourceUrl,
        },
        {
          tier: "Level 2 · DTE Kerala / IHRD & KTU",
          tierMl: "തലം 2 · സാങ്കേതിക വിദ്യാഭ്യാസ ഡയറക്ടറേറ്റ് (DTE) & KTU",
          role: cat.includes("ihrd")
            ? "Director, IHRD Kerala & Registrar, APJ Abdul Kalam Technological University (KTU)"
            : "Director of Technical Education (DTE Kerala) & Registrar, KTU",
          roleMl: cat.includes("ihrd")
            ? "ഡയറക്ടർ, IHRD കേരള & KTU രജിസ്ട്രാർ"
            : "സാങ്കേതിക വിദ്യാഭ്യാസ ഡയറക്ടർ (DTE) & KTU രജിസ്ട്രാർ",
          incumbent: "DTE Kerala / KTU — Thiruvananthapuram",
          incumbentMl: "സാങ്കേതിക വിദ്യാഭ്യാസ ഡയറക്ടറേറ്റ് / KTU — തിരുവനന്തപുരം",
          duty: "Controls Kerala's Government Engineering Colleges, KEAM fee rules, faculty cadres & university examinations.",
          dutyMl: "ഗവ. എൻജിനീയറിംഗ് കോളേജുകളുടെ ഭരണം, KEAM ഫീസ് ചട്ടങ്ങൾ, പരീക്ഷകൾ എന്നിവ നിയന്ത്രിക്കുന്നു.",
          portalLabel: "DTE Kerala Portal",
          portalLabelMl: "DTE കേരള പോർട്ടൽ",
          portalUrl: "https://dtekerala.gov.in/",
        },
        dcNode,
        {
          tier: "Level 4 · Higher Education Secretary & SIC",
          tierMl: "തലം 4 · ഉന്നത വിദ്യാഭ്യാസ സെക്രട്ടറി & വിവരാവകാശ കമ്മീഷൻ",
          role: "Principal Secretary (Higher Education) & Kerala State Information Commission",
          roleMl: "ഉന്നത വിദ്യാഭ്യാസ പ്രിൻസിപ്പൽ സെക്രട്ടറി & സംസ്ഥാന വിവരാവകാശ കമ്മീഷൻ",
          incumbent: null,
          duty: "Oversees state technical education budget, KIIFB campus grants & RTI second appeals.",
          dutyMl: "സാങ്കേതിക വിദ്യാഭ്യാസ ബജറ്റ്, കിഫ്ബി ക്യാമ്പസ് ഫണ്ടുകൾ, വിവരാവകാശ അപ്പീൽ എന്നിവ പരിശോധിക്കുന്നു.",
          portalLabel: "Kerala Info Commission",
          portalLabelMl: "വിവരാവകാശ കമ്മീഷൻ",
          portalUrl: "https://rti.sic.kerala.gov.in/",
        },
      ];
    }

    if (isCentralIni) {
      return [
        {
          tier: "Level 1 · Campus Administration (CPIO)",
          tierMl: "തലം 1 · ക്യാമ്പസ് ഭരണസമിതി (CPIO)",
          role: `Registrar (Central PIO) & Director, ${entity.name}`,
          roleMl: `രജിസ്ട്രാർ (CPIO) & ഡയറക്ടർ — ${entity.nameMl || entity.name}`,
          incumbent: null,
          incumbentNote: "Central Public Information Officer under RTI Act 2005",
          incumbentNoteMl: "കേന്ദ്ര വിവരാവകാശ നിയമം 2005 പ്രകാരമുള്ള CPIO",
          duty: "Handles JEE/GATE/CAT admissions, central grants, research tenders, campus safety & statutory Central RTI replies.",
          dutyMl: "പ്രവേശനം, കേന്ദ്ര ഫണ്ടുകൾ, ഗവേഷണ ടെൻഡറുകൾ, കേന്ദ്ര വിവരാവകാശ മറുപടികൾ എന്നിവ കൈകാര്യം ചെയ്യുന്നു.",
          portalLabel: "Institute Portal",
          portalLabelMl: "ഇൻസ്റ്റിറ്റ്യൂട്ട് പോർട്ടൽ",
          portalUrl: entity.sourceUrl,
        },
        {
          tier: "Level 2 · Union Ministry / Governing Council",
          tierMl: "തലം 2 · കേന്ദ്ര മന്ത്രാലയം / ഗവേണിംഗ് കൗൺസിൽ",
          role: cat.includes("isro")
            ? "Department of Space (ISRO), Government of India"
            : cat.includes("research") || entity.id === "u-sctimst"
              ? "Ministry of Science & Technology (DST / DBT / CSIR), Government of India"
              : "Department of Higher Education, Ministry of Education (GoI)",
          roleMl: cat.includes("isro")
            ? "കേന്ദ്ര ബഹിരാകാശ വകുപ്പ് (ISRO)"
            : cat.includes("research") || entity.id === "u-sctimst"
              ? "കേന്ദ്ര ശാസ്ത്ര-സാങ്കേതിക മന്ത്രാലയം (DST / DBT / CSIR)"
              : "കേന്ദ്ര വിദ്യാഭ്യാസ മന്ത്രാലയം (ഉന്നത വിദ്യാഭ്യാസ വകുപ്പ്)",
          incumbent: "Government of India — New Delhi",
          incumbentMl: "ഭാരത സർക്കാർ — ന്യൂഡൽഹി",
          duty: "Allocates central parliamentary grants, audits institutional governance & supervises national-importance mandates.",
          dutyMl: "കേന്ദ്ര ബജറ്റ് വിഹിതവും സ്ഥാപന ഓഡിറ്റും ദേശീയ പ്രാധാന്യ ചുമതലകളും മേൽനോട്ടം വഹിക്കുന്നു.",
          portalLabel: "Central RTI Online",
          portalLabelMl: "കേന്ദ്ര RTI പോർട്ടൽ",
          portalUrl: "https://rtionline.gov.in/",
        },
        {
          tier: "Level 3 · Central Information Commission",
          tierMl: "തലം 3 · കേന്ദ്ര വിവരാവകാശ കമ്മീഷൻ (CIC)",
          role: "Central Information Commission (CIC), Government of India",
          roleMl: "കേന്ദ്ര വിവരാവകാശ കമ്മീഷൻ (CIC)",
          incumbent: null,
          duty: "Statutory second-appeal authority for Central Universities, IITs, NITs (RECs), IIMs, IISERs, IIITs & CSIR/DST/ISRO institutes.",
          dutyMl: "കേന്ദ്ര സർവകലാശാലകൾ, IIT/NIT/IIM/IISER/IIIT/ISRO സ്ഥാപനങ്ങൾക്കുള്ള വിവരാവകാശ അപ്പീൽ അതോറിറ്റി.",
          portalLabel: "CIC India Portal",
          portalLabelMl: "കേന്ദ്ര വിവരാവകാശ കമ്മീഷൻ",
          portalUrl: "https://cic.gov.in/",
        },
      ];
    }
  }

  // Default chain for Taluk, University, AI Camera, Dam, Ecology, Landslide
  const distMl = formatDistrictMl(entity.district || "Kerala");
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
      ? `തഹസിൽദാർ & താലൂക്ക് ലാൻഡ് സർവേ ഓഫീസർ (${entity.name})`
      : entity.kind === "university"
        ? `രജിസ്ട്രാർ (SPIO) & വൈസ് ചാൻസലർ (${entity.nameMl || entity.name})`
        : entity.kind === "ai-camera"
          ? `റീജിയണൽ ട്രാൻസ്പോർട്ട് ഓഫീസർ (RTO) & MVD — ${distMl}`
          : entity.kind === "dam"
            ? `അണക്കെട്ട് സുരക്ഷാ ഓഫീസർ & എക്സിക്യൂട്ടീവ് എൻജിനീയർ (${entity.source ?? "KSEB"})`
            : entity.kind === "ecology"
              ? `കൃഷി ഓഫീസർ / സോഷ്യൽ ഫോറസ്ട്രി ഓഫീസർ — ${distMl}`
              : `ജില്ലാ ജിയോളജിസ്റ്റ് & DDMA ദുരന്തനിവാരണ ഓഫീസർ — ${distMl}`;

  return [
    {
      tier: "Level 1 · Responsible Office",
      tierMl: "തലം 1 · ചുമതലയുള്ള ഓഫീസ്",
      role: firstRole,
      roleMl: firstRoleMl,
      incumbent: null,
      incumbentNote: "Designated statutory office & SPIO under RTI Act 2005",
      incumbentNoteMl: "വിവരാവകാശ നിയമം 2005 പ്രകാരം ചുമതലയുള്ള ഓഫീസും SPIO-യും",
      duty: "Primary frontline public servant accountable for records, field execution, safety & citizen grievances.",
      dutyMl: "രേഖകൾ, പ്രവൃത്തി നിർവഹണം, സുരക്ഷ, പൊതുജന പരാതി പരിഹാരം എന്നിവയുടെ പ്രാഥമിക ചുമതല.",
      helpline: entity.kind === "dam" || entity.kind === "landslide" ? "1070 (KSDMA) · 1077 (District)" : undefined,
      portalLabel: "Official Portal",
      portalLabelMl: "ഔദ്യോഗിക പോർട്ടൽ",
      portalUrl:
        entity.kind === "taluk"
          ? "https://entebhoomi.kerala.gov.in/"
          : entity.kind === "rail-station"
            ? "https://enquiry.indianrail.gov.in/mntes/"
            : entity.sourceUrl,
    },
    dcNode,
    {
      tier: "Level 4 · Appellate / RTI Oversight",
      tierMl: "തലം 4 · സംസ്ഥാന വിവരാവകാശ കമ്മീഷൻ",
      role: "State Department Secretary & Kerala State Information Commission",
      roleMl: "വകുപ്പ് സെക്രട്ടറി & കേരള സംസ്ഥാന വിവരാവകാശ കമ്മീഷൻ",
      incumbent: null,
      duty: "Handles second-appeal escalations if an SPIO denies public records beyond the 30-day statutory deadline.",
      dutyMl: "30 ദിവസത്തിനുള്ളിൽ വിവരാവകാശ മറുപടി ലഭിച്ചില്ലെങ്കിൽ അപ്പീൽ സമർപ്പിക്കേണ്ട പരമോന്നത അതോറിറ്റി.",
      portalLabel: "Kerala Info Commission",
      portalLabelMl: "വിവരാവകാശ കമ്മീഷൻ",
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
  // Bottom-up array: index 0 = Frontline / Ward, index length-1 = Highest State/Union Authority
  const nodes = resolveAccountabilityChain(entity, dlp, summary);
  const entitySig = entity.kind === "pwd-road" ? `pwd-${entity.sectionId}` : `${entity.kind}-${entity.id}`;
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    setSelectedIdx(0);
  }, [entitySig]);

  const isMl = lang === "ml";
  const safeIdx = Math.min(selectedIdx, Math.max(0, nodes.length - 1));
  const activeNode = nodes[safeIdx]!;
  const superiorNode = safeIdx < nodes.length - 1 ? nodes[safeIdx + 1] : null;
  const subordinateNode = safeIdx > 0 ? nodes[safeIdx - 1] : null;

  // Render Top-Down Visual Organigram (Highest Authority at Top -> Frontline Ward/Site at Bottom)
  const topDownIndices = nodes.map((_, i) => nodes.length - 1 - i);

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
          {isMl ? "അധികാര ശ്രേണി & ഔദ്യോഗിക കോൺടാക്ട്" : "Accountability Organigram & Official Contacts"}
        </span>
        <a
          href={updateUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
        >
          {isMl ? "മാറ്റം റിപ്പോർട്ട്" : "Report transfer"}
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>

      {/* Interactive Top-Down Visual Organigram Diagram — click any box to inspect who is above & official contacts */}
      <div
        role="tree"
        aria-label={isMl ? "അധികാര ശ്രേണി ഡയഗ്രം" : "Accountability organigram"}
        className="flex flex-col items-center"
      >
        {topDownIndices.map((origIdx, visualPos) => {
          const node = nodes[origIdx]!;
          const isSelected = origIdx === safeIdx;
          const isFrontline = origIdx === 0;
          const incText = isMl ? (node.incumbentMl ?? node.incumbent) : node.incumbent;
          return (
            <div key={`${node.tier}-${origIdx}`} className="flex w-full flex-col items-center">
              {visualPos > 0 && (
                <div className="flex flex-col items-center py-0.5" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 16 16" className="text-[var(--border-strong)]">
                    <line x1="8" y1="15" x2="8" y2="3" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M4.5 6.5 L8 2.5 L11.5 6.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              )}
              <button
                type="button"
                role="treeitem"
                aria-selected={isSelected}
                onClick={() => setSelectedIdx(origIdx)}
                className={`w-full rounded-[7px] border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[9.5px] font-bold uppercase tracking-wider ${
                      isSelected ? "text-[var(--accent-primary)]" : "text-[var(--ink-muted)]"
                    }`}
                  >
                    {isMl ? node.tierMl : node.tier}
                  </span>
                  {isFrontline && (
                    <span className="rounded-[3px] bg-[var(--accent-earth-soft)] px-1.5 py-0.2 text-[9.5px] font-bold text-[var(--accent-earth)]">
                      {isMl ? "നേരിട്ടുള്ള ചുമതല" : "Direct"}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[11.5px] font-semibold leading-snug text-[var(--ink-primary)]">
                  {isMl ? node.roleMl : node.role}
                </div>
                {incText && (
                  <div className="mt-0.5 flex items-center gap-1 text-[10.5px] font-semibold text-[var(--accent-primary)]">
                    <UserCheck className="h-3 w-3 shrink-0" />
                    <span className="truncate">{incText}</span>
                  </div>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Selected Organigram Node: Who Is Above + Official Institutional Contacts & Member Directory */}
      <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-ground)]/60 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border-hairline)] pb-1.5">
          <span className="text-[11px] font-bold text-[var(--accent-primary)]">
            {isMl ? activeNode.tierMl : activeNode.tier}
          </span>
          <div className="flex items-center gap-1.5">
            {superiorNode && (
              <button
                type="button"
                onClick={() => setSelectedIdx(safeIdx + 1)}
                className="inline-flex items-center gap-0.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
              >
                <ArrowUp className="h-3 w-3 text-[var(--accent-primary)]" />
                <span>{isMl ? "മുകളിലുള്ള അധികാരി" : "Who is above"}</span>
              </button>
            )}
            {subordinateNode && (
              <button
                type="button"
                onClick={() => setSelectedIdx(safeIdx - 1)}
                className="inline-flex items-center gap-0.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
              >
                <ArrowDown className="h-3 w-3 text-[var(--ink-muted)]" />
                <span>{isMl ? "കീഴിലുള്ള ഓഫീസ്" : "Reports below"}</span>
              </button>
            )}
          </div>
        </div>

        <p className="m-0 text-[11.5px] leading-snug text-[var(--ink-secondary)]">
          {isMl ? activeNode.dutyMl : activeNode.duty}
        </p>

        {(isMl ? activeNode.incumbentNoteMl : activeNode.incumbentNote) && (
          <div className="text-[10.5px] text-[var(--ink-muted)]">
            {isMl ? activeNode.incumbentNoteMl : activeNode.incumbentNote}
          </div>
        )}

        {/* Official Institutional Contacts (DPDP Act 2023 Compliant — *.gov.in / *.nic.in & Public Helplines Only) */}
        <div className="space-y-1 text-[11px]">
          {activeNode.officeEmail && (
            <div className="flex items-center gap-1.5 text-[var(--ink-primary)]">
              <Mail className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
              <a
                href={`mailto:${activeNode.officeEmail}`}
                className="tabular-nums font-semibold text-[var(--accent-primary)] no-underline hover:underline"
              >
                {activeNode.officeEmail}
              </a>
            </div>
          )}
          {activeNode.helpline && (
            <div className="flex items-center gap-1.5 text-[var(--ink-primary)]">
              <Phone className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
              <span className="tabular-nums font-medium">{activeNode.helpline}</span>
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {activeNode.rosterUrl && (
              <a
                href={activeNode.rosterUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[5px] bg-[var(--accent-primary)] px-2 py-1 text-[11px] font-semibold text-[var(--btn-primary-fg)] no-underline"
              >
                <Users className="h-3 w-3" />
                <span>{isMl ? (activeNode.rosterLabelMl ?? "അംഗങ്ങളുടെ പട്ടിക") : (activeNode.rosterLabel ?? "Elected Members Directory")}</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            )}
            <a
              href={activeNode.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:border-[var(--accent-primary)]"
            >
              <span>{isMl ? (activeNode.portalLabelMl ?? "ഔദ്യോഗിക പോർട്ടൽ") : activeNode.portalLabel}</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
          <div className="flex items-center gap-1 pt-0.5 text-[10px] text-[var(--ink-muted)]">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            <span>
              {isMl
                ? "ഔദ്യോഗിക ഓഫീസ് വിലാസങ്ങളും ഗസറ്റ് പട്ടികയും മാത്രം (വ്യക്തിഗത മൊബൈൽ നമ്പറുകൾ ഒഴിവാക്കി — DPDP 2023)."
                : "Official public office contacts & gazetted directories only (personal mobiles excluded — DPDP Act 2023)."}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
