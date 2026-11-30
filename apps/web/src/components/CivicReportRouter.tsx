import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Construction,
  Droplets,
  Lightbulb,
  MessageCircle,
  PhoneCall,
  ShieldAlert,
  Trash2,
  Utensils,
  Zap,
} from "lucide-react";
import type { Language } from "../lib/types";

interface BrokenIssueDef {
  id: string;
  labelEn: string;
  labelMl: string;
  authorityEn: string;
  authorityMl: string;
  tipEn: string;
  tipMl: string;
  phone?: string;
  whatsapp?: string;
  portalLabelEn: string;
  portalLabelMl: string;
  portalUrl: string;
  icon: typeof Construction;
  accent: string;
}

const BROKEN_ISSUES: readonly BrokenIssueDef[] = [
  {
    id: "pothole",
    labelEn: "Pothole / Road",
    labelMl: "റോഡ് / കുഴി",
    authorityEn: "Kerala PWD (PWD4U)",
    authorityMl: "പൊതുമരാമത്ത് (PWD4U)",
    tipEn: "Check DLP warranty on the map first; report potholes with photo on PWD4U or toll-free 1800-425-7771.",
    tipMl: "ആദ്യം റോഡിന്റെ DLP വാറന്റി മാപ്പിൽ നോക്കൂ; ഫോട്ടോ സഹിതം PWD4U-വിലോ 1800-425-7771-ലോ പരാതിപ്പെടാം.",
    phone: "18004257771",
    portalLabelEn: "Open PWD4U",
    portalLabelMl: "PWD4U തുറക്കുക",
    portalUrl: "https://pwd4u.kerala.gov.in/",
    icon: Construction,
    accent: "#b84a27",
  },
  {
    id: "power",
    labelEn: "Power / Wire",
    labelMl: "വൈദ്യുതി / ലൈൻ",
    authorityEn: "KSEB 24×7 Control",
    authorityMl: "KSEB 24×7 കൺട്രോൾ",
    tipEn: "Report power cuts, broken poles, or hanging wires via 1912 or KSEB official WhatsApp 9496001912.",
    tipMl: "വൈദ്യുതി മുടക്കം, പൊട്ടിയ പോസ്റ്റ്, അപകടകരമായ ലൈൻ എന്നിവ 1912-ലോ KSEB വാട്സ്ആപ്പിലോ അറിയിക്കൂ.",
    phone: "1912",
    whatsapp: "919496001912",
    portalLabelEn: "KSEB Portal",
    portalLabelMl: "KSEB പോർട്ടൽ",
    portalUrl: "https://wss.kseb.in/",
    icon: Zap,
    accent: "#d97706",
  },
  {
    id: "water",
    labelEn: "Water / Pipe",
    labelMl: "കുടിവെള്ളം / പൈപ്പ്",
    authorityEn: "Kerala Water Authority (KWA)",
    authorityMl: "കേരള വാട്ടർ അതോറിറ്റി (KWA)",
    tipEn: "Report burst water mains, road leaks, or no supply to KWA 24×7 toll-free 1916.",
    tipMl: "പൈപ്പ് പൊട്ടൽ, വെള്ളം പാഴാകൽ, കുടിവെള്ള മുടക്കം എന്നിവ 1916-ൽ നേരിട്ട് അറിയിക്കാം.",
    phone: "1916",
    portalLabelEn: "KWA Portal",
    portalLabelMl: "KWA പോർട്ടൽ",
    portalUrl: "https://kwa.kerala.gov.in/",
    icon: Droplets,
    accent: "#0284c7",
  },
  {
    id: "streetlight",
    labelEn: "Streetlight Off",
    labelMl: "തെരുവുവിളക്ക്",
    authorityEn: "LSGD / K-SMART (Nilaavu)",
    authorityMl: "പഞ്ചായത്ത് / K-SMART (നിലാവ്)",
    tipEn: "Report non-working LED streetlights to your Panchayat/Corporation via K-SMART with pole/ward number.",
    tipMl: "കത്താത്ത തെരുവുവിളക്കുകൾ വാർഡ്/പോസ്റ്റ് നമ്പർ സഹിതം K-SMART പോർട്ടലിൽ റിപ്പോർട്ട് ചെയ്യാം.",
    portalLabelEn: "Open K-SMART",
    portalLabelMl: "K-SMART തുറക്കുക",
    portalUrl: "https://ksmart.lsgkerala.gov.in/",
    icon: Lightbulb,
    accent: "#ca8a04",
  },
  {
    id: "garbage",
    labelEn: "Waste Dumping",
    labelMl: "മാലിന്യം തള്ളൽ",
    authorityEn: "Suchitwa Mission / LSGD",
    authorityMl: "ശുചിത്വ മിഷൻ / LSGD",
    tipEn: "Report illegal roadside/waterbody waste dumping with geo-photo to LSGD official WhatsApp 9446700800.",
    tipMl: "പൊതുസ്ഥലത്തോ ജലാശയത്തിലോ മാലിന്യം തള്ളുന്നത് ഫോട്ടോ സഹിതം 9446700800 വാട്സ്ആപ്പിൽ അറിയിക്കാം.",
    whatsapp: "919446700800",
    portalLabelEn: "Suchitwa Mission",
    portalLabelMl: "ശുചിത്വ മിഷൻ",
    portalUrl: "https://suchitwamission.org/",
    icon: Trash2,
    accent: "#15803d",
  },
  {
    id: "food",
    labelEn: "Unsafe Food",
    labelMl: "ഭക്ഷ്യ സുരക്ഷ",
    authorityEn: "Food Safety Kerala",
    authorityMl: "ഭക്ഷ്യ സുരക്ഷാ വകുപ്പ്",
    tipEn: "Report stale food, adulteration, or unhygienic eateries to toll-free 1800-425-1125.",
    tipMl: "പഴകിയ ഭക്ഷണം, മായം ചേർക്കൽ, വൃത്തിഹീനമായ ഹോട്ടലുകൾ എന്നിവ 1800-425-1125-ൽ അറിയിക്കാം.",
    phone: "18004251125",
    portalLabelEn: "Food Safety Portal",
    portalLabelMl: "ഭക്ഷ്യ സുരക്ഷാ പോർട്ടൽ",
    portalUrl: "https://foodsafety.kerala.gov.in/",
    icon: Utensils,
    accent: "#dc2626",
  },
  {
    id: "bribe",
    labelEn: "Bribe Demand",
    labelMl: "കൈക്കൂലി",
    authorityEn: "Vigilance & Anti-Corruption (VACB)",
    authorityMl: "വിജിലൻസ് & ആന്റി കറപ്ഷൻ (VACB)",
    tipEn: "Confidentially report any public-office bribe demand to Kerala Vigilance toll-free 1064.",
    tipMl: "സർക്കാർ ഓഫീസുകളിലെ കൈക്കൂലി ആവശ്യങ്ങൾ രഹസ്യമായി വിജിലൻസ് 1064-ൽ അറിയിക്കാം.",
    phone: "1064",
    portalLabelEn: "VACB Kerala",
    portalLabelMl: "വിജിലൻസ് പോർട്ടൽ",
    portalUrl: "https://vigilance.kerala.gov.in/",
    icon: AlertTriangle,
    accent: "#b91c1c",
  },
  {
    id: "police",
    labelEn: "Police / FIR",
    labelMl: "പോലീസ് / FIR",
    authorityEn: "THUNA / BNSS Sec. 173 / SPCA",
    authorityMl: "തുണ / BNSS 173 / SPCA",
    tipEn: "You have a legal right to Zero FIR & free FIR copy (BNSS Sec. 173). File online on THUNA or escalate misconduct to SPCA.",
    tipMl: "സീറോ FIR-നും സൗജന്യ പകർപ്പിനും നിയമപരമായ അവകാശമുണ്ട് (BNSS 173). തുണ പോർട്ടലിൽ പരാതിപ്പെടാം.",
    phone: "112",
    portalLabelEn: "Open THUNA",
    portalLabelMl: "തുണ പോർട്ടൽ",
    portalUrl: "https://thuna.keralapolice.gov.in/",
    icon: ShieldAlert,
    accent: "#1d4ed8",
  },
];

interface CivicReportRouterProps {
  lang: Language;
}

/**
 * 3-Second "What's Broken Near Me?" 8-Tile Official Kerala Complaint Router.
 * Eliminates bureaucratic bounce between PWD, KSEB, KWA, LSGD, Food Safety, VACB & Police.
 */
export function CivicReportRouter({ lang }: CivicReportRouterProps) {
  const isMl = lang === "ml";
  const [activeId, setActiveId] = useState<string>("pothole");
  const active = BROKEN_ISSUES.find((i) => i.id === activeId) ?? BROKEN_ISSUES[0];
  if (!active) return null;

  return (
    <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-[13px] font-semibold text-[var(--ink-primary)]">
          {isMl ? "എവിടെ പരാതിപ്പെടണം? (3-സെക്കൻഡ് റൂട്ടർ)" : "What's Broken Near Me? (3-Second Router)"}
        </h3>
        <span className="rounded-[4px] bg-[var(--accent-primary-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-primary)]">
          {isMl ? "8 ഔദ്യോഗിക വഴികൾ" : "8 Official Routes"}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
        {BROKEN_ISSUES.map((item) => {
          const Icon = item.icon;
          const selected = item.id === active.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              aria-pressed={selected}
              className={`flex flex-col items-center justify-center gap-1 rounded-[7px] border px-1 py-2 text-center text-[10.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
                selected
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--ink-primary)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" style={{ color: item.accent }} />
              <span className="max-w-full truncate">{isMl ? item.labelMl : item.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Issue Instant Action Card */}
      <div className="mt-2.5 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-2.5">
        <div className="text-[12px] font-bold text-[var(--ink-primary)]">
          {isMl ? active.authorityMl : active.authorityEn}
        </div>
        <p className="mt-1 mb-0 text-[11.5px] leading-snug text-[var(--ink-secondary)]">
          {isMl ? active.tipMl : active.tipEn}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          {active.phone && (
            <a
              href={`tel:${active.phone}`}
              className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary)] px-2.5 py-1 text-[var(--btn-primary-fg)] no-underline hover:opacity-95"
            >
              <PhoneCall className="h-3 w-3 shrink-0" />
              <span>{isMl ? `വിളിക്കുക: ${active.phone}` : `Call ${active.phone}`}</span>
            </a>
          )}
          {active.whatsapp && (
            <a
              href={`https://wa.me/${active.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-[6px] bg-[#128C7E] px-2.5 py-1 text-white no-underline hover:bg-[#075E54]"
            >
              <MessageCircle className="h-3 w-3 shrink-0" />
              <span>WhatsApp</span>
            </a>
          )}
          <a
            href={active.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
          >
            <span>{isMl ? active.portalLabelMl : active.portalLabelEn}</span>
            <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
          </a>
        </div>
      </div>
    </section>
  );
}
