import { useState } from "react";
import { ArrowUpRight, ShieldCheck, X } from "lucide-react";
import type { Language } from "../lib/types";

export type NarangamittayiCauseRaw =
  | "children-education"
  | "hunger-relief"
  | "forest-ecology"
  | "rural-health"
  | "hospice-palliative"
  | "gift-of-sight";

export type NarangamittayiFilterId =
  | "all"
  | "children-education"
  | "hunger-relief"
  | "hospice-palliative"
  | "rural-health"
  | "gift-of-sight";

export interface NarangamittayiNgo {
  id: string;
  name: string;
  nameMl: string;
  tagline: string;
  taglineMl: string;
  location: string;
  locationMl: string;
  donateUrl: string;
  causes: readonly NarangamittayiCauseRaw[];
  registrations: {
    indian80G: boolean;
    fcra: boolean;
    fcraNumber?: string;
    us501c3: boolean;
    usAffiliateUrl?: string;
  };
  donorAccess: readonly ("india-upi-domestic" | "international-fcra" | "international-card" | "us-tax-deductible")[];
}

export interface NarangamittayiManifest {
  campaign: string;
  platformFee: 0;
  intermediary: false;
  lastVerified: string;
  legalDisclaimer: {
    en: string;
    ml: string;
    de: string;
  };
  ngos: readonly NarangamittayiNgo[];
}

export const NARANGAMITTAYI_MANIFEST: NarangamittayiManifest = {
  campaign: "Gift a Narangamittayi Forward",
  platformFee: 0,
  intermediary: false,
  lastVerified: "2026-11-28",
  legalDisclaimer: {
    en: "Ashareeri is 100% free and open-source. Instead of tipping us, please donate directly on the official websites of these independent NGOs (UPI / 80G / FCRA). 100% goes directly to the organisation — TinkeringDao Labs is not affiliated with them, never collects, holds, or processes donations, and cannot issue tax receipts.",
    ml: "അശരീരി (Ashareeri) പൂർണമായും സൗജന്യവും ഓപ്പൺ സോഴ്സുമാണ്. ഞങ്ങൾക്ക് പണം നൽകുന്നതിന് പകരം ഈ സ്വതന്ത്ര സന്നദ്ധ സംഘടനകളുടെ ഔദ്യോഗിക വെബ്സൈറ്റിലൂടെ നേരിട്ട് സംഭാവന നൽകൂ. 100% തുകയും നേരിട്ട് അവർക്കാണ് ലഭിക്കുന്നത് — TinkeringDao Labs ഇവരുമായി ബന്ധപ്പെട്ടതല്ല; സംഭാവനകൾ ശേഖരിക്കുകയോ കൈകാര്യം ചെയ്യുകയോ നികുതി രസീത് നൽകുകയോ ചെയ്യുന്നില്ല.",
    de: "Direkt auf den offiziellen Websites der unabhängigen Organisationen spenden. 100 % gehen direkt an die jeweilige Organisation. TinkeringDao Labs steht in keiner Verbindung zu den Organisationen, sammelt oder verwaltet keine Spenden und stellt keine Spendenquittungen aus (Hinweis: Spenden an Organisationen außerhalb von EU/EWR sind in Deutschland i. d. R. nicht nach § 10b EStG abzugsfähig).",
  },
  ngos: [
    {
      id: "satsang-foundation",
      name: "The Satsang Foundation",
      nameMl: "ദ സത്സംഗ് ഫൗണ്ടേഷൻ (ശ്രീ എം)",
      tagline: "Sri M's Satsang Vidyalaya free rural schools, Annadaanam hunger relief & MyTree ecology",
      taglineMl: "ശ്രീ എം നയിക്കുന്ന സത്സംഗ് വിദ്യാലയ സൗജന്യ സ്കൂളുകൾ, അന്നദാനം & മൈട്രീ മരംനടീൽ",
      location: "Madanapalle, AP / Pan-India",
      locationMl: "മദനപ്പള്ളി, ആന്ധ്രാപ്രദേശ് / ഇന്ത്യയിലുടനീളം",
      donateUrl: "https://donate.satsang-foundation.org/donate",
      causes: ["children-education", "hunger-relief", "forest-ecology"],
      registrations: { indian80G: true, fcra: true, us501c3: false },
      donorAccess: ["india-upi-domestic", "international-fcra"],
    },
    {
      id: "seva-foundation",
      name: "Seva Foundation (Gift of Sight)",
      nameMl: "സേവ ഫൗണ്ടേഷൻ (കാഴ്ചയുടെ സമ്മാനം)",
      tagline: "Co-founded by Ram Dass & Dr. Larry Brilliant — restoring sight in India & worldwide",
      taglineMl: "റാം ദാസും ഡോ. ലാറി ബ്രില്യന്റും ചേർന്ന് സ്ഥാപിച്ചത് — ഇന്ത്യയിലും ലോകത്തും സൗജന്യ നേത്രചികിത്സ",
      location: "Berkeley, CA (India, Nepal & Global)",
      locationMl: "ബെർക്ക്‌ലി, യു.എസ് (ഇന്ത്യ, നേപ്പാൾ & ലോകമെമ്പാടും)",
      donateUrl: "https://www.seva.org/donate",
      causes: ["gift-of-sight"],
      registrations: { indian80G: false, fcra: false, us501c3: true },
      donorAccess: ["international-card", "us-tax-deductible"],
    },
    {
      id: "aravind-eye-care",
      name: "Aravind Eye Care System (Govel Trust)",
      nameMl: "അരവിന്ദ് നേത്രാശുപത്രി ശൃംഖല (ഗോവൽ ട്രസ്റ്റ്)",
      tagline: "Direct Seva Foundation partner — free & subsidized sight-restoring eye care across South India",
      taglineMl: "സേവ ഫൗണ്ടേഷൻ പങ്കാളി — ദക്ഷിണേന്ത്യയിലുടനീളം സൗജന്യ-മിതനിരക്ക് നേത്ര ശസ്ത്രക്രിയകൾ",
      location: "Madurai, Tamil Nadu (South India)",
      locationMl: "മധുര, തമിഴ്നാട് (ദക്ഷിണേന്ത്യ)",
      donateUrl: "https://aravind.org/donate/",
      causes: ["gift-of-sight"],
      registrations: {
        indian80G: true,
        fcra: false,
        us501c3: true,
        usAffiliateUrl: "https://aravindeyefoundation.org/",
      },
      donorAccess: ["india-upi-domestic", "us-tax-deductible"],
    },
    {
      id: "pallium-india",
      name: "Pallium India",
      nameMl: "പാലിയം ഇന്ത്യ",
      tagline: "WHO-recognized hospice & pain relief across Kerala and India",
      taglineMl: "ലോകാരോഗ്യ സംഘടന അംഗീകരിച്ച കേരളത്തിലെയും ഇന്ത്യയിലെയും സാന്ത്വന പരിചരണ പ്രസ്ഥാനം",
      location: "Thiruvananthapuram, Kerala",
      locationMl: "തിരുവനന്തപുരം, കേരളം",
      donateUrl: "https://palliumindia.org/donate",
      causes: ["hospice-palliative"],
      registrations: {
        indian80G: true,
        fcra: true,
        fcraNumber: "052850487",
        us501c3: true,
        usAffiliateUrl: "https://palliumindiausa.org/",
      },
      donorAccess: ["india-upi-domestic", "international-fcra", "us-tax-deductible"],
    },
    {
      id: "alpha-palliative-care",
      name: "Alpha Palliative Care",
      nameMl: "ആൽഫ പാലിയേറ്റീവ് കെയർ",
      tagline: "Free community-led home & inpatient hospice care in Kerala",
      taglineMl: "കേരളത്തിലെ കിടപ്പുരോഗികൾക്ക് വീടുകളിലും സെന്ററുകളിലും സൗജന്യ സാന്ത്വന പരിചരണം",
      location: "Edamuttam, Thrissur, Kerala",
      locationMl: "എടമുട്ടം, തൃശ്ശൂർ, കേരളം",
      donateUrl: "https://www.alphapalliativecare.org/donate",
      causes: ["hospice-palliative"],
      registrations: { indian80G: true, fcra: true, us501c3: false },
      donorAccess: ["india-upi-domestic", "international-fcra"],
    },
    {
      id: "ashwini-gudalur",
      name: "ASHWINI (Health Welfare in the Nilgiris)",
      nameMl: "അശ്വിനി (നീലഗിരി ആരോഗ്യ ക്ഷേമ സംഘം)",
      tagline: "Community-run hospital & rural primary healthcare across the Nilgiris–Wayanad hills",
      taglineMl: "നീലഗിരി-വയനാട് മലയോര മേഖലയിലെ ജനകീയ ആശുപത്രിയും ഗ്രാമീണ ആരോഗ്യ സേവനവും",
      location: "Gudalur, Nilgiris (Kerala–TN Border)",
      locationMl: "ഗൂഡല്ലൂർ, നീലഗിരി (കേരള-തമിഴ്നാട് അതിർത്തി)",
      donateUrl: "https://ashwini.org/donate/",
      causes: ["rural-health"],
      registrations: { indian80G: true, fcra: true, fcraNumber: "075970084", us501c3: true },
      donorAccess: ["india-upi-domestic", "international-fcra", "us-tax-deductible"],
    },
  ],
};

export const NARANGAMITTAYI_CAUSE_FILTERS: ReadonlyArray<{
  id: NarangamittayiFilterId;
  labelEn: string;
  labelMl: string;
}> = [
  { id: "all", labelEn: "All (6)", labelMl: "എല്ലാം (6)" },
  { id: "children-education", labelEn: "Children & Education", labelMl: "കുട്ടികളും വിദ്യാഭ്യാസവും" },
  { id: "hunger-relief", labelEn: "Hunger Relief", labelMl: "അന്നദാനം" },
  { id: "hospice-palliative", labelEn: "Hospice & Palliative", labelMl: "സാന്ത്വന പരിചരണം" },
  { id: "rural-health", labelEn: "Rural & Community Health", labelMl: "ഗ്രാമീണ ആരോഗ്യസേവനം" },
  { id: "gift-of-sight", labelEn: "Gift of Sight", labelMl: "നേത്രചികിത്സ" },
];

export function filterNarangamittayiNgos(filter: NarangamittayiFilterId): readonly NarangamittayiNgo[] {
  if (filter === "all") return NARANGAMITTAYI_MANIFEST.ngos;
  return NARANGAMITTAYI_MANIFEST.ngos.filter((n) => n.causes.includes(filter));
}

export function getNarangamittayiDisclaimer(lang: "en" | "ml" | "de"): string {
  return NARANGAMITTAYI_MANIFEST.legalDisclaimer[lang];
}

/**
 * Compact 16–20px animated icon of Kerala's iconic unwrapped citrus-wedge Narangamittayi
 * (paired tangerine-red & sunny lemon-yellow embossed half-moon segments with a periodic
 * tactile candy-clink wiggle and sugar-crystal glint when idle to invite curious clicks).
 */
export function NarangamittayiCandyIcon({
  className = "h-4 w-4",
  active = false,
}: {
  className?: string;
  active?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 30 24"
      fill="none"
      aria-hidden="true"
      data-active={active ? "true" : "false"}
      className={`nm-candy-icon overflow-visible ${className}`}
    >
      {/* Back tangerine-red citrus wedge */}
      <g transform="translate(11.2, 10.2) rotate(-20)">
        <g className="nm-wedge-red">
          <path
            d="M -8.2 -1 C -7.4 -3.2 -4 -3 -1.6 -2.3 Q 0 -1.9 1.6 -2.3 C 4 -3 7.4 -3.2 8.2 -1 C 9.4 3.2 5.6 7 0 7 C -5.6 7 -9.4 3.2 -8.2 -1 Z"
            fill="#F23D16"
            stroke="#0B1016"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <path d="M -1.5 -1 L -4.2 3.8 M 1.5 -1 L 4.2 3.8" stroke="#FFD0B5" strokeWidth="1.05" strokeLinecap="round" />
        </g>
      </g>
      {/* Front sunny lemon-yellow citrus wedge */}
      <g transform="translate(18.0, 13.8) rotate(10)">
        <g className="nm-wedge-yellow">
          <path
            d="M -8.4 -1 C -7.6 -3.2 -4 -3 -1.6 -2.3 Q 0 -1.9 1.6 -2.3 C 4 -3 7.6 -3.2 8.4 -1 C 9.6 3.3 5.8 7.2 0 7.2 C -5.8 7.2 -9.6 3.3 -8.4 -1 Z"
            fill="#FFD60A"
            stroke="#0B1016"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <path
            d="M -2.2 -0.8 L -5 3.6 M 0 -0.5 L 0 4.6 M 2.2 -0.8 L 5 3.6"
            stroke="#A85E00"
            strokeWidth="1.05"
            strokeLinecap="round"
          />
          <g className="nm-sugar-glint">
            <circle cx="-3.2" cy="1.2" r="0.75" fill="#FFFFFF" />
            <circle cx="3.4" cy="1.8" r="0.75" fill="#FFFFFF" />
            <path
              d="M 7.2 -5.2 L 7.7 -3.7 L 9.2 -3.2 L 7.7 -2.7 L 7.2 -1.2 L 6.7 -2.7 L 5.2 -3.2 L 6.7 -3.7 Z"
              fill="#FFFDF0"
              stroke="#0B1016"
              strokeWidth="0.45"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}

/**
 * Full-detail emblem of Kerala's sugar-dusted tangerine-red and lemon-yellow
 * Narangamittayi citrus-slice hard candies (with 3D molded rims, 5 embossed
 * teardrop citrus pulp chambers, and coarse white sugar crystals).
 */
export function NarangamittayiLogo({ className = "h-12 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 104" fill="none" aria-hidden="true" className={`nm-logo-emblem ${className}`}>
      <defs>
        <linearGradient id="nm-ui-red-top" x1="18%" y1="8%" x2="82%" y2="94%">
          <stop offset="0%" stopColor="#FF7433" />
          <stop offset="48%" stopColor="#F23D16" />
          <stop offset="100%" stopColor="#C41D0B" />
        </linearGradient>
        <linearGradient id="nm-ui-red-cell" x1="30%" y1="0%" x2="70%" y2="100%">
          <stop offset="0%" stopColor="#FF9B6A" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#B81B0A" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="nm-ui-yellow-top" x1="18%" y1="6%" x2="82%" y2="96%">
          <stop offset="0%" stopColor="#FFF566" />
          <stop offset="52%" stopColor="#FFD60A" />
          <stop offset="100%" stopColor="#E59400" />
        </linearGradient>
        <linearGradient id="nm-ui-yellow-cell" x1="30%" y1="0%" x2="70%" y2="100%">
          <stop offset="0%" stopColor="#FFFBE0" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#C97A00" stopOpacity="0.42" />
        </linearGradient>
      </defs>

      {/* Pop-art offset ink shadow */}
      <g fill="#0B1016" opacity="0.92">
        <g transform="translate(56, 46) rotate(-21)">
          <path d="M -40 -5 C -37 -14 -20 -13 -8 -10 Q 0 -8 8 -10 C 20 -13 37 -14 40 -5 C 45 15 27 33 0 33 C -27 33 -45 15 -40 -5 Z" />
        </g>
        <g transform="translate(86, 62) rotate(10)">
          <path d="M -40 -5 C -37 -14 -20 -13 -8 -10 Q 0 -8 8 -10 C 20 -13 37 -14 40 -5 C 45 15 27 33 0 33 C -27 33 -45 15 -40 -5 Z" />
        </g>
      </g>

      {/* Back-Left Tangerine-Vermilion Citrus Wedge */}
      <g transform="translate(52, 41) rotate(-21)">
        <path
          d="M -40 -1 C -37 -10 -20 -9 -8 -6 Q 0 -4 8 -6 C 20 -9 37 -10 40 -1 C 45 19 27 37 0 37 C -27 37 -45 19 -40 -1 Z"
          fill="#991708"
          stroke="#0B1016"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path
          d="M -40 -5 C -37 -14 -20 -13 -8 -10 Q 0 -8 8 -10 C 20 -13 37 -14 40 -5 C 45 14 27 31 0 31 C -27 31 -45 14 -40 -5 Z"
          fill="url(#nm-ui-red-top)"
          stroke="#0B1016"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path
          d="M -33 -4 C -30 -10 -17 -9 -7 -7 Q 0 -5.5 7 -7 C 17 -9 30 -10 33 -4 C 37 11 22 24 0 24 C -22 24 -37 11 -33 -4 Z"
          stroke="#FFA882"
          strokeWidth="1.6"
          opacity="0.72"
        />
        <g fill="url(#nm-ui-red-cell)" stroke="#9E1B0B" strokeWidth="1.2">
          <path d="M -5 -4 C -15 -6 -28 -2 -29 4 C -30 9 -21 12 -13 6 Z" />
          <path d="M -2.5 -2.5 C -10 2 -19 10 -16 17 C -13 21 -6 18 -3 7 Z" />
          <path d="M 0 -2 C -3 6 -5 16 0 21 C 5 16 3 6 0 -2 Z" />
          <path d="M 2.5 -2.5 C 6 18 13 21 16 17 C 19 10 10 2 2.5 -2.5 Z" />
          <path d="M 5 -4 C 13 6 21 12 29 4 C 28 -2 15 -6 5 -4 Z" />
        </g>
        <g fill="#FFFFFF" opacity="0.92">
          <rect x="-23" y="0" width="3.1" height="3.1" rx="0.6" transform="rotate(20 -21 1)" />
          <rect x="-10" y="11" width="2.8" height="2.8" rx="0.6" transform="rotate(38 -9 12)" />
          <rect x="6" y="4" width="2.9" height="2.9" rx="0.6" transform="rotate(14 7 5)" />
          <rect x="-16" y="-8" width="2.5" height="2.5" rx="0.5" />
        </g>
      </g>

      {/* Front-Right Sunny Lemon-Yellow Citrus Wedge */}
      <g transform="translate(82, 57) rotate(10)">
        <path
          d="M -40 -1 C -37 -10 -20 -9 -8 -6 Q 0 -4 8 -6 C 20 -9 37 -10 40 -1 C 45 19 27 37 0 37 C -27 37 -45 19 -40 -1 Z"
          fill="#B86B00"
          stroke="#0B1016"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path
          d="M -40 -5 C -37 -14 -20 -13 -8 -10 Q 0 -8 8 -10 C 20 -13 37 -14 40 -5 C 45 14 27 31 0 31 C -27 31 -45 14 -40 -5 Z"
          fill="url(#nm-ui-yellow-top)"
          stroke="#0B1016"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path
          d="M -33 -4 C -30 -10 -17 -9 -7 -7 Q 0 -5.5 7 -7 C 17 -9 30 -10 33 -4 C 37 11 22 24 0 24 C -22 24 -37 11 -33 -4 Z"
          stroke="#FFFBD1"
          strokeWidth="1.8"
          opacity="0.9"
        />
        <g fill="url(#nm-ui-yellow-cell)" stroke="#B86B00" strokeWidth="1.25">
          <path d="M -5 -4 C -15 -6 -28 -2 -29 4 C -30 9 -21 12 -13 6 Z" />
          <path d="M -2.5 -2.5 C -10 2 -19 10 -16 17 C -13 21 -6 18 -3 7 Z" />
          <path d="M 0 -2 C -3 6 -5 16 0 21 C 5 16 3 6 0 -2 Z" />
          <path d="M 2.5 -2.5 C 6 18 13 21 16 17 C 19 10 10 2 2.5 -2.5 Z" />
          <path d="M 5 -4 C 13 6 21 12 29 4 C 28 -2 15 -6 5 -4 Z" />
        </g>
        <path d="M -30 -8 C -21 -11 -12 -10 -5 -8.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
        <g fill="#FFFFFF" opacity="0.96">
          <rect x="-21" y="3" width="3.2" height="3.2" rx="0.6" transform="rotate(22 -19 4)" />
          <rect x="-6" y="13" width="3.0" height="3.0" rx="0.6" transform="rotate(40 -5 14)" />
          <rect x="11" y="10" width="3.1" height="3.1" rx="0.6" transform="rotate(15 12 11)" />
          <rect x="19" y="-2" width="2.8" height="2.8" rx="0.5" transform="rotate(28 20 -1)" />
          <rect x="4" y="-7" width="2.6" height="2.6" rx="0.5" />
        </g>
      </g>
    </svg>
  );
}

interface NarangamittayiSheetProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export function NarangamittayiSheet({ open, lang, onClose }: NarangamittayiSheetProps) {
  const [activeFilter, setActiveFilter] = useState<NarangamittayiFilterId>("all");

  if (!open) return null;

  const isMl = lang === "ml";
  const visibleNgos = filterNarangamittayiNgos(activeFilter);

  return (
    <aside
      role="dialog"
      lang={lang}
      aria-label={isMl ? "ഒരു നാരങ്ങമിഠായി — നന്മയ്ക്കായി പങ്കുവെക്കൂ" : "Gift a Narangamittayi Forward"}
      className="atlas-sheet animate-sheet-left lg:animate-sheet-right fixed left-[64px] right-2 lg:left-auto lg:right-[82px] top-[56px] min-[900px]:top-[60px] bottom-2.5 lg:bottom-12 z-40 min-[900px]:z-30 flex lg:w-[436px] flex-col overflow-hidden rounded-[12px]"
    >
      {/* Editorial Header with Authentic Kerala Narangamittayi Citrus-Wedge Emblem */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <NarangamittayiLogo className="h-12 w-auto shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[var(--accent-earth)]">
              {isMl
                ? "സൗജന്യ പൊതുസേവനം · 0% പ്ലാറ്റ്ഫോം കമ്മീഷൻ"
                : "Zero Platform Cut · 100% Direct to Independent NGOs"}
            </div>
            <h2 className="mt-0.5 mb-0 text-[16px] font-bold leading-snug text-[var(--ink-primary)]">
              {isMl ? "ഒരു നാരങ്ങമിഠായി — നന്മയ്ക്കായി പങ്കുവെക്കൂ" : "Gift a Narangamittayi Forward"}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isMl ? "നാരങ്ങമിഠായി പാനൽ അടയ്ക്കുക" : "Close Narangamittayi forward panel"}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-[var(--border-hairline)] text-[12.5px]">
        {/* Mandatory § 5 UWG & Non-Affiliation Disclaimer */}
        <section className="bg-[var(--bg-ground)]/60 px-4 py-3 space-y-2">
          <div className="flex items-start gap-2 border-l-2 border-[var(--accent-earth-vivid)] pl-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <p className="m-0 text-[12px] leading-relaxed text-[var(--ink-primary)]">
              {getNarangamittayiDisclaimer(isMl ? "ml" : "en")}
            </p>
          </div>
          <details className="pl-3 text-[12px] text-[var(--ink-muted)]">
            <summary className="cursor-pointer font-medium hover:text-[var(--ink-primary)]">
              Rechtlicher Hinweis auf Deutsch (§ 5 UWG / § 10b EStG)
            </summary>
            <p lang="de" className="m-0 mt-1 leading-relaxed text-[var(--ink-secondary)]">
              {getNarangamittayiDisclaimer("de")}
            </p>
          </details>
        </section>

        {/* Cause Filter Pills */}
        <section className="px-4 py-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={isMl ? "സേവന മേഖലകൾ" : "Filter by cause"}>
            {NARANGAMITTAYI_CAUSE_FILTERS.map((f) => {
              const selected = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFilter(f.id)}
                  aria-pressed={selected}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    selected
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                      : "border-[var(--border-subtle)] bg-transparent text-[var(--ink-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {isMl ? f.labelMl : f.labelEn}
                </button>
              );
            })}
          </div>
        </section>

        {/* Vetted Independent NGO Ledger */}
        <section className="divide-y divide-[var(--border-hairline)]">
          {visibleNgos.map((ngo) => {
            const hasNativeUpi = ngo.donorAccess.includes("india-upi-domestic");
            return (
              <div key={ngo.id} className="px-4 py-3.5 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <h3 className="m-0 min-w-0 break-words text-[13.5px] font-bold leading-snug text-[var(--ink-primary)]">
                    {isMl ? ngo.nameMl : ngo.name}
                  </h3>
                  <span className="min-w-0 break-words text-[11px] text-[var(--ink-muted)]">
                    {isMl ? ngo.locationMl : ngo.location}
                  </span>
                </div>

                <p className="m-0 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {isMl ? ngo.taglineMl : ngo.tagline}
                </p>

                {/* Statutory Registration & Donor Access Badges */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {ngo.registrations.indian80G && (
                    <span className="rounded-[4px] bg-[var(--accent-primary-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--accent-primary)]">
                      {isMl ? "80G (ഇന്ത്യ)" : "80G (India)"}
                    </span>
                  )}
                  {ngo.registrations.fcra && (
                    <span className="rounded-[4px] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      FCRA{ngo.registrations.fcraNumber ? ` · ${ngo.registrations.fcraNumber}` : ""}
                    </span>
                  )}
                  {ngo.registrations.us501c3 && (
                    <span className="rounded-[4px] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      501(c)(3)
                    </span>
                  )}
                  {hasNativeUpi && (
                    <span className="rounded-[4px] bg-[var(--accent-earth-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-earth)]">
                      {isMl ? "ഔദ്യോഗിക സൈറ്റിൽ UPI / 80G" : "Native UPI / 80G on site"}
                    </span>
                  )}
                </div>

                {/* Strict External HTTPS Official Portal Links Only */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={ngo.donateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-[7px] bg-[var(--accent-primary)] px-3 py-1.5 text-[12px] font-semibold text-[var(--btn-primary-fg)] no-underline transition-opacity hover:opacity-95"
                  >
                    <span>{isMl ? "ഔദ്യോഗിക സൈറ്റിൽ സംഭാവന നൽകൂ" : "Donate on Official Site"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  </a>

                  {ngo.registrations.usAffiliateUrl && (
                    <a
                      href={ngo.registrations.usAffiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                    >
                      <span>{isMl ? "യു.എസ് 501(c)(3) പോർട്ടൽ" : "US 501(c)(3) Portal"}</span>
                      <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </aside>
  );
}
