import { formatCount, formatDistrictMl, formatInrFromCrores, formatLsgTypeMl, STATUS_EXPLAINERS } from "./formatters";
import type { DistrictMeta, Language, LiveMarineTelemetry, LiveTelemetry, SearchHit, SelectedEntity } from "./types";

/**
 * Normalize legacy Malayalam ZWJ chillu encodings (e.g. ല്\u200d -> ൽ) into modern
 * atomic Unicode chillus so official government tables match user Malayalam input.
 */
export function normalizeMalayalamChillus(input: string): string {
  if (input.indexOf("\u200D") === -1 && input.indexOf("\u200C") === -1) {
    return input.trim();
  }
  return input
    .replace(/\u0D23\u0D4D\u200D/g, "ൺ")
    .replace(/\u0D28\u0D4D\u200D/g, "ൻ")
    .replace(/\u0D30\u0D4D\u200D/g, "ർ")
    .replace(/\u0D32\u0D4D\u200D/g, "ൽ")
    .replace(/\u0D33\u0D4D\u200D/g, "ൾ")
    .replace(/\u200C|\u200D/g, "")
    .trim();
}

const DIGRAPH_MAP: Record<string, string> = {
  ck: "k",
  zh: "l",
  th: "t",
  dh: "d",
  ph: "f",
  bh: "b",
  gh: "g",
  kh: "k",
  ch: "c",
  sh: "s",
};

/**
 * Produces a Manglish-tolerant phonetic key for Kerala place names.
 * Example: "Mundakkal", "Mundekkal", "Mundackal", and "Mundakal" all map to "mndkl",
 * bridging official Delimitation spellings with everyday Kerala spellings.
 */
export function keralaPhoneticKey(input: string): string {
  const clean = normalizeMalayalamChillus(input)
    .toLowerCase()
    .replace(/[^a-z0-9\u0D00-\u0D7F\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "";

  const hasMl = /[\u0D00-\u0D7F]/.test(clean);
  const latinSource = hasMl ? clean.replace(/[\u0D00-\u0D7F]+/g, " ") : clean;
  const latinPart = latinSource
    .replace(/ck|zh|th|dh|ph|bh|gh|kh|ch|sh/g, (m) => DIGRAPH_MAP[m] ?? m)
    .replace(/([a-z])\1+/g, "$1")
    .replace(/[aeiouy]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!hasMl) return latinPart;

  const mlPart = clean
    .replace(/[a-z0-9]+/g, " ")
    .replace(/യ്ക്ക/g, "ക്ക")
    .replace(/യ്ക/g, "ക")
    .replace(/\s+/g, " ")
    .trim();

  return latinPart && mlPart ? `${latinPart} ${mlPart}` : latinPart || mlPart;
}

export function normalizeSearchText(input: string): string {
  return normalizeMalayalamChillus(input).toLowerCase().replace(/\s+/g, " ").trim();
}

interface CachedSearchKeys {
  titleNorm?: string;
  searchPhonetic?: string;
  searchNorm?: string;
}

interface CorpusColumnCache {
  entries: Array<CachedSearchKeys | undefined>;
}

const ITEM_KEY_CACHE = new WeakMap<SearchHit, CachedSearchKeys>();
const CORPUS_COLUMN_CACHE = new WeakMap<readonly SearchHit[], CorpusColumnCache>();

function getOrCreateItemCache(item: SearchHit): CachedSearchKeys {
  let cached = ITEM_KEY_CACHE.get(item);
  if (!cached) {
    cached = {};
    ITEM_KEY_CACHE.set(item, cached);
  }
  return cached;
}

function getPayloadNotes(item: SearchHit): string {
  return item.payload && "notes" in item.payload && typeof item.payload.notes === "string"
    ? item.payload.notes
    : "";
}

/**
 * Pre-warms normalized & phonetic search keys for a slice of SearchHits inside
 * the private WeakMap so background chunked hydration keeps keystrokes < 10ms
 * without mutating SearchHit domain objects.
 */
export function prewarmSearchCorpusSlice(items: readonly SearchHit[]): void {
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]!;
    const cache = getOrCreateItemCache(item);
    const notes = getPayloadNotes(item);
    cache.titleNorm ??= normalizeSearchText(item.title);
    cache.searchPhonetic ??= keralaPhoneticKey(`${item.title} ${item.titleMl ?? ""} ${notes}`);
    cache.searchNorm ??= normalizeSearchText(`${item.title} ${item.titleMl ?? ""} ${item.subtitle} ${notes}`);
  }
}

/**
 * Ranks local Kerala search hits so exact/prefix matches beat substring matches
 * and Manglish/Malayalam phonetic variants (Mundakkal <-> Mundekkal) surface cleanly.
 * Uses a private columnar WeakMap index so warm searches over 25,000+ entries run
 * in single-digit milliseconds without mutating SearchHit objects.
 */
export function searchKeralaCorpus(corpus: SearchHit[], rawQuery: string, limit = 12): SearchHit[] {
  const qNorm = normalizeSearchText(rawQuery);
  if (qNorm.length < 2) return [];
  const qPhon = keralaPhoneticKey(rawQuery);

  let col = CORPUS_COLUMN_CACHE.get(corpus);
  if (!col || col.entries.length !== corpus.length) {
    col = { entries: new Array<CachedSearchKeys | undefined>(corpus.length) };
    CORPUS_COLUMN_CACHE.set(corpus, col);
  }
  const entries = col.entries;

  const scored: Array<{ score: number; hit: SearchHit }> = [];

  for (let i = 0; i < corpus.length; i += 1) {
    const item = corpus[i]!;
    const cache = (entries[i] ??= getOrCreateItemCache(item));
    const titleNorm = (cache.titleNorm ??= normalizeSearchText(item.title));

    let score = 0;
    if (titleNorm === qNorm || titleNorm.startsWith(`${qNorm} `)) {
      score = 100;
    } else if (titleNorm.startsWith(qNorm)) {
      score = 88;
    } else if (titleNorm.includes(qNorm)) {
      score = 72;
    } else {
      if (qPhon.length >= 3) {
        const textPhon = (cache.searchPhonetic ??= keralaPhoneticKey(
          `${item.title} ${item.titleMl ?? ""} ${getPayloadNotes(item)}`,
        ));
        if (textPhon === qPhon || textPhon.startsWith(qPhon)) {
          // Catches Kerala spelling shifts like "Mundakkal" -> "Mundekkal" (Kollam Corp Ward 43)
          score = 80;
        } else if (qPhon.length >= 4 && textPhon.includes(qPhon)) {
          score = 60;
        }
      }
      if (score === 0) {
        const textNorm = (cache.searchNorm ??= normalizeSearchText(
          `${item.title} ${item.titleMl ?? ""} ${item.subtitle} ${getPayloadNotes(item)}`,
        ));
        if (textNorm.includes(qNorm)) {
          score = 45;
        }
      }
    }

    if (score > 0) {
      // Slightly prefer civic administrative units (district, lsgi, ward) over distant substring hits
      if (item.kind === "district") score += 6;
      else if (item.kind === "lsgi") score += 4;
      else if (item.kind === "ward") score += 3;
      scored.push({ score, hit: item });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.hit.title.localeCompare(b.hit.title));
  return scored.slice(0, limit).map((s) => s.hit);
}

const AGENCY_PLAIN_MAP: Record<string, { en: string; ml: string }> = {
  PWD: {
    en: "Kerala Public Works Department (State highways, major roads, bridges & public buildings)",
    ml: "കേരള പൊതുമരാമത്ത് വകുപ്പ് (സംസ്ഥാന പാതകൾ, പ്രധാന റോഡുകൾ, പാലങ്ങൾ, സർക്കാർ കെട്ടിടങ്ങൾ)",
  },
  KRFB: {
    en: "Kerala Road Fund Board (manages major KIIFB-funded road widening & highway upgrades)",
    ml: "കേരള റോഡ് ഫണ്ട് ബോർഡ് (കിഫ്ബി ധനസഹായമുള്ള പ്രധാന റോഡ് വികസനവും നവീകരണവും)",
  },
  KWA: {
    en: "Kerala Water Authority (drinking water pipelines, treatment plants & public taps)",
    ml: "കേരള വാട്ടർ അതോറിറ്റി (കുടിവെള്ള പൈപ്പുകളും ജലവിതരണ പദ്ധതികളും)",
  },
  KSEB: {
    en: "Kerala State Electricity Board (power lines, substations, transformers & hydro dams)",
    ml: "കേരള സംസ്ഥാന വൈദ്യുതി ബോർഡ് (വൈദ്യുതി വിതരണവും ജലവൈദ്യുത പദ്ധതികളും)",
  },
  KIIFB: {
    en: "Kerala Infrastructure Investment Fund Board (State fund financing large roads, schools & hospitals)",
    ml: "കേരള അടിസ്ഥാന സൗകര്യ നിക്ഷേപ നിധി ബോർഡ് — വലിയ റോഡുകൾ, സ്കൂളുകൾ, ആശുപത്രികൾ എന്നിവയ്ക്ക് പണം നൽകുന്ന സംസ്ഥാന സംവിധാനം",
  },
  KITE: {
    en: "Kerala Infrastructure and Technology for Education (public school smart classrooms & labs)",
    ml: "കൈറ്റ് (പൊതുവിദ്യാലയങ്ങളിലെ സ്മാർട്ട് ക്ലാസ് മുറികളും ലാബുകളും)",
  },
  INKEL: {
    en: "INKEL Ltd (Kerala government-backed infrastructure implementation agency)",
    ml: "ഇങ്കൽ (കേരള സർക്കാർ പിന്തുണയുള്ള അടിസ്ഥാന സൗകര്യ നിർമാണ ഏജൻസി)",
  },
  KSEBL: {
    en: "Kerala State Electricity Board Ltd",
    ml: "കേരള സംസ്ഥാന വൈദ്യുതി ബോർഡ്",
  },
  HEALTH: {
    en: "Kerala Health & Family Welfare Department (Taluk/District hospitals, medical colleges & clinics)",
    ml: "ആരോഗ്യ വകുപ്പ് (സർക്കാർ ആശുപത്രികൾ, മെഡിക്കൽ കോളേജുകൾ, പ്രാഥമികാരോഗ്യ കേന്ദ്രങ്ങൾ)",
  },
  EDUCATION: {
    en: "General / Higher Education Department (government schools, colleges & laboratories)",
    ml: "വിദ്യാഭ്യാസ വകുപ്പ് (സർക്കാർ സ്കൂളുകൾ, കോളേജുകൾ, ലാബുകൾ)",
  },
  IRRIGATION: {
    en: "Irrigation Department (canals, check dams, coastal seawalls & flood protection)",
    ml: "ജലസേചന വകുപ്പ് (കനാലുകൾ, തടയണകൾ, കടൽഭിത്തികൾ, പ്രളയപ്രതിരോധം)",
  },
  LSGD: {
    en: "Local Self Government Department (Panchayats, Municipalities & Corporations)",
    ml: "തദ്ദേശ സ്വയംഭരണ വകുപ്പ് (പഞ്ചായത്തുകൾ, നഗരസഭകൾ, കോർപറേഷനുകൾ)",
  },
};

export function decodeAgency(raw: string, lang: Language): string | null {
  const upper = raw.toUpperCase();
  for (const [code, desc] of Object.entries(AGENCY_PLAIN_MAP)) {
    if (upper.includes(code)) {
      return lang === "ml" ? desc.ml : desc.en;
    }
  }
  return null;
}

export interface CitizenBrief {
  summaryTitle: string;
  plainHeadline: string;
  bullets: Array<{ label: string; text: string }>;
  jargonTerms: Array<{ term: string; meaning: string }>;
}

/**
 * Translates raw government registers into layman-friendly, zero-jargon English
 * and accurate Malayalam explanations before technical details are expanded on demand.
 */
export function buildCitizenBrief(
  entity: SelectedEntity,
  lang: Language,
  distMeta: DistrictMeta | null,
): CitizenBrief {
  const isMl = lang === "ml";
  const summaryTitle = isMl ? "ലളിതമായി പറഞ്ഞാൽ" : "In Simple Words";

  if (entity.kind === "weather") {
    const distMl = formatDistrictMl(entity.district);
    const todayMm = entity.todayRainMm ?? 0;
    const todayProb = Math.max(entity.rainProbPct, entity.todayRainProbPct ?? 0);
    const peakNoteEn = entity.peakRainHourIst ? ` (peak expected around ${entity.peakRainHourIst})` : "";
    const peakNoteMl = entity.peakRainHourIst ? ` (${entity.peakRainHourIst} മണിയോടെ കൂടുതൽ സാധ്യത)` : "";
    const condEn = entity.isRaining
      ? `Active rainfall detected (${entity.rainMm > 0 ? `${entity.rainMm} mm/h` : "ground METAR / convective showers"} · ${todayMm.toFixed(1)} mm forecast today)`
      : todayMm >= 0.4 || todayProb >= 50
        ? `Rain forecast today: ${todayMm.toFixed(1)} mm (${todayProb}% peak probability)${peakNoteEn}`
        : `${entity.cloudPct ?? "—"}% sky cover · ${todayProb}% today rain chance`;
    const condMl = entity.isRaining
      ? `സജീവ മഴ രേഖപ്പെടുത്തി (${entity.rainMm > 0 ? `${entity.rainMm} മി.മീ/മണിക്കൂർ` : "തത്സമയ മഴ"} · ഇന്ന് ആകെ ~${todayMm.toFixed(1)} മി.മീ)`
      : todayMm >= 0.4 || todayProb >= 50
        ? `ഇന്ന് മഴയ്ക്ക് സാധ്യത: ~${todayMm.toFixed(1)} മി.മീ (${todayProb}% സാധ്യത)${peakNoteMl}`
        : `${entity.cloudPct ?? "—"}% മേഘാവരണം · ഇന്ന് ${todayProb}% മഴ സാധ്യത`;
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ തത്സമയ കാലാവസ്ഥ: ${entity.tempC !== null ? `${entity.tempC}°C` : "—"} — ${condMl}.`
        : `Live weather in ${entity.district} District: ${entity.tempC !== null ? `${entity.tempC}°C` : "—"} — ${condEn}.`,
      bullets: [
        {
          label: isMl ? "അന്താരാഷ്ട്ര മോഡലുകളും IMD ഡോപ്ലർ റഡാറും" : "International consensus + IMD Doppler radar",
          text: isMl
            ? "യൂറോപ്യൻ ECMWF, യു.എസ് NOAA GFS, ജർമൻ DWD ICON അന്താരാഷ്ട്ര മോഡലുകളും കേരളത്തിലെ 4 വിമാനത്താവള METAR ഗ്രൗണ്ട് സ്റ്റേഷനുകളും (VOTV/VOCI/VOCL/VOKN) IMD തിരുവനന്തപുരം/കൊച്ചി ഡോപ്ലർ വെതർ റഡാറും സംയോജിപ്പിച്ചാണ് വിവരങ്ങൾ കാണിക്കുന്നത്."
            : "Calibrated live from European ECMWF, US NOAA GFS, and German DWD ICON numerical models, grounded with physical airport METAR weather stations (VOTV/VOCI/VOCL/VOKN) and live IMD Thiruvananthapuram & Kochi Doppler Weather Radar scans below.",
        },
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "rail-station") {
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `സതേൺ റെയിൽവേ സ്റ്റേഷൻ: ${entity.nameMl} (${entity.code}) · ${formatDistrictMl(entity.district)}.`
        : `Southern Railway Station: ${entity.name} (${entity.code}) · ${entity.district}.`,
      bullets: [
        {
          label: isMl ? "സ്റ്റേഷൻ കോഡ്" : "IRCTC / Station Code",
          text: `${entity.code} · Southern Railway`,
        },
        {
          label: isMl ? "ഹെൽപ്പ്‌ലൈൻ" : "Railway Safety & Enquiry",
          text: isMl
            ? "റെയിൽമദദ് 139 · RPF സുരക്ഷ 182 · കേരള GRP വാട്സ്ആപ്പ് 9846200100"
            : "RailMadad 139 · RPF Security 182 · Kerala GRP WhatsApp 9846200100",
        },
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "train") {
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `കേരള റെയിൽ പാതയിൽ ഓടുന്ന ട്രെയിൻ: ${entity.number} ${entity.nameMl} (${entity.category}).`
        : `Scheduled Kerala train on track: ${entity.number} ${entity.name} (${entity.category}).`,
      bullets: [
        {
          label: isMl ? "റൂട്ട്" : "Route",
          text: `${entity.source} → ${entity.destination}`,
        },
        {
          label: isMl ? "അടുത്ത സ്റ്റോപ്പ്" : "Next Stop (IST)",
          text: `${entity.nextStationName} (${entity.nextStation}) · ETA ${entity.nextEtaIst}`,
        },
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "maritime-activity") {
    const labelMap: Record<typeof entity.eventType, { en: string; ml: string }> = {
      port_visit: { en: "Port Visit / Docked Vessel", ml: "തുറമുഖ സന്ദർശനം / കപ്പൽ" },
      sar_dark: { en: "SAR Dark Vessel (AIS Off)", ml: "SAR റഡാർ കപ്പൽ (AIS ഓഫ്)" },
      ais_gap: { en: "AIS Transponder Gap", ml: "AIS സിഗ്നൽ വിച്ഛേദം" },
      encounter: { en: "At-Sea Vessel Encounter", ml: "കടലിലെ കപ്പൽ സമ്പർക്കം" },
      loitering: { en: "Offshore Loitering", ml: "കടലിൽ ദീർഘനേരം നിലയുറപ്പിക്കൽ" },
      fishing: { en: "Apparent Fishing Activity", ml: "മത്സ്യബന്ധന പ്രവർത്തനം" },
    };
    const ev = labelMap[entity.eventType];
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `കേരള EEZ / അറബിക്കടൽ നിരീക്ഷണം: ${entity.vesselName} — ${ev.ml}.`
        : `Kerala EEZ / Arabian Sea monitoring: ${entity.vesselName} — ${ev.en}.`,
      bullets: [
        {
          label: isMl ? "ഉറവിടം" : "Source",
          text: entity.source === "gfw-sar-v3" ? "Global Fishing Watch Sentinel-1 SAR" : "Global Fishing Watch Satellite AIS v3",
        },
        ...(entity.flag
          ? [{ label: isMl ? "പതാക (Flag)" : "Flag State", text: entity.flag }]
          : []),
        ...(entity.distanceFromShoreKm !== null
          ? [{ label: isMl ? "തീരത്തുനിന്നുള്ള ദൂരം" : "Offshore Distance", text: `${entity.distanceFromShoreKm} km` }]
          : []),
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "aircraft") {
    const altTxt = entity.onGround
      ? isMl ? "നിലത്ത് (On Ground)" : "On ground"
      : entity.altitudeFt !== null
        ? `${formatCount(entity.altitudeFt)} ft`
        : "—";
    const spdTxt = entity.speedKts !== null ? `${entity.speedKts} kts (~${Math.round(entity.speedKts * 1.852)} km/h)` : "—";
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `കേരള ആകാശത്ത് തത്സമയം പറക്കുന്ന വിമാനം: ${entity.callsign}${entity.aircraftType ? ` (${entity.aircraftType})` : ""}.`
        : `Live aircraft tracked over Kerala airspace: ${entity.callsign}${entity.aircraftType ? ` (${entity.aircraftType})` : ""}.`,
      bullets: [
        {
          label: isMl ? "തത്സമയ ഉയരവും വേഗവും" : "Live altitude, speed & heading",
          text: isMl
            ? `ഉയരം: ${altTxt} · വേഗം: ${spdTxt} · ദിശ: ${entity.heading}° (തത്സമയ ADS-B സിഗ്നൽ: ${entity.source}).`
            : `Altitude: ${altTxt} · Ground speed: ${spdTxt} · Heading: ${entity.heading}° (Live open ADS-B feed: ${entity.source}).`,
        },
        {
          label: isMl ? "വ്യോമയാന നിയന്ത്രണം" : "Airspace oversight",
          text: isMl
            ? "എയർപോർട്ട്സ് അതോറിറ്റി ഓഫ് ഇന്ത്യ (AAI) എയർ ട്രാഫിക് കൺട്രോളും ഡി.ജി.സി.എയും (DGCA) ആണ് വ്യോമഗതാഗത സുരക്ഷ നിയന്ത്രിക്കുന്നത്."
            : "Airspace separation and safety are governed by Airports Authority of India (ATC) and DGCA.",
        },
      ],
      jargonTerms: [
        {
          term: "ADS-B",
          meaning: isMl
            ? "വിമാനങ്ങൾ സ്വയം പ്രക്ഷേപണം ചെയ്യുന്ന തുറന്ന ജി.പി.എസ് ലൊക്കേഷൻ, ഉയരം, വേഗത സിഗ്നൽ."
            : "Automatic Dependent Surveillance–Broadcast — open GPS position, altitude, and velocity broadcasts from aircraft.",
        },
      ],
    };
  }

  if (entity.kind === "airport") {
    const distMl = formatDistrictMl(entity.district);
    const hasIata = Boolean(entity.iata && /^[A-Z]{3}$/.test(entity.iata));
    const codeTag = hasIata ? `${entity.iata} / ${entity.icao}` : entity.icao;
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ ${entity.nameMl || entity.name}${codeTag ? ` (${codeTag})` : ""}.`
        : `${entity.name}${codeTag ? ` (${codeTag})` : ""} in ${entity.district} District — ${entity.category}.`,
      bullets: [
        {
          label: isMl ? "വിമാനത്താവള വിവരങ്ങൾ" : "Operations & public governance",
          text: entity.notes,
        },
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "maritime") {
    const distMl = formatDistrictMl(entity.district);
    const subLabel =
      entity.subKind === "lighthouse"
        ? isMl ? "തീരദേശ ലൈറ്റ്ഹൗസ് (DGLL)" : "DGLL coastal navigation lighthouse"
        : entity.subKind === "water-metro"
          ? isMl ? "കൊച്ചി വാട്ടർ മെട്രോ ടെർമിനൽ" : "Kochi Water Metro electric ferry terminal"
          : entity.subKind === "jetty"
            ? isMl ? "സംസ്ഥാന ജലഗതാഗത ബോട്ട് ജെട്ടി" : "SWTD public backwater boat jetty"
            : entity.subKind === "harbour"
              ? isMl ? "മത്സ്യബന്ധന തുറമുഖം" : "Public fishing harbour"
              : isMl ? "തുറമുഖം" : "Commercial seaport";
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ ${entity.nameMl || entity.name} (${subLabel}) — ചുമതല: ${entity.authority}.`
        : `${entity.name} (${subLabel}) in ${entity.district} District — managed by ${entity.authority}.`,
      bullets: [
        {
          label: isMl ? "പ്രവർത്തനവും പൊതു സേവനങ്ങളും" : "Role & coastal activity",
          text: entity.notes,
        },
        {
          label: isMl ? "കപ്പൽ ഗതാഗതവും കടൽ സുരക്ഷയും" : "Live vessel traffic & sea alerts",
          text: isMl
            ? "താഴെയുള്ള തത്സമയ തിരമാല-സമുദ്ര താപനില വിവരങ്ങളും ഓപ്പൺസീമാപ്പ് കടൽ അടയാളങ്ങളും ലൈവ് AIS ഷിപ്പ് റഡാർ ലിങ്കുകളും പരിശോധിക്കാം."
            : "Inspect live Arabian Sea wave height, swell & currents below, switch on Nautical Seamarks, or open live port AIS vessel radar directly.",
        },
      ],
      jargonTerms: [
        {
          term: "AIS / OpenSeaMap",
          meaning: isMl
            ? "കപ്പലുകളുടെ തത്സമയ സ്ഥാനം (AIS) കാണിക്കുന്ന സംവിധാനവും തുറമുഖ/ലൈറ്റ്ഹൗസ് അടയാളങ്ങളും."
            : "Automatic Identification System for maritime vessel traffic, paired with open nautical seamarks (buoys, lighthouses, harbour approaches).",
        },
      ],
    };
  }

  if (entity.kind === "nhai-highway") {
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `കേന്ദ്ര സർക്കാർ (NHAI / MoRTH) വികസിപ്പിക്കുന്ന ${entity.routeCode} ദേശീയപാത ഇടനാഴിയാണ് ഇത്.`
        : `Union Government National Highway upgrade corridor (${entity.routeCode}) — ${entity.name}.`,
      bullets: [
        {
          label: isMl ? "പദ്ധതി വിവരങ്ങളും ഫണ്ടിംഗും" : "Upgrade scope & Union-State cost sharing",
          text: entity.notes,
        },
        {
          label: isMl ? "പരാതിയും വിവരാവകാശവും" : "Who to contact & Central RTI",
          text: isMl
            ? "ദേശീയപാത അറ്റകുറ്റപ്പണി, ടോൾ നിരക്ക്, സർവീസ് റോഡ് എന്നിവ കേന്ദ്ര NHAI പ്രോജക്ട് ഡയറക്ടറുടെ (PIU) കീഴിലാണ് (ഹെൽപ്‌ലൈൻ 1033; rtionline.gov.in)."
            : "Maintenance, toll tariffs, service roads, and safety barriers are handled by NHAI Project Implementation Units (Helpline: 1033 · Central RTI: rtionline.gov.in).",
        },
      ],
      jargonTerms: [
        {
          term: "NH-66 / NH-544 (Old NH-47)",
          meaning: isMl
            ? "പഴയ NH-47, NH-17 പാതകളെ പുനർനാമകരണം ചെയ്ത് ആറുവരിയാക്കുന്ന കേരളത്തിലെ പ്രധാന കേന്ദ്ര ദേശീയപാതകൾ."
            : "India's renumbered National Highways across Kerala: coastal NH-66 (old NH-17 & south NH-47) and Salem–Kochi NH-544 (old NH-47).",
        },
      ],
    };
  }

  if (entity.kind === "ksrtc") {
    const distMl = formatDistrictMl(entity.district);
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ ${entity.nameMl || entity.name} — കേരള സ്റ്റേറ്റ് റോഡ് ട്രാൻസ്പോർട്ട് കോർപറേഷൻ (KSRTC).`
        : `${entity.name} in ${entity.district} District — part of Kerala's public KSRTC / Swift bus network.`,
      bullets: [
        {
          label: isMl ? "ഡിപ്പോ വിവരങ്ങളും റൂട്ടുകളും" : "Depot services & live network",
          text: entity.notes,
        },
        {
          label: isMl ? "തത്സമയ KSRTC സ്വിഫ്റ്റ് കണക്ക്" : "Synced KSRTC Swift coverage",
          text: isMl
            ? `സംസ്ഥാനവ്യാപകമായി ${formatCount(entity.stopsTotal)} സ്റ്റോപ്പുകളും ${formatCount(entity.routesTotal)} അന്തർജില്ലാ/അന്തർസംസ്ഥാന റൂട്ടുകളും ഓൺലൈൻ സ്വിഫ്റ്റ് ശൃംഖലയിലുണ്ട്.`
            : `Live KSRTC Swift feed lists ${formatCount(entity.stopsTotal)} active stops/depots and ${formatCount(entity.routesTotal)} origin-destination bus corridors across Kerala & interstate routes.`,
        },
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "public-industry") {
    const kindNote =
      entity.subKind === "waste"
        ? isMl ? "പൊതു മാലിന്യ സംസ്കരണ കേന്ദ്രം" : "Taxpayer-funded public waste management facility"
        : entity.subKind === "substation"
          ? isMl ? "KSEB വൈദ്യുതി സബ്‌സ്റ്റേഷൻ" : "KSEB electrical substation"
        : entity.subKind === "solar-farm"
          ? isMl ? "പൊതുമേഖലാ സോളാർ / പുനരുപയോഗ ഊർജ പാർക്ക്" : "Public utility-scale solar / renewable energy farm"
          : entity.subKind === "industrial-park"
            ? isMl ? "പൊതുമേഖലാ ഇൻഡസ്ട്രിയൽ പാർക്ക് (KINFRA / KSIDC)" : "Public industrial infrastructure park (KINFRA / KSIDC)"
            : isMl ? "പൊതുമേഖലാ ഫാക്ടറി (PSU)" : "Public Sector Undertaking (PSU) factory";
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${formatDistrictMl(entity.district)} ജില്ലയിലെ ${entity.nameMl || entity.name} (${kindNote}) — ${entity.authority}.`
        : `${entity.name} (${kindNote}) in ${entity.district} District — administered by ${entity.authority}.`,
      bullets: [
        {
          label: isMl ? "നികുതിദായക പ്രാധാന്യം" : "Taxpayer & public impact",
          text: entity.notes,
        },
        entity.subKind === "substation"
          ? {
              label: isMl ? "പരാതി & നിയന്ത്രണം" : "Complaints & regulation",
              text: isMl
                ? "വൈദ്യുതി മുടക്കം 1912-ൽ അറിയിക്കാം; പരിഹാരമില്ലെങ്കിൽ CGRF, തുടർന്ന് ഇലക്ട്രിസിറ്റി ഓംബുഡ്സ്മാൻ. സേവന നിലവാരം KSERC നിയന്ത്രിക്കുന്നു."
                : "Report outages on 1912; unresolved complaints go to the CGRF, then the Electricity Ombudsman. Supply standards are regulated by KSERC.",
            }
          : {
              label: isMl ? "ഓഡിറ്റും മലിനീകരണ നിരീക്ഷണവും" : "Public audit & pollution oversight",
              text: isMl
                ? "പൊതുമേഖലാ ഫാക്ടറികളുടെ ലാഭ-നഷ്ട കണക്കുകൾ സി.എ.ജിയും (CAG) സാമ്പത്തിക അവലോകനവും പരിശോധിക്കുന്നു; മാലിന്യ/വായു നിലവാരം KSPCB നിരീക്ഷിക്കുന്നു."
                : "Subject to RTI Act 2005, CAG / State Economic Review financial audits, and Kerala State Pollution Control Board (KSPCB) environmental compliance.",
            },
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "forest") {
    const distMl = formatDistrictMl(entity.district);
    const kindNote =
      entity.subKind === "st-settlement"
        ? isMl
          ? "വനാവകാശ നിയമപ്രകാരം (FRA 2006) സംരക്ഷിതമായ ഗോത്ര സമൂഹ വനമേഖല"
          : "Indigenous forest community settlement protected under Forest Rights Act, 2006"
        : entity.subKind === "encroachment-audit"
          ? isMl
            ? "വനഭൂമി കയ്യേറ്റ & അതിർത്തി ഓഡിറ്റ് മേഖല"
            : "Documented forest boundary, lease-resumption & encroachment audit zone"
          : entity.subKind === "conflict-corridor"
            ? isMl
              ? "വന്യജീവി സംഘർഷ ദുരന്തമേഖല (KFD / KSDMA)"
              : "Documented Human-Wildlife Conflict hotspot (Kerala State-Specific Disaster)"
            : isMl
              ? "സംരക്ഷിത വനമേഖല / വന്യജീവി സങ്കേതം"
              : "Statutory Protected Forest / Wildlife Sanctuary / Tiger Reserve";
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ ${entity.nameMl || entity.name} (${kindNote}).`
        : `${entity.name} (${kindNote}) in ${entity.district} District.`,
      bullets: [
        {
          label: isMl ? "ഔദ്യോഗിക രേഖ & നിലവിലെ സ്ഥിതി" : "Documented public record & status",
          text: entity.notes,
        },
        {
          label: isMl ? "വന്യജീവി അടിയന്തര സഹായം & വനാവകാശം" : "24x7 Forest Helpline & Statutory Rights",
          text: isMl
            ? "കേരള വനം വകുപ്പ് 24x7 വന്യജീവി ഹെൽപ്‌ലൈൻ: 1800-425-4733. ഗോത്ര സമൂഹ വനാവകാശം (FRA 2006), അതിർത്തി സർവേ, നഷ്ടപരിഹാര വിവരങ്ങൾക്കായി താഴെയുള്ള RTI അപേക്ഷ ഉപയോഗിക്കാം."
            : "Kerala Forest Dept. 24x7 Wildlife Conflict Helpline: 1800-425-4733. Track FRA 2006 community titles, boundary/EFL surveys, and crop/wildlife ex-gratia records via RTI Sec. 6(1) below.",
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "വനാവകാശ നിയമം 2006 (FRA)" : "FRA 2006 (Forest Rights Act)",
          meaning: isMl
            ? "വനങ്ങളിൽ തലമുറകളായി താമസിക്കുന്ന ഗോത്ര സമൂഹങ്ങൾക്ക് വ്യക്തിഗത-സാമൂഹിക വനാവകാശവും (IFR/CFR) സംരക്ഷണവും ഉറപ്പാക്കുന്ന കേന്ദ്ര നിയമം."
            : "Central law recognizing Individual (IFR) and Community Forest Resource (CFR) rights of Indigenous forest communities and traditional forest dwellers.",
        },
      ],
    };
  }

  if (entity.kind === "ecology") {
    const distMl = formatDistrictMl(entity.district);
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ പരിസ്ഥിതി / കൃഷി കേന്ദ്രം: ${entity.nameMl || entity.name} (${entity.category}).`
        : `${entity.name} (${entity.category}) in ${entity.district} District.`,
      bullets: [
        {
          label: isMl ? "ഇത് എന്തിന് പ്രധാനമാണ്?" : "Ecological & farming value",
          text: entity.notes,
        },
        {
          label: isMl ? "മണ്ണ് പരിശോധനയും കൃഷി സേവനങ്ങളും" : "Soil fertility & Krishi Bhavan services",
          text: isMl
            ? "കേരളത്തിലെ 65% മണ്ണും അമ്ലത്വമുള്ള ചെങ്കൽ മണ്ണാണ് (pH 4.5–5.8). നിങ്ങളുടെ സ്ഥലത്തെ മണ്ണ് പരിശോധിക്കാൻ keralasoils.gov.in അല്ലെങ്കിൽ പ്രാദേശിക കൃഷിഭവൻ (AIMS) സന്ദർശിക്കാം."
            : "Around 65% of Kerala's laterite soils are naturally acidic (pH 4.5–5.8). Farmers and homeowners can check Soil Health Cards and lime/organic recommendations via keralasoils.gov.in or local Krishi Bhavan (AIMS).",
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "മിയാവാക്കി വനം (Miyawaki)" : "Miyawaki Micro-Forest",
          meaning: isMl
            ? "ചെറിയ സ്ഥലത്ത് തദ്ദേശീയ മരങ്ങൾ ഇടതിങ്ങി നട്ട് 2–3 വർഷം കൊണ്ട് സ്വയം വളരുന്ന സ്വാഭാവിക വനം സൃഷ്ടിക്കുന്ന രീതി."
            : "Ultra-dense planting of native multi-layer species that grows a self-sustaining cooling micro-forest up to 10× faster in urban plots.",
        },
      ],
    };
  }

  if (entity.kind === "taluk") {
    const distMl = formatDistrictMl(entity.district);
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ ${entity.name} റവന്യൂ താലൂക്കാണ് ഇത്.`
        : `${entity.name} Revenue Taluk in ${entity.district} District — the administrative hub for land records, certificates, and disaster relief.`,
      bullets: [
        {
          label: isMl ? "താലൂക്ക് ഓഫീസ് ചുമതലകൾ" : "What public services are handled here?",
          text: isMl
            ? "ഭൂനികുതി, പോക്കുവരവ്, എന്റെ ഭൂമി ഡിജിറ്റൽ റീസർവേ, ഇ-ഡിസ്ട്രിക്റ്റ് വരുമാന/ജാതി/കൈവശ സർട്ടിഫിക്കറ്റുകൾ, പ്രകൃതിക്ഷോഭ നഷ്ടപരിഹാരം എന്നിവ താലൂക്ക് തഹസിൽദാരുടെ കീഴിലാണ്."
            : "Land tax, mutation, Ente Bhoomi digital resurvey camps, eDistrict income/caste/possession certificates, and Taluk disaster control rooms are managed under the Tahsildar.",
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "എന്റെ ഭൂമി (Ente Bhoomi)" : "Ente Bhoomi Digital Resurvey",
          meaning: isMl
            ? "കേരളത്തിലെ വില്ലേജുകളിൽ അത്യാധുനിക സർവേയിലൂടെ ഡിജിറ്റൽ ഭൂരേഖകൾ തയ്യാറാക്കുന്ന സർക്കാർ പോർട്ടൽ."
            : "Kerala's official digital land-record portal showing surveyed villages (Section 9(2) maps) and boundary grievance camps.",
        },
      ],
    };
  }

  if (entity.kind === "university") {
    const distMl = formatDistrictMl(entity.district);
    const catLower = entity.category.toLowerCase();
    const isMed = catLower.includes("medical college");
    const isEngg = catLower.includes("engineering college");
    const isIni = /national importance|central|isro|csir|dbt|autonomous research/i.test(entity.category);
    const catMl = isMed
      ? "ഗവ. മെഡിക്കൽ കോളേജ്"
      : isEngg
        ? "ഗവ. എൻജിനീയറിംഗ് കോളേജ്"
        : isIni
          ? "ദേശീയ പ്രാധാന്യമുള്ള / കേന്ദ്ര സ്ഥാപനം"
          : "പൊതു സർവകലാശാല";
    const rtiNoteMl = isMed
      ? "MBBS/PG സീറ്റുകൾ, ആശുപത്രി സേവനങ്ങൾ, ഫീസ് ഘടന, സർക്കാർ ഗ്രാന്റുകൾ എന്നിവ DME / KUHS പോർട്ടലിലും വിവരാവകാശ (RTI) വഴിയും പരിശോധിക്കാം."
      : isEngg
        ? "KEAM പ്രവേശനം, ലാബുകൾ, ഫീസ് ഘടന, AICTE/KTU രേഖകൾ എന്നിവ ഔദ്യോഗിക വെബ്സൈറ്റിലും വിവരാവകാശ (RTI) വഴിയും പരിശോധിക്കാം."
        : isIni
          ? "പ്രവേശന സീറ്റുകൾ, ഫീസ് ഘടന, കേന്ദ്ര ഗ്രാന്റുകൾ, ഗവേഷണ ടെൻഡറുകൾ എന്നിവ കേന്ദ്ര വിവരാവകാശ നിയമം (rtionline.gov.in) വഴി പരിശോധിക്കാം."
          : "പരീക്ഷാ ഫലങ്ങൾ, അഫിലിയേഷൻ, ഫീസ് ഘടന, സർക്കാർ ഗ്രാന്റുകൾ എന്നിവ സർവകലാശാലയുടെ ഔദ്യോഗിക വെബ്സൈറ്റിലും വിവരാവകാശ (RTI) വഴിയും പരിശോധിക്കാം.";
    const rtiNoteEn = isMed
      ? "Covered under RTI Act 2005 (DME Kerala / KUHS) for MBBS/PG intake, teaching hospital facilities, fee schedules, and public grants."
      : isEngg
        ? "Covered under RTI Act 2005 (DTE Kerala / IHRD / KTU) for KEAM seat intake, laboratory grants, fee structures, and accreditations."
        : isIni
          ? "Covered under Central RTI Act 2005 (CPIO / rtionline.gov.in) for admission seats, fee structures, central grants, and research tenders."
          : "Public universities are covered under RTI Act 2005 for admission seats, affiliated college lists, fee structures, and public grants.";
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ ${entity.nameMl || entity.name} (${catMl}) ക്യാമ്പസാണ് ഇത്.`
        : `${entity.name} (${entity.category}) located in ${entity.district} District.`,
      bullets: [
        {
          label: isMl ? "ക്യാമ്പസ് വിവരങ്ങൾ" : "Academic overview",
          text: entity.notes,
        },
        {
          label: isMl ? "വിദ്യാർത്ഥികൾക്കുള്ള പൊതുരേഖകൾ" : "Public accountability & RTI",
          text: isMl ? rtiNoteMl : rtiNoteEn,
        },
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "festival") {
    const distMl = formatDistrictMl(entity.district);
    const isBoard = /devaswom|board|corporation/i.test(`${entity.name} ${entity.category}`);
    return {
      summaryTitle,
      plainHeadline: isMl
        ? isBoard
          ? `${distMl} ആസ്ഥാനമായ നിയമപരമായ പൊതുസ്ഥാപനം / ദേവസ്വം ബോർഡ്: ${entity.nameMl || entity.name} (${entity.schedule}).`
          : `${distMl} ജില്ലയിലെ പ്രധാന പൊതു സാംസ്കാരിക പരിപാടി: ${entity.nameMl || entity.name} (${entity.schedule}).`
        : `${entity.name} in ${entity.district} District — ${entity.schedule} (${entity.status}).`,
      bullets: [
        {
          label: isMl ? "സ്ഥാപന / സുരക്ഷാ വിവരങ്ങൾ" : "Statutory scope & civic advisory",
          text: entity.notes,
        },
        ...(entity.hasFireworks
          ? [
              {
                label: isMl ? "വെടിക്കെട്ട് സുരക്ഷാ നിയമങ്ങൾ (PESO)" : "Fireworks (Vedikkettu) public safety rules",
                text: isMl
                  ? "പെസോ (PESO) & ജില്ലാ കളക്ടറുടെ മുൻകൂർ അനുമതി, രാത്രി 10 മുതൽ രാവിലെ 6 വരെയുള്ള ശബ്ദ നിയന്ത്രണം, 125 dB(AI) ശബ്ദപരിധി, സുരക്ഷിത കാണൽ ദൂരം എന്നിവ നിർബന്ധമാണ്."
                  : "Public fireworks require prior PESO and District Magistrate licensing, observe the 125 dB(AI) noise ceiling, restricted night hours, and mandatory crowd safety barricades.",
              },
            ]
          : []),
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "ward") {
    const cleanMl = normalizeMalayalamChillus(entity.wardNameMl);
    const localLabel = `${entity.lsgiName} ${entity.lsgType}`;
    const distMl = formatDistrictMl(entity.district);
    const lsgiMl = formatDistrictMl(entity.lsgiName);
    const lsgTypeMl = formatLsgTypeMl(entity.lsgType);
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${distMl} ജില്ലയിലെ ${lsgiMl} (${lsgTypeMl}) തദ്ദേശ സ്ഥാപനത്തിന്റെ വാർഡ് ${entity.wardNo} (${cleanMl || entity.wardName}) ആണിത്.`
        : `This is Ward ${entity.wardNo} (${entity.wardName}) inside ${localLabel}, ${entity.district} District.`,
      bullets: [
        {
          label: isMl ? "ഇവിടെ ആരാണ് ചുമതലക്കാർ?" : "Who runs local civic services here?",
          text: isMl
            ? `വാർഡിലെ ഉൾറോഡുകൾ, തെരുവുവിളക്കുകൾ, ഓടകൾ, മാലിന്യ ശേഖരണം, കുടിവെള്ളം എന്നിവയുടെ നേരിട്ടുള്ള ചുമതല ${lsgiMl} തദ്ദേശ സ്ഥാപനത്തിനും വാർഡ് മെമ്പർക്കും/കൗൺസിലർക്കുമാണ്.`
            : `Local inner streets, streetlights, drains, waste collection, and ward-level works are managed by ${localLabel} and your elected Ward Member / Councillor.`,
        },
        {
          label: isMl ? "പണം എങ്ങനെ പരിശോധിക്കാം?" : "How can you check public spending?",
          text: isMl
            ? "തദ്ദേശ വകുപ്പിന്റെ സുലേഖ (Sulekha) പോർട്ടലിൽ ഈ വാർഡിൽ അനുവദിച്ച പ്രവൃത്തികളും ചെലവഴിച്ച തുകയും പരിശോധിക്കാം. വിവരങ്ങൾ ലഭിച്ചില്ലെങ്കിൽ താഴെയുള്ള കെ-സ്മാർട്ട് വിവരാവകാശ (RTI) കരട് ഉപയോഗിക്കാം."
            : "Every ward work sanctioned by your local body is listed in Kerala's Sulekha Plan register. If a road or streetlight work is delayed, open the K-SMART RTI draft below.",
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "വാർഡ് (Ward)" : "Ward / Division",
          meaning: isMl
            ? "ഒരു പഞ്ചായത്തിന്റെയോ നഗരസഭയുടെയോ കോർപ്പറേഷന്റെയോ ഏറ്റവും ചെറിയ ഭരണവിഭാഗം."
            : "The smallest elected neighborhood unit inside a Grama Panchayat, Municipality, or Corporation.",
        },
        {
          term: isMl ? "സുലേഖ (Sulekha)" : "Sulekha Plan Portal",
          meaning: isMl
            ? "കേരളത്തിലെ എല്ലാ തദ്ദേശ സ്ഥാപനങ്ങളുടെയും വാർഷിക വികസന പദ്ധതികളും ബില്ലുകളും പ്രസിദ്ധീകരിക്കുന്ന ഔദ്യോഗിക വെബ്സൈറ്റ്."
            : "Kerala LSGD's official portal showing every local-body project sanction and bill expenditure.",
        },
      ],
    };
  }

  if (entity.kind === "place") {
    const addrLine = [entity.houseNumber, entity.street, entity.localBody, entity.district, entity.postcode]
      .filter(Boolean)
      .join(", ");
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `മാപ്പിൽ തിരഞ്ഞെടുത്ത സ്ഥലം / തെരുവ്: ${addrLine || entity.displayName}.`
        : `Mapped Kerala street / address: ${addrLine || entity.displayName}.`,
      bullets: [
        {
          label: isMl ? "ഈ പ്രദേശത്തെ റോഡുകളും സൗകര്യങ്ങളും" : "Who maintains roads & utilities here?",
          text: isMl
            ? "ചെറിയ ഉൾറോഡുകളും തെരുവുവിളക്കുകളും പ്രാദേശിക പഞ്ചായത്തിന്റെയോ നഗരസഭയുടെയോ കീഴിലും, നീല/പച്ച വരകളിൽ കാണുന്ന പ്രധാന റോഡുകൾ പൊതുമരാമത്ത് വകുപ്പിന്റെ (PWD) കീഴിലുമാണ്."
            : "Inner residential lanes and streetlights are maintained by your local Panchayat/Corporation; colored highway lines nearby belong to Kerala PWD or KIIFB. Click any nearby line or dot on the map to inspect its contractor and budget.",
        },
        {
          label: isMl ? "അടുത്തുള്ള പദ്ധതികൾ കാണാൻ" : "How to inspect nearby public works",
          text: isMl
            ? "മാപ്പ് അൽപം സൂം ഔട്ട് ചെയ്ത് ചുറ്റുമുള്ള റോഡുകളിലോ ഐക്കണുകളിലോ ക്ലിക്ക് ചെയ്താൽ അവിടത്തെ കരാറുകാരനെയും ചെലവഴിച്ച തുകയെയും കാണാം."
            : "Click any colored road line, project icon, or camera pin near this address to view its sanctioned amount, contractor warranty, and primary government source.",
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "ഓപ്പൺസ്ട്രീറ്റ്മാപ്പ് (OSM)" : "OpenStreetMap Street Layer",
          meaning: isMl
            ? "കേരളത്തിലെ തെരുവുകളും വീടുകളും സ്ഥാപനങ്ങളും കാണിക്കുന്ന സൗജന്യ പൊതുഭൂപടം."
            : "Community-verified open map layer containing Kerala streets, lanes, junctions, buildings, and addresses.",
        },
      ],
    };
  }

  if (entity.kind === "lsgi") {
    const cleanMl = normalizeMalayalamChillus(entity.nameMl);
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${formatDistrictMl(entity.district)} ജില്ലയിലെ ${cleanMl || formatDistrictMl(entity.name)} (${formatLsgTypeMl(entity.lsgType)}) എന്ന തദ്ദേശ സ്വയംഭരണ സ്ഥാപനമാണ് ഇത്.`
        : `This is ${entity.name} ${entity.lsgType} in ${entity.district} District — the local elected government for this area.`,
      bullets: [
        {
          label: isMl ? "എന്തെല്ലാം ചുമതലകളുണ്ട്?" : "What does this local body manage?",
          text: isMl
            ? "പ്രാദേശിക റോഡുകൾ, നിലാവ് എൽ.ഇ.ഡി തെരുവുവിളക്കുകൾ, അംഗൻവാടികൾ, കുടിവെള്ളം, മാലിന്യ സംസ്കരണം, പ്രാദേശിക വികസന ഫണ്ടുകൾ എന്നിവ കൈകാര്യം ചെയ്യുന്നത് ഈ സ്ഥാപനമാണ്."
            : "Manages local roads, Nilaavu LED streetlights, drains, waste management, drinking water, and annual local development funds.",
        },
        ...(distMeta
          ? [
              {
                label: isMl ? "തെരുവുവിളക്ക് നില (ജില്ലാ ശരാശരി)" : "District streetlight progress",
                text: isMl
                  ? `${distMeta.name_ml} ജില്ലയിൽ ആവശ്യപ്പെട്ട ${formatCount(distMeta.nilaavu_demand)} നിലാവ് എൽ.ഇ.ഡി വിളക്കുകളിൽ ${formatCount(distMeta.nilaavu_done)} എണ്ണം (${distMeta.nilaavu_pct}%) സ്ഥാപിച്ചു.`
                  : `Across ${distMeta.name} District, ${formatCount(distMeta.nilaavu_done)} of ${formatCount(distMeta.nilaavu_demand)} requested Nilaavu LED streetlights (${distMeta.nilaavu_pct}%) are reported installed.`,
              },
            ]
          : []),
      ],
      jargonTerms: [
        {
          term: isMl ? "തദ്ദേശ സ്ഥാപനം (LSGI)" : "LSGI (Local Body)",
          meaning: isMl
            ? "ഗ്രാമപഞ്ചായത്ത്, നഗരസഭ, അല്ലെങ്കിൽ കോർപ്പറേഷൻ എന്നീ തദ്ദേശ സ്വയംഭരണ സ്ഥാപനങ്ങൾ."
            : "Local Self-Government Institution — a Grama Panchayat, Municipality, or Municipal Corporation.",
        },
        {
          term: isMl ? "നിലാവ് (Nilaavu)" : "Nilaavu LED Scheme",
          meaning: isMl
            ? "കേരളത്തിലെ തദ്ദേശ സ്ഥാപനങ്ങളിൽ എൽ.ഇ.ഡി തെരുവുവിളക്കുകൾ സ്ഥാപിക്കുന്ന പദ്ധതി."
            : "Kerala's statewide program replacing old streetlights with LED lamps across local bodies.",
        },
      ],
    };
  }

  if (entity.kind === "pwd-road") {
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `ഇത് കേരള പൊതുമരാമത്ത് വകുപ്പിന്റെ (PWD) കീഴിലുള്ള "${entity.roadName}" റോഡിന്റെ ഭാഗമാണ്${entity.measuredLengthKm ? ` (${entity.measuredLengthKm.toFixed(2)} കി.മീ)` : ""}.`
        : `This is a Kerala Public Works Department (PWD) maintained road: ${entity.roadName}${entity.measuredLengthKm ? ` (${entity.measuredLengthKm.toFixed(2)} km)` : ""}.`,
      bullets: [
        {
          label: isMl ? "റോഡിൽ കുഴിയുണ്ടെങ്കിൽ ആര് നന്നാക്കണം?" : "If there are potholes, who must fix them?",
          text: isMl
            ? "ഡി.എൽ.പി (DLP) വാറന്റി കാലാവധി സജീവമാണെങ്കിൽ, നിർമിച്ച കരാറുകാരൻ സ്വന്തം ചെലവിൽ (നികുതിദായകരുടെ അധിക പണമില്ലാതെ) റോഡ് നന്നാക്കാൻ നിയമപരമായി ബാധ്യസ്ഥനാണ്."
            : "If this road is still inside its Defect Liability Period (DLP warranty), the contractor who built it must repair potholes at their own expense — zero extra taxpayer cost.",
        },
        {
          label: isMl ? "പരാതി നൽകാൻ" : "How to report damage",
          text: isMl
            ? "താഴെയുള്ള PWD4U ആപ്പ് വഴി ഫോട്ടോയും ലൊക്കേഷനും സഹിതം നേരിട്ട് പരാതി നൽകാം, അല്ലെങ്കിൽ കരാർ രേഖകൾക്കായി വിവരാവകാശ (RTI) അപേക്ഷ അയയ്ക്കാം."
            : "Use the PWD4U button below to report potholes directly to the section engineer, or expand Technical Details to see the contractor and supervising office.",
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "ഡി.എൽ.പി വാറന്റി (DLP)" : "DLP (Defect Liability Period)",
          meaning: isMl
            ? "റോഡ് പണി കഴിഞ്ഞ ശേഷം 6 മാസം മുതൽ 3 വർഷം വരെയുള്ള സൗജന്യ അറ്റകുറ്റപ്പണി വാറന്റി കാലാവധി."
            : "A contractual warranty period (typically 6 months to 3 years) during which the road contractor must fix defects for free.",
        },
      ],
    };
  }

  if (entity.kind === "kiifb-project") {
    const amt = formatInrFromCrores(entity.amountCr).compact;
    const agencyDesc = decodeAgency(`${entity.department} ${entity.spv}`, lang);
    const st = STATUS_EXPLAINERS[entity.statusKey];
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${formatDistrictMl(entity.district || "Kerala")} ജില്ലയിൽ കിഫ്ബി (KIIFB) വഴി ${amt !== "—" ? `${amt} രൂപയ്ക്ക് ` : ""}രേഖപ്പെടുത്തിയ പൊതുനിർമാണ പദ്ധതിയാണ് ഇത്.`
        : `A state-backed KIIFB public infrastructure project in ${entity.district || "Kerala"}${amt !== "—" ? ` budgeted at ${amt}` : ""}.`,
      bullets: [
        {
          label: isMl ? "ഇപ്പോഴത്തെ അവസ്ഥ" : "What is its current status?",
          text: isMl
            ? `${st.labelMl}: ${st.meaningMl}`
            : `${st.labelEn}: ${st.meaningEn}`,
        },
        {
          label: isMl ? "പണി നടപ്പാക്കുന്ന ഏജൻസി" : "Who is building / managing it?",
          text:
            agencyDesc ??
            (isMl
              ? `${[entity.department, entity.spv].filter(Boolean).join(" / ") || "ഔദ്യോഗിക വകുപ്പ്"} മുഖേന നടപ്പാക്കുന്ന പദ്ധതി.`
              : `Executed by ${[entity.department, entity.spv].filter(Boolean).join(" / ") || "the designated State agency"}.`),
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "കിഫ്ബി (KIIFB)" : "KIIFB",
          meaning: isMl
            ? "വലിയ റോഡുകൾ, പാലങ്ങൾ, സ്കൂളുകൾ, ആശുപത്രികൾ എന്നിവ നിർമിക്കാൻ കേരള സർക്കാർ രൂപീകരിച്ച പ്രത്യേക നിക്ഷേപ ഫണ്ട്."
            : "Kerala Infrastructure Investment Fund Board — the state body funding major roads, bridges, schools, and hospitals outside the routine annual budget.",
        },
        {
          term: isMl ? "എസ്.പി.വി (SPV)" : "SPV (Special Purpose Vehicle)",
          meaning: isMl
            ? "പദ്ധതിയുടെ ടെൻഡറും നിർമാണവും നേരിട്ട് നടത്തുന്ന സർക്കാർ ഏജൻസി (ഉദാ: KRFB, KWA, KITE)."
            : "The government agency appointed to tender, supervise, and build the project on the ground (such as KRFB, KWA, or KITE).",
        },
      ],
    };
  }

  if (entity.kind === "kiifb-corridor") {
    const asAmt = formatInrFromCrores(entity.asCr).compact;
    const paidAmt = formatInrFromCrores(entity.paidCr).compact;
    const pct = entity.achievedPct !== null ? `${entity.achievedPct}%` : null;
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${formatDistrictMl(entity.district || "Kerala")} ജില്ലയിലെ കിഫ്ബി റോഡ് വികസന ഇടനാഴിയാണ് ഇത്${pct ? ` — ഇതുവരെ ${pct} പണി പൂർത്തിയായി` : ""}.`
        : `A KIIFB-funded road upgrade corridor in ${entity.district || "Kerala"}${pct ? ` — currently reported at ${pct} physical progress` : ""}.`,
      bullets: [
        {
          label: isMl ? "അനുവദിച്ച തുകയും ചെലവും" : "Approved budget vs. money spent",
          text: isMl
            ? `അനുവദിച്ച തുക (ഭരണാനുമതി): ${asAmt}. ഇതുവരെ നൽകിയ തുക: ${paidAmt}.${entity.contractor ? ` കരാറുകാരൻ: ${entity.contractor}.` : ""}`
            : `Approved budget (Administrative Sanction): ${asAmt}. Paid out so far: ${paidAmt}.${entity.contractor ? ` Contractor: ${entity.contractor}.` : ""}`,
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "ഭരണാനുമതി തുക (AS Amount)" : "AS Amount (Administrative Sanction)",
          meaning: isMl
            ? "പദ്ധതിക്കായി സർക്കാർ ആദ്യം അംഗീകരിച്ച പരമാവധി ബജറ്റ് തുക."
            : "The official maximum budget ceiling approved by the government before work begins.",
        },
      ],
    };
  }

  if (entity.kind === "ai-camera") {
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${formatDistrictMl(entity.district || "Kerala")} ജില്ലയിലെ മോട്ടോർ വാഹന വകുപ്പിന്റെ (MVD) സേഫ് കേരള എ.ഐ ട്രാഫിക് ക്യാമറയാണ് ഇത്.`
        : `An official Kerala Motor Vehicles Department (MVD) Safe Kerala automated traffic enforcement camera in ${entity.district || "Kerala"}.`,
      bullets: [
        {
          label: isMl ? "ഇതെന്താണ് ചെയ്യുന്നത്?" : "What does this camera monitor?",
          text: isMl
            ? "ഹെൽമെറ്റ്, സീറ്റ് ബെൽറ്റ്, അമിതവേഗം, സിഗ്നൽ ലംഘനം തുടങ്ങിയ റോഡ് സുരക്ഷാ നിയമലംഘനങ്ങൾ കണ്ടെത്താനായി സ്ഥാപിച്ച പൊതു ക്യാമറയാണിത്. ഇതിന്റെ ലൊക്കേഷൻ വിവരം മാത്രമാണ് ഇവിടെ കാണിക്കുന്നത് (വീഡിയോ ദൃശ്യങ്ങളില്ല)."
            : "Monitors road-safety violations such as helmet, seat-belt, red-light, or speed rules. Ashareeri shows only the official public location register — zero video feeds.",
        },
      ],
      jargonTerms: [],
    };
  }

  if (entity.kind === "dam") {
    if (entity.isMullaperiyar) {
      return {
        summaryTitle,
        plainHeadline: isMl
          ? "ഇടുക്കി ജില്ലയിലെ പെരിയാർ നദിയിലെ തന്ത്രപ്രധാനമായ മുല്ലപ്പെരിയാർ അണക്കെട്ട് നിരീക്ഷണ കേന്ദ്രമാണ് ഇത്."
          : "Priority inter-state monitor for Mullaperiyar Dam on the Periyar River in Idukki District.",
        bullets: [
          {
            label: isMl ? "നിയമപരമായ ജലനിരപ്പ് പരിധി" : "Permissible level & downstream corridor",
            text: isMl
              ? "സുപ്രീം കോടതി അനുവദിച്ച പരമാവധി ജലനിരപ്പ് 142 അടിയാണ് (FRL 152 അടി). വള്ളക്കടവ്, വണ്ടിപ്പെരിയാർ, ഇടുക്കി അണക്കെട്ട്, ചെറുതോണി, നേര്യമംഗലം, ആലുവ എന്നിവിടങ്ങളാണ് പെരിയാർ താഴ്‌വരയിലുള്ളത്."
              : "Supreme Court permissible level is 142 ft (FRL 152 ft; built 1895). Downstream Periyar corridor flows through Vallakkadavu, Vandiperiyar, Idukki Reservoir, Cheruthoni, Neriamangalam, and Aluva.",
          },
          {
            label: isMl ? "തത്സമയ അളവ് പരിശോധിക്കാൻ" : "Verify hourly water level",
            text: isMl
              ? "മഴക്കാലത്തും ജലനിരപ്പ് ഉയരുമ്പോഴും KSDMA (1070 / 1077) ഔദ്യോഗിക ബുള്ളറ്റിനും സി.ഡബ്ല്യു.സി (CWC) റൂൾ കർവ് വിവരങ്ങളും നേരിട്ട് പരിശോധിക്കുക."
              : "Check live hourly water levels and shutter advisories directly on the KSDMA official dam bulletin or CWC monitoring portal linked below (Disaster Helpline: 1070 / 1077).",
          },
        ],
        jargonTerms: [
          {
            term: isMl ? "റൂൾ കർവ് (Rule Curve)" : "Rule Curve (CWC)",
            meaning: isMl
              ? "ഓരോ 10 ദിവസത്തിലും അണക്കെട്ടിൽ സുരക്ഷിതമായി നിലനിർത്താവുന്ന പരമാവധി ജലനിരപ്പ് നിശ്ചയിക്കുന്ന കേന്ദ്ര ജല കമ്മീഷൻ പട്ടിക."
              : "The 10-day safety schedule set by the Central Water Commission capping how high water may be held during monsoon months.",
          },
        ],
      };
    }
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${formatDistrictMl(entity.district || "Kerala")} ജില്ലയിലെ ${entity.name} അണക്കെട്ടാണ് ഇത്${entity.storagePct !== null ? ` — നിലവിൽ ${entity.storagePct}% വെള്ളം നിറഞ്ഞിരിക്കുന്നു` : ""}.`
        : `${entity.name} reservoir in ${entity.district || "Kerala"}${entity.storagePct !== null ? ` — currently at ${entity.storagePct}% storage capacity` : ""}.`,
      bullets: [
        {
          label: isMl ? "ജാഗ്രത നില" : "Flood / alert stage",
          text: isMl
            ? `ഔദ്യോഗിക മുന്നറിയിപ്പ് നില: ${entity.alert}. പൂർണ സംഭരണശേഷി (FRL) ${entity.frl ?? "—"} മീറ്ററാണ്.`
            : `Official alert status: ${entity.alert}. Full Reservoir Level (FRL) is ${entity.frl ?? "—"} m.`,
        },
      ],
      jargonTerms: [
        {
          term: isMl ? "എഫ്.ആർ.എൽ (FRL)" : "FRL (Full Reservoir Level)",
          meaning: isMl
            ? "അണക്കെട്ടിൽ സുരക്ഷിതമായി സംഭരിക്കാവുന്ന ഏറ്റവും ഉയർന്ന ജലനിരപ്പ്."
            : "The maximum normal water height the dam is designed to hold before shutters must be opened.",
        },
      ],
    };
  }

  if (entity.kind === "forest-fire") {
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${formatDistrictMl(entity.district || "Kerala")} മേഖലയിൽ NASA FIRMS (${entity.sensor}) ഉപഗ്രഹം ${entity.acqDate} തീയതി രേഖപ്പെടുത്തിയ താപ-തീ സൂചന (FRP ${entity.frpMw.toFixed(1)} MW).`
        : `Satellite thermal anomaly detected by NASA FIRMS (${entity.sensor}) near ${entity.district || "Kerala"} on ${entity.acqDate} (FRP ${entity.frpMw.toFixed(1)} MW, ${entity.confidence} confidence).`,
      bullets: [
        {
          label: isMl ? "അടിയന്തര വനം ഹെൽപ്പ്‌ലൈൻ" : "24×7 Forest Emergency Helpline",
          text: isMl
            ? "കാട്ടുതീയോ വന്യജീവി സാന്നിധ്യമോ കണ്ടാൽ കേരള വനംവകുപ്പിന്റെ 24×7 ടോൾ-ഫ്രീ നമ്പറിൽ (1800-425-4733) ഉടൻ അറിയിക്കുക."
            : "Report active forest fires or wildlife emergencies to the Kerala Forest Dept. 24×7 single-window call centre at 1800-425-4733.",
        },
      ],
      jargonTerms: [
        {
          term: "FRP (Fire Radiative Power)",
          meaning: isMl
            ? "ഉപഗ്രഹം അളക്കുന്ന തീയുടെ താപശക്തി (മെഗാവാട്ടിൽ). ഉയർന്ന FRP തീവ്രതയേറിയ തീയെ സൂചിപ്പിക്കുന്നു."
            : "Radiant heat output of an active fire measured in megawatts (MW) from orbit; higher FRP indicates stronger thermal intensity.",
        },
      ],
    };
  }

  if (entity.kind === "satellite") {
    return {
      summaryTitle,
      plainHeadline: isMl
        ? `${entity.name} ഇപ്പോൾ കേരളത്തിന് മുകളിലൂടെ ${entity.altitudeKm.toLocaleString("en-IN")} കി.മീ ഉയരത്തിൽ സഞ്ചരിക്കുന്നു (NORAD #${entity.noradId}).`
        : `${entity.name} is currently orbiting ${entity.altitudeKm.toLocaleString("en-IN")} km above the Kerala corridor (NORAD #${entity.noradId}, ${entity.orbitClass}).`,
      bullets: [
        {
          label: isMl ? "തത്സമയ ഭ്രമണപഥം" : "Live Orbital Track",
          text: isMl
            ? `CelesTrak NORAD OMM ഡാറ്റയിൽ നിന്ന് SGP4 ഗണിതത്തിലൂടെ സെക്കൻഡുകൾക്കുള്ളിൽ കണക്കാക്കിയ സ്ഥാനം. നീല വര കഴിഞ്ഞ 5 മിനിറ്റും സ്വർണ്ണ വര അടുത്ത 10 മിനിറ്റും കാണിക്കുന്നു.`
            : `Propagated client-side via SGP4 from CelesTrak NORAD OMM ephemeris. Dashed cyan line shows the past 5 minutes; solid gold arc projects the next 10 minutes.`,
        },
      ],
      jargonTerms: [
        {
          term: "SGP4 / OMM",
          meaning: isMl
            ? "ഉപഗ്രഹങ്ങളുടെ തത്സമയ സ്ഥാനം കണക്കാക്കുന്ന അന്താരാഷ്ട്ര NORAD ഭ്രമണപഥ മോഡൽ."
            : "Standard NORAD orbital propagation model used to compute real-time satellite sub-points from Orbit Mean-Elements Messages.",
        },
      ],
    };
  }

  // GSI Landslide
  return {
    summaryTitle,
    plainHeadline: isMl
      ? `${formatDistrictMl(entity.district || "Kerala")} ജില്ലയിൽ ജിയോളജിക്കൽ സർവേ ഓഫ് ഇന്ത്യ (GSI) രേഖപ്പെടുത്തിയ ഉരുൾപൊട്ടൽ / മണ്ണിടിച്ചിൽ സ്ഥലമാണ് ഇത്.`
      : `A historical landslide or slope-failure site recorded by the Geological Survey of India (GSI) in ${entity.district || "Kerala"}.`,
    bullets: [
      {
        label: isMl ? "ഇത് എന്തിന് പ്രധാനമാണ്?" : "Why is this on a civic ledger?",
        text: isMl
          ? "മഴക്കാല ദുരന്തനിവാരണത്തിനും, റോഡ്-കെട്ടിട നിർമാണ അനുമതികൾ സുരക്ഷിതമാണോ എന്ന് പരിശോധിക്കാനും പൊതുജനങ്ങൾക്ക് ഈ ചരിത്രരേഖ സഹായകമാണ്."
          : "Helps citizens verify whether public roads, schools, or construction projects sit near known landslide-prone Western Ghats slopes.",
      },
    ],
    jargonTerms: [],
  };
}

/**
 * Translates raw atmospheric, air-quality (PM2.5/US AQI), and topsoil moisture telemetry
 * into immediately comprehensible everyday English & Malayalam guidance for citizens.
 */
export function summarizeTelemetryForCitizen(tel: LiveTelemetry, lang: Language): {
  airVerdict: string;
  rainVerdict: string;
  soilVerdict: string;
} {
  const isMl = lang === "ml";
  const aqi = tel.airQuality?.usAqi ?? null;
  let airVerdict = isMl ? "വായു ഗുണനിലവാരം ലഭ്യമല്ല" : "Air quality unavailable";
  if (aqi !== null) {
    if (aqi <= 50) airVerdict = isMl ? `ശുദ്ധമായ വായു (AQI ${Math.round(aqi)}) — പുറത്തിറങ്ങാൻ സുരക്ഷിതം` : `Clean air (AQI ${Math.round(aqi)}) — safe outdoors`;
    else if (aqi <= 100) airVerdict = isMl ? `മിതമായ വായുനില (AQI ${Math.round(aqi)}) — പൊതുവേ സുരക്ഷിതം` : `Moderate air (AQI ${Math.round(aqi)}) — acceptable for most`;
    else if (aqi <= 150) airVerdict = isMl ? `പൊടി/പുക കൂടുതൽ (AQI ${Math.round(aqi)}) — ആസ്ത്മയുള്ളവർ ശ്രദ്ധിക്കുക` : `Sensitive air (AQI ${Math.round(aqi)}) — sensitive groups limit exertion`;
    else airVerdict = isMl ? `മലിനമായ വായു (AQI ${Math.round(aqi)}) — മാസ്ക് ഉപയോഗിക്കുക` : `Unhealthy air (AQI ${Math.round(aqi)}) — reduce prolonged outdoor exposure`;
  }

  const prob = tel.weather?.maxRainProb6h ?? null;
  const rainMm = tel.weather?.totalRain6hMm ?? 0;
  let rainVerdict = isMl ? "മഴ സാധ്യത കുറവ്" : "Low rain chance (next 6h)";
  if (prob !== null) {
    if (prob >= 70 || (rainMm ?? 0) >= 4) {
      rainVerdict = isMl
        ? `മഴയ്ക്ക് ഉയർന്ന സാധ്യത (${prob}%, ~${rainMm} മി.മീ) — കുട കരുതുക`
        : `High rain chance (${prob}%, ~${rainMm} mm next 6h) — carry rain gear`;
    } else if (prob >= 35) {
      rainVerdict = isMl
        ? `ചാറൽമഴയ്ക്ക് സാധ്യത (${prob}%) — അടുത്ത 6 മണിക്കൂറിൽ`
        : `Scattered showers possible (${prob}% next 6h)`;
    } else {
      rainVerdict = isMl
        ? `തെളിഞ്ഞ കാലാവസ്ഥ (${prob}% മഴ സാധ്യത)`
        : `Mostly dry (${prob}% rain chance next 6h)`;
    }
  }

  const m = tel.soil?.moistureM3 ?? null;
  let soilVerdict = isMl ? "മണ്ണിന്റെ ഈർപ്പം ലഭ്യമല്ല" : "Soil moisture unavailable";
  if (m !== null) {
    if (m < 0.16) soilVerdict = isMl ? `വരണ്ട മണ്ണ് (${m.toFixed(2)} m³/m³) — കൃഷിക്ക് നന ആവശ്യം` : `Dry topsoil (${m.toFixed(2)} m³/m³) — irrigation recommended`;
    else if (m <= 0.38) soilVerdict = isMl ? `നല്ല കൃഷി ഈർപ്പം (${m.toFixed(2)} m³/m³) — നടീലിന് അനുയോജ്യം` : `Healthy soil moisture (${m.toFixed(2)} m³/m³) — ideal for planting`;
    else soilVerdict = isMl ? `അധിക ഈർപ്പം (${m.toFixed(2)} m³/m³) — വെള്ളക്കെട്ട്/മണ്ണിടിച്ചിൽ ശ്രദ്ധിക്കുക` : `Saturated topsoil (${m.toFixed(2)} m³/m³) — watch drainage & slopes`;
  }

  return { airVerdict, rainVerdict, soilVerdict };
}

/**
 * Translates live Open-Meteo Arabian Sea marine data (wave height, swell, SST, current)
 * into plain-English & Malayalam sea-state guidance for coastal citizens & boat commuters.
 */
export function summarizeMarineForCitizen(marine: LiveMarineTelemetry, lang: Language): {
  seaVerdict: string;
  currentText: string;
} {
  const isMl = lang === "ml";
  const wh = marine.waveHeightM ?? null;
  let seaVerdict = isMl ? "കടൽ തിരമാല വിവരം ലഭ്യമല്ല" : "Sea state unavailable";
  if (wh !== null) {
    if (wh < 0.8) {
      seaVerdict = isMl
        ? `ശാന്തമായ കടൽ (${wh.toFixed(2)} മീ തിരമാല${marine.seaSurfaceTempC ? ` · ${marine.seaSurfaceTempC.toFixed(1)}°C` : ""})`
        : `Calm sea (${wh.toFixed(2)} m waves${marine.seaSurfaceTempC ? ` · ${marine.seaSurfaceTempC.toFixed(1)}°C sea temp` : ""})`;
    } else if (wh < 1.8) {
      seaVerdict = isMl
        ? `മിതമായ തിരമാല (${wh.toFixed(2)} മീ${marine.wavePeriodS ? ` · ${marine.wavePeriodS.toFixed(1)}s` : ""})`
        : `Moderate swell (${wh.toFixed(2)} m waves${marine.wavePeriodS ? ` · ${marine.wavePeriodS.toFixed(1)}s period` : ""})`;
    } else {
      seaVerdict = isMl
        ? `ഉയർന്ന തിരമാല (${wh.toFixed(2)} മീ) — മത്സ്യബന്ധന/ബോട്ട് ജാഗ്രത പാലിക്കുക`
        : `Rough sea (${wh.toFixed(2)} m waves) — check INCOIS / Coast Guard advisory`;
    }
  }
  const curSpd = marine.currentVelocityKmh;
  const curDir = marine.currentDirectionDeg;
  const currentText =
    curSpd !== null && curSpd !== undefined
      ? isMl
        ? `സമുദ്രജല പ്രവാഹം: ${curSpd.toFixed(1)} കി.മീ/മണിക്കൂർ (${curDir ?? "—"}°)`
        : `Ocean current: ${curSpd.toFixed(1)} km/h bearing ${curDir ?? "—"}°`
      : isMl
        ? "പ്രവാഹ വേഗത ലഭ്യമല്ല"
        : "Current speed unavailable";

  return { seaVerdict, currentText };
}

export interface MaritimeLinePopupInfo {
  badge: string;
  title: string;
  description: string;
  source: string;
}

export function describeMaritimeLine(
  layerId: string,
  lang: Language,
  props: Record<string, unknown> = {},
): MaritimeLinePopupInfo | null {
  const isMl = lang === "ml";
  if (layerId === "seamarks-lane") {
    return {
      badge: isMl ? "സമുദ്ര കപ്പൽ പാത" : "MARITIME LANE",
      title: isMl
        ? "കേരള തീരദേശ അറബിക്കടൽ കപ്പൽ പാത"
        : "Kerala Coastal & Arabian Sea Shipping Corridor",
      description: isMl
        ? "വിഴിഞ്ഞം അന്താരാഷ്ട്ര തുറമുഖം, കൊച്ചി / വല്ലാർപാടം, ബേപ്പൂർ, മംഗളൂരു എന്നിവയെ കിഴക്ക്–പടിഞ്ഞാറ് അന്താരാഷ്ട്ര കപ്പൽ പാതയുമായി ബന്ധിപ്പിക്കുന്ന കേരളത്തിന്റെ 590 കി.മീ തീരദേശ സമുദ്ര പാത."
        : "Primary coastal shipping corridor along Kerala's 590 km Arabian Sea coastline linking Vizhinjam International Seaport, Cochin Port / Vallarpadam ICTT, Beypore, and Mangalore to the East–West international trunk route.",
      source: "DGLL / OpenSeaMap",
    };
  }
  if (layerId === "kerala-eez-outline") {
    return {
      badge: isMl ? "EEZ നിരീക്ഷണ അതിർത്തി" : "EEZ MONITORING ZONE",
      title: isMl
        ? "കേരള തീരദേശ അറബിക്കടൽ EEZ നിരീക്ഷണ മേഖല"
        : "Kerala Coast & Arabian Sea EEZ Monitoring Zone",
      description: isMl
        ? "കേരള തീരക്കടൽ, ലക്ഷദ്വീപ് കടൽ, അറബിക്കടൽ EEZ എന്നിവയിലെ തുറമുഖ കപ്പലുകൾ, മത്സ്യബന്ധന ബോട്ടുകൾ, AIS ഓഫ് ചെയ്ത Sentinel-1 SAR റഡാർ കപ്പലുകൾ എന്നിവ നിരീക്ഷിക്കുന്ന അതിർത്തി (7.2°N–13.0°N, 72.0°E–77.6°E)."
        : "Live satellite AIS and Sentinel-1 SAR radar monitoring perimeter (7.2°N–13.0°N, 72.0°E–77.6°E) covering Kerala's coastal waters, Lakshadweep Sea, and Arabian Sea EEZ for port visits, offshore vessels, and AIS-off dark vessels.",
      source: "Global Fishing Watch v3",
    };
  }
  if (layerId === "live-flight-routes-line" || layerId === "live-flight-selected-path-line") {
    const callsign = String(props.callsign ?? "").trim() || "Flight";
    const originCode = String(props.originCode ?? "").trim();
    const destCode = String(props.destCode ?? "").trim();
    const originName = String(props.originName ?? "").trim();
    const destName = String(props.destName ?? "").trim();
    const airline = String(props.airline ?? "").trim();
    const routeTag = originCode && destCode ? `${originCode} → ${destCode}` : originCode || destCode;
    const title = routeTag ? `${callsign} · ${routeTag}` : `${callsign} · ${isMl ? "വിമാന പാത" : "Live Airway"}`;
    const routeDetail =
      originName && destName
        ? `${originName} → ${destName}`
        : originName || destName || (isMl ? "കേരള / അറബിക്കടൽ വ്യോമപാത" : "Kerala & Arabian Sea airspace");
    return {
      badge: isMl ? "വ്യോമപാത · ADS-B" : "AIRWAY ROUTE · ADS-B",
      title,
      description: isMl
        ? `${airline ? `${airline} · ` : ""}${routeDetail}. വിമാനത്തിന്റെ ഉത്ഭവ–ലക്ഷ്യ വിമാനത്താവളങ്ങളെ ബന്ധിപ്പിക്കുന്ന ഗ്രേറ്റ്-സർക്കിൾ വ്യോമപാത.`
        : `${airline ? `${airline} · ` : ""}${routeDetail}. Source-verified great-circle airway path connecting origin and destination airports over Kerala / Arabian Sea airspace.`,
      source: "ADS-B / OpenSky",
    };
  }
  if (layerId === "boundary_2" || layerId === "boundary_3") {
    const isMaritime = Number(props.maritime ?? 0) === 1 || props.maritime === true;
    if (!isMaritime) return null;
    const adminLevel = Number(props.admin_level ?? 2);
    return {
      badge: isMl ? "സമുദ്ര അതിർത്തി · UNCLOS" : "MARITIME BOUNDARY · UNCLOS",
      title:
        adminLevel === 2
          ? isMl
            ? "ഇന്ത്യയുടെ സമുദ്ര അതിർത്തി (12 നോട്ടിക്കൽ മൈൽ)"
            : "India Maritime / Territorial Sea Boundary (12 NM)"
          : isMl
            ? "സംസ്ഥാന തീരദേശ സമുദ്ര അതിർത്തി"
            : "Coastal State Maritime Boundary",
      description:
        adminLevel === 2
          ? isMl
            ? "UNCLOS പ്രകാരം ഇന്ത്യയുടെ 12 നോട്ടിക്കൽ മൈൽ പ്രാദേശിക സമുദ്ര അതിർത്തി (Territorial Sea) — അറബിക്കടലിലെ ഇന്ത്യൻ തീരസംരക്ഷണ സേനയുടെയും നാവികസേനയുടെയും അധികാരപരിധി."
            : "UNCLOS 12-nautical-mile territorial sea boundary in the Arabian Sea marking Indian sovereign coastal waters and Indian Coast Guard / Navy patrol jurisdiction."
          : isMl
            ? "കേരളവും അയൽ തീരദേശ സംസ്ഥാനങ്ങളും തമ്മിലുള്ള സമുദ്ര അതിർത്തി രേഖ."
            : "Inter-state coastal maritime boundary separating Kerala coastal waters from neighbouring coastal states.",
      source: "OpenStreetMap / UNCLOS",
    };
  }
  if (layerId === "kerala-rail-tracks-line") {
    const name = String(props.name ?? "").trim() || (isMl ? "സതേൺ റെയിൽവേ കേരള ബ്രോഡ്-ഗേജ് പാത" : "Southern Railway Kerala Broad-Gauge Corridor");
    return {
      badge: isMl ? "റെയിൽവേ പാത · SR" : "RAIL CORRIDOR · SOUTHERN RAILWAY",
      title: name,
      description: isMl
        ? "തിരുവനന്തപുരം–എറണാകുളം–ഷൊർണൂർ–മംഗളൂരു / പാലക്കാട്–കോയമ്പത്തൂർ മേഖലകളെ ബന്ധിപ്പിക്കുന്ന സതേൺ റെയിൽവേ വൈദ്യുതീകരിച്ച ബ്രോഡ്-ഗേജ് റെയിൽ പാത."
        : "Electrified broad-gauge Southern Railway trunk and branch corridor linking Thiruvananthapuram, Kollam, Alappuzha/Kottayam, Ernakulam, Thrissur, Shoranur, Palakkad, Kozhikode, Kannur, and Kasaragod.",
      source: "Southern Railway / OSM",
    };
  }
  return null;
}

export interface HoverBoundaryTarget {
  mode: "district" | "lsgi" | "taluk";
  filterKey: "district" | "id";
  filterValue: string;
  label: string;
  sublabel: string;
  district: string;
}

export function resolveHoverBoundaryTarget(
  zoom: number,
  layerId: string,
  props: Record<string, unknown>,
): HoverBoundaryTarget | null {
  const district = String(props.district ?? "").trim();
  const id = String(props.id ?? "").trim();
  const name = String(props.name ?? "").trim();
  if (layerId === "taluks-fill" && id && name) {
    return {
      mode: "taluk",
      filterKey: "id",
      filterValue: id,
      label: name,
      sublabel: "Taluk",
      district,
    };
  }
  if ((layerId === "lsgi-fill" || layerId === "nilaavu-fill") && zoom >= 8.8 && id && name) {
    const lsgType = String(props.lsg_type ?? "Local Body").trim() || "Local Body";
    return {
      mode: "lsgi",
      filterKey: "id",
      filterValue: id,
      label: name,
      sublabel: lsgType,
      district,
    };
  }
  if (district) {
    return {
      mode: "district",
      filterKey: "district",
      filterValue: district,
      label: district,
      sublabel: "",
      district,
    };
  }
  return null;
}
