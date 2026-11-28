import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bug,
  Droplets,
  Factory,
  Gauge,
  Github,
  History,
  IndianRupee,
  Landmark,
  Leaf,
  Megaphone,
  Scale,
  Store,
  UserCheck,
  X,
} from "lucide-react";
import { formatCount } from "../lib/formatters";
import { formatLastRefreshed, toKollavarsham } from "../lib/keralaCalendar";
import type { CivicChangeEntry, Language, SearchHit, StateSummary } from "../lib/types";

interface CivicAlmanacProps {
  open: boolean;
  lang: Language;
  summary: StateSummary | null;
  changelog: CivicChangeEntry[];
  festivals: SearchHit[];
  dams: SearchHit[];
  cursor: { lat: number; lon: number; zoom: number };
  issueTelemetry?: string;
  onClose: () => void;
  onJumpTo: (hit: SearchHit) => void;
}

type TabId = "budget" | "changes" | "mullaperiyar" | "markets" | "stats" | "report";

const REPO_URL = "https://github.com/TinkeringDao/Ashareeri";

export function CivicAlmanac({
  open,
  lang,
  summary,
  changelog,
  festivals,
  dams,
  cursor,
  issueTelemetry = "",
  onClose,
  onJumpTo,
}: CivicAlmanacProps) {
  const [tab, setTab] = useState<TabId>("budget");
  const [copiedTel, setCopiedTel] = useState(false);
  if (!open) return null;

  const isMl = lang === "ml";
  const kDate = toKollavarsham(new Date());
  const ind = summary?.civic_indicators;
  const budget = ind?.taxpayer_budget;
  const econ = ind?.public_economy;
  const akshaya = ind?.akshaya_rti;
  const mullaperiyarHit = dams.find((d) => d.id === "mullaperiyar-watch");
  const coordContext = encodeURIComponent(
    `Map position: ${cursor.lat.toFixed(4)}°N, ${cursor.lon.toFixed(4)}°E (z${cursor.zoom.toFixed(1)})`,
  );

  const tabs: Array<{ id: TabId; labelEn: string; labelMl: string; icon: typeof IndianRupee }> = [
    { id: "budget", labelEn: "Budget", labelMl: "ബജറ്റ്", icon: IndianRupee },
    { id: "changes", labelEn: "Changes", labelMl: "മാറ്റങ്ങൾ", icon: History },
    { id: "mullaperiyar", labelEn: "Dams", labelMl: "അണക്കെട്ട്", icon: Droplets },
    { id: "markets", labelEn: "Prices", labelMl: "വിലകൾ", icon: Store },
    { id: "stats", labelEn: "Civic", labelMl: "സൂചികകൾ", icon: Scale },
    { id: "report", labelEn: "RTI", labelMl: "പരാതി", icon: Megaphone },
  ];

  const totalBudgetCr = budget?.total_net_expenditure_cr ?? 227567;

  return (
    <aside
      lang={lang}
      className="atlas-sheet animate-sheet-right fixed right-3 top-[60px] bottom-12 z-30 flex w-[432px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[10px]"
    >
      {/* Header + Malayalam Kollavarsham Date */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3">
        <div>
          <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
            {isMl ? "കേരള നികുതിദായക ബജറ്റ് & പൊതുവിവര പഞ്ചാംഗം" : "Kerala Taxpayer Ledger & Civic Almanac"}
          </div>
          <div className="mt-0.5 text-[15.5px] font-bold text-[var(--ink-primary)]">
            {isMl
              ? `കൊല്ലവർഷം ${kDate.year} · ${kDate.monthMl} ${kDate.day}`
              : `Kollavarsham ${kDate.year} · ${kDate.monthEn} ${kDate.day}`}
          </div>
          <div className="tabular-nums text-[11px] text-[var(--ink-muted)]">
            {isMl ? "അവസാനം പുതുക്കിയത്: " : "Auto-synced: "}
            {formatLastRefreshed(summary?.retrieved_at)}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close almanac"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 6-Tab Hairline Navigation */}
      <div className="grid grid-cols-6 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/60">
        {tabs.map(({ id, labelEn, labelMl, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-col items-center gap-0.5 border-0 border-b-2 py-2 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)]"
                  : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{isMl ? labelMl : labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)] text-[12.5px]">
        {/* TAB 1: DEFINITIVE TAXPAYER MONEY DASHBOARD ("WHERE EVERY ₹100 GOES") */}
        {tab === "budget" && budget && (
          <>
            <section className="px-4 py-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[12.5px] font-bold text-[var(--ink-primary)]">
                    {isMl ? "നികുതിദായകരുടെ ഓരോ ₹100 എവിടെ പോകുന്നു?" : "Where Every ₹100 of Kerala Taxpayer Money Goes"}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)]">{budget.fiscal_year}</div>
                </div>
                <a
                  href={budget.prs_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                >
                  PRS / Budget ↗
                </a>
              </div>

              {/* Unboxed Headline Totals */}
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2">
                <div className="pr-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Net Spending</div>
                  <div className="tabular-nums text-[14px] font-bold text-[var(--ink-primary)]">
                    ₹{formatCount(budget.total_net_expenditure_cr)} Cr
                  </div>
                </div>
                <div className="px-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Committed*</div>
                  <div className="tabular-nums text-[14px] font-bold text-[var(--accent-earth)]">
                    {budget.committed_share_revenue_pct}% of Rev
                  </div>
                </div>
                <div className="pl-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Capital Outlay</div>
                  <div className="tabular-nums text-[14px] font-bold text-[var(--accent-primary)]">
                    ₹{formatCount(budget.capital_outlay_cr)} Cr
                  </div>
                </div>
              </div>

              {/* Proportional Visual Stacked Rupee Bar */}
              <div className="space-y-1">
                <div className="flex h-3.5 w-full overflow-hidden rounded-[4px] bg-[var(--border-hairline)]">
                  {budget.slices.map((s) => {
                    const pct = (100 * s.amount_cr) / totalBudgetCr;
                    return (
                      <div
                        key={s.id}
                        title={`${s.label}: ₹${formatCount(s.amount_cr)} Cr (${pct.toFixed(1)}%)`}
                        style={{ width: `${pct}%`, backgroundColor: s.color }}
                      />
                    );
                  })}
                </div>
                <div className="text-[10.5px] text-[var(--ink-muted)]">
                  *Committed expenditure (Salaries + Pensions + Debt Interest = ₹{formatCount(budget.committed_expenditure_cr)} Cr) absorbs ~{budget.committed_share_revenue_pct}% of estimated state revenue receipts.
                </div>
              </div>

              {/* Hairline Row-by-Row Breakdown */}
              <div className="divide-y divide-[var(--border-hairline)]">
                {budget.slices.map((s) => {
                  const rupeesPer100 = (100 * s.amount_cr) / totalBudgetCr;
                  return (
                    <div key={s.id} className="py-2 space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]"
                            style={{ backgroundColor: s.color }}
                          />
                          <span>{isMl ? s.label_ml : s.label}</span>
                        </span>
                        <span className="tabular-nums shrink-0 text-[12px] font-bold text-[var(--ink-primary)]">
                          ₹{rupeesPer100.toFixed(1)} <span className="text-[10.5px] font-normal text-[var(--ink-muted)]">/ ₹100</span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
                        <span className="truncate">{s.note}</span>
                        <span className="tabular-nums shrink-0 font-medium">₹{formatCount(s.amount_cr)} Cr</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Public Sector Factories (PSUs), Waste Management & Employment Ledger */}
            {econ && (
              <section className="px-4 py-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                    <Factory className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    {isMl ? "പൊതുമേഖല ഫാക്ടറികൾ (PSUs), മാലിന്യം & തൊഴിൽ" : "State PSUs, Waste Management & Unemployment"}
                  </span>
                  <a
                    href={econ.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                  >
                    SPB ER2024 ↗
                  </a>
                </div>

                {/* State PSU Profit/Loss Reality */}
                <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2">
                  <div className="pr-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">State PSU Sales</div>
                    <div className="tabular-nums text-[13px] font-bold">₹{formatCount(Math.round(econ.state_psu_turnover_cr))} Cr</div>
                  </div>
                  <div className="px-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Combined Net Loss</div>
                    <div className="tabular-nums text-[13px] font-bold text-[var(--accent-earth)]">-₹{formatCount(Math.round(econ.state_psu_net_loss_cr))} Cr</div>
                  </div>
                  <div className="pl-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Profitable PSUs</div>
                    <div className="tabular-nums text-[13px] font-bold">{econ.state_psu_profitable_count} units</div>
                  </div>
                </div>

                <div className="space-y-2 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
                  <div>
                    <strong className="text-[var(--ink-primary)]">Waste Management (Suchitwa / HKS): </strong>
                    {econ.waste_summary}{" "}
                    <a href={econ.waste_portal_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                      Suchitwa ↗
                    </a>
                  </div>
                  <div>
                    <strong className="text-[var(--ink-primary)]">Unemployment & Job Seekers: </strong>
                    {econ.unemployment_summary} {econ.unemployment_youth_note}{" "}
                    <a href={econ.kkem_portal_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                      KKEM DWMS ↗
                    </a>
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    Central PSUs in Kerala gross block: ₹{formatCount(Math.round(econ.central_psu_gross_block_cr))} Cr · KSIDC parks: {econ.ksidc_units} units ({formatCount(econ.ksidc_employment)} jobs).
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {/* TAB 2: AUTOMATED CHANGE-LOG & VERIFIED OFFICEHOLDER ROSTER */}
        {tab === "changes" && (
          <>
            <section className="px-4 py-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "സ്വയം പുതുക്കിയ ഔദ്യോഗിക മാറ്റങ്ങൾ" : "Automated Public Feed Change-Log (6h Cron)"}
                </span>
                <a
                  href={`${REPO_URL}/issues/new?template=officer-change.yml`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                >
                  {isMl ? "മാറ്റം രേഖപ്പെടുത്തുക ↗" : "Report Transfer ↗"}
                </a>
              </div>
              <p className="m-0 text-[11.5px] text-[var(--ink-secondary)]">
                {isMl
                  ? "കേരള സർക്കാർ പോർട്ടലുകളിലെ മാറ്റങ്ങളും ഉദ്യോഗസ്ഥ സ്ഥലം മാറ്റങ്ങളും ഓരോ 6 മണിക്കൂറിലും സ്വയം പരിശോധിച്ചു രേഖപ്പെടുത്തുന്നു."
                  : "Synced automatically every 6 hours via GitHub Actions with zero manual babysitting. Every officer transfer or dataset change is logged with its primary source URL."}
              </p>
              <div className="divide-y divide-[var(--border-hairline)]">
                {changelog.map((c, idx) => (
                  <div key={`${c.timestamp}-${idx}`} className="py-2 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--accent-primary)]">
                        {c.category}
                      </span>
                      <span className="tabular-nums text-[10.5px] text-[var(--ink-muted)]">{c.date}</span>
                    </div>
                    <div className="font-semibold text-[var(--ink-primary)]">{c.entity}</div>
                    <div className="text-[11.5px] text-[var(--ink-secondary)]">{c.summary}</div>
                    <a
                      href={c.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                    >
                      <span>Verify source</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            </section>

            {/* Verified 6 Municipal Corporation Mayors & Official GAD Directories */}
            {ind?.public_servants && (
              <section className="px-4 py-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                  <UserCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  {isMl ? "6 കോർപ്പറേഷൻ മേയർമാർ (2026)" : "Verified Kerala Corporation Mayors (2026)"}
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {ind.public_servants.corporations.map((c) => (
                    <a
                      key={c.name}
                      href={c.portal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between py-1.5 no-underline hover:bg-[var(--bg-hover)]"
                    >
                      <div>
                        <span className="font-semibold text-[var(--ink-primary)]">{c.name}</span>
                        <span className="ml-2 text-[11.5px] text-[var(--ink-secondary)]">{c.mayor}</span>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    </a>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3 pt-1 text-[11.5px]">
                  <a href={ind.public_servants.gad_transfers_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    GAD IAS Transfers ↗
                  </a>
                  <a href={ind.public_servants.sec_members_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    SEC Ward Members ↗
                  </a>
                  <a href={ind.public_servants.lsg_ombudsman_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    LSG Ombudsman ↗
                  </a>
                </div>
              </section>
            )}
          </>
        )}

        {/* TAB 3: MULLAPERIYAR FOCUS & 38 LIVE DAMS */}
        {tab === "mullaperiyar" && (
          <>
            <section className="px-4 py-3.5">
              <div className="border-l-2 border-[var(--accent-earth-vivid)] pl-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                    {isMl ? "മുല്ലപ്പെരിയാർ അണക്കെട്ട് നിരീക്ഷണം" : "Mullaperiyar Dam Focus Watch"}
                  </span>
                  <span className="status-pill status-bill_pending">SC Cap 142 ft</span>
                </div>
                <p className="m-0 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {isMl
                    ? "1895 ൽ നിർമിച്ച അണക്കെട്ട് (FRL 152 അടി; സുപ്രീം കോടതി പരിധി 142 അടി). വള്ളക്കടവ്, വണ്ടിപ്പെരിയാർ, ഇടുക്കി അണക്കെട്ട്, ചെറുതോണി, നേര്യമംഗലം, ആലുവ എന്നിവിടങ്ങളാണ് പെരിയാർ താഴ്‌വര."
                    : "1895 masonry dam on the Periyar River (FRL 152 ft, Supreme Court permissible cap 142 ft). Downstream Periyar corridor: Vallakkadavu, Vandiperiyar, Idukki Reservoir, Cheruthoni, Neriamangalam, Aluva."}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {mullaperiyarHit && (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpTo(mullaperiyarHit);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-primary)] px-3 py-1.5 text-[12px] font-semibold text-[var(--btn-primary-fg)] border-0 cursor-pointer"
                    >
                      <Droplets className="h-3.5 w-3.5" />
                      {isMl ? "ഭൂപടത്തിൽ മുല്ലപ്പെരിയാർ കാണുക" : "Focus Mullaperiyar on Map"}
                    </button>
                  )}
                  <a
                    href="https://sdma.kerala.gov.in/dam-water-level/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                  >
                    <span>KSDMA Live Bulletin</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </section>

            <section className="px-4 py-3">
              <div className="mb-2 text-[12px] font-bold text-[var(--ink-primary)]">
                {isMl ? `കേരളത്തിലെ അണക്കെട്ടുകൾ (${dams.length})` : `All Mapped Kerala Dams (${dams.length})`}
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {dams.slice(0, 18).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      onJumpTo(d);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-2 py-2 text-left hover:bg-[var(--bg-hover)] bg-transparent border-0 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[var(--ink-primary)]">{d.title}</div>
                      <div className="truncate text-[11.5px] text-[var(--ink-secondary)]">{d.subtitle}</div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {/* TAB 4: KERALA GOLD RATES & ESSENTIAL GROCERY PRICES */}
        {tab === "markets" && (
          <>
            {ind?.gold_rates && (
              <section className="px-4 py-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                    {isMl ? "കേരള സ്വർണവില (22K / 916)" : "Kerala 22K Gold Rate (AKGSMA Reference)"}
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">{ind.gold_rates.as_of}</span>
                </div>
                <div className="grid grid-cols-2 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2">
                  <div className="pr-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {isMl ? "1 പവൻ (8 ഗ്രാം)" : "1 Sovereign / Pavan (8g)"}
                    </div>
                    <div className="tabular-nums text-[17px] font-bold text-[var(--ink-primary)]">
                      ₹{formatCount(ind.gold_rates.rate_22k_sovereign_8g_inr)}
                    </div>
                  </div>
                  <div className="pl-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">{isMl ? "1 ഗ്രാം (22K)" : "1 Gram (22K)"}</div>
                    <div className="tabular-nums text-[17px] font-bold text-[var(--ink-primary)]">
                      ₹{formatCount(ind.gold_rates.rate_22k_gram_inr)}
                    </div>
                  </div>
                </div>
                <p className="m-0 text-[11.5px] text-[var(--ink-secondary)]">{ind.gold_rates.note}</p>
                <a
                  href={ind.gold_rates.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                >
                  <span>Verify live IBJA / AKGSMA bullion rate</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </section>
            )}

            {ind?.grocery_rates && (
              <section className="px-4 py-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                    {isMl ? "സപ്ലൈകോ സബ്സിഡി അവശ്യസാധന വില" : "Supplyco Subsidized Grocery Prices"}
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">Ration Card</span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {ind.grocery_rates.items.map((row) => (
                    <div key={row.item} className="flex items-center justify-between py-1.5">
                      <div>
                        <span className="font-medium text-[var(--ink-primary)]">
                          {isMl ? row.item_ml : row.item}
                        </span>
                        <span className="ml-1.5 text-[11px] text-[var(--ink-muted)]">({row.unit})</span>
                      </div>
                      <span className="tabular-nums font-semibold text-[var(--ink-primary)]">{row.price_inr}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3 pt-1.5 text-[12px]">
                  <a href={ind.grocery_rates.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    Supplyco <ArrowUpRight className="h-3 w-3" />
                  </a>
                  <a href={ind.grocery_rates.market_price_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    Kerala EcoStat <ArrowUpRight className="h-3 w-3" />
                  </a>
                  <a href={ind.grocery_rates.agmarknet_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    Agmarknet <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>
              </section>
            )}
          </>
        )}

        {/* TAB 5: CIVIC INDICATORS, STATUTORY DEVASWOM / GOVT BODIES & PUBLIC HOLIDAYS */}
        {tab === "stats" && ind && (
          <>
            {/* MVD Speed Limits */}
            <section className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                  <Gauge className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  {isMl ? "കേരള MVD നിയമപരമായ വേഗപരിധി" : "Kerala MVD Statutory Speed Limits"}
                </span>
                <span className="text-[10.5px] text-[var(--ink-muted)]">G.O. 2023/24</span>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {ind.speed_limits.rules.map((r) => (
                  <div key={r.road} className="flex items-center justify-between gap-2 py-1.5">
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[var(--ink-primary)]">{r.road}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">{r.note}</div>
                    </div>
                    <span className="tabular-nums shrink-0 rounded-[4px] bg-[var(--accent-primary-soft)] px-2 py-0.5 text-[12px] font-bold text-[var(--accent-primary)]">
                      {r.limit_kmh} km/h
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* KSRTC Public Transport & Kochi Metro / Water Metro Live Mobility */}
            <section className="px-4 py-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "കെ.എസ്.ആർ.ടി.സി (KSRTC) & പൊതുഗതാഗത ശൃംഖല" : "KSRTC Public Bus, Kochi Metro & Water Metro"}
                </span>
                <a href="https://onlineksrtcswift.com/" target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  KSRTC Swift ↗
                </a>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] py-1">
                <div className="pr-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">KSRTC Stops</div>
                  <div className="tabular-nums text-[13.5px] font-bold">{formatCount(summary?.counts.ksrtc_live_stops ?? 463)}</div>
                </div>
                <div className="px-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">OD Routes</div>
                  <div className="tabular-nums text-[13.5px] font-bold">{formatCount(summary?.counts.ksrtc_live_routes ?? 24944)}</div>
                </div>
                <div className="pl-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Water Metro</div>
                  <div className="tabular-nums text-[13.5px] font-bold">8.1M+ riders</div>
                </div>
              </div>
              <p className="m-0 text-[11px] text-[var(--ink-secondary)]">
                Auto-synced from KSRTC Swift live network API, Kochi Metro GTFS (25 stations), and Kochi Water Metro (10 terminals).
              </p>
            </section>

            {/* BEVCO Official Turnover */}
            <section className="px-4 py-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "ബെവ്കോ (BEVCO) മദ്യവിൽപന കണക്ക്" : "BEVCO Audited Liquor Sales"}
                </span>
                <a href={ind.bevco.source_url} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  bevco.in ↗
                </a>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] py-1">
                <div className="pr-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">FY 25–26 Sales</div>
                  <div className="tabular-nums text-[13.5px] font-bold">₹{formatCount(Math.round(ind.bevco.fy2526_turnover_cr))} Cr</div>
                </div>
                <div className="px-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">State Tax</div>
                  <div className="tabular-nums text-[13.5px] font-bold">₹{formatCount(Math.round(ind.bevco.fy2526_exchequer_cr))} Cr</div>
                </div>
                <div className="pl-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Outlets</div>
                  <div className="tabular-nums text-[13.5px] font-bold">{ind.bevco.retail_outlets}</div>
                </div>
              </div>
            </section>

            {/* Narcotics / NDPS Cases */}
            <section className="px-4 py-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                  <AlertTriangle className="h-3.5 w-3.5 text-[var(--accent-earth-vivid)]" />
                  {isMl ? "ലഹരിമരുന്ന് (NDPS) കേസുകൾ — പോലീസ് & എക്സൈസ്" : "Narcotics (NDPS) Cases Reported"}
                </span>
                <a href={ind.narcotics_ndps.source_url} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  SCRB ↗
                </a>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] py-1">
                <div className="pr-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Police 2025</div>
                  <div className="tabular-nums text-[13.5px] font-bold">{formatCount(ind.narcotics_ndps.police_cases_2025)}</div>
                </div>
                <div className="px-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">2026 (to Jul)</div>
                  <div className="tabular-nums text-[13.5px] font-bold">{formatCount(ind.narcotics_ndps.police_cases_2026_jul)}</div>
                </div>
                <div className="pl-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Excise 2025*</div>
                  <div className="tabular-nums text-[13.5px] font-bold">{formatCount(ind.narcotics_ndps.excise_cases_2025_aug)}</div>
                </div>
              </div>
              <p className="m-0 text-[11px] text-[var(--ink-secondary)]">
                Operation D-Hunt peak week: {formatCount(ind.narcotics_ndps.dhunt_peak_week_cases)} cases / {formatCount(ind.narcotics_ndps.dhunt_peak_week_arrests)} arrests. Anonymous Excise tip line: <strong>14405</strong>.
              </p>
            </section>

            {/* Migration & Overseas Students */}
            <section className="px-4 py-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "പ്രവാസവും വിദ്യാർത്ഥി കുടിയേറ്റവും (KMS 2023)" : "Migration & Student Outflow (KMS 2023)"}
                </span>
                <a href={ind.migration_kms.source_url} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  GIFT/NORKA ↗
                </a>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] py-1">
                <div className="pr-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Emigrants</div>
                  <div className="tabular-nums text-[13.5px] font-bold">{ind.migration_kms.total_emigrants_m}M</div>
                </div>
                <div className="px-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Students Abroad</div>
                  <div className="tabular-nums text-[13.5px] font-bold">{formatCount(ind.migration_kms.student_emigrants)}</div>
                </div>
                <div className="pl-2">
                  <div className="text-[10.5px] text-[var(--ink-muted)]">Inward Remit</div>
                  <div className="tabular-nums text-[13.5px] font-bold">₹2.17L Cr</div>
                </div>
              </div>
              <p className="m-0 text-[11px] text-[var(--ink-secondary)]">
                Student outflow doubled from {formatCount(ind.migration_kms.student_emigrants_2018)} (2018); outward tuition remittance ₹{formatCount(Math.round(ind.migration_kms.outward_remittances_cr))} Cr.
              </p>
            </section>

            {/* Statutory Devaswom Boards & Government Civic Bodies (Click to Fly) */}
            <section className="px-4 py-3">
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                <Landmark className="h-3.5 w-3.5 text-[var(--accent-earth-vivid)]" />
                {isMl ? "നിയമപരമായ ദേവസ്വം ബോർഡുകളും സർക്കാർ സ്ഥാപനങ്ങളും" : "Statutory Devaswom Boards & Govt Civic Events"}
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {festivals.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      onJumpTo(f);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-2 py-2 text-left transition-colors hover:bg-[var(--bg-hover)] bg-transparent border-0 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[var(--ink-primary)]">{f.title}</div>
                      <div className="truncate text-[11px] text-[var(--ink-secondary)]">{f.subtitle}</div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                  </button>
                ))}
              </div>
            </section>

            {/* Ente Bhoomi + Soil & Official Gazette Holidays */}
            <section className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "എന്റെ ഭൂമി റീസർവേ & മണ്ണിന്റെ ആരോഗ്യം" : "Ente Bhoomi Resurvey & Soil Ecology"}
                </span>
                <a href={ind.digital_resurvey.source_url} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  entebhoomi ↗
                </a>
              </div>
              <p className="m-0 text-[11.5px] text-[var(--ink-secondary)]">
                Phase 1 completed <strong>{ind.digital_resurvey.phase1_villages_done} villages</strong> ({ind.digital_resurvey.phase1_area_lakh_ha} lakh ha) of {formatCount(ind.digital_resurvey.total_kerala_villages)} villages.
              </p>
              {ind.agriculture_ecology && (
                <div className="flex items-start gap-1.5 text-[11.5px] text-[var(--ink-secondary)]">
                  <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1a6b3c]" />
                  <span>{ind.agriculture_ecology.soil_profile}</span>
                </div>
              )}
              <div className="border-t border-[var(--border-hairline)] pt-2">
                <div className="mb-1.5 text-[11.5px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "കേരള സർക്കാർ പൊതു അവധികൾ (2026–2027)" : "Kerala Gazette Public Holidays (2026–2027)"}
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {ind.holidays_2026_2027.map((h) => (
                    <div key={`${h.date}-${h.name}`} className="flex items-center justify-between gap-2 py-1">
                      <span className="font-medium text-[var(--ink-primary)]">{isMl ? h.name_ml : h.name}</span>
                      <span className="tabular-nums text-[11px] font-semibold text-[var(--accent-primary)]">{h.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        {/* TAB 6: AKSHAYA RTI FILING COSTS, GITHUB REPORTING & OFFICIAL HELPLINES */}
        {tab === "report" && (
          <>
            {/* Akshaya e-Centre RTI Filing Guide */}
            {akshaya && (
              <section className="px-4 py-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-bold text-[var(--ink-primary)]">
                    {isMl ? "അക്ഷയ കേന്ദ്രം വഴി RTI അപേക്ഷയും ഫീസും" : "File Kerala RTI — Online, Post, or Local Akshaya Centre"}
                  </span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2">
                  <div className="pr-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Govt RTI Fee</div>
                    <div className="tabular-nums text-[14px] font-bold text-[var(--accent-primary)]">₹{akshaya.statutory_fee_inr}</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">BPL: ₹0 Free</div>
                  </div>
                  <div className="px-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Akshaya Service</div>
                    <div className="tabular-nums text-[14px] font-bold">~₹{akshaya.akshaya_base_service_fee_inr}</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">+₹{akshaya.akshaya_print_scan_per_page_inr}/pg print</div>
                  </div>
                  <div className="pl-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Copy Charge</div>
                    <div className="tabular-nums text-[14px] font-bold">₹{akshaya.copy_fee_per_page_inr}/pg</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">S.R.O. 790/21</div>
                  </div>
                </div>
                <p className="m-0 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">{akshaya.note}</p>
                <div className="flex flex-wrap gap-2 pt-0.5 text-[11.5px]">
                  <a
                    href={akshaya.akshaya_locator_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary)] px-2.5 py-1.5 font-semibold text-[var(--btn-primary-fg)] no-underline"
                  >
                    <span>Locate Nearest Akshaya Centre</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={akshaya.state_rti_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1.5 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                  >
                    <span>RTI Kerala Portal</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
                <div className="tabular-nums text-[10.5px] text-[var(--ink-muted)]">
                  Treasury Head: {akshaya.treasury_head} · Akshaya Helpline: {akshaya.akshaya_helpline} ({akshaya.akshaya_email})
                </div>
              </section>
            )}

            {/* Simple Citizen Feedback + Optional Developer Telemetry */}
            <section className="px-4 py-3.5 space-y-2.5">
              <div>
                <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--ink-primary)]">
                  <Github className="h-4 w-4 text-[var(--accent-primary)]" />
                  {isMl ? "നിർദേശങ്ങളും പിഴവുകളും രേഖപ്പെടുത്താം" : "Suggest an Idea or Report a Problem"}
                </div>
                <p className="m-0 mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                  {isMl
                    ? "ഒരു വരിയിൽ ലളിതമായി എഴുതിയാൽ മതി — സാങ്കേതിക വിവരങ്ങൾ തനിയെ ചേർക്കപ്പെടും."
                    : "Just write one plain sentence — technical map details attach automatically in the background for developers."}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                <a
                  href={`${REPO_URL}/issues/new?template=feature-request.yml&dev_telemetry=${encodeURIComponent(issueTelemetry)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-[7px] bg-[var(--accent-primary)] px-3 py-2 text-[12px] font-semibold text-[var(--btn-primary-fg)] no-underline"
                >
                  <span>{isMl ? "പുതിയ സൗകര്യം നിർദേശിക്കുക" : "Suggest an Idea or Feature"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
                <a
                  href={`${REPO_URL}/issues/new?template=bug-report.yml&location_context=${coordContext}&diagnostics=${encodeURIComponent(issueTelemetry)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-[7px] border border-[var(--border-subtle)] px-3 py-2 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                >
                  <span className="flex items-center gap-2">
                    <Bug className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    {isMl ? "പിഴവ് രേഖപ്പെടുത്തുക" : "Report Something Broken (Bug)"}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                </a>
                <a
                  href={`${REPO_URL}/issues/new?template=data-correction.yml&diagnostics=${encodeURIComponent(issueTelemetry)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-[7px] border border-[var(--border-subtle)] px-3 py-2 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                >
                  <span>{isMl ? "വിവരങ്ങളിലെ തെറ്റ് രേഖപ്പെടുത്തുക" : "Fix an Outdated Number, Name, or Link"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                </a>
                <a
                  href={`${REPO_URL}/issues/new?template=officer-change.yml`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-[7px] border border-[var(--border-subtle)] px-3 py-2 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                >
                  <span className="flex items-center gap-2">
                    <UserCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    {isMl ? "ഉദ്യോഗസ്ഥ മാറ്റം രേഖപ്പെടുത്തുക" : "Report Public Servant Transfer"}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                </a>
              </div>

              {issueTelemetry && (
                <details className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-3 py-2 text-[11px]">
                  <summary className="cursor-pointer font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
                    {isMl ? "സാങ്കേതിക വിവരങ്ങൾ (നിർബന്ധമില്ല)" : "Developer Telemetry Snapshot (optional)"}
                  </summary>
                  <pre className="m-0 mt-2 overflow-x-auto whitespace-pre-wrap rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 font-mono text-[10.5px] leading-relaxed text-[var(--ink-primary)]">
                    {issueTelemetry}
                  </pre>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(issueTelemetry);
                      setCopiedTel(true);
                      window.setTimeout(() => setCopiedTel(false), 1800);
                    }}
                    className="mt-1.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--accent-primary)]"
                  >
                    {copiedTel ? (isMl ? "പകർത്തി" : "Copied telemetry") : isMl ? "സാങ്കേതിക വിവരം പകർത്തുക" : "Copy zero-PII telemetry"}
                  </button>
                </details>
              )}
            </section>

            {/* All Official Kerala Citizen Online Reporting Portals */}
            <section className="px-4 py-3">
              <div className="mb-2 text-[12px] font-bold text-[var(--ink-primary)]">
                {isMl ? "ഔദ്യോഗിക കേരള ഓൺലൈൻ പരാതി പോർട്ടലുകൾ" : "Official Kerala Online Reporting & Helpline Portals"}
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {(ind?.reporting_portals ?? []).map((p) => (
                  <a
                    key={p.name}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-2 py-2 no-underline hover:bg-[var(--bg-hover)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[var(--ink-primary)]">{p.name}</div>
                      <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                        {p.scope} · <span className="tabular-nums font-medium">{p.contact}</span>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                  </a>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
