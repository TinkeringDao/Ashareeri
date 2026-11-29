import { formatDistrictMl } from "./formatters";
import type { Language } from "./types";

const DEFAULT_ORIGIN = "https://ashareeri.tinkeringdao.dev";

export interface DynamicSeoInput {
  lang: Language;
  rightSheet: "almanac" | "about" | "narangamittayi" | "sitrep" | "slabs" | "disaster" | null;
  district?: string | null;
  selectedTitle?: string | null;
}

export interface ComputedHeadMeta {
  title: string;
  description: string;
  canonical: string;
  htmlLang: Language;
}

export function computeDocumentSeoMeta(
  input: DynamicSeoInput,
  origin = DEFAULT_ORIGIN,
): ComputedHeadMeta {
  const base = origin.replace(/\/$/, "");
  const isMl = input.lang === "ml";

  if (input.rightSheet === "sitrep" && input.district) {
    const dist = input.district;
    const distMl = formatDistrictMl(dist);
    const slug = dist.toLowerCase();
    return {
      title: isMl
        ? `${distMl} (${dist}) ജില്ലാ സിവിക് മാപ്പ് & റിപ്പോർട്ട് | അശരീരി`
        : `${dist} (${distMl}) Civic SitRep — Wards, PWD Roads, KIIFB & Dams | Ashareeri`,
      description: isMl
        ? `${distMl} ജില്ലയിലെ വാർഡുകൾ, PWD റോഡ് വാറന്റി (DLP), കിഫ്ബി പ്രവൃത്തികൾ, AI ക്യാമറകൾ, അണക്കെട്ടുകൾ & കളക്ടർ വിവരങ്ങൾ അശരീരിയിൽ പരിശോധിക്കുക.`
        : `Live civic accountability SitRep for ${dist} (${distMl}), Kerala — inspect wards, PWD road warranties (DLP), KIIFB works, Safe Kerala AI cameras, dams, and official Collector & RTI routes.`,
      canonical: `${base}/kerala/${slug}/`,
      htmlLang: input.lang,
    };
  }

  if (input.rightSheet === "almanac") {
    return {
      title: isMl
        ? "കേരള ബജറ്റ് (₹100), 22K സ്വർണവില & സപ്ലൈകോ വിലവിവരം | അശരീരി"
        : "Kerala State Budget (₹100 Breakdown), 22K Gold & Supplyco Prices | Ashareeri",
      description: isMl
        ? "കേരള സംസ്ഥാന ബജറ്റ് 100 രൂപ കണക്ക്, ദൈനംദിന 22K സ്വർണവില, സപ്ലൈകോ സബ്സിഡി പലചരക്ക് വിലകൾ & MVD വേഗപരിധികൾ."
        : "Explore Kerala's FY 2026–27 ₹100 tax rupee budget breakdown, daily 22K gold rates, Supplyco subsidized ration grocery prices, and MVD statutory speed limits on Ashareeri.",
      canonical: `${base}/guide/kerala-budget-tax-rupee/`,
      htmlLang: input.lang,
    };
  }

  if (input.rightSheet === "disaster") {
    return {
      title: isMl
        ? "കേരള ദുരന്തനിവാരണ മാപ്പ് — അണക്കെട്ടുകൾ, ഉരുൾപൊട്ടൽ & മഴ റഡാർ | അശരീരി"
        : "Kerala Disaster Recon — 38 Dams, 213 GSI Landslide Sites & Live IMD Radar | Ashareeri",
      description: isMl
        ? "മുല്ലപ്പെരിയാർ അടക്കം 38 അണക്കെട്ടുകൾ, 213 GSI ഉരുൾപൊട്ടൽ മേഖലകൾ, തത്സമയ IMD മഴ റഡാർ & KSDMA ഹെൽപ്‌ലൈനുകൾ."
        : "Live Kerala disaster situational awareness: Mullaperiyar & 37 KSEB/Irrigation dams, 213 GSI landslide risk sites, live IMD Doppler radar, and KSDMA emergency contacts.",
      canonical: `${base}/guide/kerala-dams-landslides-disaster/`,
      htmlLang: input.lang,
    };
  }

  if (input.selectedTitle && input.selectedTitle.trim().length > 1) {
    const clean = input.selectedTitle.trim().slice(0, 72);
    return {
      title: isMl
        ? `${clean} — കേരള സിവിക് മാപ്പ് | അശരീരി`
        : `${clean} — Kerala Civic & Accountability Map | Ashareeri`,
      description: isMl
        ? `${clean} സംബന്ധിച്ച ഔദ്യോഗിക സർക്കാർ രേഖകൾ, 4-ഘട്ട ഉത്തരവാദിത്ത ശൃംഖല, വിവരാവകാശ (RTI) കരട് എന്നിവ അശരീരിയിൽ പരിശോധിക്കുക.`
        : `Inspect official public records, 4-tier officer responsibility chain, and printable ₹10 RTI draft for ${clean} on Ashareeri, Kerala's open-source civic map.`,
      canonical: `${base}/`,
      htmlLang: input.lang,
    };
  }

  return {
    title: isMl
      ? "അശരീരി (Ashareeri) — കേരള ഓപ്പൺ സിവിക്, റോഡ് വാറന്റി & പൊതുചെലവ് ഭൂപടം"
      : "Ashareeri (അശരീരി) — Kerala Civic, PWD Road DLP, Ward, Budget & Accountability Map",
    description: isMl
      ? "കേരളത്തിലെ 20,999 വാർഡുകൾ, PWD റോഡ് കുഴി വാറന്റി (DLP), കിഫ്ബി പ്രവൃത്തികൾ, സേഫ് കേരള AI ക്യാമറകൾ, അണക്കെട്ടുകൾ, ബജറ്റ് & RTI വിവരങ്ങൾ."
      : "Free, zero-cookie open-source Kerala civic map by TinkeringDao Labs — inspect 20,999 wards, 1,034 Panchayats, PWD pothole warranties (DLP), KIIFB works, Safe Kerala AI cameras, 38 dams, live radar, ₹100 budget & RTI routes.",
    canonical: isMl ? `${base}/ml/` : `${base}/`,
    htmlLang: input.lang,
  };
}

export function applyDocumentSeoMeta(input: DynamicSeoInput): void {
  if (typeof document === "undefined") return;
  const origin = typeof window !== "undefined" && window.location?.origin ? window.location.origin : DEFAULT_ORIGIN;
  const meta = computeDocumentSeoMeta(input, origin);
  if (document.documentElement.lang !== meta.htmlLang) {
    document.documentElement.lang = meta.htmlLang;
  }
  if (document.title !== meta.title) {
    document.title = meta.title;
  }
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl && descEl.getAttribute("content") !== meta.description) {
    descEl.setAttribute("content", meta.description);
  }
  const canonEl = document.querySelector('link[rel="canonical"]');
  if (canonEl && canonEl.getAttribute("href") !== meta.canonical) {
    canonEl.setAttribute("href", meta.canonical);
  }
}
