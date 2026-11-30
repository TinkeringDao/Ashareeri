import { Wallet, X } from "lucide-react";
import type { Language, SldcPowerGridSnapshot } from "../lib/types";
import { buildDrawerWhatsAppShare } from "../lib/whatsappShare";
import { CitizenFinancePanel } from "./CitizenFinancePanel";
import { WhatsAppShareBar } from "./WhatsAppShareBar";

interface CitizenFinanceDrawerProps {
  open: boolean;
  lang: Language;
  asOfDate?: string;
  powerGrid?: SldcPowerGridSnapshot;
  onClose: () => void;
}

export function CitizenFinanceDrawer({
  open,
  lang,
  asOfDate,
  powerGrid,
  onClose,
}: CitizenFinanceDrawerProps) {
  if (!open) return null;
  const isMl = lang === "ml";

  return (
    <aside
      aria-label={isMl ? "പൊതുജന ധനകാര്യവും പലിശ നിരക്കുകളും" : "Citizen Finance, Deposit Safety and Public Rates"}
      className="atlas-float animate-dock fixed bottom-[72px] lg:bottom-12 right-3 top-[102px] min-[900px]:top-[60px] z-40 min-[900px]:z-30 flex w-[440px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[10px]"
    >
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-primary)]">
              <Wallet className="h-3.5 w-3.5" />
              <span>{isMl ? "പരസ്യങ്ങളില്ല · ഔദ്യോഗിക നിരക്കുകൾ മാത്രം" : "Zero Ads · Official Public Rates & Safety Rules"}</span>
            </div>
            <h2 className="mt-0.5 mb-0 text-[16px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "പൊതുജന ധനകാര്യം & പലിശ നിരക്കുകൾ" : "Citizen Finance & Deposit Safety"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isMl ? "ധനകാര്യ പാനൽ അടയ്ക്കുക" : "Close Citizen Finance panel"}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <WhatsAppShareBar
          payload={buildDrawerWhatsAppShare("finance", lang)}
          lang={lang}
          compact
          labelEn="Share Official Rates on WhatsApp"
          labelMl="നിരക്കുകൾ വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"
          className="mt-2.5"
        />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        <CitizenFinancePanel lang={lang} asOfDate={asOfDate} powerGrid={powerGrid} />
      </div>
    </aside>
  );
}
