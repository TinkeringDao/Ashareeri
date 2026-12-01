import { useState } from "react";
import { ArrowUpRight, Landmark, Scale, ShieldCheck, Wallet, Zap } from "lucide-react";
import type { Language, SldcPowerGridSnapshot } from "../lib/types";
import { KeralaPowerLiveStrip } from "./KeralaPowerLiveStrip";

interface CitizenFinancePanelProps {
  lang: Language;
  asOfDate?: string;
  powerGrid?: SldcPowerGridSnapshot;
  section?: "all" | "savings" | "power";
}

/**
 * Computes approximate KSEB FY 2025-27 domestic bi-monthly energy charge (KSERC tariff order).
 * Telescopic up to 500 bi-monthly units (250/mo); non-telescopic flat rate above 500 bi-monthly units.
 */
function estimateKsebBiMonthlyBill(biMonthlyUnits: number): { energyRs: number; fixedRs: number; totalRs: number; nonTelescopic: boolean } {
  const u = Math.max(0, Math.round(biMonthlyUnits));
  if (u === 0) return { energyRs: 0, fixedRs: 100, totalRs: 100, nonTelescopic: false };
  if (u <= 500) {
    let rem = u;
    let energy = 0;
    const brackets: Array<[number, number]> = [
      [100, 3.35],
      [100, 4.25],
      [100, 5.35],
      [100, 7.2],
      [100, 8.5],
    ];
    for (const [cap, rate] of brackets) {
      const slice = Math.min(rem, cap);
      energy += slice * rate;
      rem -= slice;
      if (rem <= 0) break;
    }
    const fixed = u <= 100 ? 100 : u <= 200 ? 170 : u <= 300 ? 210 : u <= 400 ? 280 : 340;
    return { energyRs: Math.round(energy), fixedRs: fixed, totalRs: Math.round(energy + fixed), nonTelescopic: false };
  }
  const flatRate = u <= 600 ? 6.75 : u <= 700 ? 7.6 : u <= 800 ? 8.25 : 9.2;
  const fixed = u <= 700 ? 400 : 480;
  const energy = u * flatRate;
  return { energyRs: Math.round(energy), fixedRs: fixed, totalRs: Math.round(energy + fixed), nonTelescopic: true };
}

interface SafeRateBar {
  id: string;
  nameEn: string;
  nameMl: string;
  rateLabel: string;
  pctWidth: number;
  backingEn: string;
  backingMl: string;
  sourceLabel: string;
  sourceUrl: string;
  color: string;
}

const PUBLIC_RATE_BARS: readonly SafeRateBar[] = [
  {
    id: "scss",
    nameEn: "Senior Citizen Savings (SCSS · Post Office)",
    nameMl: "മുതിർന്ന പൗരന്മാർക്കുള്ള നിക്ഷേപം (SCSS)",
    rateLabel: "8.20%",
    pctWidth: 100,
    backingEn: "GoI Sovereign · Quarterly payout",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി · 3 മാസത്തിലൊരിക്കൽ പലിശ",
    sourceLabel: "NSI / India Post",
    sourceUrl: "https://www.nsiindia.gov.in/",
    color: "#0b5d63",
  },
  {
    id: "ssy",
    nameEn: "Sukanya Samriddhi (SSY · Girl Child)",
    nameMl: "സുകന്യ സമൃദ്ധി യോജന (പെൺകുട്ടികൾക്കായി)",
    rateLabel: "8.20%",
    pctWidth: 100,
    backingEn: "GoI Sovereign · Tax-free",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി · നികുതി രഹിതം",
    sourceLabel: "NSI / India Post",
    sourceUrl: "https://www.nsiindia.gov.in/",
    color: "#0e7490",
  },
  {
    id: "ksfe",
    nameEn: "KSFE Fixed Deposit (1–3 yr)",
    nameMl: "KSFE സ്ഥിരനിക്ഷേപം (1–3 വർഷം)",
    rateLabel: "7.25–7.75%",
    pctWidth: 95,
    backingEn: "GoK PSU · Senior citizens up to 8.25%",
    backingMl: "കേരള സർക്കാർ സ്ഥാപനം · മുതിർന്നവർക്ക് 8.25% വരെ",
    sourceLabel: "KSFE",
    sourceUrl: "https://ksfe.com/",
    color: "#b45309",
  },
  {
    id: "nsc",
    nameEn: "National Savings Certificate (NSC · 5 yr)",
    nameMl: "നാഷണൽ സേവിംഗ്സ് സർട്ടിഫിക്കറ്റ് (5 വർഷം)",
    rateLabel: "7.70%",
    pctWidth: 94,
    backingEn: "GoI Sovereign",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി",
    sourceLabel: "NSI",
    sourceUrl: "https://www.nsiindia.gov.in/",
    color: "#154c8a",
  },
  {
    id: "tsb",
    nameEn: "Kerala State Treasury FD (TSB · 1–2 yr)",
    nameMl: "കേരള ട്രഷറി സ്ഥിരനിക്ഷേപം (TSB · 1–2 വർഷം)",
    rateLabel: "7.50%",
    pctWidth: 91,
    backingEn: "GoK Sovereign Backing",
    backingMl: "കേരള സർക്കാർ ഗ്യാരണ്ടി",
    sourceLabel: "Kerala Treasury",
    sourceUrl: "https://treasury.kerala.gov.in/",
    color: "#1a6b3c",
  },
  {
    id: "keralabank",
    nameEn: "Kerala Bank FD (1–2 yr · KSCB)",
    nameMl: "കേരള ബാങ്ക് സ്ഥിരനിക്ഷേപം (1–2 വർഷം)",
    rateLabel: "7.10%",
    pctWidth: 87,
    backingEn: "DICGC ₹5L insured · Co-op societies 7.60%",
    backingMl: "DICGC ₹5 ലക്ഷം പരിരക്ഷ · സഹകരണ സംഘങ്ങൾക്ക് 7.60%",
    sourceLabel: "Kerala Bank",
    sourceUrl: "https://keralabank.co.in/",
    color: "#2f8588",
  },
  {
    id: "ppf",
    nameEn: "Public Provident Fund (PPF · 15 yr)",
    nameMl: "പബ്ലിക് പ്രൊവിഡന്റ് ഫണ്ട് (PPF · 15 വർഷം)",
    rateLabel: "7.10%",
    pctWidth: 87,
    backingEn: "GoI Sovereign · EEE Tax-free",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി · പൂർണ നികുതി ഇളവ്",
    sourceLabel: "NSI",
    sourceUrl: "https://www.nsiindia.gov.in/",
    color: "#5b2c7a",
  },
];

/** Malayalam names for KSEB hydel reservoirs published in the SLDC Kerala storage bulletin. */
const RESERVOIR_NAMES_ML: Record<string, string> = {
  Idukki: "ഇടുക്കി",
  Pamba: "പമ്പ (ശബരിഗിരി)",
  Kakki: "കക്കി",
  Sholayar: "ഷോളയാർ",
  Idamalayar: "ഇടമലയാർ",
  Kundala: "കുണ്ടള",
  Maduppatty: "മാട്ടുപ്പെട്ടി",
  Kuttiadi: "കുറ്റ്യാടി",
  Thariode: "ബാണാസുര സാഗർ",
  Anayirankal: "ആനയിറങ്കൽ",
  Ponmudi: "പൊന്മുടി",
  Neriamangalam: "നേര്യമംഗലം",
  Poringal: "പൊരിങ്ങൽ",
  Sengulam: "ചെങ്കുളം",
  "Lower Periyar": "ലോവർ പെരിയാർ",
  Kakkad: "കക്കാട്",
};

const KSEB_DOMESTIC_SLABS = [
  { unitsEn: "BPL (≤40 u/mo)", unitsMl: "BPL (≤40 യൂണിറ്റ്)", rate: "₹1.50/u", fixed: "₹0" },
  { unitsEn: "0 – 50 u/mo", unitsMl: "0 – 50 യൂണിറ്റ്", rate: "₹3.35/u", fixed: "₹50" },
  { unitsEn: "51 – 100 u/mo", unitsMl: "51 – 100 യൂണിറ്റ്", rate: "₹4.25/u", fixed: "₹85" },
  { unitsEn: "101 – 150 u/mo", unitsMl: "101 – 150 യൂണിറ്റ്", rate: "₹5.35/u", fixed: "₹105" },
  { unitsEn: "151 – 200 u/mo", unitsMl: "151 – 200 യൂണിറ്റ്", rate: "₹7.20/u", fixed: "₹140" },
  { unitsEn: "201 – 250 u/mo", unitsMl: "201 – 250 യൂണിറ്റ്", rate: "₹8.50/u", fixed: "₹160" },
  { unitsEn: "251 – 350 u/mo*", unitsMl: "251 – 350 യൂണിറ്റ്*", rate: "₹6.75–7.60/u", fixed: "₹220–240" },
  { unitsEn: "Above 400 u/mo*", unitsMl: "400+ യൂണിറ്റ്*", rate: "₹8.25–9.20/u", fixed: "₹285–310" },
];

/** Formats an ISO date (YYYY-MM-DD) as "24 Nov" or "18 Apr 2026" without timezone drift. */
function formatShortDate(iso: string, isMl: boolean, withYear = false): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(isMl ? "ml-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

export function CitizenFinancePanel({ lang, asOfDate, powerGrid, section = "all" }: CitizenFinancePanelProps) {
  const isMl = lang === "ml";
  const showSavings = section === "all" || section === "savings";
  const showPower = section === "all" || section === "power";
  const peak = powerGrid?.peak_demand;
  const [biMonthlyUnits, setBiMonthlyUnits] = useState(320);
  const ksebEstimate = estimateKsebBiMonthlyBill(biMonthlyUnits);
  const reservoirs = (powerGrid?.reservoirs ?? []).filter((r) => r.storage_pct !== null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-3 py-1.5 text-[11px] font-mono text-[var(--ink-muted)]">
        <span>
          {showPower && !showSavings
            ? isMl
              ? "സ്രോതസ്സ്: KSERC · SLDC കേരള · Vidyut PRAVAH"
              : "Sources: KSERC · SLDC Kerala · Vidyut PRAVAH"
            : isMl
              ? "സ്രോതസ്സ്: RBI · GoI · ട്രഷറി · KSFE · KSERC"
              : "Sources: RBI · GoI · Treasury · KSFE · KSERC"}
        </span>
        <span>{asOfDate ? (isMl ? `പരിശോധിച്ചത്: ${asOfDate}` : `Verified: ${asOfDate}`) : "FY 2026–27"}</span>
      </div>

      {showSavings && (
        <>
      {/* 1. Layman 3-Colour Deposit Safety Ladder */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>
              {isMl ? "എന്റെ നിക്ഷേപം സുരക്ഷിതമാണോ? (3-തല പരിശോധന)" : "Is My Savings Deposit Safe? (3-Tier Ladder)"}
            </span>
          </h3>
          <a
            href="https://www.dicgc.org.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>DICGC</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
        <p className="mt-1 mb-2.5 text-[12px] leading-snug text-[var(--ink-secondary)]">
          {isMl
            ? "പലിശ നിരക്ക് മാത്രം നോക്കി പണം നിക്ഷേപിക്കരുത്. നിക്ഷേപം തിരികെ ലഭിക്കാനുള്ള നിയമപരമായ സുരക്ഷ:"
            : "Never pick a deposit on interest rate alone. How Indian law protects your money:"}
        </p>
        <div className="space-y-2 text-[12px]">
          <div className="rounded-[6px] border border-emerald-600/35 bg-emerald-500/10 p-2.5">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#16a34a]" aria-hidden="true" />
              <span>{isMl ? "100% സർക്കാർ ഗ്യാരണ്ടി (ഏറ്റവും സുരക്ഷിതം)" : "100% Government Backed (Sovereign Guarantee)"}</span>
            </div>
            <p className="mt-0.5 mb-0 text-[12px] text-[var(--ink-secondary)]">
              {isMl
                ? "ഇന്ത്യ പോസ്റ്റ് ഓഫീസ് പദ്ധതികളും (PPF, SCSS, SSY, TD) കേരള സംസ്ഥാന ട്രഷറിയും (TSB). ₹5 ലക്ഷം പരിധിയില്ല."
                : "India Post Small Savings (PPF, SCSS, SSY, TD) and Kerala State Treasury (TSB). No ₹5L cap."}
            </p>
          </div>

          <div className="rounded-[6px] border border-amber-500/40 bg-amber-500/10 p-2.5">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#d97706]" aria-hidden="true" />
              <span>{isMl ? "ബാങ്കിന് ₹5 ലക്ഷം വരെ RBI ഇൻഷുറൻസ് (DICGC)" : "Insured up to ₹5 Lakh per Bank (RBI DICGC)"}</span>
            </div>
            <p className="mt-0.5 mb-0 text-[12px] text-[var(--ink-secondary)]">
              {isMl
                ? "SBI, ഫെഡറൽ, HDFC, കേരള ബാങ്ക്, RBI ലൈസൻസുള്ള നഗര സഹകരണ ബാങ്കുകൾ എന്നിവയ്ക്ക് ബാധകം."
                : "Scheduled Commercial Banks (SBI, Federal, HDFC), Kerala Bank, and RBI-licensed Urban Co-op Banks."}
            </p>
          </div>

          <div className="rounded-[6px] border border-red-500/40 bg-red-500/10 p-2.5">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#dc2626]" aria-hidden="true" />
              <span>{isMl ? "RBI DICGC ഇൻഷുറൻസ് ഇല്ലാത്തവ" : "Not Covered by RBI DICGC Insurance"}</span>
            </div>
            <p className="mt-0.5 mb-0 text-[12px] text-[var(--ink-secondary)]">
              {isMl
                ? "പ്രാഥമിക കാർഷിക സഹകരണ സംഘങ്ങൾ (PACS), പ്രാദേശിക ക്രെഡിറ്റ് സൊസൈറ്റികൾ എന്നിവ സംസ്ഥാന സഹകരണ നിയമത്തിന് കീഴിലാണ് — RBI ഇൻഷുറൻസ് ഇല്ല."
                : "Primary Agricultural Credit Societies (PACS) and local credit societies fall under state co-op law, outside RBI DICGC ₹5L cover."}
            </p>
          </div>
        </div>
      </section>

      {/* 2. RBI Policy Benchmark + Public Savings Rates (All Inline with Direct Source Links) */}
      <section className="overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <h3 className="m-0 flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
            <Wallet className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <span>{isMl ? "ഔദ്യോഗിക പലിശ നിരക്കുകൾ (പൊതു സ്ഥാപനങ്ങൾ)" : "Official Public Interest Rates (p.a.)"}</span>
          </h3>
          <a
            href="https://www.rbi.org.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[var(--accent-primary-soft)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>RBI Repo 5.50%</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
        <div className="mt-2.5 space-y-2.5">
          {PUBLIC_RATE_BARS.map((item) => (
            <div key={item.id} className="space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[12px]">
                <span className="min-w-0 break-words font-medium text-[var(--ink-primary)]">
                  {isMl ? item.nameMl : item.nameEn}
                </span>
                <span className="shrink-0 font-bold tabular-nums text-[var(--ink-primary)]">
                  {item.rateLabel}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${item.pctWidth}%`, backgroundColor: item.color }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-[var(--ink-secondary)]">
                <span className="min-w-0 break-words">{isMl ? item.backingMl : item.backingEn}</span>
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                >
                  <span>{item.sourceLabel}</span>
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Fair Gold Loan / Home Loan & Borrower Rights */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
            <Scale className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>{isMl ? "സ്വർണപ്പണയവും വായ്പയും — അവകാശങ്ങൾ" : "Gold & Home Loans — Rates & Legal Rights"}</span>
          </h3>
          <a
            href="https://cms.rbi.org.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>RBI 14448</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
        <div className="mt-2 grid grid-cols-1 gap-1.5 text-[12px] sm:grid-cols-2">
          <div className="min-w-0 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2">
            <div className="text-[11px] text-[var(--ink-muted)]">{isMl ? "KSFE സ്വർണപ്പണയം" : "KSFE Gold Loan"}</div>
            <div className="font-bold tabular-nums text-[var(--ink-primary)]">4.90% – 9.75%</div>
            <div className="text-[11px] text-[var(--ink-secondary)]">{isMl ? "ജനമിത്രം / ഓവർഡ്രാഫ്റ്റ്" : "Janamithram / Gold OD"}</div>
          </div>
          <div className="min-w-0 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2">
            <div className="text-[11px] text-[var(--ink-muted)]">{isMl ? "RBI സ്വർണ വായ്പ പരിധി" : "RBI Gold LTV Cap"}</div>
            <div className="font-bold tabular-nums text-[var(--ink-primary)]">≤ 75%</div>
            <div className="text-[11px] text-[var(--ink-secondary)]">{isMl ? "ആകെ സ്വർണവിലയുടെ" : "Of gold market value"}</div>
          </div>
        </div>
        <ul className="mt-2 mb-0 list-disc space-y-1.5 pl-4 text-[12px] leading-snug text-[var(--ink-secondary)]">
          <li>
            <strong className="text-[var(--ink-primary)]">
              {isMl ? "1-പേജ് Key Facts Statement (KFS) ചോദിക്കുക:" : "Demand the 1-page RBI Key Facts Statement (KFS):"}
            </strong>{" "}
            {isMl
              ? "എല്ലാ ബാങ്കുകളും സ്വകാര്യ ധനകാര്യ സ്ഥാപനങ്ങളും (NBFC) വായ്പയുടെ ആകെ പലിശയും (APR) രഹസ്യ ഫീസുകളും ഒപ്പുവെക്കും മുൻപ് എഴുതി നൽകാൻ ബാധ്യസ്ഥരാണ്."
              : "Every bank & NBFC must give you a plain 1-page sheet showing exact annual interest (APR), processing fees & penal charges before you sign."}
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">
              {isMl ? "അന്യായ ഫീസ് / പരാതി (RBI ഓംബുഡ്സ്മാൻ 14448):" : "Unfair Fee or Auction Dispute? Call RBI 14448:"}
            </strong>{" "}
            {isMl
              ? "ബാങ്ക് 30 ദിവസത്തിനുള്ളിൽ പരാതി പരിഹരിച്ചില്ലെങ്കിൽ cms.rbi.org.in വഴി സൗജന്യമായി പരാതി നൽകാം."
              : "If a bank or NBFC does not resolve your written complaint within 30 days, file free at cms.rbi.org.in."}
          </li>
        </ul>
      </section>
        </>
      )}

      {showPower && (
      /* 4. KSEB Domestic Electricity Slabs (Displayed Directly) */
      <section className="overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <h3 className="m-0 flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
            <Zap className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <span>{isMl ? "KSEB ഗാർഹിക വൈദ്യുതി നിരക്കുകൾ (KSERC)" : "KSEB Domestic Electricity Slabs (FY 2025–27)"}</span>
          </h3>
          <a
            href="https://www.erckerala.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>KSERC</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
        <div className="mt-2 grid grid-cols-1 gap-1.5 text-[11.5px] sm:grid-cols-2">
          {KSEB_DOMESTIC_SLABS.map((s) => (
            <div
              key={s.unitsEn}
              className="flex min-w-0 items-center justify-between gap-2 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 px-2 py-1.5 tabular-nums"
            >
              <span className="min-w-0 truncate text-[var(--ink-secondary)]">{isMl ? s.unitsMl : s.unitsEn}</span>
              <span className="shrink-0 font-bold text-[var(--ink-primary)]">{s.rate}</span>
            </div>
          ))}
        </div>
        <p className="mt-1.5 mb-0 text-[11px] text-[var(--ink-muted)]">
          {isMl
            ? "*250 യൂണിറ്റിന് മുകളിൽ മുഴുവൻ യൂണിറ്റിനും ഒരേ നിരക്ക് (Non-Telescopic). ദ്വൈമാസ ബില്ലിൽ യൂണിറ്റ് പരിധി ഇരട്ടിയാകും."
            : "*Above 250 u/mo is non-telescopic (flat rate on all units). Bi-monthly bills double the unit brackets."}
        </p>

        {/* Interactive KSEB Bi-Monthly Bill Estimator */}
        <div className="mt-3 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-2.5">
          <div className="flex items-center justify-between gap-2 text-[11.5px]">
            <label htmlFor="kseb-units-input" className="font-semibold text-[var(--ink-primary)]">
              {isMl ? "ദ്വൈമാസ ബിൽ കണക്കാക്കുക (യൂണിറ്റ്)" : "Bi-Monthly Bill Estimator (Units)"}
            </label>
            <span className="tabular-nums font-bold text-[var(--accent-primary)]">
              ≈ ₹{ksebEstimate.totalRs.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              id="kseb-units-input"
              type="range"
              min={40}
              max={900}
              step={10}
              value={biMonthlyUnits}
              onChange={(e) => setBiMonthlyUnits(Number(e.target.value))}
              className="flex-1 accent-[var(--accent-primary)] cursor-pointer"
            />
            <span className="w-16 shrink-0 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-center font-mono text-[11.5px] font-bold text-[var(--ink-primary)]">
              {biMonthlyUnits} u
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-[var(--ink-secondary)]">
            <span className="tabular-nums">
              {isMl
                ? `ഊർജ നിരക്ക് ₹${ksebEstimate.energyRs} + ഫിക്സഡ് ₹${ksebEstimate.fixedRs}`
                : `Energy ₹${ksebEstimate.energyRs} + Fixed ₹${ksebEstimate.fixedRs} (excl. duty/surcharge)`}
            </span>
            <a
              href="tel:1912"
              className="font-semibold text-[var(--accent-primary)] no-underline hover:underline"
            >
              {isMl ? "വൈദ്യുതി തടസ്സം: 1912" : "Outage: 1912"}
            </a>
          </div>
        </div>

        {/* KSEB outage lookup & statutory grievance escalation (official public pages only) */}
        <div className="mt-3 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-2.5">
          <div className="text-[11.5px] font-semibold text-[var(--ink-primary)]">
            {isMl ? "വൈദ്യുതി മുടക്കം & പരാതി പരിഹാര ക്രമം" : "Power cut & complaint escalation"}
          </div>
          <ol className="m-0 mt-1.5 list-none space-y-1 p-0 text-[11px]">
            {KSEB_ESCALATION_STEPS.map((step, idx) => (
              <li key={step.url} className="flex items-start gap-1.5">
                <span className="w-4 shrink-0 tabular-nums font-bold text-[var(--ink-muted)]">{idx + 1}.</span>
                <span className="min-w-0">
                  <a
                    href={step.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                  >
                    <span>{isMl ? step.labelMl : step.labelEn}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                  <span className="text-[var(--ink-secondary)]"> — {isMl ? step.noteMl : step.noteEn}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Live SLDC Kerala State Power Grid Pulse */}
        {powerGrid?.available && (
          <div className="mt-3 overflow-hidden rounded-[7px] border border-sky-500/25 bg-sky-500/5 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="min-w-0 text-[11.5px] font-semibold text-[var(--ink-primary)]">
                {isMl ? "തത്സമയ കേരള വൈദ്യുതി ഗ്രിഡ് (SLDC)" : "Live Kerala Power Grid (SLDC)"}
              </span>
              <a
                href={powerGrid.source_url || "https://sldckerala.com/"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
              >
                <span>SLDC ({powerGrid.as_of_date})</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
              <div className="min-w-0 overflow-hidden rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1 py-1.5">
                <div className="break-words text-[10px] text-[var(--ink-muted)]">{isMl ? "പ്രതിദിന ഉപഭോഗം" : "Daily Use"}</div>
                <div className="mt-0.5 break-words tabular-nums font-bold text-[var(--ink-primary)]">
                  {powerGrid.total_consumption_mu !== null ? `${powerGrid.total_consumption_mu} MU` : "—"}
                </div>
              </div>
              <div className="min-w-0 overflow-hidden rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1 py-1.5">
                <div className="break-words text-[10px] text-[var(--ink-muted)]">{isMl ? "പുറത്തുനിന്നുള്ള വാങ്ങൽ" : "Import Share"}</div>
                <div className="mt-0.5 break-words tabular-nums font-bold text-amber-700 dark:text-amber-400">
                  {powerGrid.import_share_pct !== null ? `${powerGrid.import_share_pct}%` : "—"}
                </div>
              </div>
              <div className="min-w-0 overflow-hidden rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1 py-1.5">
                <div className="break-words text-[10px] text-[var(--ink-muted)]">{isMl ? "ജലവൈദ്യുത സംഭരണം" : "Hydro Storage"}</div>
                <div className="mt-0.5 break-words tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                  {powerGrid.hydro_storage_pct !== null ? `${powerGrid.hydro_storage_pct}%` : "—"}
                </div>
              </div>
            </div>
            {peak?.evening_md_mw != null && (
              <div className="mt-1.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10.5px] tabular-nums">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-[var(--ink-muted)]">
                    {isMl ? "ഇന്നലത്തെ ഉയർന്ന ആവശ്യം" : "Yesterday's peak demand"}
                  </span>
                  <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                    {`${peak.evening_md_mw.toLocaleString("en-IN")} MW`}
                    {peak.evening_md_block && (
                      <span className="ml-1 font-normal text-[var(--ink-muted)]">({peak.evening_md_block})</span>
                    )}
                  </span>
                </div>
                {peak.all_time_record_mw != null && (
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--border-hairline)]" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-sky-600 dark:bg-sky-400"
                      style={{ width: `${Math.min(100, (100 * peak.evening_md_mw) / peak.all_time_record_mw)}%` }}
                    />
                  </div>
                )}
                <div className="mt-1 flex flex-wrap justify-between gap-x-2 text-[var(--ink-secondary)]">
                  {peak.month_record_mw != null && (
                    <span>
                      {isMl ? "ഈ മാസത്തെ ഉയർന്നത്" : "Month high"}: {peak.month_record_mw.toLocaleString("en-IN")} MW
                      {peak.month_record_date ? ` (${formatShortDate(peak.month_record_date, isMl)})` : ""}
                    </span>
                  )}
                  {peak.all_time_record_mw != null && (
                    <span>
                      {isMl ? "സർവകാല റെക്കോർഡ്" : "All-time record"}: {peak.all_time_record_mw.toLocaleString("en-IN")} MW
                      {peak.all_time_record_date ? ` (${formatShortDate(peak.all_time_record_date, isMl, true)})` : ""}
                    </span>
                  )}
                </div>
              </div>
            )}
            {(powerGrid.hydel_mu !== null || powerGrid.idukki_storage_pct !== null) && (
              <div className="mt-1.5 text-[10.5px] text-[var(--ink-secondary)] tabular-nums">
                {isMl
                  ? `ജലവൈദ്യുതി: ${powerGrid.hydel_mu ?? "—"} MU · ബാറ്ററി (BESS): ${powerGrid.bess_mu ?? "—"} MU · ഇടുക്കി സംഭരണം: ${powerGrid.idukki_storage_pct ?? "—"}%`
                  : `Hydel: ${powerGrid.hydel_mu ?? "—"} MU · BESS: ${powerGrid.bess_mu ?? "—"} MU · Idukki Reservoir: ${powerGrid.idukki_storage_pct ?? "—"}%`}
              </div>
            )}
            {reservoirs.length > 0 && (
              <details className="mt-1.5 text-[10.5px]">
                <summary className="cursor-pointer font-semibold text-[var(--ink-secondary)]">
                  {isMl ? `KSEB അണക്കെട്ടുകളിലെ സംഭരണം (${reservoirs.length})` : `KSEB reservoir storage (${reservoirs.length})`}
                </summary>
                <ul className="m-0 mt-1 list-none space-y-1 p-0">
                  {reservoirs.map((r) => (
                    <li key={r.name} className="grid grid-cols-[minmax(0,5.5rem)_1fr_2.75rem] sm:grid-cols-[minmax(0,7.5rem)_1fr_2.75rem] items-center gap-1.5 tabular-nums">
                      <span className="truncate text-[var(--ink-primary)]">{isMl ? (RESERVOIR_NAMES_ML[r.name] ?? r.name) : r.name}</span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-[var(--border-hairline)]" aria-hidden="true">
                        <span
                          className="block h-full rounded-full bg-emerald-600 dark:bg-emerald-400"
                          style={{ width: `${Math.min(100, Math.max(0, r.storage_pct ?? 0))}%` }}
                        />
                      </span>
                      <span className="text-right font-semibold text-[var(--ink-primary)]">{`${r.storage_pct}%`}</span>
                    </li>
                  ))}
                </ul>
                <p className="m-0 mt-1 text-[10px] text-[var(--ink-muted)]">
                  {isMl
                    ? "ശതമാനം = ഫലപ്രദ സംഭരണം (SLDC പ്രതിദിന ബുള്ളറ്റിൻ). കക്കി പമ്പയോടൊപ്പം റിപ്പോർട്ട് ചെയ്യുന്നു."
                    : "Percent of effective storage per SLDC daily bulletin. Kakki is reported together with Pamba (Sabarigiri)."}
                </p>
              </details>
            )}
          </div>
        )}

        <KeralaPowerLiveStrip lang={lang} />
      </section>
      )}

      {showSavings && (
      /* 5. Everyday Kerala Statutory Fees (Land Registration & Vehicle Road Tax) */
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
          <Landmark className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>{isMl ? "ഭൂമി രജിസ്ട്രേഷൻ & വാഹന നികുതി നിരക്കുകൾ" : "Land Registration & Vehicle Road Tax"}</span>
        </h3>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 text-[12px]">
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="font-semibold text-[var(--ink-primary)]">
                {isMl ? "ഭൂമി രജിസ്ട്രേഷൻ" : "Land Registration"}
              </span>
              <a
                href="https://igr.kerala.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
              >
                <span>IGR</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="mt-1 font-bold tabular-nums text-[var(--ink-primary)]">8% + 2% = 10%</div>
            <div className="mt-0.5 text-[11.5px] text-[var(--ink-secondary)]">
              {isMl
                ? "സ്റ്റാമ്പ് ഡ്യൂട്ടി 8% + ഫീസ് 2% (വിൽപ്പന വിലയോ IGR ന്യായവിലയോ കൂടുതൽ)."
                : "8% Stamp Duty + 2% Reg Fee (on higher of sale price or IGR Fair Value)."}
            </div>
          </div>
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="font-semibold text-[var(--ink-primary)]">
                {isMl ? "വാഹന റോഡ് നികുതി" : "Vehicle Road Tax (15 yr)"}
              </span>
              <a
                href="https://mvd.kerala.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
              >
                <span>MVD</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="mt-1 font-bold tabular-nums text-[var(--ink-primary)]">7% – 21%</div>
            <div className="mt-0.5 text-[11.5px] text-[var(--ink-secondary)]">
              {isMl
                ? "സ്വകാര്യ കാറുകൾക്ക് വില അനുസരിച്ച് ഒറ്റത്തവണ നികുതി (ഇലക്ട്രിക് വാഹനങ്ങൾക്ക് ഇളവ്)."
                : "One-time 15-yr private car tax by ex-showroom bracket (EV concessional)."}
            </div>
          </div>
        </div>

        <p className="mt-2.5 mb-0 text-[11px] leading-snug text-[var(--ink-muted)]">
          {isMl
            ? "പൊതുവായ അറിവിലേക്കുള്ള ഔദ്യോഗിക വിവരങ്ങൾ മാത്രം — സാമ്പത്തിക ഉപദേശമല്ല. നിക്ഷേപത്തിനും വായ്പയ്ക്കും മുൻപ് ബന്ധപ്പെട്ട സ്ഥാപനത്തിന്റെ പുതിയ സർക്കുലർ പരിശോധിക്കുക."
            : "Reference public disclosures only — not financial advice. Verify live circulars directly via the source links above."}
        </p>
      </section>
      )}
    </div>
  );
}

/**
 * KSEB consumer escalation ladder under the KSERC (CGRF & Electricity Ombudsman) Regulations.
 * Only stable public pages; no personal contacts.
 */
const KSEB_ESCALATION_STEPS = [
  {
    labelEn: "Know Your Outage",
    labelMl: "വൈദ്യുതി മുടക്കം അറിയുക",
    noteEn: "planned maintenance & breakdown status for your area (KSEB).",
    noteMl: "നിങ്ങളുടെ പ്രദേശത്തെ ആസൂത്രിത അറ്റകുറ്റപ്പണി / തകരാർ വിവരം (KSEB).",
    url: "https://kseb.in/knowoutage",
  },
  {
    labelEn: "Know Your Section",
    labelMl: "സെക്ഷൻ ഓഫീസ് കണ്ടെത്തുക",
    noteEn: "find your Electrical Section office (Assistant Engineer). 24×7 complaints: 1912.",
    noteMl: "നിങ്ങളുടെ ഇലക്ട്രിക്കൽ സെക്ഷൻ ഓഫീസ് (അസിസ്റ്റന്റ് എൻജിനീയർ). 24×7 പരാതി: 1912.",
    url: "https://kseb.in/knowsection",
  },
  {
    labelEn: "CGRF (KSEB)",
    labelMl: "CGRF (KSEB)",
    noteEn: "Consumer Grievance Redressal Forum, if the section/division does not resolve it.",
    noteMl: "സെക്ഷൻ/ഡിവിഷൻ തലത്തിൽ പരിഹാരമില്ലെങ്കിൽ ഉപഭോക്തൃ പരാതി പരിഹാര ഫോറം.",
    url: "https://cgrf.kseb.in/",
  },
  {
    labelEn: "Electricity Ombudsman",
    labelMl: "ഇലക്ട്രിസിറ്റി ഓംബുഡ്സ്മാൻ",
    noteEn: "appeal against a CGRF order or delay.",
    noteMl: "CGRF ഉത്തരവിനെതിരെ / വൈകിയാൽ അപ്പീൽ.",
    url: "https://keralaeo.org/",
  },
  {
    labelEn: "KSERC",
    labelMl: "KSERC",
    noteEn: "Kerala State Electricity Regulatory Commission: tariff orders & supply-code regulations.",
    noteMl: "കേരള സംസ്ഥാന വൈദ്യുതി റെഗുലേറ്ററി കമ്മീഷൻ: താരിഫ് ഉത്തരവുകൾ & സപ്ലൈ കോഡ്.",
    url: "https://erckerala.org/",
  },
] as const;
