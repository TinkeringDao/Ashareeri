import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  PhoneCall,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { formatDistrictMl } from "../lib/formatters";
import type { Language } from "../lib/types";

interface VigilancePanelProps {
  lang: Language;
  cursor?: { lat: number; lon: number; zoom: number };
  defaultDistrict?: string;
}

export function buildVacbTipWhatsAppUrl(params: {
  lat: number;
  lon: number;
  district: string;
  officeOrLandmark?: string;
  lang: Language;
}): string {
  const cleanOffice = (params.officeOrLandmark ?? "").trim().slice(0, 120);
  const coords = `${params.lat.toFixed(5)}, ${params.lon.toFixed(5)}`;
  const mapsLink = `https://maps.google.com/?q=${params.lat.toFixed(5)},${params.lon.toFixed(5)}`;
  const text =
    params.lang === "ml"
      ? [
          "രഹസ്യ കൈക്കൂലി വിവരം (കേരള വിജിലൻസ് · VACB):",
          `ജില്ല: ${params.district}`,
          cleanOffice ? `ഓഫീസ് / സ്ഥലം: ${cleanOffice}` : null,
          `ലൊക്കേഷൻ: ${coords}`,
          `മാപ്പ്: ${mapsLink}`,
          "വിവരം: [കൈക്കൂലി ആവശ്യം / ഫയൽ നമ്പർ വസ്തുനിഷ്ഠമായി ഇവിടെ ചേർക്കുക]",
        ]
          .filter(Boolean)
          .join("\n")
      : [
          "Confidential Anti-Bribery Tip (Kerala Vigilance · VACB):",
          `District: ${params.district}`,
          cleanOffice ? `Office / Landmark: ${cleanOffice}` : null,
          `Coordinates: ${coords}`,
          `Map: ${mapsLink}`,
          "Observation: [Describe bribe demand / file ref factually here]",
        ]
          .filter(Boolean)
          .join("\n");

  return `https://wa.me/919447789100?text=${encodeURIComponent(text)}`;
}

const KERALA_DISTRICTS = [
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
] as const;

type VigilanceDraftKind = "trap" | "rti-delay" | "assets";

function buildVigilanceDraft(kind: VigilanceDraftKind, district: string, lang: Language) {
  const isMl = lang === "ml";
  if (kind === "trap") {
    return {
      labelEn: "Bribe Demand (VACB Trap)",
      labelMl: "കൈക്കൂലി ആവശ്യം (VACB ട്രാപ്പ്)",
      body: isMl
        ? `വിജിലൻസ് & ആന്റി കറപ്ഷൻ ബ്യൂറോ (VACB), ${district} യൂണിറ്റ്\n\nവിഷയം: ഔദ്യോഗിക സേവനത്തിന് കൈക്കൂലി ആവശ്യപ്പെട്ടത് സംബന്ധിച്ച പരാതി (അഴിമതി നിരോധന നിയമം 1988, സെക്ഷൻ 7)\n\n1. ഓഫീസ് / വകുപ്പ്: [ഓഫീസിന്റെ പേര്]\n2. അപേക്ഷ / ഫയൽ നമ്പർ: [ഫയൽ നമ്പർ]\n3. തീയതി & സമയം: [തീയതി]\n4. ആവശ്യപ്പെട്ട തുക / വിവരം: [കൃത്യമായ വിവരങ്ങൾ]\n5. ലഭ്യമായ തെളിവുകൾ (രസീത് / സന്ദേശം / സാക്ഷി): [വിവരം]\n\nദയവായി രഹസ്യാത്മകത ഉറപ്പാക്കി നിയമനടപടി സ്വീകരിക്കണമെന്ന് അഭ്യർത്ഥിക്കുന്നു.`
        : `To: Vigilance & Anti-Corruption Bureau (VACB), ${district} Unit\n\nSubject: Confidential Complaint Regarding Bribe Demand for Public Service (Prevention of Corruption Act, 1988 — Section 7)\n\n1. Office / Department: [Name of Government Office]\n2. File / Application No.: [Reference Number]\n3. Date & Time of Demand: [Date / Time]\n4. Exact Demand Details: [Factual summary only]\n5. Supporting Evidence (receipts / messages / audio): [Attach directly to VACB]\n\nRequesting confidential verification and statutory action under the Prevention of Corruption Act.`,
    };
  }
  if (kind === "rti-delay") {
    return {
      labelEn: "File Delay / Citizen Charter RTI",
      labelMl: "ഫയൽ വൈകൽ / സേവനാവകാശ RTI",
      body: isMl
        ? `വിവരാവകാശ നിയമം 2005 സെക്ഷൻ 6(1) പ്രകാരമുള്ള അപേക്ഷ (${district})\n\n1. എന്റെ അപേക്ഷ / ഫയൽ നമ്പർ [ഫയൽ നമ്പർ] സമർപ്പിച്ച തീയതി മുതൽ ഇന്നുവരെ സ്വീകരിച്ച നടപടികളുടെ ഫയൽ നോട്ടിംഗ് പകർപ്പ് നൽകുക.\n2. കേരള പൊതുസേവന അവകാശ നിയമം (Right to Service Act, 2012) പ്രകാരം ഈ സേവനത്തിന് നിശ്ചയിച്ചിട്ടുള്ള സമയപരിധി എത്ര ദിവസമാണ്?\n3. നിശ്ചിത സമയപരിധിക്കുള്ളിൽ ഫയൽ തീർപ്പാക്കാത്തതിന്റെ കാരണം രേഖാമൂലം അറിയിക്കുക.`
        : `Application under Section 6(1), Right to Information Act, 2005 (${district})\n\n1. Provide certified copies of the day-to-day file movement and file notings on Application/File No. [Ref No.] from submission date to today.\n2. State the statutory timeline prescribed under the Kerala State Right to Service Act, 2012 for this service.\n3. Provide the designation of the designated Appellate Authority responsible for delayed disposal.`,
    };
  }
  return {
    labelEn: "Public Work Quality Audit",
    labelMl: "പൊതുപ്രവൃത്തി ഗുണനിലവാര പരിശോധന",
    body: isMl
      ? `വിജിലൻസ് & ആന്റി കറപ്ഷൻ ബ്യൂറോ (VACB), ${district}\n\nവിഷയം: പൊതുപ്രവൃത്തിയുടെ ഗുണനിലവാരവും ബിൽ തുകയും പരിശോധിക്കണമെന്ന് ആവശ്യപ്പെട്ട്\n\n1. പ്രവൃത്തിയുടെ പേര് / സ്ഥലം: [റോഡ് / കെട്ടിടം / പ്രോജക്റ്റ്]\n2. നിർവഹണ ഏജൻസി (PWD / LSGD / KIIFB): [വകുപ്പ്]\n3. കണ്ടെത്തിയ അപാകതകൾ (ഫോട്ടോ / തീയതി സഹിതം): [വസ്തുനിഷ്ഠ വിവരങ്ങൾ]\n\nപൊതുപണം ദുരുപയോഗം ചെയ്തിട്ടുണ്ടോ എന്ന് സാങ്കേതിക പരിശോധന നടത്തണമെന്ന് അഭ്യർത്ഥിക്കുന്നു.`
      : `To: Vigilance & Anti-Corruption Bureau (VACB), ${district}\n\nSubject: Request for Technical Inspection of Public Work Quality & Billing\n\n1. Work Name & Exact Location: [Road / Building / Project]\n2. Executing Agency (PWD / LSGD / KIIFB): [Agency]\n3. Factual Defects Observed (with dated photos): [Objective observations]\n\nRequesting technical wing inspection against approved tender specifications and measurement book records.`,
  };
}

export function VigilancePanel({
  lang,
  cursor = { lat: 10.45, lon: 76.2711, zoom: 6.9 },
  defaultDistrict = "Ernakulam",
}: VigilancePanelProps) {
  const isMl = lang === "ml";
  const [district, setDistrict] = useState<string>(defaultDistrict);
  const [officeOrLandmark, setOfficeOrLandmark] = useState("");
  const [draftKind, setDraftKind] = useState<VigilanceDraftKind>("trap");
  const [copied, setCopied] = useState(false);

  const draft = buildVigilanceDraft(draftKind, district, lang);
  const vacbTipUrl = buildVacbTipWhatsAppUrl({
    lat: cursor.lat,
    lon: cursor.lon,
    district,
    officeOrLandmark,
    lang,
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draft.body);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="divide-y divide-[var(--border-hairline)] text-[12.5px]">
      {/* 1. 1-Tap Anonymous Tip Router (Zero Storage on Ashareeri) */}
      <section className="p-4">
        <div className="rounded-[8px] border border-amber-600/40 bg-amber-500/5 p-3.5 space-y-2.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-400">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isMl
                  ? "രഹസ്യ വിവരം അറിയിക്കുക · സെർവറിൽ സൂക്ഷിക്കില്ല"
                  : "Anonymous Tip Router · Zero Data Stored Here"}
              </span>
            </div>
            <h3 className="mt-0.5 mb-0 text-[13.5px] font-bold text-[var(--ink-primary)]">
              {isMl
                ? "കൈക്കൂലി വിവരം നേരിട്ട് വിജിലൻസിനെ അറിയിക്കാം"
                : "Send Map Pin Privately to Kerala Vigilance (VACB)"}
            </h3>
          </div>

          <p className="m-0 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
            {isMl
              ? "മാപ്പ് ക്രോസ്ഹെയർ ഓഫീസിലേക്കോ പ്രവൃത്തി സ്ഥലത്തേക്കോ നീക്കി താഴെയുള്ള ബട്ടൺ അമർത്തുക. വിവരങ്ങൾ അശരീരിയിൽ സൂക്ഷിക്കില്ല — നേരിട്ട് കേരള വിജിലൻസ് വാട്സ്ആപ്പിലേക്ക് (9447789100) അല്ലെങ്കിൽ ഔദ്യോഗിക VACB പോർട്ടലിലേക്ക് തുറക്കും."
              : "Move the map crosshair to the office or work site and tap below. Nothing is stored or published on Ashareeri — your device opens Kerala Vigilance WhatsApp (9447789100) or the official VACB portal directly with the coordinates."}
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              aria-label={isMl ? "ജില്ല തിരഞ്ഞെടുക്കുക" : "Select Kerala district"}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="h-[32px] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[12px] font-semibold text-[var(--ink-primary)]"
            >
              {KERALA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {isMl ? formatDistrictMl(d) : d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={officeOrLandmark}
              onChange={(e) => setOfficeOrLandmark(e.target.value)}
              maxLength={120}
              placeholder={isMl ? "ഓഫീസ് / സ്ഥലം (ഐച്ഛികം)" : "Office / landmark (optional)"}
              className="h-[32px] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <a
              href={vacbTipUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[7px] bg-[var(--accent-primary)] px-3 py-1.5 text-[12px] font-bold text-white dark:text-[#041019] no-underline hover:opacity-95"
            >
              <Send className="h-3.5 w-3.5 shrink-0" />
              <span>{isMl ? "VACB വാട്സ്ആപ്പിലേക്ക് അയക്കുക" : "Send to VACB WhatsApp"}</span>
            </a>

            <a
              href="https://vigilance.kerala.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
            >
              <span>{isMl ? "വിജിലൻസ് പോർട്ടൽ (1064)" : "VACB Portal (1064)"}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            </a>
          </div>

          <div className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2">
            <a
              href="tel:1064"
              className="flex min-w-0 items-center justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
            >
              <span className="truncate">{isMl ? "വിജിലൻസ് ടോൾ-ഫ്രീ" : "VACB Toll-Free"}</span>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                <PhoneCall className="h-3 w-3" />
                1064
              </span>
            </a>

            <a
              href="tel:+919447789100"
              className="flex min-w-0 items-center justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
            >
              <span className="truncate">{isMl ? "VACB വാട്സ്ആപ്പ്" : "VACB WhatsApp"}</span>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                <PhoneCall className="h-3 w-3" />
                9447789100
              </span>
            </a>

            <a
              href="tel:+918592900900"
              className="flex min-w-0 items-center justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
            >
              <span className="truncate">{isMl ? "VACB കൺട്രോൾ റൂം" : "VACB Control Room"}</span>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                <PhoneCall className="h-3 w-3" />
                8592900900
              </span>
            </a>

            <a
              href="mailto:vig.vacb@kerala.gov.in"
              className="flex min-w-0 items-center justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
            >
              <span className="truncate">{isMl ? "ഔദ്യോഗിക ഇമെയിൽ" : "VACB Email"}</span>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] font-bold text-[var(--accent-primary)]">
                <Mail className="h-3 w-3" />
                vig.vacb@kerala.gov.in
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* 2. Spot Trap Case SOP (Prevention of Corruption Act, 1988) */}
      <section className="px-4 py-3.5 space-y-2">
        <div className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          <span>
            {isMl
              ? "കൈക്കൂലി ആവശ്യപ്പെട്ടാൽ എങ്ങനെ 'ട്രാപ്പ് കേസ്' നൽകാം?"
              : "How a VACB Spot Trap Works (Prevention of Corruption Act, 1988)"}
          </span>
        </div>
        <ol className="m-0 pl-4 space-y-1.5 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
          <li>
            {isMl
              ? "പണം കൈമാറുന്നതിന് മുമ്പ് 1064 അല്ലെങ്കിൽ +91 94477 89100 (VACB വാട്സ്ആപ്പ്) വഴി വിവരം അറിയിക്കുക."
              : "Contact VACB (1064 or WhatsApp +91 94477 89100) BEFORE paying the demanded bribe."}
          </li>
          <li>
            {isMl
              ? "അപേക്ഷ/ഫയൽ നമ്പർ, ഓഫീസ്, തീയതി, ആവശ്യപ്പെട്ട തുക എന്നിവ കൃത്യമായി കുറിച്ചുവെക്കുക — സോഷ്യൽ മീഡിയയിൽ വ്യക്തിഗത ആരോപണങ്ങൾ പോസ്റ്റ് ചെയ്യരുത് (BNS സെക്ഷൻ 356)."
              : "Keep factual records (file number, office, date, exact demand) — submit directly to VACB rather than posting unverified accusations publicly (BNS Sec. 356)."}
          </li>
          <li>
            {isMl
              ? "വിജിലൻസ് പ്രാഥമിക പരിശോധനയ്ക്ക് ശേഷം ഫിനോൾഫ്തലീൻ പുരട്ടിയ നോട്ടുകൾ ഉപയോഗിച്ച് രഹസ്യമായി ഉദ്യോഗസ്ഥനെ കൈയോടെ പിടികൂടുന്നു."
              : "After discreet verification, the VACB trap team uses phenolphthalein-treated currency to apprehend the official red-handed under Section 7 of the PC Act."}
          </li>
        </ol>
      </section>

      {/* 3. Copy-Ready Vigilance Complaint / Right-to-Service RTI Draft */}
      <section className="px-4 py-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 text-[12px] font-bold text-[var(--ink-primary)]">
            {isMl ? "പരാതി / RTI മാതൃക (കോപ്പി ചെയ്യാം)" : "Copy-Ready Complaint & RTI Drafts"}
          </span>
          <select
            aria-label={isMl ? "ജില്ല തിരഞ്ഞെടുക്കുക" : "Select district"}
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-primary)]"
          >
            {KERALA_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["trap", "rti-delay", "assets"] as const).map((k) => {
            const item = buildVigilanceDraft(k, district, lang);
            const active = draftKind === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setDraftKind(k)}
                className={`rounded-[5px] px-2.5 py-1 text-[11px] font-semibold cursor-pointer border transition-colors ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {isMl ? item.labelMl : item.labelEn}
              </button>
            );
          })}
        </div>

        <pre className="m-0 max-h-[180px] overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] p-2.5 font-sans text-[11px] leading-relaxed text-[var(--ink-primary)]">
          {draft.body}
        </pre>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-[6px] border-0 bg-[var(--accent-primary)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--btn-primary-fg)] cursor-pointer hover:opacity-95"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? (isMl ? "കോപ്പി ചെയ്തു" : "Copied") : (isMl ? "ഡ്രാഫ്റ്റ് കോപ്പി ചെയ്യുക" : "Copy Draft")}</span>
          </button>
          <span className="text-[10.5px] text-[var(--ink-muted)]">
            {isMl ? "സീറോ-സ്റ്റോറേജ് · 100% സ്വകാര്യം" : "Zero-storage · Client-side only"}
          </span>
        </div>
      </section>
    </div>
  );
}
