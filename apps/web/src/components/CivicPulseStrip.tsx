import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, FileText, Globe2, Scale, Shield, X } from "lucide-react";
import type { CivicSlabTab, CivicSlabsPayload, Language } from "../lib/types";

interface CivicPulseStripProps {
  lang: Language;
  data: CivicSlabsPayload | null;
  hidden?: boolean;
  onOpenTab: (tab: CivicSlabTab) => void;
}

export function CivicPulseStrip({ lang, data, hidden = false, onOpenTab }: CivicPulseStripProps) {
  const isMl = lang === "ml";
  const [dismissed, setDismissed] = useState(false);
  const [idx, setIdx] = useState(0);

  const orders = data?.statutory_orders ?? [];
  const total = orders.length;

  useEffect(() => {
    if (total <= 1 || dismissed || hidden) return;
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % total);
    }, 9000);
    return () => window.clearInterval(timer);
  }, [total, dismissed, hidden]);

  if (hidden || total === 0) return null;
  if (dismissed) {
    return (
      <button
        type="button"
        onClick={() => setDismissed(false)}
        className="atlas-float fixed bottom-[58px] left-3 min-[900px]:left-[388px] lg:left-[412px] z-20 inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
      >
        <FileText className="h-3 w-3" />
        <span>{isMl ? "ഉത്തരവുകൾ & കണക്കുകൾ" : "G.O.s & Civic Slabs"}</span>
      </button>
    );
  }
  const active = orders[idx % total];
  if (!active) return null;

  return (
    <div
      aria-label={isMl ? "ഔദ്യോഗിക സർക്കാർ ഉത്തരവുകളും പൊതു സൂചികകളും" : "Official Kerala statutory orders and civic slabs"}
      className="atlas-float animate-dock fixed bottom-[58px] left-3 min-[900px]:left-[388px] lg:left-[412px] z-20 flex max-w-[calc(100vw-24px)] min-[900px]:max-w-[calc(100vw-452px)] lg:max-w-[calc(100vw-476px)] items-center gap-2 rounded-[8px] px-2.5 py-1.5"
    >
      {/* Steppable Statutory G.O. / Niyamasabha Passed Bill Ticker */}
      <div className="hidden min-[900px]:flex min-w-0 flex-1 items-center gap-1.5">
        <span className="shrink-0 rounded-[4px] bg-[var(--accent-primary-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--accent-primary)]">
          {isMl ? "ഉത്തരവ് / ബിൽ" : "G.O. / Bill"}
        </span>
        <button
          type="button"
          onClick={() => onOpenTab("policies")}
          title={isMl ? active.layman_ml : active.layman_en}
          className="min-w-0 truncate border-0 bg-transparent p-0 text-left text-[12px] font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline cursor-pointer"
        >
          <span className="font-mono text-[11px] font-semibold text-[var(--ink-muted)]">{active.citation}</span>
          {" · "}
          <span>{isMl ? active.title_ml : active.title_en}</span>
        </button>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => setIdx((prev) => (prev - 1 + total) % total)}
            aria-label={isMl ? "മുൻ ഉത്തരവ്" : "Previous statutory order"}
            className="inline-flex h-5 w-5 items-center justify-center rounded border-0 bg-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIdx((prev) => (prev + 1) % total)}
            aria-label={isMl ? "അടുത്ത ഉത്തരവ്" : "Next statutory order"}
            className="inline-flex h-5 w-5 items-center justify-center rounded border-0 bg-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Quick-Open Layman Bar Slab Pills */}
      <div className="flex min-w-0 shrink-0 items-center gap-1 overflow-x-auto min-[900px]:border-l min-[900px]:border-[var(--border-hairline)] min-[900px]:pl-2">
        <button
          type="button"
          onClick={() => onOpenTab("policies")}
          className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
        >
          <FileText className="h-3 w-3 text-[var(--accent-primary)]" />
          <span>{isMl ? "ഉത്തരവുകൾ" : "G.O.s"}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenTab("migration")}
          className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
        >
          <Globe2 className="h-3 w-3 text-[#154c8a]" />
          <span>{isMl ? "പ്രവാസികൾ" : "Migration"}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenTab("police")}
          className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
        >
          <Shield className="h-3 w-3 text-[#15803d]" />
          <span>{isMl ? "പോലീസ്" : "Police"}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenTab("vigilance")}
          className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
        >
          <Scale className="h-3 w-3 text-[#b45309]" />
          <span>{isMl ? "വിജിലൻസ് & ഓഡിറ്റ്" : "Vigilance & Audit"}</span>
        </button>
        <a
          href={active.source_url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={isMl ? "ഔദ്യോഗിക ഉറവിടം തുറക്കുക" : "Open official primary source"}
          className="hidden xl:inline-flex h-5 w-5 items-center justify-center rounded text-[var(--accent-primary)] hover:bg-[var(--bg-hover)]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={isMl ? "ടിക്കർ മറയ്ക്കുക" : "Dismiss statutory ticker"}
          className="inline-flex h-5 w-5 items-center justify-center rounded border-0 bg-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
