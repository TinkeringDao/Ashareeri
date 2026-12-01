import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  HeartHandshake,
  MapPin,
  PhoneCall,
  Scale,
  Send,
  ShieldAlert,
} from "lucide-react";
import {
  ANTI_DRUG_HELPLINES,
  buildAntiDrugRtiDraft,
  buildYodhavTipWhatsAppUrl,
  ENFORCEMENT_CONTEXT_BARS,
  HC_NDPS_ACCOUNTABILITY,
  VIMUKTHI_CENTRES,
  vimukthiCentreToSearchHit,
} from "../lib/antiDrugData";
import { KERALA_DISTRICTS, formatDistrictMl } from "../lib/formatters";
import type { Language, SearchHit } from "../lib/types";

interface AntiDrugPanelProps {
  lang: Language;
  cursor: { lat: number; lon: number; zoom: number };
  defaultDistrict?: string;
  onJumpTo: (hit: SearchHit) => void;
  onClose?: () => void;
}

export function AntiDrugPanel({
  lang,
  cursor,
  defaultDistrict = "Ernakulam",
  onJumpTo,
  onClose,
}: AntiDrugPanelProps) {
  const isMl = lang === "ml";
  const [district, setDistrict] = useState<string>(defaultDistrict);
  const [landmark, setLandmark] = useState("");
  const [selectedRti, setSelectedRti] = useState<"fsl" | "school" | "ndps_court">("fsl");
  const [copiedRti, setCopiedRti] = useState(false);

  const activeDistrict = district === "ALL" ? defaultDistrict : district;
  const filteredCentres =
    district === "ALL" ? VIMUKTHI_CENTRES : VIMUKTHI_CENTRES.filter((c) => c.district === district);
  const rtiDraft = buildAntiDrugRtiDraft(selectedRti, activeDistrict, lang);
  const yodhavTipUrl = buildYodhavTipWhatsAppUrl({
    lat: cursor.lat,
    lon: cursor.lon,
    district: activeDistrict,
    landmark,
    lang,
  });

  const handleCopyRti = async () => {
    try {
      await navigator.clipboard.writeText(rtiDraft.draftText);
      setCopiedRti(true);
      window.setTimeout(() => setCopiedRti(false), 2200);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-4 p-4 text-[12.5px]">
      {/* 1. 1-Tap Anonymous Tip Router (Zero Storage on Ashareeri) */}
      <section className="rounded-[8px] border border-amber-600/40 bg-amber-500/5 p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-400">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>
                {isMl ? "രഹസ്യ വിവരം അറിയിക്കുക · സെർവറിൽ സൂക്ഷിക്കില്ല" : "Anonymous Tip Router · Zero Data Stored Here"}
              </span>
            </div>
            <h3 className="mt-0.5 mb-0 text-[13.5px] font-bold text-[var(--ink-primary)]">
              {isMl ? "ലഹരി വിവരം നേരിട്ട് പോലീസിനെ അറിയിക്കാം" : "Send Map Pin Privately to Police Yodhav / NCB"}
            </h3>
          </div>
        </div>

        <p className="m-0 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
          {isMl
            ? "മാപ്പ് നിങ്ങളുടെ സംശയാസ്പദമായ സ്ഥലത്തേക്ക് നീക്കി താഴെയുള്ള ബട്ടൺ അമർത്തുക. വിവരങ്ങൾ അശരീരിയിൽ സൂക്ഷിക്കില്ല — നേരിട്ട് കേരള പോലീസ് യോദ്ധാവ് വാട്സ്ആപ്പിലേക്ക് (9995966666) അല്ലെങ്കിൽ എൻ.സി.ബി മാനസ് (1933) പോർട്ടലിലേക്ക് തുറക്കും."
            : "Move the map crosshair to the area and tap below. Nothing is stored or published on Ashareeri — your device opens Kerala Police Yodhav WhatsApp (9995966666) or NCB MANAS (1933) directly with the coordinates."}
        </p>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            aria-label={isMl ? "ജില്ല തിരഞ്ഞെടുക്കുക" : "Select Kerala district"}
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="h-[32px] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[12px] font-semibold text-[var(--ink-primary)]"
          >
            <option value="ALL">{isMl ? "എല്ലാ 14 ജില്ലകളും" : "All 14 Districts"}</option>
            {KERALA_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {isMl ? formatDistrictMl(d) : d}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            maxLength={120}
            placeholder={isMl ? "അടുത്ത അടയാളം (ഐച്ഛികം)" : "Nearest landmark (optional)"}
            className="h-[32px] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <a
            href={yodhavTipUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-primary)] px-3 py-1.5 text-[12px] font-semibold text-[var(--btn-primary-fg)] no-underline hover:opacity-95"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isMl ? "യോദ്ധാവ് വാട്സ്ആപ്പ് (9995966666)" : "Send to Yodhav WhatsApp"}</span>
          </a>
          <a
            href="https://ncbmanas.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
          >
            <span>{isMl ? "NCB മാനസ് (1933)" : "NCB MANAS (1933)"}</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          </a>
        </div>

        <div className="grid grid-cols-1 gap-1.5 pt-1 border-t border-[var(--border-hairline)] sm:grid-cols-2">
          {ANTI_DRUG_HELPLINES.map((h) => (
            <a
              key={h.id}
              href={h.actionUrl}
              target={h.kind === "phone" ? undefined : "_blank"}
              rel={h.kind === "phone" ? undefined : "noopener noreferrer"}
              className="flex min-w-0 items-center justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] no-underline hover:border-[var(--accent-primary)]"
            >
              <span className="min-w-0 truncate font-semibold text-[var(--ink-primary)]">
                {isMl ? h.nameMl.split("(")[0] : h.nameEn.split("(")[0]}
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 font-mono font-bold text-[var(--accent-primary)]">
                <PhoneCall className="h-3 w-3 shrink-0" />
                {h.number}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* 2. NDPS Sec. 64A Parent & Student Legal Rights Card */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-bold text-[var(--ink-primary)]">
          <HeartHandshake className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>
            {isMl
              ? "മാതാപിതാക്കൾക്കും വിദ്യാർഥികൾക്കും: NDPS സെക്ഷൻ 64A നിയമപരിരക്ഷ"
              : "For Parents & Students: NDPS Section 64A Treatment Immunity"}
          </span>
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11.5px] leading-relaxed">
          <div className="rounded-[6px] border border-emerald-600/35 bg-emerald-500/5 p-2.5">
            <div className="font-bold text-emerald-700 dark:text-emerald-400">
              {isMl ? "സ്വമേധയാ ചികിത്സ തേടുന്നവർക്ക് സംരക്ഷണം" : "Voluntary De-Addiction = Legal Immunity"}
            </div>
            <p className="mt-1 mb-0 text-[var(--ink-secondary)]">
              {isMl
                ? "ചെറിയ അളവിൽ ലഹരി ഉപയോഗിച്ചതിന് പിടിക്കപ്പെട്ട യുവാക്കൾ സർക്കാർ അംഗീകൃത ഡി-അഡിക്ഷൻ ചികിത്സ സ്വമേധയാ തേടിയാൽ NDPS സെക്ഷൻ 64A പ്രകാരം പ്രോസിക്യൂഷനിൽ നിന്ന് ഒഴിവാകാൻ വ്യവസ്ഥയുണ്ട്. കേരള ഹൈക്കോടതിയും KeLSA-യും ചികിത്സയിലുള്ള വിദ്യാർഥികളുടെ പഠനം സംരക്ഷിക്കാൻ ഇടപെട്ടിട്ടുണ്ട്."
                : "Under NDPS Sec. 64A, a user caught with a small quantity for personal consumption who voluntarily undergoes government-recognized de-addiction treatment is eligible for immunity from prosecution. Kerala HC & KeLSA also protect recovering students' college continuity."}
            </p>
          </div>
          <div className="rounded-[6px] border border-red-600/35 bg-red-500/5 p-2.5">
            <div className="font-bold text-red-700 dark:text-red-400">
              {isMl ? "വിൽപ്പന & കടത്ത്: 10–20 വർഷം കഠിനതടവ്" : "Peddling / Commercial Synthetics: 10–20 Yrs RI"}
            </div>
            <p className="mt-1 mb-0 text-[var(--ink-secondary)]">
              {isMl
                ? "MDMA (10 ഗ്രാം+) അല്ലെങ്കിൽ മെത്താംഫെറ്റാമൈൻ (50 ഗ്രാം+) പോലുള്ള വാണിജ്യ അളവിലുള്ള രാസലഹരി വിൽപ്പനയ്ക്ക് NDPS സെക്ഷൻ 22(c) പ്രകാരം 10 മുതൽ 20 വർഷം വരെ കഠിനതടവും കർശന ജാമ്യവ്യവസ്ഥയും (Sec. 37) PIT-NDPS കരുതൽ തടങ്കലും ബാധകമാണ്."
                : "Commercial quantities (e.g., ≥10g MDMA or ≥50g meth) carry 10–20 years rigorous imprisonment under NDPS Sec. 22(c), strict Sec. 37 bail restrictions, and PIT-NDPS preventive detention."}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Free Government Vimukthi De-Addiction Centres (All 14 Districts) */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-bold text-[var(--ink-primary)]">
            <MapPin className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>
              {isMl
                ? `സൗജന്യ വിമുക്തി ഡി-അഡിക്ഷൻ കേന്ദ്രങ്ങൾ (${filteredCentres.length})`
                : `Free Govt Vimukthi De-Addiction Centres (${filteredCentres.length})`}
            </span>
          </h3>
          <a
            href="https://keralaexcise.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>{isMl ? "എക്സൈസ്" : "Excise"}</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
        <div className="divide-y divide-[var(--border-hairline)]">
          {filteredCentres.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onJumpTo(vimukthiCentreToSearchHit(c));
                onClose?.();
              }}
              className="flex w-full items-center justify-between gap-2 py-2 text-left bg-transparent border-0 hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <div className="min-w-0">
                <div className="truncate text-[12px] font-semibold text-[var(--ink-primary)]">
                  {isMl ? c.hospitalMl : c.hospitalEn}
                </div>
                <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                  {isMl ? `${c.districtMl} · ${c.servicesMl}` : `${c.district} · ${c.servicesEn}`}
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)]">
                <span>{isMl ? "മാപ്പ്" : "Map"}</span>
                <ArrowUpRight className="h-3 w-3" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Kerala High Court Accountability & 3 Ready-to-File RTI Drafts */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-bold text-[var(--ink-primary)]">
            <Scale className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>
              {isMl ? "ലഹരി പ്രതികൾക്ക് ജാമ്യം കിട്ടുന്നതെന്തുകൊണ്ട്? (ഹൈക്കോടതി ഉത്തരവുകൾ)" : "Why Peddlers Get Bail: Kerala HC Accountability"}
            </span>
          </h3>
        </div>

        <div className="space-y-2">
          {HC_NDPS_ACCOUNTABILITY.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-1.5">
                <span className="min-w-0 break-words text-[12px] font-semibold text-[var(--ink-primary)]">
                  {isMl ? item.titleMl : item.titleEn}
                </span>
                <span className="shrink-0 rounded bg-[var(--accent-primary-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-primary)]">
                  {isMl ? item.statusTagMl : item.statusTagEn}
                </span>
              </div>
              <p className="mt-1 mb-0 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
                {isMl ? item.summaryMl : item.summaryEn}
              </p>
            </div>
          ))}
        </div>

        {/* 1-Click Citizen / PTA / Journalist RTI Generator */}
        <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/70 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
            <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            <span className="min-w-0 break-words">
              {isMl
                ? `1-ക്ലിക്ക് RTI അപേക്ഷ (${formatDistrictMl(activeDistrict)})`
                : `1-Click Accountability RTI Draft (${activeDistrict})`}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
            {(["fsl", "school", "ndps_court"] as const).map((k) => {
              const d = buildAntiDrugRtiDraft(k, activeDistrict, lang);
              const active = selectedRti === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSelectedRti(k)}
                  className={`rounded-[5px] border px-2 py-1 text-[10.5px] font-semibold cursor-pointer ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {isMl ? d.labelMl : d.labelEn}
                </button>
              );
            })}
          </div>
          <div className="text-[11px] font-medium text-[var(--ink-muted)]">
            {isMl ? rtiDraft.authorityMl : rtiDraft.authorityEn}
          </div>
          <pre className="m-0 max-h-[150px] overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 font-sans text-[11.5px] leading-relaxed text-[var(--ink-primary)]">
            {rtiDraft.draftText}
          </pre>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyRti}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              {copiedRti ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
              <span>{copiedRti ? (isMl ? "പകർത്തി" : "Copied RTI") : isMl ? "RTI പകർത്തുക" : "Copy RTI Text"}</span>
            </button>
            <a
              href={rtiDraft.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--btn-primary-fg)] no-underline hover:opacity-95"
            >
              <span>{isMl ? "കേരള RTI ഓൺലൈൻ (₹10)" : "File on Kerala RTI Online (₹10)"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* 5. Official Enforcement Context Bars (Operation D-Hunt / SCRB / Vimukthi) */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 text-[12.5px] font-bold text-[var(--ink-primary)]">
            {isMl ? "ഔദ്യോഗിക എൻഫോഴ്സ്മെന്റ് & പുനരധിവാസ കണക്കുകൾ" : "Official Enforcement & Rehab Context (SCRB · D-Hunt)"}
          </h3>
          <a
            href="https://keralapolice.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>SCRB</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
        <div className="space-y-2">
          {ENFORCEMENT_CONTEXT_BARS.map((bar) => (
            <div key={bar.labelEn} className="space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[11.5px]">
                <span className="min-w-0 break-words font-semibold text-[var(--ink-primary)]">{isMl ? bar.labelMl : bar.labelEn}</span>
                <span className="min-w-0 break-words tabular-nums font-bold text-[var(--ink-primary)]">
                  {isMl ? bar.valueTextMl : bar.valueText}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                <div className="h-full rounded-full" style={{ width: `${bar.pct}%`, backgroundColor: bar.color }} />
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">{isMl ? bar.noteMl : bar.noteEn}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
