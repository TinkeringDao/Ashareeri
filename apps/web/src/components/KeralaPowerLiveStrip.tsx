import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { KeralaPowerLive, Language } from "../lib/types";

const REFRESH_MS = 5 * 60 * 1000;

/**
 * Kerala electricity demand right now (current 15-minute block) from the Ministry of Power's
 * Vidyut PRAVAH, compared with the same block yesterday, plus the power exchange price.
 * Renders nothing until the edge route returns a figure.
 */
export function KeralaPowerLiveStrip({ lang }: { lang: Language }) {
  const isMl = lang === "ml";
  const [live, setLive] = useState<KeralaPowerLive | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/kerala-power-live")
        .then((r) => (r.ok ? (r.json() as Promise<KeralaPowerLive>) : null))
        .then((data) => {
          if (!cancelled && data?.available) setLive(data);
        })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (!live?.available || live.demandMetMw == null) return null;

  const now = live.demandMetMw;
  const prev = live.demandMetSameBlockYesterdayMw ?? null;
  const deltaPct = prev ? Math.round((1000 * (now - prev)) / prev) / 10 : null;

  return (
    <div className="mt-3 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-2.5 text-[11px] tabular-nums">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
          {isMl ? "കേരളത്തിലെ വൈദ്യുതി ആവശ്യം ഇപ്പോൾ" : "Kerala power demand right now"}
        </span>
        <a
          href={live.sourceUrl || "https://vidyutpravah.in/state-data/kerala"}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
        >
          <span>Vidyut PRAVAH</span>
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="text-[18px] font-bold text-[var(--ink-primary)]">{now.toLocaleString("en-IN")} MW</span>
        {live.timeBlock && <span className="text-[var(--ink-muted)]">{live.timeBlock}</span>}
      </div>
      {prev != null && (
        <div className="mt-0.5 text-[var(--ink-secondary)]">
          {isMl
            ? `ഇന്നലെ ഇതേ സമയം ${prev.toLocaleString("en-IN")} MW`
            : `Same time yesterday: ${prev.toLocaleString("en-IN")} MW`}
          {deltaPct != null && (
            <span className="ml-1 font-semibold text-[var(--ink-primary)]">
              ({deltaPct > 0 ? "+" : ""}
              {deltaPct}%)
            </span>
          )}
        </div>
      )}
      {(live.exchangePriceRsPerUnit != null || live.exchangePurchaseMw != null) && (
        <div className="mt-0.5 text-[var(--ink-secondary)]">
          {isMl ? "പവർ എക്സ്ചേഞ്ച്" : "Power exchange"}:{" "}
          {live.exchangePriceRsPerUnit != null ? `₹${live.exchangePriceRsPerUnit}/unit` : "—"}
          {live.exchangePurchaseMw != null &&
            (isMl
              ? ` · കേരളം വാങ്ങുന്നത് ${live.exchangePurchaseMw.toLocaleString("en-IN")} MW`
              : ` · Kerala buying ${live.exchangePurchaseMw.toLocaleString("en-IN")} MW`)}
        </div>
      )}
    </div>
  );
}
