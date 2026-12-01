import { useEffect, useState } from "react";
import { IndianRupee, ShieldCheck, Store, Wallet, X, Zap } from "lucide-react";
import type { Language, SldcPowerGridSnapshot, StateSummary } from "../lib/types";
import { buildDrawerWhatsAppShare } from "../lib/whatsappShare";
import { CitizenFinancePanel } from "./CitizenFinancePanel";
import { DailyPricesSection, StateBudgetSection } from "./MoneyBudgetSections";
import { WhatsAppShareBar } from "./WhatsAppShareBar";

export type MoneyTabId = "prices" | "power" | "savings" | "budget";

interface CitizenFinanceDrawerProps {
  open: boolean;
  lang: Language;
  asOfDate?: string;
  powerGrid?: SldcPowerGridSnapshot;
  summary?: StateSummary | null;
  initialTab?: MoneyTabId;
  onClose: () => void;
}

export function CitizenFinanceDrawer({
  open,
  lang,
  asOfDate,
  powerGrid,
  summary = null,
  initialTab = "prices",
  onClose,
}: CitizenFinanceDrawerProps) {
  const [tab, setTab] = useState<MoneyTabId>(initialTab);

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;
  const isMl = lang === "ml";

  const tabs: Array<{ id: MoneyTabId; labelEn: string; labelMl: string; icon: typeof Store }> = [
    { id: "prices", labelEn: "Prices", labelMl: "വിലകൾ", icon: Store },
    { id: "power", labelEn: "KSEB Power", labelMl: "വൈദ്യുതി", icon: Zap },
    { id: "savings", labelEn: "Savings", labelMl: "നിക്ഷേപം", icon: ShieldCheck },
    { id: "budget", labelEn: "Budget", labelMl: "ബജറ്റ്", icon: IndianRupee },
  ];

  return (
    <aside
      aria-label={isMl ? "പണവും ബില്ലും — വിലകൾ, വൈദ്യുതി, നിക്ഷേപം, ബജറ്റ്" : "Money & Bills — Prices, KSEB Power, Savings and State Budget"}
      lang={lang}
      className="atlas-float animate-sheet-left lg:animate-sheet-right fixed bottom-2.5 lg:bottom-12 left-[64px] right-2 lg:left-auto lg:right-[82px] top-[56px] min-[900px]:top-[60px] z-40 min-[900px]:z-30 flex lg:w-[440px] flex-col overflow-hidden rounded-[12px]"
    >
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-primary)]">
              <Wallet className="h-3.5 w-3.5" />
              <span>{isMl ? "പരസ്യങ്ങളില്ല · ഔദ്യോഗിക നിരക്കുകൾ മാത്രം" : "Zero Ads · Everyday Prices, Bills & Public Money"}</span>
            </div>
            <h2 className="mt-0.5 mb-0 text-[16px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "പണവും ബില്ലും" : "Money & Bills"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isMl ? "പണവും ബില്ലും പാനൽ അടയ്ക്കുക" : "Close Money & Bills panel"}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <WhatsAppShareBar
          payload={buildDrawerWhatsAppShare(tab === "budget" ? "almanac" : "finance", lang)}
          lang={lang}
          compact
          labelEn={tab === "budget" ? "Share Kerala Budget on WhatsApp" : "Share Official Rates on WhatsApp"}
          labelMl={tab === "budget" ? "കേരള ബജറ്റ് വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ" : "നിരക്കുകൾ വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"}
          className="mt-2.5"
        />
      </header>

      <div
        role="tablist"
        aria-label={isMl ? "പണവും ബില്ലും വിഭാഗങ്ങൾ" : "Money & Bills sections"}
        className="grid grid-cols-4 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/60"
      >
        {tabs.map(({ id, labelEn, labelMl, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`flex min-w-0 flex-col items-center gap-0.5 border-0 border-b-2 px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)]"
                  : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-full truncate">{isMl ? labelMl : labelEn}</span>
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {tab === "prices" && <DailyPricesSection lang={lang} summary={summary} />}
        {tab === "power" && <CitizenFinancePanel lang={lang} asOfDate={asOfDate} powerGrid={powerGrid} section="power" />}
        {tab === "savings" && <CitizenFinancePanel lang={lang} asOfDate={asOfDate} powerGrid={powerGrid} section="savings" />}
        {tab === "budget" && <StateBudgetSection lang={lang} summary={summary} />}
      </div>
    </aside>
  );
}
