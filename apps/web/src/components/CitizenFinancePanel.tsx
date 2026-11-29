import { ArrowUpRight, Landmark, Scale, ShieldCheck, Wallet } from "lucide-react";
import type { Language } from "../lib/types";

interface CitizenFinancePanelProps {
  lang: Language;
  asOfDate?: string;
}

interface SafeRateBar {
  id: string;
  nameEn: string;
  nameMl: string;
  rateLabel: string;
  pctWidth: number;
  backingEn: string;
  backingMl: string;
  color: string;
}

const PUBLIC_RATE_BARS: readonly SafeRateBar[] = [
  {
    id: "scss",
    nameEn: "Senior Citizen Savings (SCSS · Post Office)",
    nameMl: "മുതിർന്ന പൗരന്മാർക്കുള്ള നിക്ഷേപം (SCSS · പോസ്റ്റ് ഓഫീസ്)",
    rateLabel: "8.2% p.a.",
    pctWidth: 100,
    backingEn: "GoI Sovereign · Quarterly payout",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി · 3 മാസത്തിലൊരിക്കൽ പലിശ",
    color: "#0b5d63",
  },
  {
    id: "ssy",
    nameEn: "Girl Child Savings (Sukanya Samriddhi · SSY)",
    nameMl: "സുകന്യ സമൃദ്ധി യോജന (പെൺകുട്ടികൾക്കായി)",
    rateLabel: "8.2% p.a.",
    pctWidth: 100,
    backingEn: "GoI Sovereign · Tax-free",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി · നികുതി രഹിതം",
    color: "#0e7490",
  },
  {
    id: "nsc",
    nameEn: "National Savings Certificate (NSC · 5 yr)",
    nameMl: "നാഷണൽ സേവിംഗ്സ് സർട്ടിഫിക്കറ്റ് (5 വർഷം)",
    rateLabel: "7.7% p.a.",
    pctWidth: 94,
    backingEn: "GoI Sovereign",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി",
    color: "#154c8a",
  },
  {
    id: "tsb",
    nameEn: "Kerala State Treasury FD (TSB · 1–2 yr)",
    nameMl: "കേരള ട്രഷറി സ്ഥിരനിക്ഷേപം (TSB · 1–2 വർഷം)",
    rateLabel: "7.5% p.a.",
    pctWidth: 91,
    backingEn: "GoK Sovereign Backing",
    backingMl: "കേരള സർക്കാർ ഗ്യാരണ്ടി",
    color: "#1a6b3c",
  },
  {
    id: "td5",
    nameEn: "Post Office 5-Year Time Deposit (TD)",
    nameMl: "പോസ്റ്റ് ഓഫീസ് 5 വർഷ സ്ഥിരനിക്ഷേപം",
    rateLabel: "7.5% p.a.",
    pctWidth: 91,
    backingEn: "GoI Sovereign",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി",
    color: "#2f8588",
  },
  {
    id: "ppf",
    nameEn: "Public Provident Fund (PPF · 15 yr)",
    nameMl: "പബ്ലിക് പ്രൊവിഡന്റ് ഫണ്ട് (PPF · 15 വർഷം)",
    rateLabel: "7.1% p.a.",
    pctWidth: 86,
    backingEn: "GoI Sovereign · EEE Tax-free",
    backingMl: "കേന്ദ്ര സർക്കാർ ഗ്യാരണ്ടി · പൂർണ നികുതി ഇളവ്",
    color: "#5b2c7a",
  },
];

const OFFICIAL_FINANCE_LINKS = [
  {
    labelEn: "DICGC Insured Bank Check (₹5L Cover)",
    labelMl: "DICGC ബാങ്ക് ഇൻഷുറൻസ് പരിശോധന (₹5 ലക്ഷം)",
    url: "https://www.dicgc.org.in/",
  },
  {
    labelEn: "RBI Policy Rates & Circulars",
    labelMl: "RBI റിപ്പോ നിരക്കും സർക്കുലറുകളും",
    url: "https://www.rbi.org.in/",
  },
  {
    labelEn: "Kerala State Treasury (TSB)",
    labelMl: "കേരള സംസ്ഥാന ട്രഷറി (TSB)",
    url: "https://treasury.kerala.gov.in/",
  },
  {
    labelEn: "KSFE (Chitty, FD & Gold Loan)",
    labelMl: "KSFE (ചിട്ടി, നിക്ഷേപം & സ്വർണപ്പണയം)",
    url: "https://ksfe.com/",
  },
  {
    labelEn: "Kerala Bank (KSCB)",
    labelMl: "കേരള ബാങ്ക് (KSCB)",
    url: "https://keralabank.co.in/",
  },
  {
    labelEn: "IGR Kerala Land Fair Value",
    labelMl: "കേരള ഭൂമി ന്യായവില (IGR Fair Value)",
    url: "https://igr.kerala.gov.in/",
  },
  {
    labelEn: "KSERC Electricity Tariff Orders",
    labelMl: "KSEB വൈദ്യുതി നിരക്ക് ഉത്തരവുകൾ (KSERC)",
    url: "https://www.erckerala.org/",
  },
  {
    labelEn: "NORKA Roots (Pravasi Welfare)",
    labelMl: "നോർക്ക റൂട്ട്സ് (പ്രവാസി ക്ഷേമ പദ്ധതികൾ)",
    url: "https://norkaroots.org/",
  },
];

export function CitizenFinancePanel({ lang, asOfDate }: CitizenFinancePanelProps) {
  const isMl = lang === "ml";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-3 py-1.5 text-[11px] font-mono text-[var(--ink-muted)]">
        <span>
          {isMl ? "സ്രോതസ്സ്: RBI · GoI DEA · കേരള ട്രഷറി · KSFE · IGR" : "Sources: RBI · GoI DEA · Kerala Treasury · KSFE · IGR"}
        </span>
        <span>{asOfDate ? (isMl ? `പരിശോധിച്ചത്: ${asOfDate}` : `Verified: ${asOfDate}`) : "FY 2026–27"}</span>
      </div>
      {/* 1. Layman 3-Colour Deposit Safety Ladder */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
          <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>
            {isMl ? "എന്റെ നിക്ഷേപം സുരക്ഷിതമാണോ? (3-തല സുരക്ഷാ പരിശോധന)" : "Is My Savings Deposit Safe? (3-Tier Safety Ladder)"}
          </span>
        </h3>
        <p className="mt-1 mb-2.5 text-[12px] leading-snug text-[var(--ink-secondary)]">
          {isMl
            ? "പലിശ നിരക്ക് മാത്രം നോക്കി പണം നിക്ഷേപിക്കരുത്. നിക്ഷേപം തിരികെ ലഭിക്കാനുള്ള നിയമപരമായ സുരക്ഷ ഇങ്ങനെയാണ്:"
            : "Never pick a deposit on interest rate alone. Here is how Indian law actually protects your money:"}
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
                : "India Post Small Savings (PPF, SCSS, SSY, TD) and Kerala State Treasury (TSB). Backed directly by Government — no ₹5L cap."}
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
                : "Covers Scheduled Commercial Banks (SBI, Federal, HDFC, etc.), Kerala Bank, and RBI-licensed Urban Co-op Banks (principal + interest up to ₹5L)."}
            </p>
          </div>

          <div className="rounded-[6px] border border-red-500/40 bg-red-500/10 p-2.5">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#dc2626]" aria-hidden="true" />
              <span>{isMl ? "RBI DICGC ഇൻഷുറൻസ് ഇല്ലാത്തവ" : "Not Covered by RBI DICGC Insurance"}</span>
            </div>
            <p className="mt-0.5 mb-0 text-[12px] text-[var(--ink-secondary)]">
              {isMl
                ? "പ്രാഥമിക കാർഷിക സഹകരണ സംഘങ്ങൾ (PACS), പ്രാദേശിക ക്രെഡിറ്റ് സൊസൈറ്റികൾ, രജിസ്റ്റർ ചെയ്യാത്ത നിക്ഷേപങ്ങൾ. നിക്ഷേപിക്കും മുൻപ് DICGC പട്ടിക പരിശോധിക്കുക."
                : "Primary Agricultural Credit Societies (PACS) and local credit societies are regulated under state cooperative law and are outside RBI DICGC ₹5L cover."}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Safe Public Interest Rate Comparison Bars */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
            <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>{isMl ? "സുരക്ഷിത സർക്കാർ നിക്ഷേപ പലിശ നിരക്കുകൾ" : "Safe Government Savings Rates (Reference)"}</span>
          </h3>
          <span className="text-[11px] text-[var(--ink-muted)]">GoI / GoK</span>
        </div>
        <div className="mt-2.5 space-y-2.5">
          {PUBLIC_RATE_BARS.map((item) => (
            <div key={item.id} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="font-medium text-[var(--ink-primary)]">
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
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {isMl ? item.backingMl : item.backingEn}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Fair Gold Loan / Home Loan & Borrower Rights */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
          <Scale className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>{isMl ? "സ്വർണപ്പണയവും വായ്പയും — നിങ്ങളുടെ അവകാശങ്ങൾ" : "Gold & Home Loans — Your Legal Rights Before Signing"}</span>
        </h3>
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
              {isMl ? "സ്വർണപ്പണയവും KSFE / പൊതുമേഖലാ ബാങ്കുകളും:" : "Compare KSFE & Public Banks vs. NBFCs:"}
            </strong>{" "}
            {isMl
              ? "സ്വകാര്യ പണമിടപാട് സ്ഥാപനങ്ങളെ അപേക്ഷിച്ച് KSFE (ജനമിത്രം/ഓവർഡ്രാഫ്റ്റ്), പൊതുമേഖലാ ബാങ്കുകൾ എന്നിവിടങ്ങളിൽ പലിശ കുറവാണ്. RBI ചട്ടപ്രകാരം സ്വർണവിലയുടെ പരമാവധി 75% വരെയാണ് വായ്പ."
              : "KSFE & public-sector banks generally charge lower rates than private NBFCs. Under RBI rules, gold loans are capped at 75% of gold value (LTV)."}
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">
              {isMl ? "അന്യായ ഫീസ് / പരാതി (RBI ഓംബുഡ്സ്മാൻ 14448):" : "Unfair Fee or Auction Dispute? Call RBI 14448:"}
            </strong>{" "}
            {isMl
              ? "ബാങ്ക്/NBFC 30 ദിവസത്തിനുള്ളിൽ പരാതി പരിഹരിച്ചില്ലെങ്കിൽ cms.rbi.org.in വഴി സൗജന്യമായി RBI ഓംബുഡ്സ്മാന് പരാതി നൽകാം."
              : "If a bank or NBFC does not resolve your written complaint within 30 days, file free at cms.rbi.org.in."}
          </li>
        </ul>
      </section>

      {/* 4. Everyday Kerala Statutory Fees & Tariffs */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
          <Landmark className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>{isMl ? "കേരളത്തിലെ സാധാരണ സർക്കാർ ഫീസുകളും നികുതികളും" : "Everyday Kerala Statutory Fees & Levies"}</span>
        </h3>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 text-[12px]">
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5">
            <div className="font-semibold text-[var(--ink-primary)]">
              {isMl ? "ഭൂമി രജിസ്ട്രേഷൻ (IGR)" : "Land & Property Registration"}
            </div>
            <div className="mt-0.5 text-[var(--ink-secondary)]">
              {isMl
                ? "സ്റ്റാമ്പ് ഡ്യൂട്ടി 8% + രജിസ്ട്രേഷൻ ഫീസ് 2% (വിൽപ്പന വിലയോ ന്യായവിലയോ ഏതാണോ കൂടുതൽ അതിൽ)."
                : "8% Stamp Duty + 2% Registration Fee (on higher of sale price or IGR Fair Value)."}
            </div>
          </div>
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5">
            <div className="font-semibold text-[var(--ink-primary)]">
              {isMl ? "വാഹന റോഡ് നികുതി (MVD)" : "Kerala Vehicle Road Tax (15 yr)"}
            </div>
            <div className="mt-0.5 text-[var(--ink-secondary)]">
              {isMl
                ? "സ്വകാര്യ കാറുകൾക്ക് എക്സ്-ഷോറൂം വില അനുസരിച്ച് 7% മുതൽ 21% വരെ ഒറ്റത്തവണ നികുതി."
                : "One-time 15-year tax for private cars ranges from 7% to 21% by ex-showroom bracket (EV concessional)."}
            </div>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {OFFICIAL_FINANCE_LINKS.map((lnk) => (
            <a
              key={lnk.url}
              href={lnk.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/40 px-2.5 py-2 text-[12px] font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
            >
              <span className="truncate">{isMl ? lnk.labelMl : lnk.labelEn}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            </a>
          ))}
        </div>

        <p className="mt-2.5 mb-0 text-[11px] leading-snug text-[var(--ink-muted)]">
          {isMl
            ? "പൊതുവായ അറിവിലേക്കുള്ള ഔദ്യോഗിക വിവരങ്ങൾ മാത്രം — സാമ്പത്തിക ഉപദേശമല്ല. നിക്ഷേപത്തിനും വായ്പയ്ക്കും മുൻപ് ബന്ധപ്പെട്ട സ്ഥാപനത്തിന്റെ പുതിയ സർക്കുലർ പരിശോധിക്കുക."
            : "Reference public disclosures only — not financial advice. Always verify current rates and circular dates at the issuing public institution."}
        </p>
      </section>
    </div>
  );
}
