import { getMoonPhase, toKollavarsham, type MoonPhaseInfo } from "./keralaCalendar";
import type {
  BasemapMode,
  CivicSlabsPayload,
  CivicStatusKey,
  DistrictMeta,
  Language,
  LayerId,
  LiveOsintStats,
  LiveWeatherSnapshot,
  SearchHit,
  SelectedEntity,
  StateSummary,
  ThemeMode,
} from "./types";

// Strict DPDP Act 2023 allowlist-first PII patterns (mirrors @ashareeri/compliance)
const PII_MOBILE_RE = /(?<!\d)(?:(?:\+91|0091|0)[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}(?!\d)/g;
const PII_MOBILE_GROUPED_RE = /(?<!\d)(?:(?:\+91|0)[\s.-]?)?[6-9]\d{2,3}[\s.-]\d{3}[\s.-]\d{3,4}(?!\d)/g;
const PII_LANDLINE_RE = /(?<![A-Za-z0-9])04[6-9]\d{1,2}[\s.-]?\d{5,7}(?!\d)/g;
const PII_AADHAAR_RE = /(?<![A-Za-z0-9])[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}(?![A-Za-z0-9])/g;
const PII_INDIV_PAN_RE = /\b[A-Za-z]{3}[Pp][A-Za-z]\d{4}[A-Za-z]\b/g;
const ANY_EMAIL_RE = /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/gi;
const OFFICIAL_GOV_DOMAIN_RE = /^(?:[a-z0-9-]+\.)*(?:gov|nic)\.in$/i;

// BNS Sec. 356 bilingual factual-copy guard — avoids false-positive substring hits on
// official Kerala ward place names (e.g. കള്ളൻതോട് / കൊള്ളിപ്പറമ്പ് / കൊള്ളിക്കൽ) and official Cyber Fraud helplines.
const DISALLOWED_ACCUSATORY_EN_RE =
  /\b(scam|scams|corrupt|corruption|fraudulent|loot|looting|bribe|bribery|kickback|kickbacks|mafia|thief|thieves|cartel|dubious|shady|crook)\b|(?<!cyber\s)\bfraud\b/i;
const DISALLOWED_ACCUSATORY_ML_RE =
  /(?:അഴിമതി|(?<!സൈബർ\s)തട്ടിപ്പ്|കൈക്കൂലി|മാഫിയ|കൊള്ള(?![\u0D3E-\u0D4D\u0D02\u0D03\u0D28\u0D15\u0D2A\u0D2E])|കള്ളൻ(?!തോട്))/;

/**
 * Formats an amount in Crores (INR) using Indian grouping (en-IN Latin digits).
 * Never fabricates ₹0 when upstream data is null, undefined, or NaN.
 */
export function formatInrFromCrores(amountCr: number | null | undefined): {
  compact: string;
  exact: string | null;
} {
  if (amountCr === null || amountCr === undefined || Number.isNaN(amountCr)) {
    return { compact: "—", exact: null };
  }
  const rupees = Math.round(amountCr * 1e7);
  const exact = `₹${new Intl.NumberFormat("en-IN").format(rupees)}`;
  if (Math.abs(amountCr) >= 1) {
    return {
      compact: `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amountCr)} Cr`,
      exact,
    };
  }
  const lakhs = amountCr * 100;
  if (Math.abs(lakhs) >= 1) {
    return {
      compact: `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(lakhs)} L`,
      exact,
    };
  }
  return { compact: exact, exact };
}

export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-IN").format(value);
}

/**
 * Deterministic DPDP Act 2023 allowlist-first scrubber: redacts Indian mobile numbers
 * (compact/spaced/hyphenated), Kerala STD landlines, Aadhaar numbers, individual PANs
 * (preserving corporate C/F/G PANs), and all emails except *.gov.in / *.nic.in.
 */
export function scrubPiiText(input: string): string {
  return input
    .replace(PII_AADHAAR_RE, "[REDACTED]")
    .replace(PII_MOBILE_RE, "[REDACTED]")
    .replace(PII_MOBILE_GROUPED_RE, "[REDACTED]")
    .replace(PII_LANDLINE_RE, "[REDACTED]")
    .replace(PII_INDIV_PAN_RE, "[REDACTED]")
    .replace(ANY_EMAIL_RE, (full, domain: string) => (OFFICIAL_GOV_DOMAIN_RE.test(domain) ? full : "[REDACTED]"));
}

/**
 * BNS Sec. 356 bilingual factual-copy neutrality guard (English & Malayalam).
 * Ensures UI badges, tooltips, and generated templates use purely empirical statutory language.
 */
export function assertFactualCopy(copy: string): boolean {
  return !DISALLOWED_ACCUSATORY_EN_RE.test(copy) && !DISALLOWED_ACCUSATORY_ML_RE.test(copy);
}

export interface IssueTelemetryInput {
  theme: ThemeMode;
  basemap: BasemapMode;
  lang: Language;
  terrain: boolean;
  globe: boolean;
  cursor: { lat: number; lon: number; zoom: number };
  activeLayers: LayerId[];
  totalLayers: number;
  selectedLabel?: string | null;
  dataAsOf?: string | null;
  viewport?: string;
}

/**
 * Builds a deterministic, zero-PII technical snapshot that auto-populates the
 * optional developer diagnostics box on GitHub Issue Forms so everyday users
 * only have to type one plain sentence while maintainers receive full repro state.
 */
export function buildIssueTelemetry(input: IssueTelemetryInput): string {
  const vp =
    input.viewport ??
    (typeof window !== "undefined"
      ? `${window.innerWidth}x${window.innerHeight}@${(window.devicePixelRatio || 1).toFixed(1).replace(/\.0$/, "")}x`
      : "headless");
  const safeSelected = input.selectedLabel ? scrubPiiText(input.selectedLabel).slice(0, 120) : "none";
  const lines = [
    `app=ashareeri-web/0.1.0`,
    `theme=${input.theme} | basemap=${input.basemap} | lang=${input.lang} | 3d=terrain:${input.terrain ? "on" : "off"},globe:${input.globe ? "on" : "off"}`,
    `map=${input.cursor.lat.toFixed(4)}N,${input.cursor.lon.toFixed(4)}E@z${input.cursor.zoom.toFixed(1)} | viewport=${vp}`,
    `layers=${input.activeLayers.length}/${input.totalLayers}(${input.activeLayers.join(",")})`,
    `selected=${safeSelected} | data_as_of=${input.dataAsOf ?? "unknown"}`,
  ];
  return lines.join("\n");
}

/**
 * Maps raw upstream KIIFB/PWD/LSGD status strings to Ashareeri's 8 Okabe-Ito factual states.
 */
export function normalizeProjectStatus(raw: string | null | undefined): CivicStatusKey {
  const s = (raw ?? "").toLowerCase();
  if (s.includes("return") || s.includes("stall") || s.includes("cancel") || s.includes("drop") || s.includes("hold")) {
    return "stalled";
  }
  if (s.includes("stay") || s.includes("court") || s.includes("litig")) {
    return "hc_stayed";
  }
  if (s.includes("complete") || s.includes("commission") || s.includes("handover") || s.includes("closed")) {
    return "completed";
  }
  if (s.includes("bill") || s.includes("pending") || s.includes("re-tender") || s.includes("retender") || s.includes("tender")) {
    return "bill_pending";
  }
  if (s.includes("dlp") && s.includes("expir")) {
    return "expired_dlp";
  }
  if (s.includes("dlp")) {
    return "active_dlp";
  }
  return "ongoing";
}

export const STATUS_EXPLAINERS: Record<
  CivicStatusKey,
  { labelEn: string; labelMl: string; meaningEn: string; meaningMl: string }
> = {
  active_dlp: {
    labelEn: "Active DLP Warranty",
    labelMl: "ഡി.എൽ.പി വാറന്റി സജീവം",
    meaningEn:
      "The road is inside its contractual Defect Liability Period (DLP). The named contractor is legally obligated to repair potholes or surface defects at zero additional taxpayer cost.",
    meaningMl:
      "ഈ റോഡ് കരാർ പ്രകാരമുള്ള ഡിഫക്ട് ലയബിലിറ്റി പിരീഡിലാണ് (DLP). കുഴികളോ തകരാറുകളോ അധിക ചെലവ് ഇല്ലാതെ കരാറുകാരൻ തന്നെ നന്നാക്കാൻ ബാധ്യതപ്പെട്ടതാണ്.",
  },
  expired_dlp: {
    labelEn: "DLP Expired",
    labelMl: "ഡി.എൽ.പി കാലാവധി കഴിഞ്ഞു",
    meaningEn:
      "The initial construction warranty period has elapsed. Routine maintenance now falls under the responsible PWD or LSGD section office budget.",
    meaningMl:
      "നിർമാണ വാറന്റി കാലാവധി അവസാനിച്ചു. നിലവിലെ അറ്റകുറ്റപ്പണികൾ ബന്ധപ്പെട്ട പൊതുമരാമത്ത് (PWD) അല്ലെങ്കിൽ തദ്ദേശ സ്വയംഭരണ വിഭാഗത്തിന്റെ ചുമതലയാണ്.",
  },
  completed: {
    labelEn: "Completed / Verified",
    labelMl: "പൂർത്തീകരിച്ചു",
    meaningEn: "Marked completed or commissioned in the primary upstream government register.",
    meaningMl: "ഔദ്യോഗിക സർക്കാർ രേഖ പ്രകാരം പ്രവൃത്തി പൂർത്തിയായി എന്ന് രേഖപ്പെടുത്തിയിരിക്കുന്നു.",
  },
  ongoing: {
    labelEn: "Ongoing / In Pipeline",
    labelMl: "പുരോഗമിക്കുന്നു",
    meaningEn: "Approved, tendered, or under active physical execution according to the latest official snapshot.",
    meaningMl: "അംഗീകാരം ലഭിച്ചതോ ടെൻഡർ ഘട്ടത്തിലോ നിർമാണം പുരോഗമിക്കുന്നതോ ആയ പ്രവൃത്തി.",
  },
  bill_pending: {
    labelEn: "Pending Action / Tender / Bill",
    labelMl: "ടെൻഡർ / ബിൽ നടപടിയിൽ",
    meaningEn: "Awaiting tender award, administrative clearance, or treasury bill settlement in the official queue.",
    meaningMl: "ടെൻഡർ, ഭരണാനുമതി, അല്ലെങ്കിൽ ട്രഷറി ബിൽ നടപടി കാത്തിരിക്കുന്ന ഘട്ടം.",
  },
  stalled: {
    labelEn: "Returned / Stalled",
    labelMl: "തിരിച്ചയച്ചു / തടസ്സപ്പെട്ടു",
    meaningEn:
      "Returned to the Special Purpose Vehicle (SPV), dropped, or on hold in the official register (for example due to DPR revision or land acquisition).",
    meaningMl:
      "ഔദ്യോഗിക രേഖ പ്രകാരം എസ്.പി.വിയിലേക്ക് തിരിച്ചയച്ചതോ ഭൂമി ഏറ്റെടുക്കൽ/രേഖാ പ്രശ്നങ്ങൾ മൂലം മാറ്റിവെച്ചതോ ആയ പ്രവൃത്തി.",
  },
  hc_stayed: {
    labelEn: "Judicial Stay",
    labelMl: "കോടതി സ്റ്റേ",
    meaningEn: "Subject to an active court order or stay recorded in public judicial filings.",
    meaningMl: "പൊതു കോടതി ഉത്തരവ് പ്രകാരം താൽക്കാലികമായി നിർത്തിവെച്ചിരിക്കുന്ന പ്രവൃത്തി.",
  },
  self_reported: {
    labelEn: "Official Self-Reported",
    labelMl: "ഔദ്യോഗിക സ്വയം-റിപ്പോർട്ട്",
    meaningEn: "Executive portal claim shown alongside independent statutory expenditure and audit records.",
    meaningMl: "സർക്കാർ പോർട്ടലിൽ സ്വയം രേഖപ്പെടുത്തിയ വിവരം — സ്വതന്ത്ര ഓഡിറ്റ് രേഖകളുമായി ഒത്തുനോക്കുക.",
  },
};

const DISTRICT_ML_MAP: Record<string, string> = {
  thiruvananthapuram: "തിരുവനന്തപുരം",
  trivandrum: "തിരുവനന്തപുരം",
  kollam: "കൊല്ലം",
  pathanamthitta: "പത്തനംതിട്ട",
  alappuzha: "ആലപ്പുഴ",
  kottayam: "കോട്ടയം",
  idukki: "ഇടുക്കി",
  ernakulam: "എറണാകുളം",
  kochi: "കൊച്ചി",
  thrissur: "തൃശ്ശൂർ",
  palakkad: "പാലക്കാട്",
  malappuram: "മലപ്പുറം",
  kozhikode: "കോഴിക്കോട്",
  calicut: "കോഴിക്കോട്",
  wayanad: "വയനാട്",
  kannur: "കണ്ണൂർ",
  kasaragod: "കാസർഗോഡ്",
  kerala: "കേരളം",
  statewide: "സംസ്ഥാനമൊട്ടാകെ",
  "all kerala": "കേരളം",
};

export function formatDistrictMl(name: string): string {
  const clean = name.trim();
  if (!clean) return "";
  const lower = clean.toLowerCase();
  const direct = DISTRICT_ML_MAP[lower];
  if (direct) return direct;
  if (lower.startsWith("statewide") && lower.includes("kasaragod") && lower.includes("thiruvananthapuram")) {
    return "സംസ്ഥാനമൊട്ടാകെ (കാസർഗോഡ് – തിരുവനന്തപുരം)";
  }
  if (/[/,&–\-()]/.test(clean)) {
    return clean.replace(/[A-Za-z]+/g, (tok) => {
      const mapped = DISTRICT_ML_MAP[tok.toLowerCase()];
      return mapped ?? tok;
    });
  }
  return clean;
}

export function formatLsgTypeMl(lsgType: string): string {
  const lower = lsgType.trim().toLowerCase();
  if (lower.includes("corp")) return "കോർപറേഷൻ";
  if (lower.includes("muni")) return "നഗരസഭ";
  if (lower.includes("grama") || lower.includes("panchayat")) return "ഗ്രാമപഞ്ചായത്ത്";
  if (lower.includes("block")) return "ബ്ലോക്ക് പഞ്ചായത്ത്";
  if (lower.includes("district")) return "ജില്ലാ പഞ്ചായത്ത്";
  return lsgType;
}

/**
 * Only enable RTI Act Sec. 6(1) drafting on accountable public spending, governance,
 * roads, land, dams, PSUs, waste plants, universities, AI cameras & Devaswom boards —
 * omit irrelevant RTI forms on live passing flights, airports, ferry jetties, bus hubs & parks.
 */
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Resolves the nearest Kerala district to the hovered map cursor for the Tactical OSINT HUD.
 * Returns null when the cursor is far offshore in the deep Arabian Sea or outside Kerala bounds.
 */
export function findNearestKeralaDistrict(
  lat: number,
  lon: number,
  districts: DistrictMeta[],
  maxKm = 95,
): DistrictMeta | null {
  if (districts.length === 0 || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  let nearest: DistrictMeta | null = null;
  let bestKm = Number.POSITIVE_INFINITY;
  for (const d of districts) {
    const dist = haversineKm(lat, lon, d.lat, d.lon);
    if (dist < bestKm) {
      bestKm = dist;
      nearest = d;
    }
  }
  return bestKm <= maxKm ? nearest : null;
}

export interface TacticalAlertPayload {
  title: string;
  detail: string;
  target: LiveWeatherSnapshot;
}

/**
 * Builds a strictly empirical, BNS Sec. 356-neutral Tactical Dark rainfall callout from
 * live multi-model Kerala weather telemetry. Returns null on dry days (never fabricates alerts).
 */
export function buildTacticalRainfallAlert(
  stats: LiveOsintStats | null | undefined,
  lang: Language,
): TacticalAlertPayload | null {
  if (!stats || stats.totalWeatherDistricts <= 0) return null;

  const heavyActive = stats.activeRainDistricts.filter(
    (d) => (d.rainMm ?? 0) >= 15 || (d.todayRainMm ?? 0) >= 64.5,
  );
  if (heavyActive.length > 0) {
    const sorted = [...heavyActive].sort(
      (a, b) => (b.rainMm ?? 0) - (a.rainMm ?? 0) || (b.todayRainMm ?? 0) - (a.todayRainMm ?? 0),
    );
    const top = sorted[0]!;
    const leadNames = sorted
      .slice(0, 2)
      .map((d) => (lang === "ml" ? formatDistrictMl(d.name) : d.name))
      .join(", ");
    const extraCount = sorted.length > 2 ? ` +${sorted.length - 2}` : "";
    const rateStr =
      top.rainMm > 0
        ? `${top.rainMm.toFixed(1)} mm/h`
        : top.todayRainMm && top.todayRainMm > 0
          ? `${top.todayRainMm.toFixed(1)} mm`
          : lang === "ml"
            ? "കനത്ത മഴ രേഖപ്പെടുത്തി"
            : "heavy rain reported";

    return {
      title: lang === "ml" ? "!! തത്സമയ കനത്ത മഴ മുന്നറിയിപ്പ് !!" : "!! HEAVY RAINFALL WATCH !!",
      detail:
        lang === "ml"
          ? `${leadNames}${extraCount} · ${rateStr} (${heavyActive.length}/${stats.totalWeatherDistricts} ജില്ലകളിൽ കനത്ത മഴ) — തത്സമയ IMD റഡാർ കാണുക`
          : `${leadNames}${extraCount} · ${rateStr} (${heavyActive.length}/${stats.totalWeatherDistricts} heavy rain) — inspect live IMD Doppler radar`,
      target: top,
    };
  }

  const wet = stats.wettestDistrict;
  if (!wet) return null;
  const next6hMm = wet.next6hRainMm ?? 0;
  const imminentProb = Math.round(wet.rainProbPct ?? 0);
  const todayMm = wet.todayRainMm ?? 0;
  const todayProb = Math.round(wet.todayRainProbPct ?? wet.rainProbPct ?? 0);
  // Trigger only at IMD heavy-rain severity (>= 30 mm in next 6h or >= 64.5 mm/24h IMD Yellow Alert)
  const significantApproaching = (next6hMm >= 30 && imminentProb >= 70) || (todayMm >= 64.5 && todayProb >= 70);
  if (!significantApproaching) {
    return null;
  }

  const peakEn = wet.peakRainHourIst ? `, peak ${wet.peakRainHourIst}` : "";
  const peakMl = wet.peakRainHourIst ? `, പ്രധാന സമയം ${wet.peakRainHourIst}` : "";
  return {
    title: lang === "ml" ? "!! മഴ സാധ്യത നിരീക്ഷണം !!" : "!! RAINFALL OUTLOOK WATCH !!",
    detail:
      lang === "ml"
        ? `${formatDistrictMl(wet.name)}: ഇന്ന് ${todayMm.toFixed(1)} mm (${todayProb}%${peakMl}) · ${stats.rainTodayDistrictCount}/${stats.totalWeatherDistricts} ജില്ലകൾ — IMD റഡാർ`
        : `${wet.name}: ${todayMm.toFixed(1)} mm today (${todayProb}% prob${peakEn}) · ${stats.rainTodayDistrictCount}/${stats.totalWeatherDistricts} districts — click for IMD radar`,
    target: wet,
  };
}

/**
 * Estimates remaining great-circle distance, completion %, and live ETA (IST)
 * for an airborne flight given origin, destination, live coordinates & ground speed.
 */
export function estimateFlightProgress(params: {
  originLat: number | null;
  originLon: number | null;
  destLat: number | null;
  destLon: number | null;
  currLat: number;
  currLon: number;
  speedKts: number | null;
  onGround: boolean;
  nowMs?: number;
}): { remainingKm: number | null; totalKm: number | null; progressPct: number | null; etaMinutes: number | null; etaIst: string | null } {
  if (params.destLat === null || params.destLon === null) {
    return { remainingKm: null, totalKm: null, progressPct: null, etaMinutes: null, etaIst: null };
  }
  const remainingKm = Math.round(haversineKm(params.currLat, params.currLon, params.destLat, params.destLon));
  const totalKm =
    params.originLat !== null && params.originLon !== null
      ? Math.max(1, Math.round(haversineKm(params.originLat, params.originLon, params.destLat, params.destLon)))
      : null;
  const progressPct =
    totalKm !== null ? Math.max(2, Math.min(99, Math.round(((totalKm - remainingKm) / totalKm) * 100))) : null;
  const speedKmh = !params.onGround && params.speedKts && params.speedKts >= 80 ? params.speedKts * 1.852 : null;
  const etaMinutes = speedKmh ? Math.max(1, Math.round((remainingKm / speedKmh) * 60)) : null;
  let etaIst: string | null = null;
  if (etaMinutes !== null) {
    const arrivalTs = (params.nowMs ?? Date.now()) + etaMinutes * 60_000;
    try {
      etaIst =
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }).format(new Date(arrivalTs)) + " IST";
    } catch {
      etaIst = null;
    }
  }
  return { remainingKm, totalKm, progressPct, etaMinutes, etaIst };
}

export function buildLayerPreset(
  mode: "all" | "none" | "default",
  defaults: Record<LayerId, boolean>,
): Record<LayerId, boolean> {
  if (mode === "default") return { ...defaults };
  const flag = mode === "all";
  const next = {} as Record<LayerId, boolean>;
  for (const key of Object.keys(defaults) as LayerId[]) {
    next[key] = flag;
  }
  return next;
}

export function isRtiApplicable(entity: SelectedEntity): boolean {
  return (
    entity.kind !== "weather" &&
    entity.kind !== "aircraft" &&
    entity.kind !== "train" &&
    entity.kind !== "airport" &&
    entity.kind !== "maritime" &&
    entity.kind !== "ksrtc" &&
    entity.kind !== "ecology"
  );
}

export interface RtiRouteInfo {
  tier: "state" | "lsgd" | "central";
  portalName: string;
  portalUrl: string;
  draftText: string;
}

/**
 * Generates a strictly factual, client-side RTI Act 2005 Sec. 6(1) draft
 * routed to the correct Kerala 3-tier RTI filing portal (State / K-SMART LSGD / Central).
 */
export function buildRtiRoute(entity: SelectedEntity, lang: Language): RtiRouteInfo {
  const isLsgd = entity.kind === "lsgi" || entity.kind === "ward" || entity.kind === "place";
  const isCentral =
    entity.kind === "landslide" ||
    entity.kind === "aircraft" ||
    entity.kind === "train" ||
    entity.kind === "maritime-activity" ||
    entity.kind === "nhai-highway" ||
    (entity.kind === "airport" && (entity.category.includes("AAI") || entity.category.includes("Navy"))) ||
    (entity.kind === "maritime" &&
      (entity.authority.includes("Cochin Port") ||
        entity.authority.includes("Lighthouses") ||
        entity.subKind === "lighthouse")) ||
    (entity.kind === "public-industry" && entity.authority.includes("Central PSU")) ||
    (entity.kind === "university" &&
      /national importance|central|isro|csir|dbt|autonomous research/i.test(entity.category)) ||
    (entity.kind === "university" && (entity.id === "u-sctimst" || entity.id === "u-rgcb" || entity.id === "u-niist"));
  const tier: RtiRouteInfo["tier"] = isLsgd ? "lsgd" : isCentral ? "central" : "state";

  const portalName =
    lang === "ml"
      ? tier === "lsgd"
        ? "കെ-സ്മാർട്ട് തദ്ദേശ RTI പോർട്ടൽ"
        : tier === "central"
          ? "കേന്ദ്ര RTI ഓൺലൈൻ (GoI)"
          : "കേരള സംസ്ഥാന RTI ഓൺലൈൻ"
      : tier === "lsgd"
        ? "K-SMART Local Body RTI Portal"
        : tier === "central"
          ? "Central RTI Online (GoI)"
          : "Kerala State RTI Online";

  const portalUrl =
    tier === "lsgd"
      ? "https://ksmart.lsgkerala.gov.in/ui/web-portal/services/service-details/rti"
      : tier === "central"
        ? "https://rtionline.gov.in/"
        : "https://rtiportal.kerala.gov.in/";

  let subject = "";
  let queries = "";

  if (entity.kind === "pwd-road") {
    subject = `PWD Road Section ${entity.sectionLabel} (${entity.roadName})`;
    queries =
      "1. Copy of the current Defect Liability Period (DLP) agreement, contractor name, and completion date.\n" +
      "2. Itemized inspection and maintenance expenditure incurred on this section during the last 3 financial years.\n" +
      "3. Pending pothole/surface repair complaints and scheduled resurfacing date.";
  } else if (entity.kind === "airport") {
    subject = `${entity.name} (${entity.iata} / ${entity.icao})`;
    queries =
      "1. Latest published passenger throughput, runway safety inspection summary, and public capital works expenditure.\n" +
      "2. Noise/land acquisition compensation status and passenger grievance redressal statistics.";
  } else if (entity.kind === "aircraft") {
    subject = `Airspace Operations & ATC Safety Disclosure — ${entity.callsign}`;
    queries =
      "1. Published AAI / DGCA airspace route safety advisories and passenger grievance records for the relevant Kerala airport corridor.";
  } else if (entity.kind === "maritime") {
    subject = `${entity.name} (${entity.authority}, ${entity.district} District)`;
    queries =
      "1. Latest vessel/ferry safety audit, life-saving equipment compliance, and terminal maintenance expenditure.\n" +
      "2. Sanctioned dredging, breakwater, or jetty modernization contracts and contractor completion schedule.";
  } else if (entity.kind === "nhai-highway") {
    subject = `Central Govt Highway Upgrade — ${entity.routeCode} (${entity.name})`;
    queries =
      "1. Package-wise contractor name, revised completion deadline, sanctioned cost, and actual physical/financial progress.\n" +
      "2. Service road drainage, pedestrian underpass safety audit, and toll plaza fee schedule for this stretch.";
  } else if (entity.kind === "ksrtc") {
    subject = `${entity.name} (${entity.district} District — KSRTC)`;
    queries =
      "1. Active daily bus schedules, fleet availability, cancelled trips, and depot-level revenue/expenditure for the last quarter.\n" +
      "2. Passenger grievance redressal record and electric/Swift bus allocation for this depot.";
  } else if (entity.kind === "public-industry") {
    subject = `${entity.name} (${entity.authority}, ${entity.district} District)`;
    queries =
      entity.subKind === "substation"
        ? "1. Installed transformer capacity (MVA), peak loading recorded during the last 12 months, and sanctioned capacity augmentation or new feeder works for this substation.\n" +
          "2. Status, sanctioned cost, contractor name, and scheduled completion of any TransGrid 2.0 or RDSS (Revamped Distribution Sector Scheme) works linked to this substation.\n" +
          "3. Month-wise count and total duration of planned and unplanned feeder interruptions from this substation during the last financial year."
        : entity.subKind === "waste"
        ? "1. Daily tonnage processed, bio-mining / leachate treatment status, and KSPCB air/water emission monitoring reports.\n" +
          "2. Total public funds sanctioned and paid to contractors for waste processing at this facility over the last 3 years."
        : "1. Latest audited annual turnover, net profit/loss, taxpayer equity infusion, and CAG / State Audit status.\n" +
          "2. Current sanctioned vs. filled employment strength and KSPCB environmental consent compliance.";
  } else if (entity.kind === "taluk") {
    subject = `${entity.name} Taluk Office (${entity.district} District)`;
    queries =
      "1. Village-wise completion status of Ente Bhoomi Digital Land Re-Survey and published Section 9(2) village list in this Taluk.\n" +
      "2. Pending eDistrict certificate disposal statistics and Taluk disaster management contact officers.";
  } else if (entity.kind === "university") {
    subject = `${entity.name} (${entity.district})`;
    queries =
      "1. Latest sanctioned intake, enrolled student strength, and affiliated college status.\n" +
      "2. State/UGC public grants received and audited utilization during the last financial year.";
  } else if (entity.kind === "festival") {
    subject = `${entity.name} (${entity.category}, ${entity.district} District)`;
    queries =
      "1. Latest audited income/expenditure summary, public tender awards, and maintenance work sanctions.\n" +
      "2. Copy of District Magistrate / PESO public safety clearance and crowd-management plan (where applicable).";
  } else if (entity.kind === "forest") {
    subject = `${entity.name} (${entity.category}, ${entity.district} District)`;
    queries =
      entity.subKind === "st-settlement"
        ? "1. Village/Oorukootam-wise status of Individual (IFR) and Community Forest Resource (CFR) titles issued under the Forest Rights Act, 2006.\n" +
          "2. Sanctioned Tribal Development (ITDP) habitat, health, drinking-water, and road/power connectivity works and actual expenditure for this settlement."
        : entity.subKind === "encroachment-audit"
          ? "1. Latest Revenue/Forest joint boundary survey status, encroached forest area identified, eviction orders executed, and pending court proceedings.\n" +
            "2. Copies of relevant Ecologically Fragile Lands (EFL) / lease-resumption audit orders for this forest division."
          : "1. Active Eco-Sensitive Zone (ESZ) boundary notification, Rapid Response Team (RRT) deployment, and hanging solar-fence/trench expenditure.\n" +
            "2. Pending human-wildlife conflict crop/property/life ex-gratia compensation claims and disposal timeline in this forest division.";
  } else if (entity.kind === "kiifb-project" || entity.kind === "kiifb-corridor") {
    subject = `KIIFB Project ${entity.id} — ${entity.name} (${entity.district})`;
    queries =
      "1. Current physical and financial progress (Administrative Sanction, Technical Sanction, Contract Value, and Total Paid).\n" +
      "2. Official reasons for any revision, return to SPV, or extension of completion timeline.\n" +
      "3. Expected completion date and quality-inspection summary reports.";
  } else if (entity.kind === "ward") {
    subject = `Ward ${entity.wardNo} (${entity.wardName}), ${entity.lsgiName} ${entity.lsgType} (${entity.lbCode}), ${entity.district} District`;
    queries =
      "1. Complete list of Sulekha Plan works sanctioned and executed in this ward during the last 2 financial years, with sanctioned amount, contractor name, and bill paid.\n" +
      "2. Status of Nilaavu LED streetlights installed vs. non-functional streetlight complaints in this ward.\n" +
      "3. Current road maintenance, drainage, and Haritha Karma Sena waste collection schedule for this ward.";
  } else if (entity.kind === "place") {
    subject = `Civic Works & Road Maintenance near ${entity.displayName}`;
    queries =
      "1. Name of the public authority (LSGI / PWD / KIIFB / NHAI) responsible for maintaining the road and streetlights at this street/location.\n" +
      "2. List of sanctioned road resurfacing, drainage, or streetlight works at this location over the past 3 financial years.\n" +
      "3. Active Defect Liability Period (DLP) warranty details, if any.";
  } else if (entity.kind === "lsgi") {
    subject = `${entity.name} (${entity.id}), ${entity.district} District`;
    queries =
      "1. Ward-wise list of sanctioned and spilled-over Sulekha Plan works for the current financial year with allocation and expenditure.\n" +
      "2. Ward-wise status of Nilaavu LED streetlight installations and non-functional streetlight complaints.\n" +
      "3. Date of the latest completed KSAD / Local Fund Audit and status of pending audit objections.";
  } else {
    subject = `${entity.kind.toUpperCase()} Record ${entity.id} (${entity.district})`;
    queries =
      "1. Latest official operational status, maintenance contract validity, and annual expenditure record.\n" +
      "2. Name and official designation of the supervising public authority.";
  }

  const header =
    lang === "ml"
      ? `വിഷയം: വിവരാവകാശ നിയമം 2005 സെക്ഷൻ 6(1) പ്രകാരമുള്ള അപേക്ഷ — ${subject}`
      : `Subject: Application under Section 6(1) of the Right to Information Act, 2005 — ${subject}`;

  const officerTitle =
    tier === "central"
      ? "The Central Public Information Officer (CPIO)"
      : "The State Public Information Officer (SPIO)";
  const feeLine =
    tier === "central"
      ? "Fee: ₹10 via rtionline.gov.in (UPI / NetBanking / RuPay) or ₹10 Indian Postal Order (IPO) payable to the Accounts Officer [Exempt ₹0 if BPL Cardholder under Sec. 7(5)]."
      : "Fee: ₹10 Kerala Court Fee Stamp / Treasury Challan (Head 0070-60-118-99) / Online UPI [Exempt ₹0 if BPL Cardholder under Sec. 7(5)].";

  const draftText = `${header}\n\nTo,\n${officerTitle},\n${portalName}\n\nRespected Sir/Madam,\nPlease furnish the following public information regarding ${subject}:\n\n${queries}\n\n${feeLine}\n\nApplicant Name: __________________________\nPostal Address: __________________________\nDate & Signature: ________________________\n\n(Generated locally in browser by Ashareeri — zero personal data stored. File online at ${portalUrl}, print & post, or submit at any Kerala Akshaya e-Centre.)`;

  return { tier, portalName, portalUrl, draftText };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds a clean, zero-tracker, CSP-safe (zero inline script) A4 print-ready
 * RTI Sec. 6(1) HTML document with ₹10 Court Fee Stamp / IPO or BPL exemption box.
 */
export function buildPrintableRtiHtml(rti: RtiRouteInfo): string {
  const escapedDraft = escapeHtml(rti.draftText);
  const escapedPortalUrl = escapeHtml(rti.portalUrl);
  const isCentral = rti.tier === "central";
  const rulesLabel = isCentral
    ? "Right to Information Act, 2005 — Section 6(1) · Central RTI Rules (GoI)"
    : "Right to Information Act, 2005 — Section 6(1) · Kerala RTI Rules";
  const stampLabel = isCentral
    ? "Enclose ₹10 IPO / DD<br>or File Online via UPI<br>(₹0 if BPL Card Copy Attached)"
    : "Affix ₹10<br>Kerala Court Fee Stamp<br>(₹0 if BPL Card Copy Attached)";
  const postRule = isCentral
    ? "Enclose a ₹10 Indian Postal Order (IPO) payable to the Accounts Officer of the public authority (or attach BPL Ration Card copy for ₹0 fee under Sec. 7(5))"
    : "Affix a ₹10 Kerala Court Fee Stamp (or attach BPL Ration Card copy for ₹0 fee under Sec. 7(5))";

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>RTI Sec. 6(1) Application — A4 Print Sheet</title><style>
    @page { size: A4; margin: 18mm; }
    body { font-family: Georgia, "Times New Roman", serif; color: #111; line-height: 1.55; max-width: 720px; margin: 24px auto; padding: 0 16px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #222; padding-bottom: 12px; margin-bottom: 18px; }
    .stamp { border: 1.5px dashed #444; width: 138px; height: 84px; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 11px; color: #333; padding: 6px; font-family: sans-serif; }
    pre { white-space: pre-wrap; font-family: Georgia, serif; font-size: 13.5px; margin: 0; }
    .guide { margin-top: 24px; padding-top: 12px; border-top: 1px solid #bbb; font-family: -apple-system, sans-serif; font-size: 11.5px; color: #333; }
    .no-print { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; font-family: -apple-system, sans-serif; font-size: 12px; color: #444; }
    button { background: #0b5d63; color: #fff; border: 0; border-radius: 6px; padding: 8px 16px; font-weight: 600; cursor: pointer; }
    @media print { .no-print { display: none; } body { margin: 0; padding: 0; } }
  </style></head><body>
    <div class="no-print">
      <button id="ashareeri-print-rti-btn" type="button">Print A4 RTI Application</button>
      <span>Tip: You can also press Ctrl+P / Cmd+P to print or save as A4 PDF.</span>
    </div>
    <div class="top">
      <div><strong>FORM OF APPLICATION FOR INFORMATION</strong><br><small>${rulesLabel}</small></div>
      <div class="stamp">${stampLabel}</div>
    </div>
    <pre>${escapedDraft}</pre>
    <div class="guide">
      <strong>3 Ways to Submit:</strong><br>
      1. <strong>Self-File Online (₹10 via UPI):</strong> ${escapedPortalUrl}<br>
      2. <strong>Nearest Akshaya e-Centre (~₹25 regulated service fee + ₹3/page scan/print):</strong> Locate via https://akshaya.kerala.gov.in/ (Helpline: 0471-2525444)<br>
      3. <strong>By Registered Post / In Person:</strong> ${postRule}; statutory reply deadline is <strong>30 days</strong> (48 hours for life/liberty).
    </div>
  </body></html>`;
}

function openPrintableHtmlDocument(html: string, buttonId: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);

  const win = window.open(blobUrl, "_blank");
  if (win) {
    const wirePrintButton = () => {
      try {
        const btn = win.document.getElementById(buttonId);
        if (btn) btn.addEventListener("click", () => win.print());
      } catch {
        // Fallback to native Ctrl+P / Cmd+P if browser restricts script access
      }
    };
    try {
      win.addEventListener("load", wirePrintButton, { once: true });
    } catch {
      // Ignore cross-context listener errors
    }
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return;
  }

  // Fallback if browser blocks popups: render in hidden same-origin blob iframe and trigger print
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  iframe.src = blobUrl;
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(blobUrl);
      }, 60_000);
    }
  };
  document.body.appendChild(iframe);
}

/**
 * Opens a clean, zero-tracker, A4 print-ready Kerala RTI Sec. 6(1) application sheet
 * using a same-origin Blob URL (avoiding blank tabs caused by `window.open("", ..., "noopener")`
 * and avoiding inline `onclick` handlers blocked by strict `script-src 'self'` CSP),
 * with a hidden `blob:` iframe fallback when popups are blocked.
 */
export function openPrintableRtiForm(rti: RtiRouteInfo): void {
  openPrintableHtmlDocument(buildPrintableRtiHtml(rti), "ashareeri-print-rti-btn");
}

export const KERALA_DISTRICTS: readonly string[] = [
  "Thiruvananthapuram",
  "Kollam",
  "Pathanamthitta",
  "Alappuzha",
  "Kottayam",
  "Idukki",
  "Ernakulam",
  "Thrissur",
  "Palakkad",
  "Malappuram",
  "Kozhikode",
  "Wayanad",
  "Kannur",
  "Kasaragod",
];

const CANONICAL_KERALA_DISTRICTS: ReadonlyMap<string, string> = new Map(
  KERALA_DISTRICTS.map((d) => [d.toLowerCase(), d]),
);

export function canonicalDistrictName(raw: string): string | null {
  return CANONICAL_KERALA_DISTRICTS.get(raw.trim().toLowerCase()) ?? null;
}

const ALLOWED_PERMALINK_ENTITY_KINDS: ReadonlySet<string> = new Set([
  "lsgi",
  "taluk",
  "ward",
  "pwd-road",
  "kiifb-project",
  "kiifb-corridor",
  "dam",
  "landslide",
  "ai-camera",
  "airport",
  "maritime",
  "nhai-highway",
  "ksrtc",
  "public-industry",
  "university",
  "ecology",
  "forest",
  "festival",
]);

export type AtlasPermalinkView = "sitrep" | "almanac" | "finance" | "disaster" | "slabs";

const ALLOWED_PERMALINK_VIEWS: ReadonlySet<string> = new Set<AtlasPermalinkView>([
  "sitrep",
  "almanac",
  "finance",
  "disaster",
  "slabs",
]);

export interface AtlasPermalinkState {
  district?: string | null;
  view?: AtlasPermalinkView | null;
  lang?: Language | null;
  entityKind?: string | null;
  entityId?: string | null;
}

export function parseAtlasPermalink(search: string): Required<AtlasPermalinkState> {
  const qs = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const rawDist = (qs.get("district") ?? "").trim().toLowerCase();
  const district = CANONICAL_KERALA_DISTRICTS.get(rawDist) ?? null;

  const rawView = (qs.get("view") ?? "").trim().toLowerCase();
  const view: AtlasPermalinkView | null = ALLOWED_PERMALINK_VIEWS.has(rawView)
    ? (rawView as AtlasPermalinkView)
    : null;

  const rawLang = (qs.get("lang") ?? "").trim().toLowerCase();
  const lang: Language | null = rawLang === "en" || rawLang === "ml" ? rawLang : null;

  let entityKind: string | null = null;
  let entityId: string | null = null;
  const rawEntity = (qs.get("entity") ?? "").trim();
  const colonIdx = rawEntity.indexOf(":");
  if (colonIdx > 0) {
    const kind = rawEntity.slice(0, colonIdx).toLowerCase();
    const id = rawEntity.slice(colonIdx + 1).trim();
    if (ALLOWED_PERMALINK_ENTITY_KINDS.has(kind) && /^[A-Za-z0-9._/-]{1,80}$/.test(id)) {
      entityKind = kind;
      entityId = id;
    }
  }
  return { district, view, lang, entityKind, entityId };
}

export function buildAtlasPermalink(state: AtlasPermalinkState, origin = ""): string {
  const qs = new URLSearchParams();
  if (state.district) {
    const canonical = CANONICAL_KERALA_DISTRICTS.get(state.district.trim().toLowerCase());
    if (canonical) qs.set("district", canonical);
  }
  if (state.view && ALLOWED_PERMALINK_VIEWS.has(state.view)) {
    qs.set("view", state.view);
  }
  if (
    state.entityKind &&
    state.entityId &&
    ALLOWED_PERMALINK_ENTITY_KINDS.has(state.entityKind) &&
    /^[A-Za-z0-9._/-]{1,80}$/.test(state.entityId)
  ) {
    qs.set("entity", `${state.entityKind}:${state.entityId}`);
  }
  if (state.lang === "ml") {
    qs.set("lang", "ml");
  }
  const base = origin ? `${origin.replace(/\/$/, "")}/` : "/";
  const query = qs.toString();
  return query ? `${base}?${query}` : base;
}

export interface PrintableSitRepData {
  district: string;
  districtMl: string;
  asOfDate: string;
  lang: Language;
  collectorEmail: string;
  collectorPortal: string;
  permalinkUrl: string;
  kpis: {
    kiifbProjects: number;
    returnedToSpv: number;
    corridors: number;
    corridorsOverdue: number;
    corridorReachCr: number;
    dams: number;
    damAlerts: number;
    landslides: number;
    aiCameras: number;
    nilaavuPct: number | null;
    taluks: number;
    lsgis: number;
  };
  blockers: {
    la: number;
    utility_shift: number;
    clearance: number;
    retender: number;
    court_stay: number;
  };
  priorityWorks: Array<{
    id: string;
    name: string;
    spv: string;
    status: string;
    note: string;
  }>;
}

export function buildPrintableSitRepHtml(data: PrintableSitRepData): string {
  const distTitle = escapeHtml(data.district);
  const distMl = escapeHtml(data.districtMl);
  const asOf = escapeHtml(data.asOfDate);
  const email = escapeHtml(data.collectorEmail);
  const portal = escapeHtml(data.collectorPortal);
  const link = escapeHtml(data.permalinkUrl);

  const worksRows = data.priorityWorks
    .slice(0, 14)
    .map(
      (w) =>
        `<tr><td><code>${escapeHtml(w.id)}</code></td><td>${escapeHtml(w.name)}</td><td>${escapeHtml(w.spv || "—")}</td><td>${escapeHtml(w.status)}</td><td>${escapeHtml(w.note || "—")}</td></tr>`,
    )
    .join("");

  return `<!doctype html><html lang="${data.lang}"><head><meta charset="utf-8"><title>${distTitle} District SitRep — Ashareeri A4 Brief</title><style>
    @page { size: A4; margin: 14mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111; line-height: 1.45; max-width: 760px; margin: 18px auto; padding: 0 12px; font-size: 12px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0b5d63; padding-bottom: 10px; margin-bottom: 14px; }
    .hdr h1 { margin: 0; font-size: 20px; }
    .hdr small { color: #444; font-size: 11px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi { border: 1px solid #ccc; border-radius: 5px; padding: 8px; }
    .kpi .lbl { font-size: 11px; text-transform: uppercase; color: #555; }
    .kpi .val { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 2px; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; color: #0b5d63; margin: 14px 0 6px; border-bottom: 1px solid #ddd; padding-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #d4d4d4; padding: 5px 6px; text-align: left; vertical-align: top; }
    th { background: #f3f6f6; font-weight: 600; }
    .foot { margin-top: 14px; padding-top: 8px; border-top: 1px solid #bbb; font-size: 11px; color: #444; }
    .no-print { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
    button { background: #0b5d63; color: #fff; border: 0; border-radius: 6px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
    @media print { .no-print { display: none; } body { margin: 0; padding: 0; } }
  </style></head><body>
    <div class="no-print">
      <button id="ashareeri-print-sitrep-btn" type="button">Print A4 District SitRep</button>
      <span>Press Ctrl+P / Cmd+P to print or save as A4 PDF for DDC / DDMA review.</span>
    </div>
    <div class="hdr">
      <div>
        <h1>${distTitle} District SitRep (${distMl})</h1>
        <small>DDC / DDMA / DRSC Cross-Departmental Public Disclosure Summary · As of ${asOf}</small>
      </div>
      <div style="text-align:right">
        <strong>DEOC 1077 · SEOC 1070</strong><br>
        <small>${email}</small>
      </div>
    </div>
    <div class="grid">
      <div class="kpi"><div class="lbl">KIIFB Works</div><div class="val">${data.kpis.kiifbProjects} (${data.kpis.returnedToSpv} Ret. SPV)</div></div>
      <div class="kpi"><div class="lbl">Road Corridors</div><div class="val">${data.kpis.corridors} (${data.kpis.corridorsOverdue} Past Date)</div></div>
      <div class="kpi"><div class="lbl">Dams / Landslides</div><div class="val">${data.kpis.dams} / ${data.kpis.landslides}</div></div>
      <div class="kpi"><div class="lbl">Nilaavu LED / AI Cams</div><div class="val">${data.kpis.nilaavuPct !== null ? `${data.kpis.nilaavuPct.toFixed(1)}%` : "—"} / ${data.kpis.aiCameras}</div></div>
    </div>
    <h2>Inter-Departmental Bottleneck Breakdown (KIIFB Corridors)</h2>
    <table>
      <tr><th>Land Acquisition (LARR 11/19)</th><th>Utility Shift (KWA/KSEB)</th><th>Forest / Railway Clearance</th><th>Retender / Terminated</th><th>Court Stay</th></tr>
      <tr><td>${data.blockers.la}</td><td>${data.blockers.utility_shift}</td><td>${data.blockers.clearance}</td><td>${data.blockers.retender}</td><td>${data.blockers.court_stay}</td></tr>
    </table>
    <h2>Priority Works Requiring Coordination (${data.priorityWorks.length} flagged)</h2>
    <table>
      <thead><tr><th>Proj Code</th><th>Work / Corridor</th><th>SPV</th><th>Status</th><th>Official Progress Note</th></tr></thead>
      <tbody>${worksRows || '<tr><td colspan="5">No overdue or bottleneck-flagged corridors recorded in current public snapshot.</td></tr>'}</tbody>
    </table>
    <div class="foot">
      <strong>Institutional Verification:</strong> District Portal ${portal} · KIIFB GIS https://gis.kiifb.org/ · KSDMA https://sdma.kerala.gov.in/ · Interactive Map Link: ${link}<br>
      Compiled passively from official RTI Act 2005 Sec. 4 public disclosures. Verify operational orders on eOffice, PRICE 3.0, and KSDMA DEOC (1077).
    </div>
  </body></html>`;
}

export function openPrintableSitRep(data: PrintableSitRepData): void {
  openPrintableHtmlDocument(buildPrintableSitRepHtml(data), "ashareeri-print-sitrep-btn");
}

const CORE_SPV_SEARCH_DIRECTORY: ReadonlyArray<{
  id: string;
  acronym: string;
  fullName: string;
  nameMl: string;
  focusEn: string;
  focusMl: string;
}> = [
  { id: "krfb", acronym: "KRFB", fullName: "Kerala Road Fund Board", nameMl: "കേരള റോഡ് ഫണ്ട് ബോർഡ് (KRFB)", focusEn: "KIIFB Highways & Road Corridors", focusMl: "കിഫ്ബി റോഡ് ഇടനാഴികൾ" },
  { id: "kwa", acronym: "KWA", fullName: "Kerala Water Authority", nameMl: "കേരള വാട്ടർ അതോറിറ്റി (KWA)", focusEn: "Drinking Water & Utility Shifting", focusMl: "കുടിവെള്ളം & പൈപ്പ് മാറ്റിസ്ഥാപിക്കൽ" },
  { id: "kite", acronym: "KITE", fullName: "Kerala Infrastructure and Technology for Education", nameMl: "കൈറ്റ് (KITE) — പൊതുവിദ്യാഭ്യാസ സാങ്കേതികവിദ്യ", focusEn: "Hi-Tech Public Schools & KIIFB Works", focusMl: "പൊതുവിദ്യാലയ നവീകരണം" },
  { id: "kila", acronym: "KILA", fullName: "Kerala Institute of Local Administration", nameMl: "കില (KILA) — തദ്ദേശ സ്വയംഭരണ പരിശീലനം", focusEn: "Local Self-Government Works & Training", focusMl: "തദ്ദേശ സ്വയംഭരണ പദ്ധതികൾ" },
  { id: "kscc", acronym: "KSCC", fullName: "Kerala State Construction Corporation", nameMl: "കേരള സ്റ്റേറ്റ് കൺസ്ട്രക്ഷൻ കോർപറേഷൻ (KSCC)", focusEn: "Public Buildings & Bridges", focusMl: "പൊതു കെട്ടിടങ്ങളും പാലങ്ങളും" },
  { id: "hites", acronym: "HITES / HLL", fullName: "HLL Infra Tech Services Ltd", nameMl: "എച്ച്.എൽ.എൽ ഇൻഫ്രാ ടെക് (HITES)", focusEn: "Government Medical Colleges & Hospitals", focusMl: "മെഡിക്കൽ കോളേജ് & ആശുപത്രി നിർമ്മാണം" },
  { id: "kitco", acronym: "KITCO", fullName: "KITCO Ltd", nameMl: "കിറ്റ്കോ (KITCO)", focusEn: "Public Infrastructure & Consultancy", focusMl: "അടിസ്ഥാന സൗകര്യ നിർമ്മാണ ഏജൻസി" },
  { id: "kseb", acronym: "KSEB", fullName: "Kerala State Electricity Board", nameMl: "കെ.എസ്.ഇ.ബി (KSEB)", focusEn: "Power Grid, TransGrid 2.0 & Nilaavu LED", focusMl: "വൈദ്യുതി വിതരണം & നിലാവ് തെരുവുവിളക്ക്" },
  { id: "pwd", acronym: "PWD", fullName: "Kerala Public Works Department", nameMl: "പൊതുമരാമത്ത് വകുപ്പ് (PWD)", focusEn: "State Roads, Bridges & Pothole DLP", focusMl: "സംസ്ഥാന റോഡുകളും ഡി.എൽ.പി വാറന്റിയും" },
  { id: "kstp", acronym: "KSTP", fullName: "Kerala State Transport Project", nameMl: "കേരള സ്റ്റേറ്റ് ട്രാൻസ്പോർട്ട് പ്രോജക്ട് (KSTP)", focusEn: "State Highway Upgrades", focusMl: "സംസ്ഥാന പാതാ വികസനം" },
  { id: "rbdck", acronym: "RBDCK", fullName: "Roads and Bridges Development Corporation of Kerala", nameMl: "റോഡ്സ് & ബ്രിഡ്ജസ് കോർപറേഷൻ (RBDCK)", focusEn: "Rail Overbridges & Bypasses", focusMl: "റെയിൽവേ മേൽപ്പാലങ്ങളും ബൈപ്പാസുകളും" },
];

/**
 * Builds instant client-side search hits for:
 * 1. Senior Public Offices & all 14 District Collectors (from auto-synced state-summary.json; zero personal PII)
 * 2. Executing Agencies / SPVs (KRFB, KWA, KITE, KILA, KSCC, HITES, KITCO, KSEB, PWD, KSTP, RBDCK)
 * 3. Landmark G.O.s, Bills, Civic Slabs & 24x7 Emergency Helplines (from civic-slabs.json)
 */
export function buildCivicIntelligenceSearchHits(
  summary: StateSummary | null,
  civicSlabs: CivicSlabsPayload | null,
): SearchHit[] {
  const hits: SearchHit[] = [];

  // 1. All 14 District Collectors (live auto-synced from GoK / NIC directories) -> District SitRep
  const distCoordByKey = new Map<string, { lat: number; lon: number; name: string; nameMl: string }>();
  for (const d of summary?.districts ?? []) {
    distCoordByKey.set(d.name.trim().toLowerCase(), {
      lat: d.lat,
      lon: d.lon,
      name: d.name,
      nameMl: d.name_ml,
    });
  }

  for (const col of summary?.civic_indicators?.public_servants?.district_collectors ?? []) {
    const dist = canonicalDistrictName(col.district) ?? col.district;
    const coord = distCoordByKey.get(dist.toLowerCase()) ?? { lat: 10.45, lon: 76.2711, name: dist, nameMl: formatDistrictMl(dist) };
    const safeOfficer = col.collector ? scrubPiiText(col.collector) : "";
    const title = safeOfficer
      ? `${safeOfficer} — District Collector, ${dist}`
      : `District Collector, ${dist}`;
    const titleMl = safeOfficer
      ? `${safeOfficer} — ജില്ലാ കളക്ടർ, ${coord.nameMl}`
      : `ജില്ലാ കളക്ടർ, ${coord.nameMl}`;
    hits.push({
      id: `office-collector-${dist.toLowerCase()}`,
      title,
      titleMl,
      subtitle: `${dist} Collector · DDC / DDMA Chair · Open District SitRep`,
      subtitleMl: `${coord.nameMl} കളക്ടറേറ്റ് · ജില്ലാ സ്ഥിതിവിവരം തുറക്കുക`,
      kind: "office",
      lon: coord.lon,
      lat: coord.lat,
      zoom: 10.8,
      action: { type: "sitrep", district: dist },
    });
  }

  // State Apex Constitutional & Statutory Public Offices
  hits.push(
    {
      id: "office-chief-secretary",
      title: "Chief Secretary, Government of Kerala (Secretariat)",
      titleMl: "ചീഫ് സെക്രട്ടറി, കേരള സർക്കാർ (സെക്രട്ടേറിയറ്റ്)",
      subtitle: "State Administration · G.O.s, Bills & Public Accountability",
      subtitleMl: "സംസ്ഥാന ഭരണസിരാകേന്ദ്രം · ഉത്തരവുകൾ & നയരേഖകൾ",
      kind: "office",
      lon: 76.9492,
      lat: 8.5067,
      zoom: 13.5,
      action: { type: "slabs", tab: "policies" },
    },
    {
      id: "office-dgp-kerala-police",
      title: "State Police Chief (DGP), Kerala Police & SCRB",
      titleMl: "സംസ്ഥാന പോലീസ് മേധാവി (DGP) · കേരള പോലീസ് & SCRB",
      subtitle: "Police Safety, Crime Statistics & ERSS 112",
      subtitleMl: "പോലീസ് സുരക്ഷാ വിവരങ്ങൾ & അടിയന്തര സഹായം 112",
      kind: "office",
      lon: 76.9609,
      lat: 8.5142,
      zoom: 13.5,
      action: { type: "slabs", tab: "police" },
    },
    {
      id: "office-vacb-cag",
      title: "Vigilance & Anti-Corruption Bureau (VACB) & CAG Kerala",
      titleMl: "വിജിലൻസ് (VACB) & സി.എ.ജി (CAG) ഓഡിറ്റ്",
      subtitle: "Public Audit Reports, Trap Statistics & Vigilance Helpline 1064",
      subtitleMl: "പൊതു ഓഡിറ്റ് റിപ്പോർട്ടുകൾ & വിജിലൻസ് ഹെൽപ്‌ലൈൻ 1064",
      kind: "office",
      lon: 76.9562,
      lat: 8.5105,
      zoom: 13.5,
      action: { type: "slabs", tab: "vigilance" },
    },
    {
      id: "office-ksdma-seoc",
      title: "KSDMA State Emergency Operations Centre (SEOC 1070 · DEOC 1077)",
      titleMl: "സംസ്ഥാന ദുരന്തനിവാരണ അതോറിറ്റി (SEOC 1070 · DEOC 1077)",
      subtitle: "Open Disaster Recon — Rain Radar, Dams, Landslides & Flood Bulletins",
      subtitleMl: "ദുരന്ത നിരീക്ഷണ മോഡ് — മഴ, അണക്കെട്ട്, ഉരുൾപൊട്ടൽ മുന്നറിയിപ്പുകൾ",
      kind: "office",
      lon: 76.9569,
      lat: 8.5112,
      zoom: 7.4,
      action: { type: "disaster" },
    },
  );

  // 2. Executing Agencies / SPVs -> District SitRep
  for (const spv of CORE_SPV_SEARCH_DIRECTORY) {
    hits.push({
      id: `spv-${spv.id}`,
      title: `${spv.acronym} — ${spv.fullName}`,
      titleMl: spv.nameMl,
      subtitle: `${spv.focusEn} · Filter works in District SitRep`,
      subtitleMl: `${spv.focusMl} · ജില്ലാ സ്ഥിതിവിവരത്തിൽ കാണുക`,
      kind: "spv",
      lon: 76.9492,
      lat: 8.5067,
      zoom: 7.4,
      action: { type: "sitrep", district: "Ernakulam" },
    });
  }

  // 3. Landmark G.O.s, Bills, Civic Slabs & 24x7 Helplines
  for (const order of civicSlabs?.statutory_orders ?? []) {
    hits.push({
      id: `policy-go-${order.id}`,
      title: `${order.title_en}${order.citation ? ` (${order.citation})` : ""}`,
      titleMl: order.title_ml || order.title_en,
      subtitle: `${order.dept} · ${order.citation} · ${order.date}`,
      subtitleMl: `${order.dept} · സർക്കാർ ഉത്തരവ് / ബിൽ`,
      kind: "policy",
      lon: 76.9492,
      lat: 8.5067,
      zoom: 7.2,
      action: { type: "slabs", tab: "policies" },
    });
  }

  hits.push(
    {
      id: "policy-nilaavu-led",
      title: "Nilaavu LED Streetlight Mission (KSEB / LSGD)",
      titleMl: "നിലാവ് എൽ.ഇ.ഡി തെരുവുവിളക്ക് പദ്ധതി",
      subtitle: "Statewide LED Streetlight Progress & District SitRep",
      subtitleMl: "ജില്ലാതല തെരുവുവിളക്ക് പുരോഗതി & സ്ഥിതിവിവരം",
      kind: "policy",
      lon: 76.2711,
      lat: 10.45,
      zoom: 7.2,
      action: { type: "almanac" },
    },
    {
      id: "policy-kms-migration",
      title: "Kerala Migration Survey (KMS 2023) & Pravasi Remittances",
      titleMl: "കേരള പ്രവാസി സർവേ (KMS 2023) & പ്രവാസി വരുമാനം",
      subtitle: "22 Lakh Emigrants · ₹2.16 Lakh Cr Remittances · Open Migration Slab",
      subtitleMl: "22 ലക്ഷം പ്രവാസികൾ · ₹2.16 ലക്ഷം കോടി — പ്രവാസി വിവരങ്ങൾ കാണുക",
      kind: "policy",
      lon: 76.2711,
      lat: 10.45,
      zoom: 7.2,
      action: { type: "slabs", tab: "migration" },
    },
    {
      id: "policy-disaster-helplines",
      title: "Emergency Helplines: SEOC 1070 · DEOC 1077 · ERSS 112 · Ambulance 108",
      titleMl: "അടിയന്തര ഹെൽപ്‌ലൈനുകൾ: SEOC 1070 · DEOC 1077 · 112 · ആംബുലൻസ് 108",
      subtitle: "Open Disaster Recon — Live Rainfall, Dams & KSDMA Alerts",
      subtitleMl: "ദുരന്ത നിരീക്ഷണ മോഡ് തുറക്കുക — മഴ, അണക്കെട്ട്, KSDMA അറിയിപ്പുകൾ",
      kind: "policy",
      lon: 76.2711,
      lat: 10.45,
      zoom: 7.2,
      action: { type: "disaster" },
    },
    {
      id: "policy-citizen-finance-safety",
      title: "Citizen Finance: Deposit Safety (DICGC ₹5L vs Post Office / Treasury / PACS)",
      titleMl: "പൊതുജന ധനകാര്യം: നിക്ഷേപ സുരക്ഷ (DICGC ₹5 ലക്ഷം · പോസ്റ്റ് ഓഫീസ് · ട്രഷറി · PACS)",
      subtitle: "PPF, SCSS 8.2%, SSY, Kerala Treasury TSB, KSFE & Kerala Bank Rates",
      subtitleMl: "PPF, SCSS, സുകന്യ സമൃദ്ധി, ട്രഷറി, KSFE, കേരള ബാങ്ക് പലിശ നിരക്കുകൾ",
      kind: "policy",
      lon: 76.2711,
      lat: 10.45,
      zoom: 7.2,
      action: { type: "finance" },
    },
    {
      id: "policy-gold-loan-stamp-duty",
      title: "Gold Loan Rights (RBI KFS · Ombudsman 14448) & Kerala Stamp Duty (8% + 2%)",
      titleMl: "സ്വർണപ്പണയ അവകാശങ്ങൾ (RBI 14448) & കേരള സ്റ്റാമ്പ് ഡ്യൂട്ടി / ഫെയർ വാല്യൂ",
      subtitle: "KSFE Gold Loan, Fair Value (IGR), KSEB Tariff & MVD Road Tax",
      subtitleMl: "KSFE സ്വർണപ്പണയം, ഭൂമി ന്യായവില, KSEB നിരക്ക്, വാഹന റോഡ് നികുതി",
      kind: "policy",
      lon: 76.2711,
      lat: 10.45,
      zoom: 7.2,
      action: { type: "finance" },
    },
    {
      id: "policy-health-kasp-ehealth",
      title: "KASP (Karunya ₹5L) Hospitals, eHealth OP Token & Disha 1056 Helpline",
      titleMl: "കാരുണ്യ (KASP ₹5 ലക്ഷം) ആശുപത്രികൾ, eHealth OP ടോക്കൺ & ദിശ 1056",
      subtitle: "Govt Hospitals, PHCs, Dialysis, KASP Empanelment & Ambulance 108",
      subtitleMl: "സർക്കാർ ആശുപത്രികൾ, PHC, കാരുണ്യ പട്ടിക & ആംബുലൻസ് 108",
      kind: "policy",
      lon: 76.2711,
      lat: 10.45,
      zoom: 7.2,
      action: { type: "almanac", tab: "welfare" },
    },
    {
      id: "policy-welfare-pension-aawaz",
      title: "Widow & Old-Age Pension (Sevana DBT), Ration Card, Aawaz Guest Worker & e-Grantz",
      titleMl: "വിധവ / വാർദ്ധക്യ പെൻഷൻ (സേവന), റേഷൻ കാർഡ്, ആവാസ് തൊഴിൽ ഇൻഷുറൻസ് & ഇ-ഗ്രാന്റ്സ്",
      subtitle: "5 Social Security Pensions, BPL ₹0 RTI, Labour 1800-425-5521 & NORKA",
      subtitleMl: "സാമൂഹിക സുരക്ഷാ പെൻഷൻ, BPL സൗജന്യ RTI, അതിഥി തൊഴിലാളി & നോർക്ക",
      kind: "policy",
      lon: 76.2711,
      lat: 10.45,
      zoom: 7.2,
      action: { type: "almanac", tab: "welfare" },
    },
    {
      id: "policy-complaint-router-whats-broken",
      title: "What's Broken Near Me? — Pothole, Power Cut, Water, Garbage, Food Safety, Bribe & Police FIR",
      titleMl: "എവിടെ പരാതിപ്പെടണം? — റോഡ് കുഴി, വൈദ്യുതി 1912, കുടിവെള്ളം 1916, മാലിന്യം, ഭക്ഷ്യ സുരക്ഷ, കൈക്കൂലി 1064 & പോലീസ് FIR",
      subtitle: "PWD4U · KSEB 1912 · KWA 1916 · K-SMART · Suchitwa 9446700800 · Food Safety · VACB 1064 · THUNA",
      subtitleMl: "PWD4U · KSEB 1912 · KWA 1916 · K-SMART · ശുചിത്വ മിഷൻ · ഭക്ഷ്യ സുരക്ഷ · വിജിലൻസ് 1064 · തുണ",
      kind: "policy",
      lon: 76.2711,
      lat: 10.45,
      zoom: 7.2,
      action: { type: "almanac", tab: "welfare" },
    },
  );

  return hits;
}

/**
 * Formats a Date in Indian Standard Time (Asia/Kolkata, UTC+05:30) for the
 * top-right map HUD clock badge. Uses tabular Latin digits for time in both
 * EN and ML modes so the live readout stays jitter-free every second.
 */
export function formatIstDateTime(
  date: Date,
  lang: Language,
): {
  dateText: string;
  timeText: string;
  malayalaMasam: string;
  moon: MoonPhaseInfo;
  ariaLabel: string;
} {
  let dateText: string;
  let timeText: string;
  try {
    dateText = new Intl.DateTimeFormat(lang === "ml" ? "ml-IN" : "en-IN", {
      timeZone: "Asia/Kolkata",
      ...(lang === "en" ? { weekday: "short" as const } : {}),
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date);
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
    timeText = `${clock} IST`;
  } catch {
    const ist = new Date(date.getTime() + 330 * 60_000);
    const pad = (n: number) => String(n).padStart(2, "0");
    dateText = `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}`;
    timeText = `${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}:${pad(ist.getUTCSeconds())} IST`;
  }
  const kv = toKollavarsham(date);
  const malayalaMasam =
    lang === "ml"
      ? `കൊല്ലവർഷം ${kv.year} · ${kv.monthMl} ${kv.day}`
      : `Kollavarsham ${kv.year} · ${kv.monthEn} ${kv.day}`;
  const moon = getMoonPhase(date);
  const moonLabel = lang === "ml" ? moon.nameMl : moon.nameEn;
  const ariaLabel =
    lang === "ml"
      ? `ഇന്ത്യൻ സ്റ്റാൻഡേർഡ് സമയം: ${dateText} ${timeText} · ${malayalaMasam} · ${moonLabel} (${moon.illuminationPct}%)`
      : `Indian Standard Time: ${dateText} ${timeText} · ${malayalaMasam} · ${moonLabel} (${moon.illuminationPct}%)`;
  return { dateText, timeText, malayalaMasam, moon, ariaLabel };
}
