import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bug,
  Droplets,
  Factory,
  Gauge,
  Github,
  Globe2,
  Landmark,
  Leaf,
  Megaphone,
  Scale,
  ShieldAlert,
  Trees,
  UserCheck,
  X,
} from "lucide-react";
import { formatCount, formatDistrictMl } from "../lib/formatters";
import { evaluatePipelineFreshness, formatLastRefreshed, toKollavarsham } from "../lib/keralaCalendar";
import type { CivicChangeEntry, CivicSlabsPayload, Language, SearchHit, StateSummary } from "../lib/types";
import { AntiDrugPanel } from "./AntiDrugPanel";
import { VigilancePanel } from "./VigilancePanel";
import { CitizenWelfarePanel } from "./CitizenWelfarePanel";
import { CivicSlabTabPanel } from "./CivicSlabsDrawer";
import { WhatsAppShareBar } from "./WhatsAppShareBar";
import { buildDrawerWhatsAppShare } from "../lib/whatsappShare";

const CHANGELOG_CATEGORY_ML: Record<string, string> = {
  "Taxpayer Budget": "നികുതിദായക ബജറ്റ്",
  "Dataset Update": "ഡാറ്റാ പുതുക്കൽ",
  "Officeholder Change": "ജനപ്രതിനിധി മാറ്റം",
  "Officeholder Roster": "ജനപ്രതിനിധി പട്ടിക",
  "IAS Transfer": "ഐ.എ.എസ് സ്ഥലംമാറ്റം",
  "Statutory Scope": "നിയമപരമായ പരിധി",
  "Live Sky & Sea": "തത്സമയ ആകാശ & കടൽ ഫീഡ്",
  "Live Feed": "തത്സമയ ഫീഡ്",
};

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

const CHANGELOG_ENTITY_ML: Record<string, string> = {
  "Kerala State Budget FY 2026–27": "കേരള സംസ്ഥാന ബജറ്റ് 2026–27",
  "6 Municipal Corporation Mayors & IAS Collectorates": "6 കോർപറേഷൻ മേയർമാർ & ജില്ലാ കളക്ടറേറ്റുകൾ",
  "ADS-B Live Flights, Airports, Ports, Water Metro & SWTD Jetties": "തത്സമയ വിമാനങ്ങൾ, തുറമുഖങ്ങൾ & വാട്ടർ മെട്രോ",
  "Devaswom Boards & Government Civic Institutions": "ദേവസ്വം ബോർഡുകളും സർക്കാർ സ്ഥാപനങ്ങളും",
  "Statutory Devaswom & Civic Institutions": "നിയമപരമായ ദേവസ്വം ബോർഡുകളും സർക്കാർ സ്ഥാപനങ്ങളും",
  "KIIFB Geolocated Works": "കിഫ്ബി പൊതുപ്രവൃത്തികൾ",
  "KIIFB Road Corridors": "കിഫ്ബി റോഡ് ഇടനാഴികൾ",
  "Monitored Kerala Dams": "കേരളത്തിലെ അണക്കെട്ടുകൾ",
  "Mapped Aviation Hubs": "കേരള വിമാനത്താവളങ്ങൾ",
  "Ports, Water Metro & Boat Jetties": "തുറമുഖങ്ങൾ, വാട്ടർ മെട്രോ & ബോട്ട് ജെട്ടികൾ",
};

const SPEED_RULE_ML: Record<number, { road: string; note: string }> = {
  100: { road: "6-വരി / 4-വരി ദേശീയപാത (കാറുകൾ)", note: "ആറുവരി പാതകളിൽ 110 km/h വരെ" },
  90: { road: "2-വരി NH, MC റോഡ് & 4-വരി സംസ്ഥാനപാത", note: "ചെറിയ മോട്ടോർ വാഹനങ്ങൾ (M1)" },
  80: { road: "മറ്റ് സംസ്ഥാനപാതകളും പ്രധാന ജില്ലാ റോഡുകളും", note: "കാറുകളും LMV വാഹനങ്ങളും" },
  70: { road: "ഗ്രാമീണ & ചെറിയ റോഡുകൾ", note: "കാറുകളും LMV വാഹനങ്ങളും" },
  60: { road: "ഇരുചക്ര വാഹനങ്ങൾ (സംസ്ഥാന പരിധി)", note: "2023 G.O. പ്രകാരം 70-ൽ നിന്ന് 60 ആക്കി കുറച്ചു" },
  50: { road: "നഗര / കോർപറേഷൻ / മുനിസിപ്പൽ പരിധി & ഓട്ടോ", note: "സ്കൂൾ ബസുകൾക്കും ബാധകം" },
  30: { road: "സ്കൂൾ, ആശുപത്രി & നിർമാണ മേഖലകൾ", note: "ക്യാമ്പസുകൾക്ക് സമീപം കർശന സുരക്ഷാ പരിധി" },
};

const PORTAL_ML: Record<string, { name: string; scope: string }> = {
  "PWD4U (Road & Pothole Repairs)": { name: "PWD4U (റോഡ് & കുഴി പരാതി)", scope: "PWD റോഡുകളും DLP വാറന്റിയും" },
  "K-SMART Local Body Services & RTI": { name: "കെ-സ്മാർട്ട് തദ്ദേശ സേവനങ്ങളും RTI-യും", scope: "പഞ്ചായത്ത്/നഗരസഭാ റോഡ്, വിളക്ക്, മാലിന്യം" },
  "CMO Public Grievance Portal": { name: "മുഖ്യമന്ത്രിയുടെ പൊതുജന പരാതി പരിഹാരം", scope: "സംസ്ഥാനതല പൊതുജന പരാതികൾ" },
  "Kerala Excise Vimukthi (Narcotics Tip)": { name: "എക്സൈസ് വിമുക്തി (ലഹരി വിരുദ്ധ പരാതി)", scope: "ലഹരിമരുന്ന് കടത്ത്/ഉപയോഗം രഹസ്യമായി അറിയിക്കാം" },
  "Kerala Police Thuna & Cyber Crime": { name: "കേരള പോലീസ് തുണ & സൈബർ ക്രൈം", scope: "അടിയന്തര സഹായം, ട്രാഫിക്, സൈബർ തട്ടിപ്പ്" },
  "KSEB Power Outage & Safety": { name: "KSEB വൈദ്യുതി തടസ്സവും സുരക്ഷയും", scope: "വൈദ്യുതി മുടക്കം & അപകടകരമായ ലൈനുകൾ" },
  "Kerala Water Authority (KWA)": { name: "കേരള വാട്ടർ അതോറിറ്റി (KWA)", scope: "പൈപ്പ് പൊട്ടലും കുടിവെള്ള പരാതികളും" },
  "KSDMA Disaster & Dam Emergency": { name: "KSDMA ദുരന്തനിവാരണ & അണക്കെട്ട് കൺട്രോൾ", scope: "പ്രളയം, ഉരുൾപൊട്ടൽ, അണക്കെട്ട് ജാഗ്രത" },
  "Kerala Food Safety Helpline": { name: "ഭക്ഷ്യസുരക്ഷാ ഹെൽപ്‌ലൈൻ", scope: "മായം ചേർക്കലും ഹോട്ടൽ ശുചിത്വ പരാതികളും" },
  "Kerala State RTI Online (₹10)": { name: "കേരള സംസ്ഥാന RTI ഓൺലൈൻ (₹10)", scope: "വിവരാവകാശ നിയമം സെക്ഷൻ 6(1) അപേക്ഷ" },
  "Ente Bhoomi Digital Land Resurvey": { name: "എന്റെ ഭൂമി ഡിജിറ്റൽ റീസർവേ", scope: "വില്ലേജ് സർവേ നിലയും അതിർത്തി പരാതികളും" },
  "Kerala EcoStat & Agmarknet Prices": { name: "കേരള വിപണി വില (EcoStat / Agmarknet)", scope: "പ്രതിദിന ഔദ്യോഗിക വിപണി & കാർഷിക വിലകൾ" },
};

interface CivicAlmanacProps {
  open: boolean;
  lang: Language;
  summary: StateSummary | null;
  civicSlabs?: CivicSlabsPayload | null;
  changelog: CivicChangeEntry[];
  festivals: SearchHit[];
  dams: SearchHit[];
  cursor: { lat: number; lon: number; zoom: number };
  defaultDistrict?: string;
  issueTelemetry?: string;
  initialTab?: TabId | "welfare";
  onClose: () => void;
  onJumpTo: (hit: SearchHit) => void;
}

export type TabId = "budget" | "changes" | "mullaperiyar" | "markets" | "stats" | "report" | "pravasi" | "antidrug" | "vigilance";

const REPO_URL = "https://github.com/TinkeringDao/Ashareeri";

export function CivicAlmanac({
  open,
  lang,
  summary,
  civicSlabs = null,
  changelog,
  festivals,
  dams,
  cursor,
  defaultDistrict = "Ernakulam",
  issueTelemetry = "",
  initialTab,
  onClose,
  onJumpTo,
}: CivicAlmanacProps) {
  const [tab, setTab] = useState<TabId>(initialTab === "welfare" ? "stats" : (initialTab ?? "report"));
  const [civicView, setCivicView] = useState<"indicators" | "welfare">(initialTab === "welfare" ? "welfare" : "indicators");
  const [showAllDams, setShowAllDams] = useState(false);
  const [copiedTel, setCopiedTel] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open && initialTab) {
      if (initialTab === "welfare") {
        setTab("stats");
        setCivicView("welfare");
      } else {
        setTab(initialTab);
        if (initialTab === "stats") setCivicView("indicators");
      }
    }
  }, [open, initialTab]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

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

  const isBenefitsView = tab === "stats" || tab === "pravasi";

  const tabs: Array<{ id: TabId; labelEn: string; labelMl: string; icon: typeof Megaphone }> = isBenefitsView
    ? [
        { id: "stats", labelEn: "Welfare", labelMl: "ക്ഷേമം", icon: UserCheck },
        { id: "pravasi", labelEn: "Pravasi", labelMl: "പ്രവാസി", icon: Globe2 },
      ]
    : [
        { id: "antidrug", labelEn: "Anti-Drug", labelMl: "ലഹരി വിരുദ്ധം", icon: ShieldAlert },
        { id: "vigilance", labelEn: "Anti-Bribe", labelMl: "കൈക്കൂലി വിരുദ്ധം", icon: Scale },
        { id: "report", labelEn: "Fix & RTI", labelMl: "പരാതി & RTI", icon: Megaphone },
      ];

  const totalBudgetCr = budget?.total_net_expenditure_cr ?? 227567;
  const visibleDams = showAllDams ? dams : dams.slice(0, 18);

  return (
    <aside
      role="dialog"
      aria-label={isMl ? "പരാതിയും അവകാശവും — പരാതി, RTI, ക്ഷേമം, പ്രവാസികൾ" : "Report & Rights — Complaints, RTI, Welfare and Pravasi"}
      lang={lang}
      className="atlas-sheet animate-sheet-left lg:animate-sheet-right fixed left-[64px] right-2 lg:left-auto lg:right-[82px] top-[56px] min-[900px]:top-[60px] bottom-2.5 lg:bottom-12 z-40 min-[900px]:z-30 flex lg:w-[432px] flex-col overflow-hidden rounded-[12px]"
    >
      {/* Header + Malayalam Kollavarsham Date */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
            {isBenefitsView
              ? isMl
                ? "സാമൂഹിക ക്ഷേമ പെൻഷനുകൾ · NORKA പ്രവാസി സേവനങ്ങൾ"
                : "Kerala Social Pensions · NORKA Pravasi Desk"
              : isMl
                ? "പൊതുജന പരാതികൾ · വിജിലൻസ് 1064 · ലഹരി വിരുദ്ധം"
                : "Civic Complaints · Vigilance 1064 · Anti-Drug Helplines"}
          </div>
          <div className="mt-0.5 text-[15.5px] font-bold text-[var(--ink-primary)]">
            {isBenefitsView
              ? isMl
                ? "ക്ഷേമവും പ്രവാസി സേവനങ്ങളും"
                : "Welfare & Pravasi"
              : isMl
                ? "പരാതിയും സുരക്ഷാ സഹായവും"
                : "Report & Helplines"}
          </div>
          <div className="tabular-nums text-[11px] text-[var(--ink-muted)]">
            {isMl
              ? `കൊല്ലവർഷം ${kDate.year} · ${kDate.monthMl} ${kDate.day} · പുതുക്കിയത്: ${formatLastRefreshed(summary?.retrieved_at, lang)}`
              : `Kollavarsham ${kDate.year} · ${kDate.monthEn} ${kDate.day} · Synced ${formatLastRefreshed(summary?.retrieved_at, lang)}`}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isMl ? "അടയ്ക്കുക" : "Close Report & Rights"}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 px-4 py-2">
        <WhatsAppShareBar
          payload={buildDrawerWhatsAppShare("almanac", lang)}
          lang={lang}
          compact
          labelEn="Share Citizen Rights & Complaint Router"
          labelMl="പരാതിയും അവകാശവും വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"
        />
      </div>

      {/* Contextual Hairline Navigation (2 tabs for Welfare/Pravasi OR 3 tabs for Report/Anti-Bribe/Anti-Drug) */}
      <div
        role="tablist"
        aria-label={isBenefitsView ? (isMl ? "ക്ഷേമവും പ്രവാസിയും" : "Welfare and Pravasi") : (isMl ? "പരാതി വിഭാഗങ്ങൾ" : "Report and helpline sections")}
        className={`grid ${isBenefitsView ? "grid-cols-2" : "grid-cols-3"} border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/60`}
      >
        {tabs.map(({ id, labelEn, labelMl, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              id={`almanac-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`almanac-panel-${id}`}
              onClick={() => setTab(id)}
              className={`flex min-w-0 flex-col items-center gap-0.5 border-0 border-b-2 px-1 py-2 text-[10.5px] font-semibold transition-colors cursor-pointer ${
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

      {/* Tab Body */}
      <div
        id={`almanac-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`almanac-tab-${tab}`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-[var(--border-hairline)] text-[12.5px]"
      >
        {!summary && (tab === "budget" || tab === "markets" || tab === "stats") && (
          <section className="px-4 py-6 text-center text-[12px] text-[var(--ink-muted)]">
            {isMl ? "കേരള പൊതുവിവര രേഖകൾ ശേഖരിക്കുന്നു..." : "Loading verified Kerala public records..."}
          </section>
        )}
        {/* TAB 1: DEFINITIVE TAXPAYER MONEY DASHBOARD */}
        {tab === "budget" && budget && (
          <>
            <section className="px-4 py-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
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

            {/* Public Sector Factories (PSUs), Waste Management & Unemployment */}
            {econ && (
              <section className="px-4 py-3.5 space-y-3">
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
          </>
        )}

        {/* TAB 2: AUTONOMOUS PIPELINE HEALTH MATRIX, CHANGE-LOG & OFFICEHOLDER ROSTER */}
        {tab === "changes" && (
          <>
            {(() => {
              const pipe = summary?.pipeline_status;
              const portals = summary?.portal_uptime ?? [];
              const freshness = evaluatePipelineFreshness(
                summary?.retrieved_at,
                pipe?.max_healthy_age_hours ?? 9,
              );
              const feeds = pipe?.feeds ?? [];
              const healthyCount = feeds.filter((f) => f.mode !== "snapshot_fallback").length;
              const totalFeeds = feeds.length;

              return (
                <section className="px-4 py-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--ink-primary)]">
                      <Activity className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      {isMl ? "സ്വയം പ്രവർത്തിക്കുന്ന ഡാറ്റാ പൈപ്പ്‌ലൈൻ" : "Autonomous 6-Hour Pipeline Monitor"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        freshness.stale
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${freshness.stale ? "bg-amber-500" : "bg-emerald-500"}`}
                        aria-hidden="true"
                      />
                      {freshness.stale
                        ? isMl
                          ? "പുതുക്കൽ വൈകി (>9h)"
                          : "Sync Stale (>9h)"
                        : isMl
                          ? "സജീവം (6h ക്രോൺ)"
                          : "Healthy (6h Cron)"}
                    </span>
                  </div>

                  <p className="m-0 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                    {isMl
                      ? "മനുഷ്യ ഇടപെടലില്ലാതെ ഗിറ്റ്ഹബ് ആക്ഷൻസ് വഴി ഓരോ 6 മണിക്കൂറിലും ഔദ്യോഗിക കേരള പോർട്ടലുകൾ പരിശോധിച്ചു പുതുക്കുന്നു."
                      : "GitHub Actions fetches and verifies Kerala public datasets automatically every 6 hours with zero manual ingestion."}
                  </p>

                  <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 py-2 text-center">
                    <div className="px-2">
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {isMl ? "ഡാറ്റാ പഴക്കം" : "Snapshot Age"}
                      </div>
                      <div className="tabular-nums text-[13px] font-bold text-[var(--ink-primary)]">
                        {freshness.ageHours !== null ? `${freshness.ageHours.toFixed(1)}h` : "—"}
                      </div>
                    </div>
                    <div className="px-2">
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {isMl ? "സജീവ ഫീഡുകൾ" : "Healthy Feeds"}
                      </div>
                      <div className="tabular-nums text-[13px] font-bold text-[var(--accent-primary)]">
                        {totalFeeds > 0 ? `${healthyCount}/${totalFeeds}` : "18/18"}
                      </div>
                    </div>
                    <div className="px-2">
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {isMl ? "രീതി" : "Trigger"}
                      </div>
                      <div className="text-[12px] font-semibold text-[var(--ink-primary)]">
                        {pipe?.trigger === "schedule"
                          ? isMl
                            ? "6h ക്രോൺ"
                            : "6h Cron"
                          : pipe?.trigger === "push"
                            ? "CI Deploy"
                            : pipe?.trigger ?? "Auto CI"}
                      </div>
                    </div>
                  </div>

                  {feeds.length > 0 && (
                    <details className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
                      <summary className="cursor-pointer text-[12px] font-semibold text-[var(--ink-primary)]">
                        {isMl
                          ? `എല്ലാ ${feeds.length} ഫീഡുകളുടെയും തത്സമയ നില കാണുക`
                          : `Inspect per-feed connector health (${feeds.length} feeds)`}
                      </summary>
                      <div className="mt-2 divide-y divide-[var(--border-hairline)]">
                        {feeds.map((f) => {
                          const isFallback = f.mode === "snapshot_fallback";
                          return (
                            <div key={f.id} className="flex items-center justify-between gap-2 py-1.5 text-[12px]">
                              <div className="min-w-0">
                                <a
                                  href={f.source_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block truncate font-semibold text-[var(--ink-primary)] no-underline hover:text-[var(--accent-primary)] hover:underline"
                                >
                                  {f.label}
                                </a>
                                <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                                  {formatCount(f.records)} {isMl ? "രേഖകൾ" : "records"} · {f.duration_ms}ms
                                  {f.synced_at ? ` · ${formatLastRefreshed(f.synced_at, lang)}` : ""}
                                </span>
                              </div>
                              <span
                                className={`shrink-0 rounded-[4px] px-1.5 py-0.5 text-[11px] font-semibold ${
                                  isFallback
                                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                    : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                                }`}
                              >
                                {isFallback
                                  ? isMl
                                    ? "ബാക്കപ്പ്"
                                    : "Fallback"
                                  : f.mode === "live"
                                    ? isMl
                                      ? "ലൈവ്"
                                      : "Live"
                                    : isMl
                                      ? "സ്ഥിരീകരിച്ചത്"
                                      : "Verified"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </details>
                  )}

                  {portals.length > 0 && (
                    <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="min-w-0 text-[12px] font-semibold text-[var(--ink-primary)]">
                          {isMl ? "കേരള സർക്കാർ പോർട്ടൽ പ്രവർത്തനനില" : "Live Kerala Citizen Portal Uptime"}
                        </span>
                        <span className="shrink-0 text-[11px] font-mono text-[var(--ink-muted)]">
                          {portals.filter((p) => p.status !== "down").length}/{portals.length} {isMl ? "സജീവം" : "reachable"}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {portals.map((p) => {
                          const dotCls =
                            p.status === "up"
                              ? "bg-[#16a34a]"
                              : p.status === "slow"
                                ? "bg-[#d97706]"
                                : "bg-[#dc2626]";
                          const statusTxt =
                            p.status === "up"
                              ? isMl
                                ? "സജീവം"
                                : "Up"
                              : p.status === "slow"
                                ? isMl
                                  ? "മന്ദഗതി"
                                  : "Slow"
                                : isMl
                                  ? "ലഭ്യമല്ല"
                                  : "Down";
                          return (
                            <a
                              key={p.id}
                              href={p.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-1.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 px-2 py-1.5 text-[11.5px] no-underline hover:border-[var(--accent-primary)]"
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className={`h-2 w-2 shrink-0 rounded-full ${dotCls}`} aria-hidden="true" />
                                <span className="truncate font-medium text-[var(--ink-primary)]">
                                  {isMl ? p.label_ml : p.label}
                                </span>
                              </span>
                              <span className="shrink-0 font-mono text-[10.5px] text-[var(--ink-muted)]">
                                {statusTxt}
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="tabular-nums text-[var(--ink-muted)]">
                      {isMl ? "അവസാന പരിശോധന: " : "As of UTC: "}
                      {summary?.as_of_date ?? "—"}
                    </span>
                    <a
                      href={`${REPO_URL}/actions/workflows/deploy.yml`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                    >
                      <span>{isMl ? "ക്രോൺ ലോഗുകൾ കാണുക" : "Verify GitHub Cron Runs"}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </div>
                </section>
              );
            })()}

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
                  {isMl ? "മാറ്റം റിപ്പോർട്ട് ↗" : "Report Transfer ↗"}
                </a>
              </div>
              <p className="m-0 text-[11.5px] text-[var(--ink-secondary)]">
                {isMl
                  ? "കേരള സർക്കാർ പോർട്ടലുകളിലെ മാറ്റങ്ങളും ഉദ്യോഗസ്ഥ സ്ഥലംമാറ്റങ്ങളും ഓരോ 6 മണിക്കൂറിലും സ്വയം പരിശോധിച്ചു രേഖപ്പെടുത്തുന്നു."
                  : "Synced automatically every 6 hours via GitHub Actions with zero manual babysitting. Every officer transfer or dataset change is logged with its primary source URL."}
              </p>
              <div className="divide-y divide-[var(--border-hairline)]">
                {changelog.map((c, idx) => (
                  <div key={`${c.timestamp}-${idx}`} className="py-2 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--accent-primary)]">
                        {isMl ? (CHANGELOG_CATEGORY_ML[c.category] ?? c.category) : c.category}
                      </span>
                      <span className="tabular-nums text-[10.5px] text-[var(--ink-muted)]">{c.date}</span>
                    </div>
                    <div className="font-semibold text-[var(--ink-primary)]">
                      {isMl ? (CHANGELOG_ENTITY_ML[c.entity] ?? c.entity) : c.entity}
                    </div>
                    <div className="text-[11.5px] leading-snug text-[var(--ink-secondary)]">{c.summary}</div>
                    <a
                      href={c.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                    >
                      <span>{isMl ? "ഔദ്യോഗിക രേഖ കാണുക" : "Verify source"}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            </section>

            {ind?.public_servants && (
              <section className="px-4 py-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                  <UserCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  {isMl ? "6 കോർപറേഷൻ മേയർമാർ (2026)" : "Verified Kerala Corporation Mayors (2026)"}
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
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {isMl ? formatDistrictMl(c.name) : c.name}
                        </span>
                        <span className="ml-2 text-[11.5px] text-[var(--ink-secondary)]">{c.mayor}</span>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    </a>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3 pt-1 text-[11.5px]">
                  <a href={ind.public_servants.gad_transfers_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    {isMl ? "GAD IAS സ്ഥലംമാറ്റങ്ങൾ ↗" : "GAD IAS Transfers ↗"}
                  </a>
                  <a href={ind.public_servants.sec_members_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    {isMl ? "SEC വാർഡ് അംഗങ്ങൾ ↗" : "SEC Ward Members ↗"}
                  </a>
                  <a href={ind.public_servants.lsg_ombudsman_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                    {isMl ? "LSG ഓംബുഡ്സ്മാൻ ↗" : "LSG Ombudsman ↗"}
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
                  <span className="status-pill status-bill_pending">{isMl ? "പരിധി 142 അടി" : "SC Cap 142 ft"}</span>
                </div>
                <p className="m-0 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {isMl
                    ? "1895-ൽ നിർമിച്ച അണക്കെട്ട് (FRL 152 അടി; സുപ്രീം കോടതി പരിധി 142 അടി). വള്ളക്കടവ്, വണ്ടിപ്പെരിയാർ, ഇടുക്കി അണക്കെട്ട്, ചെറുതോണി, നേര്യമംഗലം, ആലുവ എന്നിവിടങ്ങളാണ് പെരിയാർ താഴ്‌വര."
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
                      {isMl ? "മാപ്പിൽ മുല്ലപ്പെരിയാർ കാണുക" : "Focus Mullaperiyar on Map"}
                    </button>
                  )}
                  <a
                    href="https://sdma.kerala.gov.in/dam-water-level/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                  >
                    <span>{isMl ? "KSDMA തത്സമയ ബുള്ളറ്റിൻ" : "KSDMA Live Bulletin"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </section>

            <section className="px-4 py-3">
              <div className="mb-2 flex items-center justify-between gap-2 text-[12px] font-bold text-[var(--ink-primary)]">
                <span>
                  {isMl ? `കേരളത്തിലെ അണക്കെട്ടുകൾ (${dams.length})` : `All Mapped Kerala Dams (${dams.length})`}
                </span>
                {dams.length > 18 && (
                  <button
                    type="button"
                    onClick={() => setShowAllDams((v) => !v)}
                    className="border-0 bg-transparent p-0 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    {showAllDams
                      ? isMl
                        ? "ചുരുക്കി കാണുക"
                        : "Show top 18"
                      : isMl
                        ? `എല്ലാം കാണുക (${dams.length})`
                        : `Show all ${dams.length}`}
                  </button>
                )}
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {visibleDams.map((d) => (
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
                      <div className="truncate font-semibold text-[var(--ink-primary)]">
                        {isMl && d.titleMl ? d.titleMl : d.title}
                      </div>
                      <div className="truncate text-[11.5px] text-[var(--ink-secondary)]">
                        {isMl && d.subtitleMl ? d.subtitleMl : d.subtitle}
                      </div>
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
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    {isMl ? "നവംബർ 2026 സൂചന" : ind.gold_rates.as_of}
                  </span>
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
              <section className="px-4 py-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="min-w-0 text-[12px] font-bold text-[var(--ink-primary)]">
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
          </>
        )}

        {/* TAB 5: CIVIC INDICATORS + PUBLIC HEALTHCARE (KASP/eHealth) & WELFARE RIGHTS */}
        {tab === "stats" && (
          <>
            <div className="flex flex-wrap items-center gap-1.5 bg-[var(--bg-ground)]/60 px-4 py-2.5">
              <button
                type="button"
                aria-pressed={civicView === "indicators"}
                onClick={() => setCivicView("indicators")}
                className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                  civicView === "indicators"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {isMl ? "കേരള സൂചികകൾ" : "Kerala Indicators"}
              </button>
              <button
                type="button"
                aria-pressed={civicView === "welfare"}
                onClick={() => setCivicView("welfare")}
                className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                  civicView === "welfare"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {isMl ? "ആരോഗ്യം, KASP & ക്ഷേമം" : "Health, KASP & Welfare"}
              </button>
            </div>

            {civicView === "welfare" && (
              <div className="px-4 py-3.5">
                <CitizenWelfarePanel lang={lang} asOfDate={summary?.as_of_date} />
              </div>
            )}

            {civicView === "indicators" && ind && (
              <>
            {/* Vital Statistics: Birth Rate, Death Rate, IMR & TFR (SPB ER2024 / SRS) */}
            {ind.vital_statistics && (
              <section className="px-4 py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                    <Activity className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                    <span>{isMl ? "ജനന-മരണ നിരക്ക് & ജനസംഖ്യാ സൂചികകൾ (SRS)" : "Kerala Birth Rate, Death Rate & Vital Stats (SRS)"}</span>
                  </span>
                  <a
                    href={ind.vital_statistics.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                  >
                    {isMl ? "SPB ER2024 ↗" : "SPB ER2024 ↗"}
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-y-2 sm:grid-cols-4 sm:gap-y-0 sm:divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2 text-center">
                  <div className="min-w-0 px-1">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "ജനന നിരക്ക്" : "Birth Rate"}</div>
                    <div className="tabular-nums text-[14px] font-bold text-[var(--accent-primary)]">
                      {ind.vital_statistics.birth_rate_per_1000}
                    </div>
                    <div className="tabular-nums text-[9.5px] text-[var(--ink-muted)]">
                      {isMl ? `ഇന്ത്യ: ${ind.vital_statistics.india_birth_rate_per_1000}` : `IN: ${ind.vital_statistics.india_birth_rate_per_1000}`}
                    </div>
                  </div>
                  <div className="min-w-0 px-1">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "മരണ നിരക്ക്" : "Death Rate"}</div>
                    <div className="tabular-nums text-[14px] font-bold text-[var(--ink-primary)]">
                      {ind.vital_statistics.death_rate_per_1000.toFixed(1)}
                    </div>
                    <div className="tabular-nums text-[9.5px] text-[var(--ink-muted)]">
                      {isMl ? `ഇന്ത്യ: ${ind.vital_statistics.india_death_rate_per_1000.toFixed(1)}` : `IN: ${ind.vital_statistics.india_death_rate_per_1000.toFixed(1)}`}
                    </div>
                  </div>
                  <div className="min-w-0 px-1">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "ശിശുമരണ നിരക്ക്" : "Infant Mort."}</div>
                    <div className="tabular-nums text-[14px] font-bold text-[var(--accent-primary)]">
                      {ind.vital_statistics.imr_per_1000}
                    </div>
                    <div className="tabular-nums text-[9.5px] text-[var(--ink-muted)]">
                      {isMl ? `ഇന്ത്യ: ${ind.vital_statistics.india_imr_per_1000}` : `IN: ${ind.vital_statistics.india_imr_per_1000}`}
                    </div>
                  </div>
                  <div className="min-w-0 px-1">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "ഫെർട്ടിലിറ്റി (TFR)" : "Fertility (TFR)"}</div>
                    <div className="tabular-nums text-[14px] font-bold text-[var(--accent-earth)]">
                      {ind.vital_statistics.tfr}
                    </div>
                    <div className="tabular-nums text-[9.5px] text-[var(--ink-muted)]">
                      {isMl ? `ഇന്ത്യ: ${ind.vital_statistics.india_tfr.toFixed(1)}` : `IN: ${ind.vital_statistics.india_tfr.toFixed(1)}`}
                    </div>
                  </div>
                </div>
                <p className="m-0 text-[11px] leading-snug text-[var(--ink-secondary)]">
                  {isMl
                    ? "1,000 പേർക്ക് 13.2 ജനനവും 7.0 മരണവുമാണ് കേരളത്തിൽ (സ്വാഭാവിക വളർച്ച: 6.2). ഒറ്റ അക്ക ശിശുമരണ നിരക്കുള്ള (6) ഇന്ത്യയിലെ ഏക വലിയ സംസ്ഥാനം. ഫെർട്ടിലിറ്റി നിരക്ക് (1.5) കുറയുന്നതിനാൽ കേരളം അതിവേഗം വയോജന സമൂഹമാകുന്നു."
                    : `${ind.vital_statistics.note} (Rates per 1,000 population; Natural Growth Rate: ${ind.vital_statistics.natural_growth_rate}).`}{" "}
                  <a
                    href={ind.vital_statistics.crs_portal_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                  >
                    {isMl ? "സേവന ജനന/മരണ രജിസ്ട്രേഷൻ ↗" : "Sevana Birth/Death CRS ↗"}
                  </a>
                </p>
              </section>
            )}

            {/* Forest Land, Indigenous Forest Rights & Human-Wildlife Safety Summary */}
            {ind.forest_st_conflicts && (
              <section className="px-4 py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                    <Trees className="h-3.5 w-3.5 shrink-0 text-[#15803d]" />
                    <span>{isMl ? "വനഭൂമി, ഗോത്ര വനാവകാശ സംരക്ഷണം & വന്യജീവി സുരക്ഷ" : "Forests, Indigenous Forest Rights & Wildlife Safety"}</span>
                  </span>
                  <a
                    href={ind.forest_st_conflicts.forest_portal_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                  >
                    {isMl ? "വനം വകുപ്പ് ↗" : "Forest Dept ↗"}
                  </a>
                </div>
                <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-1.5">
                  <div className="min-w-0 pr-1.5 sm:pr-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "ആകെ വനഭൂമി" : "Forest Area"}</div>
                    <div className="break-words tabular-nums text-[11.5px] sm:text-[13px] leading-tight font-bold">
                      {formatCount(ind.forest_st_conflicts.recorded_forest_sqkm)} km²
                    </div>
                  </div>
                  <div className="min-w-0 px-1.5 sm:px-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "സംരക്ഷിത മേഖല" : "Protected Areas"}</div>
                    <div className="break-words tabular-nums text-[11.5px] sm:text-[13px] leading-tight font-bold">
                      {ind.forest_st_conflicts.national_parks} NP · {ind.forest_st_conflicts.wildlife_sanctuaries} WLS
                    </div>
                  </div>
                  <div className="min-w-0 pl-1.5 sm:pl-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "വന്യജീവി ഹെൽപ്‌ലൈൻ" : "24x7 Helpline"}</div>
                    <div className="break-all tabular-nums text-[11px] sm:text-[12px] leading-tight font-bold text-[var(--accent-earth)]">
                      {ind.forest_st_conflicts.wildlife_helpline}
                    </div>
                  </div>
                </div>
                <p className="m-0 text-[11px] leading-snug text-[var(--ink-secondary)]">
                  {isMl
                    ? "2024 മാർച്ചിൽ വന്യജീവി-മനുഷ്യ സംഘർഷം സംസ്ഥാന സവിശേഷ ദുരന്തമായി പ്രഖ്യാപിച്ചു. ഇടമലക്കുടി, അട്ടപ്പാടി, അതിരപ്പിള്ളി, നിലമ്പൂർ, ആറളം തുടങ്ങിയ ഗോത്ര സമൂഹ ഊരുകൾ വനാവകാശ നിയമം 2006 (FRA) പ്രകാരം സംരക്ഷിക്കപ്പെടുന്നു."
                    : `${ind.forest_st_conflicts.state_disaster_note} ${ind.forest_st_conflicts.fra_st_note}`}{" "}
                  <a
                    href={ind.forest_st_conflicts.stdd_portal_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                  >
                    {isMl ? "ഗോത്ര വികസന വകുപ്പ് ↗" : "Tribal Dev. Dept ↗"}
                  </a>
                </p>
              </section>
            )}

            <section className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                  <Gauge className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  {isMl ? "കേരള MVD നിയമപരമായ വേഗപ്പരിധി" : "Kerala MVD Statutory Speed Limits"}
                </span>
                <span className="text-[10.5px] text-[var(--ink-muted)]">G.O. 2023/24</span>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {ind.speed_limits.rules.map((r) => {
                  const mlRow = SPEED_RULE_ML[r.limit_kmh];
                  return (
                    <div key={r.road} className="flex items-center justify-between gap-2 py-1.5">
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-[var(--ink-primary)]">
                          {isMl && mlRow ? mlRow.road : r.road}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {isMl && mlRow ? mlRow.note : r.note}
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 rounded-[4px] bg-[var(--accent-primary-soft)] px-2 py-0.5 text-[12px] font-bold text-[var(--accent-primary)]">
                        {r.limit_kmh} km/h
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* KSRTC Public Transport & Kochi Metro / Water Metro */}
            <section className="px-4 py-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="min-w-0 text-[12px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "കെ.എസ്.ആർ.ടി.സി (KSRTC) & പൊതുഗതാഗത ശൃംഖല" : "KSRTC Public Bus, Kochi Metro & Water Metro"}
                </span>
                <a href="https://onlineksrtcswift.com/" target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  {isMl ? "സ്വിഫ്റ്റ് ↗" : "KSRTC Swift ↗"}
                </a>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] py-1">
                <div className="min-w-0 pr-1.5 sm:pr-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "സ്റ്റോപ്പുകൾ" : "KSRTC Stops"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] font-bold">{formatCount(summary?.counts.ksrtc_live_stops ?? 463)}</div>
                </div>
                <div className="min-w-0 px-1.5 sm:px-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "റൂട്ടുകൾ" : "OD Routes"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] font-bold">{formatCount(summary?.counts.ksrtc_live_routes ?? 24944)}</div>
                </div>
                <div className="min-w-0 pl-1.5 sm:pl-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "വാട്ടർ മെട്രോ" : "Water Metro"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] font-bold">{isMl ? "81 ലക്ഷം+" : "8.1M+ riders"}</div>
                </div>
              </div>
              <p className="m-0 text-[11px] text-[var(--ink-secondary)]">
                {isMl
                  ? "KSRTC സ്വിഫ്റ്റ് തത്സമയ ഫീഡ്, കൊച്ചി മെട്രോ (25 സ്റ്റേഷൻ), കൊച്ചി വാട്ടർ മെട്രോ (10 ടെർമിനൽ) എന്നിവ സ്വയം പുതുക്കുന്നു."
                  : "Auto-synced from KSRTC Swift live network API, Kochi Metro GTFS (25 stations), and Kochi Water Metro (10 terminals)."}
              </p>
            </section>

            {/* BEVCO */}
            <section className="px-4 py-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="min-w-0 text-[12px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "ബെവ്കോ (BEVCO) മദ്യവിൽപന കണക്ക്" : "BEVCO Audited Liquor Sales"}
                </span>
                <a href={ind.bevco.source_url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  bevco.in ↗
                </a>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] py-1">
                <div className="min-w-0 pr-1.5 sm:pr-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "25–26 വിൽപന" : "FY 25–26 Sales"}</div>
                  <div className="break-words tabular-nums text-[11.5px] sm:text-[13.5px] leading-tight font-bold">₹{formatCount(Math.round(ind.bevco.fy2526_turnover_cr))} {isMl ? "കോടി" : "Cr"}</div>
                </div>
                <div className="min-w-0 px-1.5 sm:px-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "നികുതി വരുമാനം" : "State Tax"}</div>
                  <div className="break-words tabular-nums text-[11.5px] sm:text-[13.5px] leading-tight font-bold">₹{formatCount(Math.round(ind.bevco.fy2526_exchequer_cr))} {isMl ? "കോടി" : "Cr"}</div>
                </div>
                <div className="min-w-0 pl-1.5 sm:pl-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "ശാലകൾ" : "Outlets"}</div>
                  <div className="break-words tabular-nums text-[11.5px] sm:text-[13.5px] leading-tight font-bold">{ind.bevco.retail_outlets}</div>
                </div>
              </div>
            </section>

            {/* Narcotics / NDPS */}
            <section className="px-4 py-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--accent-earth-vivid)]" />
                  <span>{isMl ? "ലഹരിമരുന്ന് (NDPS) കേസുകൾ — പോലീസ് & എക്സൈസ്" : "Narcotics (NDPS) Cases Reported"}</span>
                </span>
                <a href={ind.narcotics_ndps.source_url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  SCRB ↗
                </a>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] py-1">
                <div className="min-w-0 pr-1.5 sm:pr-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "പോലീസ് 2025" : "Police 2025"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] font-bold">{formatCount(ind.narcotics_ndps.police_cases_2025)}</div>
                </div>
                <div className="min-w-0 px-1.5 sm:px-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "2026 (ജൂലൈ)" : "2026 (to Jul)"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] font-bold">{formatCount(ind.narcotics_ndps.police_cases_2026_jul)}</div>
                </div>
                <div className="min-w-0 pl-1.5 sm:pl-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "എക്സൈസ് 2025" : "Excise 2025*"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] font-bold">{formatCount(ind.narcotics_ndps.excise_cases_2025_aug)}</div>
                </div>
              </div>
              <p className="m-0 text-[11px] text-[var(--ink-secondary)]">
                {isMl
                  ? `ഓപ്പറേഷൻ ഡി-ഹണ്ട്: ${formatCount(ind.narcotics_ndps.dhunt_peak_week_cases)} കേസുകൾ / ${formatCount(ind.narcotics_ndps.dhunt_peak_week_arrests)} അറസ്റ്റ്. രഹസ്യ വിമുക്തി ഹെൽപ്‌ലൈൻ: 14405.`
                  : `Operation D-Hunt peak week: ${formatCount(ind.narcotics_ndps.dhunt_peak_week_cases)} cases / ${formatCount(ind.narcotics_ndps.dhunt_peak_week_arrests)} arrests. Anonymous Excise tip line: 14405.`}
              </p>
            </section>

            {/* Migration */}
            <section className="px-4 py-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="min-w-0 text-[12px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "പ്രവാസവും വിദ്യാർത്ഥി കുടിയേറ്റവും (KMS 2023)" : "Migration & Student Outflow (KMS 2023)"}
                </span>
                <a href={ind.migration_kms.source_url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline">
                  GIFT/NORKA ↗
                </a>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] py-1">
                <div className="min-w-0 pr-1.5 sm:pr-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "പ്രവാസികൾ" : "Emigrants"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] leading-tight font-bold">
                    {isMl ? `${Math.round(ind.migration_kms.total_emigrants_m * 10)} ലക്ഷം` : `${ind.migration_kms.total_emigrants_m}M`}
                  </div>
                </div>
                <div className="min-w-0 px-1.5 sm:px-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "വിദേശ വിദ്യാർത്ഥികൾ" : "Students Abroad"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] leading-tight font-bold">{formatCount(ind.migration_kms.student_emigrants)}</div>
                </div>
                <div className="min-w-0 pl-1.5 sm:pl-2">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "പ്രവാസി പണം" : "Inward Remit"}</div>
                  <div className="break-words tabular-nums text-[12px] sm:text-[13.5px] leading-tight font-bold">{isMl ? "₹2.17 ലക്ഷം കോടി" : "₹2.17L Cr"}</div>
                </div>
              </div>
              <p className="m-0 text-[11px] text-[var(--ink-secondary)]">
                {isMl
                  ? `വിദേശ പഠനത്തിന് പോകുന്നവർ 2018-ൽ ${formatCount(ind.migration_kms.student_emigrants_2018)} ആയിരുന്നത് ഇരട്ടിച്ചു; വിദേശ ട്യൂഷൻ ചെലവ് ₹${formatCount(Math.round(ind.migration_kms.outward_remittances_cr))} കോടി.`
                  : `Student outflow doubled from ${formatCount(ind.migration_kms.student_emigrants_2018)} (2018); outward tuition remittance ₹${formatCount(Math.round(ind.migration_kms.outward_remittances_cr))} Cr.`}
              </p>
            </section>

            {/* Statutory Devaswom Boards & Government Civic Bodies */}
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
                      <div className="truncate font-semibold text-[var(--ink-primary)]">
                        {isMl && f.titleMl ? f.titleMl : f.title}
                      </div>
                      <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                        {isMl && f.subtitleMl ? f.subtitleMl : f.subtitle}
                      </div>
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
                {isMl
                  ? `ആദ്യ ഘട്ടത്തിൽ ${ind.digital_resurvey.phase1_villages_done} വില്ലേജുകൾ (${ind.digital_resurvey.phase1_area_lakh_ha} ലക്ഷം ഹെക്ടർ) പൂർത്തിയായി (ആകെ ${formatCount(ind.digital_resurvey.total_kerala_villages)} വില്ലേജുകൾ).`
                  : `Phase 1 completed ${ind.digital_resurvey.phase1_villages_done} villages (${ind.digital_resurvey.phase1_area_lakh_ha} lakh ha) of ${formatCount(ind.digital_resurvey.total_kerala_villages)} villages.`}
              </p>
              {ind.agriculture_ecology && (
                <div className="flex items-start gap-1.5 text-[11.5px] text-[var(--ink-secondary)]">
                  <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1a6b3c]" />
                  <span>
                    {isMl
                      ? "കേരളത്തിലെ 65% മണ്ണും അമ്ലത്വമുള്ള ചെങ്കൽമണ്ണാണ് (pH 4.5–5.8); കുമ്മായവും ജൈവവളവും മണ്ണിന്റെ ഫലഭൂയിഷ്ഠത മെച്ചപ്പെടുത്തുന്നു."
                      : ind.agriculture_ecology.soil_profile}
                  </span>
                </div>
              )}
              <div className="border-t border-[var(--border-hairline)] pt-2">
                <div className="mb-1.5 text-[11.5px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "കേരള സർക്കാർ പൊതു അവധികൾ (2026–2027)" : "Kerala Gazette Public Holidays (2026–2027)"}
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {ind.holidays_2026_2027.map((h) => (
                    <div key={`${h.date}-${h.name}`} className="flex items-center justify-between gap-2 py-1">
                      <span className="min-w-0 break-words font-medium text-[var(--ink-primary)]">{isMl ? h.name_ml : h.name}</span>
                      <span className="shrink-0 tabular-nums text-[11px] font-semibold text-[var(--accent-primary)]">{h.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
              </>
            )}
          </>
        )}

        {/* TAB 6: AKSHAYA RTI FILING COSTS, GITHUB REPORTING & OFFICIAL HELPLINES */}
        {tab === "report" && (
          <>
            {akshaya && (
              <section className="px-4 py-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-bold text-[var(--ink-primary)]">
                    {isMl ? "അക്ഷയ കേന്ദ്രം വഴി RTI അപേക്ഷയും ഫീസും" : "File Kerala RTI — Online, Post, or Local Akshaya Centre"}
                  </span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2">
                  <div className="min-w-0 pr-1.5 sm:pr-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "സർക്കാർ RTI ഫീസ്" : "Govt RTI Fee"}</div>
                    <div className="break-words tabular-nums text-[12.5px] sm:text-[14px] font-bold text-[var(--accent-primary)]">₹{akshaya.statutory_fee_inr}</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "BPL: സൗജന്യം" : "BPL: ₹0 Free"}</div>
                  </div>
                  <div className="min-w-0 px-1.5 sm:px-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "അക്ഷയ സേവന ഫീസ്" : "Akshaya Service"}</div>
                    <div className="break-words tabular-nums text-[12.5px] sm:text-[14px] font-bold">~₹{akshaya.akshaya_base_service_fee_inr}</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">
                      {isMl ? `+₹${akshaya.akshaya_print_scan_per_page_inr}/പേജ് പ്രിന്റ്` : `+₹${akshaya.akshaya_print_scan_per_page_inr}/pg print`}
                    </div>
                  </div>
                  <div className="min-w-0 pl-1.5 sm:pl-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "പകർപ്പ് നിരക്ക്" : "Copy Charge"}</div>
                    <div className="break-words tabular-nums text-[12.5px] sm:text-[14px] font-bold">₹{akshaya.copy_fee_per_page_inr}/{isMl ? "പേജ്" : "pg"}</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">S.R.O. 790/21</div>
                  </div>
                </div>
                <p className="m-0 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
                  {isMl
                    ? "സർക്കാർ ഉത്തരവ് പ്രകാരം എല്ലാ അക്ഷയ കേന്ദ്രങ്ങളിലും ഔദ്യോഗിക നിരക്ക് പട്ടിക പ്രദർശിപ്പിക്കണം. BPL റേഷൻ കാർഡ് ഉടമകൾക്ക് RTI സെക്ഷൻ 7(5) പ്രകാരം ഫീസ് സൗജന്യമാണ്."
                    : akshaya.note}
                </p>
                <div className="flex flex-wrap gap-2 pt-0.5 text-[11.5px]">
                  <a
                    href={akshaya.akshaya_locator_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary)] px-2.5 py-1.5 font-semibold text-[var(--btn-primary-fg)] no-underline"
                  >
                    <span>{isMl ? "അടുത്തുള്ള അക്ഷയ കണ്ടെത്തുക" : "Locate Nearest Akshaya Centre"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={akshaya.state_rti_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1.5 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                  >
                    <span>{isMl ? "കേരള RTI പോർട്ടൽ" : "RTI Kerala Portal"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
                <div className="tabular-nums text-[10.5px] text-[var(--ink-muted)]">
                  {isMl ? "ട്രഷറി ഹെഡ്:" : "Treasury Head:"} {akshaya.treasury_head} · {isMl ? "അക്ഷയ ഹെൽപ്‌ലൈൻ:" : "Akshaya Helpline:"} {akshaya.akshaya_helpline}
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
                      navigator.clipboard
                        ?.writeText(issueTelemetry)
                        .then(() => {
                          setCopiedTel(true);
                          if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
                          copyTimerRef.current = window.setTimeout(() => setCopiedTel(false), 1800);
                        })
                        .catch(() => {});
                    }}
                    className="mt-1.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--accent-primary)]"
                  >
                    {copiedTel ? (isMl ? "പകർത്തി" : "Copied telemetry") : isMl ? "സാങ്കേതിക വിവരം പകർത്തുക" : "Copy zero-PII telemetry"}
                  </button>
                </details>
              )}
            </section>

            <section className="px-4 py-3">
              <div className="mb-2 text-[12px] font-bold text-[var(--ink-primary)]">
                {isMl ? "ഔദ്യോഗിക കേരള ഓൺലൈൻ പരാതി പോർട്ടലുകൾ" : "Official Kerala Online Reporting & Helpline Portals"}
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {(ind?.reporting_portals ?? []).map((p) => {
                  const mlP = PORTAL_ML[p.name];
                  return (
                    <a
                      key={p.name}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between gap-2 py-2 no-underline hover:bg-[var(--bg-hover)]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[var(--ink-primary)]">
                          {isMl && mlP ? mlP.name : p.name}
                        </div>
                        <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                          {isMl && mlP ? mlP.scope : p.scope} · <span className="tabular-nums font-medium">{p.contact}</span>
                        </div>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                    </a>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {tab === "pravasi" && (
          <div className="p-4">
            <CivicSlabTabPanel data={civicSlabs} lang={lang} tab="migration" />
          </div>
        )}

        {tab === "antidrug" && (
          <AntiDrugPanel
            lang={lang}
            cursor={cursor}
            defaultDistrict={defaultDistrict}
            onJumpTo={onJumpTo}
            onClose={onClose}
          />
        )}

        {tab === "vigilance" && (
          <VigilancePanel lang={lang} cursor={cursor} defaultDistrict={defaultDistrict} />
        )}
      </div>
    </aside>
  );
}
