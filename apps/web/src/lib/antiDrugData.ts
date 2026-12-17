import type { Language, SearchHit } from "./types";

export interface VimukthiCentre {
  id: string;
  district: string;
  districtMl: string;
  hospitalEn: string;
  hospitalMl: string;
  lat: number;
  lon: number;
  servicesEn: string;
  servicesMl: string;
}

export interface HcAccountabilityItem {
  id: "fsl" | "ndps_court" | "pit_ndps" | "school";
  titleEn: string;
  titleMl: string;
  summaryEn: string;
  summaryMl: string;
  statusTagEn: string;
  statusTagMl: string;
}

export interface AntiDrugRtiDraft {
  id: "fsl" | "school" | "ndps_court";
  labelEn: string;
  labelMl: string;
  authorityEn: string;
  authorityMl: string;
  portalUrl: string;
  draftText: string;
}

export const ANTI_DRUG_HELPLINES = [
  {
    id: "yodhav",
    nameEn: "Kerala Police Yodhav (WhatsApp Tip)",
    nameMl: "കേരള പോലീസ് യോദ്ധാവ് (വാട്സ്ആപ്പ്)",
    number: "9995966666",
    actionUrl: "https://wa.me/919995966666",
    noteEn: "Confidential narcotics tip directly to Kerala Police ANTF / DANSAF",
    noteMl: "ലഹരി വിവരങ്ങൾ രഹസ്യമായി കേരള പോലീസിന് അറിയിക്കാം",
    kind: "whatsapp" as const,
  },
  {
    id: "manas",
    nameEn: "NCB MANAS National Narcotics Helpline",
    nameMl: "എൻ.സി.ബി മാനസ് ദേശീയ ഹെൽപ്പ്‌ലൈൻ",
    number: "1933",
    actionUrl: "https://ncbmanas.gov.in/",
    noteEn: "24×7 toll-free NCB tip reporting & rehabilitation guidance",
    noteMl: "24×7 ടോൾ ഫ്രീ — ലഹരി പരാതിയും പുനരധിവാസ സഹായവും",
    kind: "portal" as const,
  },
  {
    id: "vimukthi",
    nameEn: "Kerala Excise Vimukthi De-Addiction",
    nameMl: "എക്സൈസ് വിമുക്തി (സൗജന്യ ചികിത്സ)",
    number: "14405",
    actionUrl: "tel:14405",
    noteEn: "24×7 free counselling & admission to 14 district Vimukthi centres",
    noteMl: "24×7 സൗജന്യ കൗൺസിലിംഗും 14 ജില്ലാ ഡി-അഡിക്ഷൻ കേന്ദ്രങ്ങളും",
    kind: "phone" as const,
  },
  {
    id: "telemanas",
    nameEn: "Tele-MANAS Mental Health Support",
    nameMl: "ടെലി-മാനസ് മാനസികാരോഗ്യ സഹായം",
    number: "14416",
    actionUrl: "tel:14416",
    noteEn: "24×7 free confidential psychiatric & youth crisis support (GoI / Kerala Health)",
    noteMl: "24×7 സൗജന്യ രഹസ്യ മാനസികാരോഗ്യ കൗൺസിലിംഗ്",
    kind: "phone" as const,
  },
] as const;

/**
 * Official Kerala Excise Vimukthi Mission free government hospital-attached
 * de-addiction centres across all 14 districts (OP, detox, counselling & IP beds).
 */
export const VIMUKTHI_CENTRES: VimukthiCentre[] = [
  {
    id: "vimukthi-tvm",
    district: "Thiruvananthapuram",
    districtMl: "തിരുവനന്തപുരം",
    hospitalEn: "General Hospital, Neyyattinkara",
    hospitalMl: "ജനറൽ ആശുപത്രി, നെയ്യാറ്റിൻകര",
    lat: 8.40636,
    lon: 77.08555,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-klm",
    district: "Kollam",
    districtMl: "കൊല്ലം",
    hospitalEn: "Taluk Hospital, Nedungolam (Paravur)",
    hospitalMl: "താലൂക്ക് ആശുപത്രി, നെടുങ്ങോലം",
    lat: 8.83308,
    lon: 76.68294,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-pta",
    district: "Pathanamthitta",
    districtMl: "പത്തനംതിട്ട",
    hospitalEn: "Taluk Headquarters Hospital, Ranni",
    hospitalMl: "താലൂക്ക് ആശുപത്രി, റാന്നി",
    lat: 9.37794,
    lon: 76.78054,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-alp",
    district: "Alappuzha",
    districtMl: "ആലപ്പുഴ",
    hospitalEn: "District Hospital, Mavelikara",
    hospitalMl: "ജില്ലാ ആശുപത്രി, മാവേലിക്കര",
    lat: 9.25623,
    lon: 76.55160,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-ktm",
    district: "Kottayam",
    districtMl: "കോട്ടയം",
    hospitalEn: "General Hospital, Pala",
    hospitalMl: "ജനറൽ ആശുപത്രി, പാലാ",
    lat: 9.7118,
    lon: 76.6826,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-idk",
    district: "Idukki",
    districtMl: "ഇടുക്കി",
    hospitalEn: "District Hospital, Cheruthoni (Painavu)",
    hospitalMl: "ജില്ലാ ആശുപത്രി, ചെറുതോണി (പൈനാവ്)",
    lat: 9.84800,
    lon: 76.96180,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-ekm",
    district: "Ernakulam",
    districtMl: "എറണാകുളം",
    hospitalEn: "General Hospital, Muvattupuzha",
    hospitalMl: "ജനറൽ ആശുപത്രി, മൂവാറ്റുപുഴ",
    lat: 9.9806,
    lon: 76.5789,
    servicesEn: "Free OP, Detox, IP Beds & Zone Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-tsr",
    district: "Thrissur",
    districtMl: "തൃശ്ശൂർ",
    hospitalEn: "Taluk Headquarters Hospital, Chalakudy",
    hospitalMl: "താലൂക്ക് ആശുപത്രി, ചാലക്കുടി",
    lat: 10.29590,
    lon: 76.34077,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-pkd",
    district: "Palakkad",
    districtMl: "പാലക്കാട്",
    hospitalEn: "Tribal Specialty Hospital, Kottathara (Agali)",
    hospitalMl: "ട്രൈബൽ സ്പെഷ്യാലിറ്റി ആശുപത്രി, കോട്ടത്തറ",
    lat: 11.13160,
    lon: 76.68375,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-mpm",
    district: "Malappuram",
    districtMl: "മലപ്പുറം",
    hospitalEn: "District Hospital, Nilambur",
    hospitalMl: "ജില്ലാ ആശുപത്രി, നിലമ്പൂർ",
    lat: 11.27617,
    lon: 76.22217,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-kzd",
    district: "Kozhikode",
    districtMl: "കോഴിക്കോട്",
    hospitalEn: "Government General (Beach) Hospital, Kozhikode",
    hospitalMl: "ഗവ. ബീച്ച് ആശുപത്രി, കോഴിക്കോട്",
    lat: 11.25664,
    lon: 75.77122,
    servicesEn: "Free OP, Detox, IP Beds & Zone Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-wyd",
    district: "Wayanad",
    districtMl: "വയനാട്",
    hospitalEn: "District Hospital, Mananthavady",
    hospitalMl: "ജില്ലാ ആശുപത്രി, മാനന്തവാടി",
    lat: 11.80037,
    lon: 76.00120,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-knr",
    district: "Kannur",
    districtMl: "കണ്ണൂർ",
    hospitalEn: "Taluk Hospital, Payyannur",
    hospitalMl: "താലൂക്ക് ആശുപത്രി, പയ്യന്നൂർ",
    lat: 12.11462,
    lon: 75.21059,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
  {
    id: "vimukthi-ksd",
    district: "Kasaragod",
    districtMl: "കാസർഗോഡ്",
    hospitalEn: "District Hospital, Kanhangad",
    hospitalMl: "ജില്ലാ ആശുപത്രി, കാഞ്ഞങ്ങാട്",
    lat: 12.31478,
    lon: 75.10475,
    servicesEn: "Free OP, Detox, IP Beds & Counselling (Vimukthi)",
    servicesMl: "സൗജന്യ ഒ.പി, ഡിറ്റോക്സ്, കിടത്തിച്ചികിത്സ & കൗൺസിലിംഗ്",
  },
];

export const HC_NDPS_ACCOUNTABILITY: HcAccountabilityItem[] = [
  {
    id: "fsl",
    titleEn: "Forensic Lab (FSL) Delays Triggering Default Bail",
    titleMl: "ഫോറൻസിക് ലാബ് (FSL) കാലതാമസവും പ്രതികളുടെ ജാമ്യവും",
    summaryEn:
      "Kerala High Court (suo motu) directed the State & KPSC to fill vacant Scientific Officer posts in Regional FSLs because delayed chemical analysis reports stall NDPS trials and enable default bail.",
    summaryMl:
      "ഫോറൻസിക് ലാബുകളിലെ ഒഴിവുകൾ കാരണം രാസപരിശോധനാ ഫലം വൈകുന്നത് NDPS പ്രതികൾക്ക് സ്വാഭാവിക ജാമ്യം ലഭിക്കാൻ ഇടയാക്കുന്നുവെന്ന് ഹൈക്കോടതി സ്വമേധയാ നിരീക്ഷിച്ച് നിയമനം വേഗത്തിലാക്കാൻ ഉത്തരവിട്ടു.",
    statusTagEn: "HC Suo Motu",
    statusTagMl: "ഹൈക്കോടതി ഉത്തരവ്",
  },
  {
    id: "ndps_court",
    titleEn: "5 Exclusive Special NDPS Courts Mandated",
    titleMl: "5 പ്രത്യേക NDPS കോടതികൾ സ്ഥാപിക്കാൻ നിർദേശം",
    summaryEn:
      "To clear mounting NDPS trial backlogs, the High Court directed operationalizing exclusive Special NDPS Courts in Thiruvananthapuram, Ernakulam, Palakkad, Thrissur, and Manjeri.",
    summaryMl:
      "കെട്ടിക്കിടക്കുന്ന ലഹരി കേസുകൾ വേഗത്തിൽ തീർപ്പാക്കാൻ തിരുവനന്തപുരം, എറണാകുളം, പാലക്കാട്, തൃശ്ശൂർ, മഞ്ചേരി എന്നിവിടങ്ങളിൽ പ്രത്യേക NDPS കോടതികൾ പ്രവർത്തിപ്പിക്കാൻ ഹൈക്കോടതി നിർദേശിച്ചു.",
    statusTagEn: "Trial Speed",
    statusTagMl: "വേഗത്തിലുള്ള വിചാരണ",
  },
  {
    id: "pit_ndps",
    titleEn: "PIT-NDPS Detentions Quashed Over Paperwork Delays",
    titleMl: "നടപടിക്രമങ്ങളിലെ വീഴ്ച: PIT-NDPS തടങ്കൽ റദ്ദാക്കൽ",
    summaryEn:
      "Repeat traffickers detained under PIT-NDPS Act 1988 had orders quashed by Division Benches (e.g., Jijo v. State of Kerala, 2026) when officials delayed execution or supplied illegible records under Art. 22(5).",
    summaryMl:
      "സ്ഥിരം ലഹരി കടത്തുകാർക്കെതിരായ PIT-NDPS തടങ്കൽ ഉത്തരവുകൾ ഉദ്യോഗസ്ഥരുടെ കാലതാമസവും വ്യക്തമല്ലാത്ത രേഖകളും കാരണം ഹൈക്കോടതി റദ്ദാക്കേണ്ടി വന്നു.",
    statusTagEn: "Art. 22(5)",
    statusTagMl: "നടപടിക്രമ ജാഗ്രത",
  },
  {
    id: "school",
    titleEn: "School Protection Groups & 100-Yard Campus Perimeter",
    titleMl: "സ്കൂൾ പ്രൊട്ടക്ഷൻ ഗ്രൂപ്പുകളും 100 യാർഡ് സുരക്ഷയും",
    summaryEn:
      "Kerala HC mandated active School Protection Groups and campus vigilance committees to block synthetic drug and tobacco peddling near educational institutions.",
    summaryMl:
      "സ്കൂൾ, കോളേജ് പരിസരങ്ങളിൽ ലഹരി വ്യാപനം തടയാൻ സ്കൂൾ പ്രൊട്ടക്ഷൻ ഗ്രൂപ്പുകൾ സജീവമാക്കാൻ ഹൈക്കോടതി നിർദേശിച്ചു.",
    statusTagEn: "Campus Safety",
    statusTagMl: "ക്യാമ്പസ് സുരക്ഷ",
  },
];

export const ENFORCEMENT_CONTEXT_BARS = [
  {
    labelEn: "Operation D-Hunt (Synchronized 24h Sweeps)",
    labelMl: "ഓപ്പറേഷൻ ഡി-ഹണ്ട് (24 മണിക്കൂർ പരിശോധന)",
    valueText: "100–180+ arrests / sweep",
    valueTextMl: "100–180+ അറസ്റ്റ് / ഡ്രൈവ്",
    pct: 84,
    color: "#b45309",
    noteEn: "State-wide Kerala Police & DANSAF drives targeting retail & wholesale synthetic syndicates.",
    noteMl: "കേരള പോലീസും DANSAF-ഉം നടത്തുന്ന സംസ്ഥാനവ്യാപക പരിശോധനകൾ.",
  },
  {
    labelEn: "Urban Synthetic Surge (e.g., Kochi City Annual)",
    labelMl: "നഗരങ്ങളിലെ സിന്തറ്റിക് ലഹരി (കൊച്ചി സിറ്റി വാർഷികം)",
    valueText: "3,000+ NDPS cases / yr",
    valueTextMl: "3,000+ NDPS കേസ് / വർഷം",
    pct: 78,
    color: "#dc2626",
    noteEn: "Sharp shift from ganja to MDMA & methamphetamine smuggled via interstate corridors.",
    noteMl: "കഞ്ചാവിൽ നിന്ന് MDMA, മെത്താംഫെറ്റാമൈൻ തുടങ്ങിയ രാസലഹരിയിലേക്കുള്ള വർധന.",
  },
  {
    labelEn: "Free Govt Vimukthi Rehab Coverage",
    labelMl: "സൗജന്യ വിമുക്തി ഡി-അഡിക്ഷൻ കവറേജ്",
    valueText: "14 / 14 districts",
    valueTextMl: "14 / 14 ജില്ലകൾ",
    pct: 100,
    color: "#0f766e",
    noteEn: "Every Kerala district has a free government hospital-attached Vimukthi de-addiction centre (Helpline 14405).",
    noteMl: "എല്ലാ ജില്ലകളിലും സൗജന്യ സർക്കാർ ആശുപത്രി അനുബന്ധ വിമുക്തി കേന്ദ്രങ്ങളുണ്ട് (14405).",
  },
] as const;

export function vimukthiCentreToSearchHit(c: VimukthiCentre): SearchHit {
  return {
    id: c.id,
    title: `Vimukthi De-Addiction — ${c.hospitalEn}`,
    titleMl: `വിമുക്തി ഡി-അഡിക്ഷൻ — ${c.hospitalMl}`,
    subtitle: `${c.district} · Free Govt Treatment · Helpline 14405`,
    subtitleMl: `${c.districtMl} · സൗജന്യ സർക്കാർ ചികിത്സ · 14405`,
    kind: "university",
    lon: c.lon,
    lat: c.lat,
    zoom: 13.4,
  };
}

/**
 * Formats a factual, non-defamatory anonymous tip message for direct handoff to
 * Kerala Police Yodhav WhatsApp (9995966666). Zero data is stored on Ashareeri.
 */
export function buildYodhavTipWhatsAppUrl(params: {
  lat: number;
  lon: number;
  district: string;
  landmark?: string;
  lang: Language;
}): string {
  const cleanLandmark = (params.landmark ?? "").trim().slice(0, 120);
  const coords = `${params.lat.toFixed(5)}, ${params.lon.toFixed(5)}`;
  const mapsLink = `https://maps.google.com/?q=${params.lat.toFixed(5)},${params.lon.toFixed(5)}`;
  const text =
    params.lang === "ml"
      ? [
          "രഹസ്യ ലഹരി വിവരം (യോദ്ധാവ് / കേരള പോലീസ്):",
          `ജില്ല: ${params.district}`,
          cleanLandmark ? `സ്ഥലം / അടയാളം: ${cleanLandmark}` : null,
          `ലൊക്കേഷൻ: ${coords}`,
          `മാപ്പ്: ${mapsLink}`,
          "വിവരം: [കണ്ട സംശയാസ്പദമായ കാര്യം ഇവിടെ ചേർക്കുക]",
        ]
          .filter(Boolean)
          .join("\n")
      : [
          "Confidential Anti-Drug Tip (Yodhav / Kerala Police):",
          `District: ${params.district}`,
          cleanLandmark ? `Landmark / Area: ${cleanLandmark}` : null,
          `Coordinates: ${coords}`,
          `Map: ${mapsLink}`,
          "Observation: [Describe suspected activity factually here]",
        ]
          .filter(Boolean)
          .join("\n");

  return `https://wa.me/919995966666?text=${encodeURIComponent(text)}`;
}

/**
 * Generates ready-to-file RTI Act 2005 Sec. 6(1) drafts targeting the systemic
 * Kerala High Court NDPS bottlenecks (FSL delays, School Protection Groups, Special NDPS Courts).
 */
export function buildAntiDrugRtiDraft(
  id: "fsl" | "school" | "ndps_court",
  district: string,
  lang: Language,
): AntiDrugRtiDraft {
  const isMl = lang === "ml";
  const portalUrl = "https://rtionline.kerala.gov.in/";

  if (id === "fsl") {
    return {
      id,
      labelEn: "FSL Delays & Vacancies RTI",
      labelMl: "ഫോറൻസിക് ലാബ് (FSL) RTI",
      authorityEn: "Public Information Officer, Forensic Science Laboratory / Home Dept, Kerala",
      authorityMl: "പബ്ലിക് ഇൻഫർമേഷൻ ഓഫീസർ, ഫോറൻസിക് സയൻസ് ലബോറട്ടറി / ആഭ്യന്തര വകുപ്പ്",
      portalUrl,
      draftText: isMl
        ? `വിവരാവകാശ നിയമം 2005, സെക്ഷൻ 6(1) പ്രകാരമുള്ള അപേക്ഷ\n\nവിഷയം: ${district} ജില്ലയിലെ NDPS രാസപരിശോധനാ ഫലങ്ങളുടെ കാലതാമസവും FSL ഒഴിവുകളും\n\n1. ${district} ജില്ലയുമായി ബന്ധപ്പെട്ട റീജിയണൽ ഫോറൻസിക് സയൻസ് ലാബിൽ (RFSL) 60 ദിവസത്തിലധികമായി കെട്ടിക്കിടക്കുന്ന NDPS സാമ്പിളുകളുടെ എണ്ണം എത്ര?\n2. നിലവിൽ RFSL-ൽ അനുവദിക്കപ്പെട്ട സയന്റിഫിക് ഓഫീസർ തസ്തികകളും ഒഴിഞ്ഞുകിടക്കുന്ന തസ്തികകളും എത്ര?\n3. കഴിഞ്ഞ 12 മാസത്തിനിടെ രാസപരിശോധനാ റിപ്പോർട്ട് വൈകിയതിനാൽ ഡിഫോൾട്ട് ജാമ്യം ലഭിച്ച NDPS കേസുകളുടെ വിവരങ്ങൾ നൽകുക.`
        : `Application under Section 6(1), Right to Information Act, 2005\n\nSubject: Pending NDPS Forensic Samples & RFSL Scientific Officer Vacancies (${district})\n\n1. How many NDPS chemical analysis samples from ${district} Police/Excise are currently pending beyond 60 days at the Regional Forensic Science Laboratory?\n2. What is the sanctioned vs. currently vacant strength of Scientific Officers and Assistants in the narcotics division?\n3. What steps have been taken pursuant to Kerala High Court suo motu orders to clear NDPS forensic backlogs?`,
    };
  }

  if (id === "school") {
    return {
      id,
      labelEn: "School 100-Yard Safety RTI",
      labelMl: "സ്കൂൾ പരിസര സുരക്ഷാ RTI",
      authorityEn: `Public Information Officer, District Police Chief / DEO, ${district}`,
      authorityMl: `പബ്ലിക് ഇൻഫർമേഷൻ ഓഫീസർ, ജില്ലാ പോലീസ് മേധാവി / ഡി.ഇ.ഒ, ${district}`,
      portalUrl,
      draftText: isMl
        ? `വിവരാവകാശ നിയമം 2005, സെക്ഷൻ 6(1) പ്രകാരമുള്ള അപേക്ഷ\n\nവിഷയം: ${district} ജില്ലയിലെ സ്കൂൾ പ്രൊട്ടക്ഷൻ ഗ്രൂപ്പുകളും 100 യാർഡ് ലഹരി വിരുദ്ധ പരിശോധനകളും\n\n1. കഴിഞ്ഞ 90 ദിവസത്തിനിടെ ${district} ജില്ലയിലെ സ്കൂൾ/കോളേജ് പരിസരങ്ങളിൽ (100 യാർഡ് പരിധിയിൽ) നടത്തിയ COTPA / NDPS പരിശോധനകളുടെ എണ്ണവും എടുത്ത കേസുകളും എത്ര?\n2. ഹൈക്കോടതി നിർദേശപ്രകാരം രൂപീകരിച്ച സ്കൂൾ പ്രൊട്ടക്ഷൻ ഗ്രൂപ്പുകളുടെ യോഗങ്ങൾ എത്ര തവണ ചേർന്നു?\n3. സ്കൂൾ പരിസരങ്ങളിലെ ലഹരി വിരുദ്ധ പരാതികൾക്കായി ചുമതലപ്പെടുത്തിയ നോഡൽ ഓഫീസറുടെ തസ്തികയും ഔദ്യോഗിക ഫോൺ നമ്പറും നൽകുക.`
        : `Application under Section 6(1), Right to Information Act, 2005\n\nSubject: School Protection Groups & 100-Yard Campus Anti-Drug Enforcement (${district})\n\n1. How many COTPA / NDPS enforcement drives were conducted within 100 yards of schools and colleges in ${district} in the last 90 days, and how many cases were registered?\n2. How many School Protection Group review meetings were held in ${district} during the current academic term?\n3. Provide the designation and official helpline of the nodal officer for campus anti-drug complaints in ${district}.`,
    };
  }

  return {
    id,
    labelEn: "Special NDPS Court Status RTI",
    labelMl: "പ്രത്യേക NDPS കോടതി RTI",
    authorityEn: "Public Information Officer, Home / Law Department, Government of Kerala",
    authorityMl: "പബ്ലിക് ഇൻഫർമേഷൻ ഓഫീസർ, ആഭ്യന്തര / നിയമ വകുപ്പ്, കേരള സർക്കാർ",
    portalUrl,
    draftText: isMl
      ? `വിവരാവകാശ നിയമം 2005, സെക്ഷൻ 6(1) പ്രകാരമുള്ള അപേക്ഷ\n\nവിഷയം: കേരളത്തിലെ പ്രത്യേക NDPS കോടതികളുടെ പ്രവർത്തനവും കേസുകളുടെ തീർപ്പാക്കലും (${district})\n\n1. ഹൈക്കോടതി നിർദേശിച്ച പ്രത്യേക NDPS കോടതികളിൽ എത്ര എണ്ണം പൂർണതോതിൽ പ്രവർത്തനം ആരംഭിച്ചു?\n2. ${district} ജില്ലയിൽ വിചാരണ കാത്തുകിടക്കുന്ന വാണിജ്യ അളവിലുള്ള (Commercial Quantity) NDPS കേസുകളുടെ എണ്ണം എത്ര?\n3. കഴിഞ്ഞ 12 മാസത്തിനിടെ ശിക്ഷിക്കപ്പെട്ട കേസുകളുടെയും (Conviction) കുറ്റവിമുക്തമാക്കപ്പെട്ട കേസുകളുടെയും എണ്ണം നൽകുക.`
      : `Application under Section 6(1), Right to Information Act, 2005\n\nSubject: Operational Status & Trial Pendency of Special NDPS Courts (${district})\n\n1. Which of the Kerala High Court-mandated Exclusive Special NDPS Courts are currently operational with full judicial and prosecution staff?\n2. How many commercial-quantity NDPS cases from ${district} are currently pending trial for more than 1 year?\n3. What is the district-wise NDPS conviction vs. acquittal count for the last 12 months?`,
  };
}
