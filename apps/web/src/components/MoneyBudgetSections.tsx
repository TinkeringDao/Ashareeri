import { ArrowUpRight, Factory } from "lucide-react";
import { formatCount } from "../lib/formatters";
import type { Language, StateSummary } from "../lib/types";

const BUDGET_NOTE_ML: Record<string, string> = {
  salaries: "നിർബന്ധിത ചെലവ് — റവന്യൂ വരുമാനത്തിന്റെ ~31%",
  pensions: "വിരമിച്ച സർക്കാർ ജീവനക്കാർ & അധ്യാപകർ (~21%)",
  interest: "സംസ്ഥാന കടത്തിന്റെ പലിശ തിരിച്ചടവ് (~20%)",
  education: "സ്കൂളുകൾ, സർവകലാശാലകൾ, ഉന്നതവിദ്യാഭ്യാസം & KITE",
  welfare: "₹14,500 കോടി സാമൂഹിക ക്ഷേമ പെൻഷനുകൾ & പോഷകാഹാരം",
  lsgd: "28.5% സംസ്ഥാന പദ്ധതി വിഹിതം (₹10,189 കോടി) + പരിപാലനം",
  health: "മെഡിക്കൽ കോളേജുകൾ, ജില്ലാ/താലൂക്ക് ആശുപത്രികൾ & പൊതുജനാരോഗ്യം",
  agri: "കൃഷി പിന്തുണ, മണ്ണ്, ക്ഷീരവികസനം & മത്സ്യബന്ധനം",
  roads: "₹3,697 കോടി റോഡ്/പാലം മൂലധന ചെലവ് (+ കിഫ്ബി പ്രവൃത്തികൾ)",
  other: "പോലീസ്, ഊർജം, ജലസേചനം, ദുരന്തനിവാരണം & മറ്റ് വകുപ്പുകൾ",
};

export function DailyPricesSection({
  lang,
  summary,
}: {
  lang: Language;
  summary: StateSummary | null;
}) {
  const isMl = lang === "ml";
  const ind = summary?.civic_indicators;

  if (!ind?.gold_rates && !ind?.grocery_rates) {
    return (
      <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-[12px] text-[var(--ink-muted)]">
        {isMl ? "വിപണി വില വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു…" : "Loading official Kerala gold & Supplyco prices…"}
      </div>
    );
  }

  return (
    <div className="space-y-3.5 text-[12.5px]">
      {ind?.gold_rates && (
        <section className="overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="min-w-0 text-[12.5px] font-bold text-[var(--ink-primary)]">
              {isMl ? "കേരള സ്വർണവില (22K / 916)" : "Kerala 22K Gold Rate (AKGSMA Reference)"}
            </span>
            <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">
              {isMl ? "നവംബർ 2026 സൂചന" : ind.gold_rates.as_of}
            </span>
          </div>
          <div className="grid grid-cols-2 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2">
            <div className="min-w-0 pr-2.5 sm:pr-3">
              <div className="text-[11px] text-[var(--ink-muted)]">
                {isMl ? "1 പവൻ (8 ഗ്രാം)" : "1 Sovereign / Pavan (8g)"}
              </div>
              <div className="break-words tabular-nums text-[15px] sm:text-[17px] font-bold text-[var(--ink-primary)]">
                ₹{formatCount(ind.gold_rates.rate_22k_sovereign_8g_inr)}
              </div>
            </div>
            <div className="min-w-0 pl-2.5 sm:pl-3">
              <div className="text-[11px] text-[var(--ink-muted)]">{isMl ? "1 ഗ്രാം (22K)" : "1 Gram (22K)"}</div>
              <div className="break-words tabular-nums text-[15px] sm:text-[17px] font-bold text-[var(--ink-primary)]">
                ₹{formatCount(ind.gold_rates.rate_22k_gram_inr)}
              </div>
            </div>
          </div>
          <p className="m-0 text-[11.5px] text-[var(--ink-secondary)]">
            {isMl
              ? "പണിക്കൂലിയും 3% ജി.എസ്.ടിയും ഒഴികെയുള്ള 22K (916) സൂചന വില; തത്സമയ വില IBJA / AKGSMA വഴി പരിശോധിക്കുക."
              : ind.gold_rates.note}
          </p>
          <a
            href={ind.gold_rates.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>{isMl ? "തത്സമയ IBJA സ്വർണവില കാണുക" : "Verify live IBJA / AKGSMA bullion rate"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </section>
      )}

      {ind?.grocery_rates && (
        <section className="overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="min-w-0 text-[12.5px] font-bold text-[var(--ink-primary)]">
              {isMl ? "സപ്ലൈകോ സബ്സിഡി അവശ്യസാധന വില" : "Supplyco Subsidized Grocery Prices"}
            </span>
            <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">{isMl ? "റേഷൻ കാർഡ്" : "Ration Card"}</span>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {ind.grocery_rates.items.map((row) => (
              <div key={row.item} className="flex items-center justify-between gap-2.5 py-1.5">
                <div className="min-w-0 break-words">
                  <span className="font-medium text-[var(--ink-primary)]">
                    {isMl ? row.item_ml : row.item}
                  </span>{" "}
                  <span className="text-[11px] text-[var(--ink-muted)]">({row.unit})</span>
                </div>
                <span className="shrink-0 tabular-nums font-semibold text-[var(--ink-primary)]">{row.price_inr}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 pt-1.5 text-[12px]">
            <a href={ind.grocery_rates.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline">
              {isMl ? "സപ്ലൈകോ" : "Supplyco"} <ArrowUpRight className="h-3 w-3" />
            </a>
            <a href={ind.grocery_rates.market_price_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline">
              {isMl ? "കേരള വിപണി വില" : "Kerala EcoStat"} <ArrowUpRight className="h-3 w-3" />
            </a>
            <a href={ind.grocery_rates.agmarknet_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline">
              {isMl ? "അഗ്മാർക്ക്നെറ്റ്" : "Agmarknet"} <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </section>
      )}
    </div>
  );
}

export function StateBudgetSection({
  lang,
  summary,
}: {
  lang: Language;
  summary: StateSummary | null;
}) {
  const isMl = lang === "ml";
  const ind = summary?.civic_indicators;
  const budget = ind?.taxpayer_budget;
  const econ = ind?.public_economy;

  if (!budget) {
    return (
      <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-[12px] text-[var(--ink-muted)]">
        {isMl ? "സംസ്ഥാന ബജറ്റ് വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു…" : "Loading Kerala State Budget breakdown…"}
      </div>
    );
  }

  const totalBudgetCr = budget.total_net_expenditure_cr ?? 227567;

  return (
    <div className="space-y-3.5 text-[12.5px]">
      <section className="overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[12.5px] font-bold text-[var(--ink-primary)]">
              {isMl ? "നികുതിദായകരുടെ ഓരോ ₹100 എവിടെ പോകുന്നു?" : "Where Every ₹100 of Kerala Taxpayer Money Goes"}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">
              {isMl ? "കേരള സംസ്ഥാന ബജറ്റ് 2026–27 (പുതുക്കിയ എസ്റ്റിമേറ്റ്)" : budget.fiscal_year}
            </div>
          </div>
          <a
            href={budget.prs_url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            {isMl ? "ബജറ്റ് രേഖ ↗" : "PRS / Budget ↗"}
          </a>
        </div>

        <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2">
          <div className="min-w-0 pr-1.5 sm:pr-2">
            <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "ആകെ ചെലവ്" : "Net Spending"}</div>
            <div className="break-words tabular-nums text-[11.5px] sm:text-[14px] leading-tight font-bold text-[var(--ink-primary)]">
              ₹{formatCount(budget.total_net_expenditure_cr)} {isMl ? "കോടി" : "Cr"}
            </div>
          </div>
          <div className="min-w-0 px-1.5 sm:px-2">
            <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "നിർബന്ധിത ചെലവ്*" : "Committed*"}</div>
            <div className="break-words tabular-nums text-[11.5px] sm:text-[14px] leading-tight font-bold text-[var(--accent-earth)]">
              {budget.committed_share_revenue_pct}% {isMl ? "വരുമാനത്തിന്റെ" : "of Rev"}
            </div>
          </div>
          <div className="min-w-0 pl-1.5 sm:pl-2">
            <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "മൂലധന നിക്ഷേപം" : "Capital Outlay"}</div>
            <div className="break-words tabular-nums text-[11.5px] sm:text-[14px] leading-tight font-bold text-[var(--accent-primary)]">
              ₹{formatCount(budget.capital_outlay_cr)} {isMl ? "കോടി" : "Cr"}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex h-3.5 w-full overflow-hidden rounded-[4px] bg-[var(--border-hairline)]">
            {budget.slices.map((s) => {
              const pct = (100 * s.amount_cr) / totalBudgetCr;
              return (
                <div
                  key={s.id}
                  title={`${isMl ? s.label_ml : s.label}: ₹${formatCount(s.amount_cr)} Cr (${pct.toFixed(1)}%)`}
                  style={{ width: `${pct}%`, backgroundColor: s.color }}
                />
              );
            })}
          </div>
          <div className="text-[10.5px] text-[var(--ink-muted)]">
            {isMl
              ? `*ശമ്പളം, പെൻഷൻ, കടപ്പലിശ (₹${formatCount(budget.committed_expenditure_cr)} കോടി) സംസ്ഥാന റവന്യൂ വരുമാനത്തിന്റെ ഏകദേശം ${budget.committed_share_revenue_pct}% വിനിയോഗിക്കുന്നു.`
              : `*Committed expenditure (Salaries + Pensions + Debt Interest = ₹${formatCount(budget.committed_expenditure_cr)} Cr) absorbs ~${budget.committed_share_revenue_pct}% of estimated state revenue receipts.`}
          </div>
        </div>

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
                <div className="flex items-start justify-between gap-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
                  <span>{isMl ? (BUDGET_NOTE_ML[s.id] ?? "വികസന & പൊതുസേവന വിഹിതം") : s.note}</span>
                  <span className="tabular-nums shrink-0 font-medium">
                    ₹{formatCount(s.amount_cr)} {isMl ? "കോടി" : "Cr"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {econ && (
        <section className="overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
              <Factory className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span>{isMl ? "പൊതുമേഖലാ ഫാക്ടറികൾ (PSUs), മാലിന്യം & തൊഴിൽ" : "State PSUs, Waste Management & Unemployment"}</span>
            </span>
            <a href={econ.source_url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
              {isMl ? "സാമ്പത്തിക അവലോകനം ↗" : "SPB ER2024 ↗"}
            </a>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2">
            <div className="min-w-0 pr-1.5 sm:pr-2">
              <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "സംസ്ഥാന PSU വിറ്റുവരവ്" : "State PSU Sales"}</div>
              <div className="break-words tabular-nums text-[11.5px] sm:text-[13px] leading-tight font-bold">
                ₹{formatCount(Math.round(econ.state_psu_turnover_cr))} {isMl ? "കോടി" : "Cr"}
              </div>
            </div>
            <div className="min-w-0 px-1.5 sm:px-2">
              <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "മൊത്തം നഷ്ടം" : "Combined Net Loss"}</div>
              <div className="break-words tabular-nums text-[11.5px] sm:text-[13px] leading-tight font-bold text-[var(--accent-earth)]">
                -₹{formatCount(Math.round(econ.state_psu_net_loss_cr))} {isMl ? "കോടി" : "Cr"}
              </div>
            </div>
            <div className="min-w-0 pl-1.5 sm:pl-2">
              <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "ലാഭമുള്ള PSU" : "Profitable PSUs"}</div>
              <div className="break-words tabular-nums text-[11.5px] sm:text-[13px] leading-tight font-bold">
                {econ.state_psu_profitable_count} {isMl ? "എണ്ണം" : "units"}
              </div>
            </div>
          </div>

          <div className="space-y-2 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
            <div>
              <strong className="text-[var(--ink-primary)]">
                {isMl ? "മാലിന്യ സംസ്കരണം (ശുചിത്വ മിഷൻ): " : "Waste Management (Suchitwa / HKS): "}
              </strong>
              {isMl
                ? "സംസ്ഥാനത്ത് 1,233 എം.സി.എഫ് (MCF), 19,112 മിനി എം.സി.എഫ്, 197 ആർ.ആർ.എഫ് (RRF), 1,034 തദ്ദേശ സ്ഥാപനങ്ങളിലായി 37,765 ഹരിതകർമസേന അംഗങ്ങൾ പ്രവർത്തിക്കുന്നു."
                : econ.waste_summary}{" "}
              <a href={econ.waste_portal_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                {isMl ? "ശുചിത്വ മിഷൻ ↗" : "Suchitwa ↗"}
              </a>
            </div>
            <div>
              <strong className="text-[var(--ink-primary)]">
                {isMl ? "തൊഴിലില്ലായ്മ & തൊഴിൽ അന്വേഷകർ: " : "Unemployment & Job Seekers: "}
              </strong>
              {isMl
                ? "കേരള എംപ്ലോയ്‌മെന്റ് എക്സ്ചേഞ്ച് ലൈവ് രജിസ്റ്ററിൽ 25.90 ലക്ഷം തൊഴിൽ അന്വേഷകരുണ്ട് (64.0% സ്ത്രീകൾ, 93.9% എസ്.എസ്.എൽ.സിക്ക് മുകളിൽ)."
                : `${econ.unemployment_summary} ${econ.unemployment_youth_note}`}{" "}
              <a href={econ.kkem_portal_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                {isMl ? "KKEM തൊഴിൽ പോർട്ടൽ ↗" : "KKEM DWMS ↗"}
              </a>
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">
              {isMl
                ? `കേരളത്തിലെ കേന്ദ്ര PSU ആസ്തി: ₹${formatCount(Math.round(econ.central_psu_gross_block_cr))} കോടി · KSIDC പാർക്കുകൾ: ${econ.ksidc_units} യൂണിറ്റുകൾ (${formatCount(econ.ksidc_employment)} തൊഴിലുകൾ).`
                : `Central PSUs in Kerala gross block: ₹${formatCount(Math.round(econ.central_psu_gross_block_cr))} Cr · KSIDC parks: ${econ.ksidc_units} units (${formatCount(econ.ksidc_employment)} jobs).`}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
