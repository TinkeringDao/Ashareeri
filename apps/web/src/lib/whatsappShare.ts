import { buildAtlasPermalink, formatDistrictMl } from "./formatters";
import type { Language, SelectedEntity } from "./types";

const DEFAULT_ORIGIN = "https://ashareeri.tinkeringdao.dev";
const PHONE_RE = /(?:\+91[\s-]*)?(?:0)?[6-9]\d{4}[\s-]?\d{5}\b/g;
const NON_GOV_EMAIL_RE = /\b[A-Za-z0-9._%+-]+@(?!([A-Za-z0-9-]+\.)*(?:gov|nic)\.in\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi;

export interface WhatsAppSharePayload {
  /** Strictly factual, zero-PII message body ready for WhatsApp formatting. */
  message: string;
  /** Canonical deep-link URL inside Ashareeri. */
  url: string;
  /** Ready-to-open 1-tap `https://wa.me/?text=...` link. */
  waUrl: string;
}

function resolveOrigin(origin?: string): string {
  if (origin && origin.startsWith("http")) return origin.replace(/\/$/, "");
  if (typeof window !== "undefined" && window.location?.origin?.startsWith("http")) {
    return window.location.origin.replace(/\/$/, "");
  }
  return DEFAULT_ORIGIN;
}

function sanitizeLine(raw: string): string {
  return raw
    .replace(PHONE_RE, "")
    .replace(NON_GOV_EMAIL_RE, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const ARATTAI_WEB_URL = "https://web.arattai.in";

export type ArattaiShareOutcome = "native-share" | "copied-web" | "web-only" | "cancelled";

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Cross-platform Arattai share helper:
 * 1. Mobile (Android/iOS with Web Share API): opens native OS share sheet so users can pick Arattai directly.
 * 2. Desktop fallback: copies the formatted message to clipboard and opens `https://web.arattai.in`.
 */
export async function shareViaArattai(
  payload: WhatsAppSharePayload,
  deps?: {
    nav?: {
      share?: (data: ShareData) => Promise<void>;
      clipboard?: { writeText?: (text: string) => Promise<void> };
    };
    openWindow?: (url: string, target: string, features: string) => unknown;
  },
): Promise<ArattaiShareOutcome> {
  const nav = deps?.nav ?? (typeof navigator !== "undefined" ? navigator : undefined);
  const openWin =
    deps?.openWindow ??
    (typeof window !== "undefined" ? (u: string, t: string, f: string) => window.open(u, t, f) : undefined);

  if (nav && typeof nav.share === "function") {
    try {
      await nav.share({
        title: "Ashareeri (അശരീരി)",
        text: payload.message,
        url: payload.url,
      });
      return "native-share";
    } catch (err) {
      if (err && typeof err === "object" && "name" in err && (err as { name?: string }).name === "AbortError") {
        return "cancelled";
      }
      // Fall through to desktop clipboard + Arattai Web fallback if native share is blocked
    }
  }

  let copied = false;
  if (nav?.clipboard && typeof nav.clipboard.writeText === "function") {
    try {
      await nav.clipboard.writeText(payload.message);
      copied = true;
    } catch {
      copied = false;
    }
  }

  openWin?.(ARATTAI_WEB_URL, "_blank", "noopener,noreferrer");
  return copied ? "copied-web" : "web-only";
}

/**
 * Build a strictly factual (BNS Sec. 356 neutral), zero-PII bilingual WhatsApp message
 * for any inspected entity (ward, PWD road DLP, KIIFB project/corridor, dam, landslide, LSGI, etc.).
 */
export function buildEntityWhatsAppShare(
  entity: SelectedEntity,
  lang: Language,
  origin?: string,
): WhatsAppSharePayload {
  const baseOrigin = resolveOrigin(origin);
  const isMl = lang === "ml";
  const entityId =
    "id" in entity && typeof entity.id === "string"
      ? entity.id
      : entity.kind === "pwd-road"
        ? entity.sectionId
        : null;
  const district = "district" in entity && typeof entity.district === "string" ? entity.district : null;

  const url = buildAtlasPermalink(
    {
      entityKind: entityId ? entity.kind : null,
      entityId,
      district: !entityId && district ? district : null,
      lang,
    },
    baseOrigin,
  );

  let headline = "";
  let factLine = "";

  switch (entity.kind) {
    case "pwd-road": {
      headline = sanitizeLine(entity.roadName || entity.sectionLabel);
      const km = typeof entity.measuredLengthKm === "number" ? `${entity.measuredLengthKm.toFixed(1)} km` : null;
      factLine = isMl
        ? `PWD റോഡ് വാറന്റി (DLP) & കുഴി പരാതി (PWD4U)${km ? ` · ${km}` : ""}`
        : `Kerala PWD Road DLP Warranty & Pothole Reporting (PWD4U)${km ? ` · ${km}` : ""}`;
      break;
    }
    case "ward": {
      const distLabel = isMl ? formatDistrictMl(entity.district) : entity.district;
      const wName = isMl && entity.wardNameMl ? entity.wardNameMl : entity.wardName;
      headline = sanitizeLine(
        isMl
          ? `${wName} · വാർഡ് ${entity.wardNo} (${entity.lsgiName})`
          : `${wName} · Ward ${entity.wardNo} (${entity.lsgiName})`,
      );
      factLine = isMl
        ? `${distLabel} · ഔദ്യോഗിക വാർഡ് അതിർത്തി, പ്രാദേശിക പദ്ധതികൾ & ₹10 വിവരാവകാശ (RTI) കരട്`
        : `${distLabel} · Official Ward Record, Local Works & ₹10 RTI Draft`;
      break;
    }
    case "lsgi": {
      const distLabel = isMl ? formatDistrictMl(entity.district) : entity.district;
      const lName = isMl && entity.nameMl ? entity.nameMl : entity.name;
      headline = sanitizeLine(`${lName} (${entity.lsgType})`);
      factLine = isMl
        ? `${distLabel} · ഔദ്യോഗിക തദ്ദേശ ഭരണ വിവരങ്ങൾ, പദ്ധതികൾ & ₹10 RTI കരട്`
        : `${distLabel} · Official Local Self-Government Record, Works & ₹10 RTI Draft`;
      break;
    }
    case "kiifb-project": {
      headline = sanitizeLine(entity.name);
      const cr = entity.amountCr ? `₹${entity.amountCr.toFixed(1)} Cr` : null;
      const agency = sanitizeLine(entity.spv || entity.department || "");
      factLine = isMl
        ? `കിഫ്ബി പദ്ധതി${cr ? ` · ${cr}` : ""}${agency ? ` · ${agency}` : ""}`
        : `KIIFB Project${cr ? ` · ${cr}` : ""}${agency ? ` · ${agency}` : ""}`;
      break;
    }
    case "kiifb-corridor": {
      headline = sanitizeLine(entity.name);
      const cr = entity.asCr ? `₹${entity.asCr.toFixed(1)} Cr` : null;
      const pct = typeof entity.achievedPct === "number" ? `${Math.round(entity.achievedPct)}%` : null;
      factLine = isMl
        ? `കിഫ്ബി റോഡ് ഇടനാഴി${cr ? ` · ${cr}` : ""}${pct ? ` · പുരോഗതി ${pct}` : ""}`
        : `KIIFB Corridor${cr ? ` · ${cr}` : ""}${pct ? ` · Physical progress ${pct}` : ""}`;
      break;
    }
    case "dam": {
      headline = sanitizeLine(isMl ? `${entity.name} അണക്കെട്ട്` : `${entity.name} Dam`);
      const pct = typeof entity.storagePct === "number" ? `${entity.storagePct.toFixed(1)}%` : null;
      const alert = entity.alert ? sanitizeLine(entity.alert) : null;
      factLine = isMl
        ? `KSDMA അണക്കെട്ട് നില${alert ? ` · ${alert}` : ""}${pct ? ` · സംഭരണം ${pct}` : ""}`
        : `KSDMA Reservoir Status${alert ? ` · ${alert}` : ""}${pct ? ` · Storage ${pct}` : ""}`;
      break;
    }
    case "landslide": {
      headline = sanitizeLine(entity.location);
      factLine = isMl
        ? `${formatDistrictMl(entity.district)} · GSI ഭൂസങ്കേത് & KSDMA ഉരുൾപൊട്ടൽ ജാഗ്രതാ മേഖല`
        : `${entity.district} · GSI Bhusanket & KSDMA Landslide Risk Site`;
      break;
    }
    default: {
      const label =
        "name" in entity && typeof entity.name === "string"
          ? entity.name
          : "location" in entity && typeof entity.location === "string"
            ? entity.location
            : "Ashareeri Kerala";
      headline = sanitizeLine(label);
      factLine = isMl
        ? "ഔദ്യോഗിക സർക്കാർ രേഖ, ഉത്തരവാദിത്ത ശൃംഖല & ₹10 RTI കരട്"
        : "Official public record, officer responsibility chain & ₹10 RTI draft";
      break;
    }
  }

  const footer = isMl
    ? "അശരീരി (സൗജന്യ കേരള പൊതുവിവര ഭൂപടം):"
    : "Inspect on Ashareeri (Free Kerala Civic Map):";

  const message = `*${headline}*\n${factLine}\n\n${footer}\n${url}`;
  return { message, url, waUrl: buildWhatsAppShareUrl(message) };
}

export type ShareDrawerSurface = "sitrep" | "finance" | "disaster" | "almanac";

export interface DrawerShareOptions {
  district?: string;
  kiifbCount?: number;
  damCount?: number;
  activeDamAlerts?: number;
}

/**
 * Build a strictly factual, zero-PII bilingual WhatsApp share payload for major drawers
 * (District SitRep, Citizen Finance, Disaster Recon, Civic Almanac).
 */
export function buildDrawerWhatsAppShare(
  surface: ShareDrawerSurface,
  lang: Language,
  opts: DrawerShareOptions = {},
  origin?: string,
): WhatsAppSharePayload {
  const baseOrigin = resolveOrigin(origin);
  const isMl = lang === "ml";

  if (surface === "sitrep") {
    const dist = opts.district || "Idukki";
    const distMl = formatDistrictMl(dist);
    const url = buildAtlasPermalink({ district: dist, view: "sitrep", lang }, baseOrigin);
    const kpiLine =
      typeof opts.kiifbCount === "number" && typeof opts.damCount === "number"
        ? isMl
          ? `കിഫ്ബി പ്രവൃത്തികൾ: ${opts.kiifbCount} · അണക്കെട്ടുകൾ: ${opts.damCount}`
          : `KIIFB Works: ${opts.kiifbCount} · Dams: ${opts.damCount}`
        : isMl
          ? "വാർഡുകൾ, PWD റോഡ് വാറന്റി, കിഫ്ബി പ്രവൃത്തികൾ & കളക്ടർ വിവരങ്ങൾ"
          : "Wards, PWD road warranties (DLP), KIIFB works & Collector contacts";
    const message = isMl
      ? `*${distMl} ജില്ലാ സിവിക് റിപ്പോർട്ട് — അശരീരി*\n${kpiLine}\n\nഔദ്യോഗിക രേഖകൾ പരിശോധിക്കൂ:\n${url}`
      : `*${dist} Civic SitRep — Ashareeri*\n${kpiLine}\n\nInspect official records:\n${url}`;
    return { message, url, waUrl: buildWhatsAppShareUrl(message) };
  }

  if (surface === "finance") {
    const url = buildAtlasPermalink({ view: "finance", lang }, baseOrigin);
    const message = isMl
      ? `*കേരള പൊതുജന ധനകാര്യം & ഔദ്യോഗിക നിരക്കുകൾ*\nRBI റിപ്പോ 5.50% · SCSS 8.20% · KSFE 7.25–7.75% · ട്രഷറി 7.50% · DICGC ₹5 ലക്ഷം സുരക്ഷ & KSEB സ്ലാബുകൾ.\n\nഅശരീരിയിൽ നേരിട്ട് പരിശോധിക്കൂ:\n${url}`
      : `*Kerala Official Savings Rates & Deposit Safety*\nRBI Repo 5.50% · SCSS 8.20% · KSFE 7.25–7.75% · State Treasury 7.50% · DICGC ₹5L safety ladder & KSEB slabs.\n\nCheck official sources on Ashareeri:\n${url}`;
    return { message, url, waUrl: buildWhatsAppShareUrl(message) };
  }

  if (surface === "disaster") {
    const url = buildAtlasPermalink({ view: "disaster", lang }, baseOrigin);
    const alertNote =
      typeof opts.activeDamAlerts === "number" && opts.activeDamAlerts > 0
        ? isMl
          ? `സജീവ അണക്കെട്ട് മുന്നറിയിപ്പുകൾ: ${opts.activeDamAlerts} · KSDMA ഹെൽപ്‌ലൈൻ: 1077`
          : `Active dam alerts: ${opts.activeDamAlerts} · KSDMA Helpline: 1077`
        : isMl
          ? "38 അണക്കെട്ടുകൾ, 213 ഉരുൾപൊട്ടൽ മേഖലകൾ, തത്സമയ മഴ റഡാർ · KSDMA: 1077"
          : "38 Dams, 213 GSI Landslide Sites & Live Rain Radar · KSDMA: 1077";
    const message = isMl
      ? `*കേരള ദുരന്ത നിരീക്ഷണം (KSDMA) — അശരീരി*\n${alertNote}\n\nതത്സമയ ഭൂപടം കാണൂ:\n${url}`
      : `*Kerala Disaster Recon (KSDMA) — Ashareeri*\n${alertNote}\n\nOpen live situational map:\n${url}`;
    return { message, url, waUrl: buildWhatsAppShareUrl(message) };
  }

  const url = buildAtlasPermalink({ view: "almanac", lang }, baseOrigin);
  const message = isMl
    ? `*കേരള ബജറ്റ് (₹100 കണക്ക്), കാരുണ്യ KASP & ക്ഷേമ അവകാശങ്ങൾ*\nനികുതി പണം ചെലവാകുന്ന വഴി, eHealth OP, പെൻഷൻ & സർക്കാർ പോർട്ടൽ നില.\n\nഅശരീരിയിൽ പരിശോധിക്കൂ:\n${url}`
    : `*Kerala ₹100 Budget, KASP Healthcare & Welfare Rights*\nFollow every ₹100 of state tax, eHealth OP booking, pensions & live Kerala portal uptime.\n\nExplore on Ashareeri:\n${url}`;
  return { message, url, waUrl: buildWhatsAppShareUrl(message) };
}
