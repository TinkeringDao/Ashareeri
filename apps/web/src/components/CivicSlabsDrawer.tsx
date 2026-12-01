import { ArrowUpRight, FileText, Globe2, Scale, Shield, X } from "lucide-react";
import { formatLastRefreshed } from "../lib/keralaCalendar";
import type { CivicBarMetric, CivicSlabTab, CivicSlabsPayload, Language } from "../lib/types";

interface CivicSlabsDrawerProps {
  open: boolean;
  tab: CivicSlabTab;
  lang: Language;
  data: CivicSlabsPayload | null;
  onChangeTab: (tab: CivicSlabTab) => void;
  onClose: () => void;
}

function cleanXmlText(raw: string): string {
  return raw.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "").replace(/\s{2,}/g, " ").trim();
}

function LaymanBarCard({ bar, isMl }: { bar: CivicBarMetric; isMl: boolean }) {
  const clampedPct = Math.min(100, Math.max(4, bar.pct));
  return (
    <div className="overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <div className="min-w-0 break-words text-[12px] font-semibold text-[var(--ink-primary)]">
          {isMl ? bar.label_ml : bar.label_en}
        </div>
        <div className="min-w-0 break-words tabular-nums text-[12px] font-bold text-[var(--ink-primary)]">
          {isMl && bar.value_text_ml ? bar.value_text_ml : bar.value_text}
        </div>
      </div>
      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${clampedPct}%`, backgroundColor: bar.color }}
        />
      </div>
      <div className="mt-1.5 break-words text-[12px] text-[var(--ink-secondary)]">
        {isMl ? bar.benchmark_ml : bar.benchmark_en}
      </div>
    </div>
  );
}

export function CivicSlabTabPanel({
  data,
  lang,
  tab,
}: {
  data: CivicSlabsPayload | null;
  lang: Language;
  tab: CivicSlabTab;
}) {
  const isMl = lang === "ml";
  if (!data) {
    return (
      <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-[12px] text-[var(--ink-muted)]">
        {isMl ? "ഔദ്യോഗിക രേഖകൾ ലോഡ് ചെയ്യുന്നു…" : "Loading official Kerala disclosures…"}
      </div>
    );
  }
  const syncedLabel = formatLastRefreshed(data.updated_at, lang);

  return (
    <div className="space-y-3">
      {tab === "policies" && (
        <>
          <p className="m-0 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
            {isMl
              ? "നിയമസഭ പാസാക്കിയ ബില്ലുകളും പൊതുജനങ്ങളെ നേരിട്ട് ബാധിക്കുന്ന സർക്കാർ ഉത്തരവുകളും (G.O.s) ഔദ്യോഗിക ലിങ്കുകളോടെ."
              : "High-impact Kerala Legislative Assembly Passed Bills and Government Orders (G.O.s) affecting everyday citizens, linked directly to official portals."}
          </p>
          <div className="space-y-2.5">
            {data.statutory_orders.map((ord) => (
              <article
                key={ord.id}
                className="overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                  <span className="max-w-full break-words rounded bg-[var(--accent-primary-soft)] px-1.5 py-0.5 font-mono font-semibold text-[var(--accent-primary)]">
                    {cleanXmlText(ord.citation)}
                  </span>
                  <span className="tabular-nums text-[var(--ink-muted)]">
                    {ord.date} · {ord.dept}
                  </span>
                </div>
                <h3 className="mt-1.5 mb-1 break-words text-[13px] font-semibold text-[var(--ink-primary)]">
                  {cleanXmlText(isMl ? ord.title_ml : ord.title_en)}
                </h3>
                <p className="m-0 break-words text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {cleanXmlText(isMl ? ord.layman_ml : ord.layman_en)}
                </p>
                <div className="mt-2">
                  <a
                    href={ord.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                  >
                    <span>{isMl ? "ഔദ്യോഗിക രേഖ പരിശോധിക്കുക" : "Verify Primary Source"}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {tab === "migration" && (
        <>
          <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
              <span className="font-semibold text-[var(--accent-primary)]">
                {isMl && data.migration_kms.authority_ml ? data.migration_kms.authority_ml : data.migration_kms.authority}
              </span>
              <span className="font-mono text-[var(--ink-muted)]">
                {isMl ? `രേഖ: KMS 2023 · ${syncedLabel}` : `Edition: KMS 2023 · Synced ${syncedLabel}`}
              </span>
            </div>
            <p className="mt-1 mb-0 text-[12px] leading-relaxed text-[var(--ink-primary)]">
              {isMl ? data.migration_kms.summary_ml : data.migration_kms.summary_en}
            </p>
          </div>
          <div className="space-y-2.5">
            {data.migration_kms.bars.map((bar) => (
              <LaymanBarCard key={bar.label_en} bar={bar} isMl={isMl} />
            ))}
          </div>
          <a
            href={data.migration_kms.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>{isMl ? "NORKA Roots ഔദ്യോഗിക പോർട്ടൽ" : "NORKA Roots Official Portal"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </>
      )}

      {tab === "police" && (
        <>
          <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[var(--accent-primary)]">
                {isMl && data.police_safety_scrb.authority_ml
                  ? data.police_safety_scrb.authority_ml
                  : data.police_safety_scrb.authority}
              </span>
              <span className="font-mono text-[var(--ink-muted)]">
                {isMl ? `പുതുക്കിയത്: ${syncedLabel}` : `Synced: ${syncedLabel}`}
              </span>
            </div>
            <p className="mt-1 mb-1.5 text-[12px] leading-relaxed text-[var(--ink-primary)]">
              {isMl ? data.police_safety_scrb.explainer_ml : data.police_safety_scrb.explainer_en}
            </p>
            <div className="text-[11px] font-semibold text-[var(--ink-secondary)]">
              {isMl && data.police_safety_scrb.helplines_ml
                ? data.police_safety_scrb.helplines_ml
                : data.police_safety_scrb.helplines}
            </div>
          </div>
          <div className="space-y-2.5">
            {data.police_safety_scrb.bars.map((bar) => (
              <LaymanBarCard key={bar.label_en} bar={bar} isMl={isMl} />
            ))}
          </div>
          <a
            href={data.police_safety_scrb.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>{isMl ? "കേരള പോലീസ് SCRB സ്ഥിതിവിവരക്കണക്ക്" : "Verify on Kerala Police SCRB"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </>
      )}

      {tab === "vigilance" && (
        <>
          <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[var(--accent-primary)]">
                {isMl && data.vigilance_audit_cag.authority_ml
                  ? data.vigilance_audit_cag.authority_ml
                  : data.vigilance_audit_cag.authority}
              </span>
              <span className="font-mono text-[var(--ink-muted)]">
                {data.vigilance_audit_cag.vacb_live
                  ? isMl
                    ? `VACB ലൈവ് · ${syncedLabel}`
                    : `VACB Live · ${syncedLabel}`
                  : isMl
                    ? `പുതുക്കിയത്: ${syncedLabel}`
                    : `Synced: ${syncedLabel}`}
              </span>
            </div>
            <p className="mt-1 mb-1.5 text-[12px] leading-relaxed text-[var(--ink-primary)]">
              {isMl ? data.vigilance_audit_cag.summary_ml : data.vigilance_audit_cag.summary_en}
            </p>
            <div className="text-[11px] font-semibold text-[var(--ink-secondary)]">
              {isMl && data.vigilance_audit_cag.helpline_ml
                ? data.vigilance_audit_cag.helpline_ml
                : data.vigilance_audit_cag.helpline}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="m-0 text-[12px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "വിജിലൻസ് (VACB) എൻഫോഴ്സ്മെന്റ് കണക്കുകൾ" : "Vigilance (VACB) Enforcement Metrics"}
            </h3>
            {data.vigilance_audit_cag.vacb_bars.map((bar) => (
              <LaymanBarCard key={bar.label_en} bar={bar} isMl={isMl} />
            ))}
          </div>

          <div className="space-y-2 pt-1">
            <h3 className="m-0 text-[12px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "സി.എ.ജി (CAG) പൊതു ഓഡിറ്റ് കണ്ടെത്തലുകൾ" : "Constitutional CAG Kerala Public Audit Bars"}
            </h3>
            {data.vigilance_audit_cag.cag_bars.map((bar) => (
              <LaymanBarCard key={bar.label_en} bar={bar} isMl={isMl} />
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-1 text-[12px]">
            <a
              href={data.vigilance_audit_cag.vacb_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
            >
              <span>VACB Kerala</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href={data.vigilance_audit_cag.cag_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
            >
              <span>CAG Kerala Reports</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </>
      )}
    </div>
  );
}

export function CivicSlabsDrawer({
  open,
  tab,
  lang,
  data,
  onChangeTab,
  onClose,
}: CivicSlabsDrawerProps) {
  if (!open || !data) return null;
  const isMl = lang === "ml";
  const syncedLabel = formatLastRefreshed(data.updated_at, lang);

  const tabs: Array<{ id: CivicSlabTab; labelEn: string; labelMl: string; icon: typeof FileText }> = [
    { id: "policies", labelEn: "Policies & G.O.s", labelMl: "ഉത്തരവുകൾ", icon: FileText },
    { id: "migration", labelEn: "Migration", labelMl: "പ്രവാസികൾ", icon: Globe2 },
    { id: "police", labelEn: "Police & Safety", labelMl: "പോലീസ്", icon: Shield },
    { id: "vigilance", labelEn: "Vigilance & Audit", labelMl: "വിജിലൻസ് & ഓഡിറ്റ്", icon: Scale },
  ];

  return (
    <aside
      aria-label={isMl ? "ഔദ്യോഗിക നയങ്ങളും പൊതു സൂചികകളും" : "Statutory policies and public accountability slabs"}
      className="atlas-float animate-dock fixed bottom-[72px] lg:bottom-12 right-3 lg:right-[82px] top-[102px] min-[900px]:top-[60px] z-40 min-[900px]:z-30 flex w-[440px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[10px]"
    >
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
              {isMl ? "ഔദ്യോഗിക പ്രാഥമിക രേഖകൾ മാത്രം" : "Primary Statutory Disclosures Only · Zero Partisan Spin"}
            </div>
            <h2 className="mt-0.5 mb-0 text-[16px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "കേരള പൊതുനയ & കണക്ക് പട്ടികകൾ" : "Kerala Policy, Safety & Audit Slabs"}
            </h2>
            <div className="mt-0.5 text-[11px] font-mono text-[var(--ink-muted)]">
              {isMl ? `പുതുക്കിയത്: ${syncedLabel}` : `Auto-synced: ${syncedLabel}`}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isMl ? "അടയ്ക്കുക" : "Close civic slabs drawer"}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-1 sm:grid-cols-4">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                aria-pressed={active}
                className={`inline-flex items-center justify-center gap-1 rounded-[6px] border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{isMl ? item.labelMl : item.labelEn}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <CivicSlabTabPanel data={data} lang={lang} tab={tab} />
      </div>
    </aside>
  );
}
