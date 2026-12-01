import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CloudRain,
  Droplets,
  Mountain,
  PhoneCall,
  Radio,
  RotateCcw,
  Siren,
  X,
} from "lucide-react";
import { fetchCivicJson } from "../lib/civicCache";
import { formatCount, formatDistrictMl } from "../lib/formatters";
import type { Language, LiveWeatherSnapshot, SearchHit, SldcPowerGridSnapshot } from "../lib/types";
import { buildDrawerWhatsAppShare } from "../lib/whatsappShare";
import { WhatsAppShareBar } from "./WhatsAppShareBar";

export type SafetyTabId = "alerts" | "dams" | "helplines";

interface PointGeoJson {
  features: Array<{
    properties: Record<string, unknown>;
    geometry: { type?: string; coordinates: [number, number] };
  }>;
}

interface WeatherApiResponse {
  available?: boolean;
  districts?: LiveWeatherSnapshot[];
}

interface DisasterModeDrawerProps {
  open: boolean;
  lang: Language;
  dams?: SearchHit[];
  powerGrid?: SldcPowerGridSnapshot;
  initialTab?: SafetyTabId;
  onJumpTo: (hit: SearchHit) => void;
  onExitDisasterMode: () => void;
}

const KSDMA_BULLETINS = [
  {
    labelEn: "Rainfall 5-Day Map & 24h Report",
    labelMl: "മഴ മുന്നറിയിപ്പ് & 24 മണിക്കൂർ ഭൂപടം",
    url: "https://sdma.kerala.gov.in/rainfall-2/",
  },
  {
    labelEn: "Flood Alerts & Homescreen",
    labelMl: "പ്രളയ മുന്നറിയിപ്പ് പോർട്ടൽ",
    url: "https://sdma.kerala.gov.in/flood-homescreen/",
  },
  {
    labelEn: "Dam Water Levels & Rule Curves",
    labelMl: "അണക്കെട്ട് ജലനിരപ്പ് & മുന്നറിയിപ്പ്",
    url: "https://sdma.kerala.gov.in/dam-water-level/",
  },
  {
    labelEn: "Landslide Early Warning",
    labelMl: "ഉരുൾപൊട്ടൽ മുന്നറിയിപ്പ്",
    url: "https://sdma.kerala.gov.in/landslide-early-warning/",
  },
  {
    labelEn: "Lightning Warning",
    labelMl: "ഇടിമിന്നൽ മുന്നറിയിപ്പ്",
    url: "https://sdma.kerala.gov.in/lightning-warning/",
  },
  {
    labelEn: "Fisherman / Sea State Warning",
    labelMl: "മത്സ്യത്തൊഴിലാളി കടൽ മുന്നറിയിപ്പ്",
    url: "https://sdma.kerala.gov.in/sea-state/",
  },
  {
    labelEn: "Strong Wind Warning",
    labelMl: "ശക്തമായ കാറ്റ് മുന്നറിയിപ്പ്",
    url: "https://sdma.kerala.gov.in/windwarning/",
  },
  {
    labelEn: "KSDMA Daily Alerts",
    labelMl: "ദൈനംദിന ദുരന്തനിവാരണ അറിയിപ്പുകൾ",
    url: "https://sdma.kerala.gov.in/daily-alerts/",
  },
  {
    labelEn: "Dam Emergency Satellite Phones",
    labelMl: "അണക്കെട്ട് സാറ്റലൈറ്റ് ഫോൺ നമ്പറുകൾ",
    url: "https://sdma.kerala.gov.in/dam-emergency-satellite-phone-numbers/",
  },
  {
    labelEn: "KSDMA Trained Volunteers",
    labelMl: "പരിശീലനം നേടിയ സന്നദ്ധസേന (KSDMA)",
    url: "https://sdma.kerala.gov.in/list-of-trained-volunteers/",
  },
];

const NATIONAL_WARNING_PORTALS = [
  {
    labelEn: "NDMA Sachet (National CAP Alerts)",
    labelMl: "NDMA സചേത് (ദേശീയ ദുരന്ത മുന്നറിയിപ്പ്)",
    noteEn: "Common Alerting Protocol multi-hazard warnings",
    noteMl: "ദേശീയ ദുരന്തനിവാരണ അതോറിറ്റി (CAP) തത്സമയ അലേർട്ടുകൾ",
    url: "https://sachet.ndma.gov.in/",
  },
  {
    labelEn: "IMD Thiruvananthapuram Radar & Warnings",
    labelMl: "IMD തിരുവനന്തപുരം കാലാവസ്ഥാ കേന്ദ്രം",
    noteEn: "Official district red/orange/yellow alerts & nowcasts",
    noteMl: "ജില്ലാതല റെഡ്/ഓറഞ്ച്/യെല്ലോ അലേർട്ടുകളും തത്സമയ റഡാറും",
    url: "https://mausam.imd.gov.in/thiruvananthapuram/",
  },
  {
    labelEn: "INCOIS Coastal & Tsunami Alerts",
    labelMl: "INCOIS തീരദേശ & സുനാമി മുന്നറിയിപ്പ്",
    noteEn: "High-wave, swell surge & tsunami early warnings",
    noteMl: "കടലാക്രമണം, ഉയർന്ന തിരമാല & സുനാമി മുന്നറിയിപ്പുകൾ",
    url: "https://incois.gov.in/",
  },
  {
    labelEn: "ISRO Bhuvan Disaster Flood Maps",
    labelMl: "ISRO ഭുവൻ ഉപഗ്രഹ പ്രളയ ഭൂപടങ്ങൾ",
    noteEn: "NRSC satellite flood inundation & landslide tracking",
    noteMl: "NRSC ഉപഗ്രഹ പ്രളയ-ഉരുൾപൊട്ടൽ നിരീക്ഷണ ഭൂപടങ്ങൾ",
    url: "https://bhuvan-app1.nrsc.gov.in/disaster/disaster.php",
  },
  {
    labelEn: "ARSI Amateur / HAM Radio Emergency Net",
    labelMl: "ARSI അമേച്വർ / ഹാം റേഡിയോ ശൃംഖല",
    noteEn: "Volunteer HF/VHF radio backup during telecom blackouts",
    noteMl: "ടെലികോം തടസ്സങ്ങളിൽ സന്നദ്ധ HF/VHF റേഡിയോ ആശയവിനിമയം",
    url: "https://arsi.info/",
  },
  {
    labelEn: "GDACS Global Disaster Alerts",
    labelMl: "GDACS ആഗോള ദുരന്ത നിരീക്ഷണം",
    noteEn: "UN / EC cyclone, flood & earthquake coordination feed",
    noteMl: "യു.എൻ ചുഴലിക്കാറ്റ്, പ്രളയ & ഭൂചലന മുന്നറിയിപ്പ് ഫീഡ്",
    url: "https://www.gdacs.org/",
  },
];

export function DisasterModeDrawer({
  open,
  lang,
  dams = [],
  powerGrid,
  initialTab = "alerts",
  onJumpTo,
  onExitDisasterMode,
}: DisasterModeDrawerProps) {
  const isMl = lang === "ml";
  const [tab, setTab] = useState<SafetyTabId>(initialTab);
  const [showAllDams, setShowAllDams] = useState(false);
  const [districtsWx, setDistrictsWx] = useState<LiveWeatherSnapshot[]>([]);
  const [damsFc, setDamsFc] = useState<PointGeoJson | null>(null);
  const [landslidesFc, setLandslidesFc] = useState<PointGeoJson | null>(null);

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const ac = new AbortController();
    fetch("/api/kerala-weather", { signal: ac.signal })
      .then((r) => (r.ok ? (r.json() as Promise<WeatherApiResponse>) : null))
      .then((data) => {
        if (!ac.signal.aborted && Array.isArray(data?.districts)) {
          const normalized: LiveWeatherSnapshot[] = data.districts.map((raw) => ({
            ...raw,
            kind: "weather",
            district: raw.district || raw.name,
            sourceUrl: raw.sourceUrl || "https://mausam.imd.gov.in/thiruvananthapuram/",
          }));
          setDistrictsWx(normalized);
        }
      })
      .catch(() => {});

    Promise.all([
      fetchCivicJson<PointGeoJson>("/data/dams.geojson", { features: [] }),
      fetchCivicJson<PointGeoJson>("/data/landslides.geojson", { features: [] }),
    ]).then(([dams, ls]) => {
      if (ac.signal.aborted) return;
      setDamsFc(dams);
      setLandslidesFc(ls);
    });

    return () => ac.abort();
  }, [open]);

  const sortedWeather = useMemo(
    () =>
      [...districtsWx].sort(
        (a, b) =>
          (b.rainMm ?? 0) - (a.rainMm ?? 0) ||
          (b.todayRainMm ?? 0) - (a.todayRainMm ?? 0) ||
          (b.rainProbPct ?? 0) - (a.rainProbPct ?? 0),
      ),
    [districtsWx],
  );

  const alertDams = useMemo(() => {
    const rank = (al: string) => {
      const lower = al.toLowerCase();
      if (lower.includes("red")) return 0;
      if (lower.includes("orange")) return 1;
      if (lower.includes("blue")) return 2;
      return 3;
    };
    return (damsFc?.features ?? [])
      .filter((d) => {
        const al = String(d.properties.alert ?? "").toLowerCase();
        return (
          Boolean(d.properties.is_mullaperiyar) ||
          al.includes("red") ||
          al.includes("orange") ||
          al.includes("blue")
        );
      })
      .sort((a, b) => rank(String(a.properties.alert ?? "")) - rank(String(b.properties.alert ?? "")));
  }, [damsFc]);

  const topLandslideDistricts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of landslidesFc?.features ?? []) {
      const dist = String(f.properties.district ?? "").trim();
      if (dist) counts.set(dist, (counts.get(dist) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [landslidesFc]);

  if (!open) return null;

  const mullaperiyarHit = dams.find((d) => d.id === "mullaperiyar-watch");
  const visibleDams = showAllDams ? dams : dams.slice(0, 18);
  const reservoirs = (powerGrid?.reservoirs ?? []).filter((r) => r.storage_pct !== null);
  const safetyTabs: Array<{ id: SafetyTabId; labelEn: string; labelMl: string; icon: typeof CloudRain }> = [
    { id: "alerts", labelEn: "Alerts & Rain", labelMl: "മുന്നറിയിപ്പ്", icon: CloudRain },
    { id: "dams", labelEn: "Dams & Storage", labelMl: "അണക്കെട്ടുകൾ", icon: Droplets },
    { id: "helplines", labelEn: "Helplines", labelMl: "ഹെൽപ്പ്‌ലൈൻ", icon: PhoneCall },
  ];

  return (
    <aside
      aria-label={isMl ? "സുരക്ഷയും അണക്കെട്ടും" : "Safety, Weather & Dams"}
      lang={lang}
      className="atlas-float animate-sheet-left lg:animate-sheet-right fixed bottom-2.5 lg:bottom-12 left-[64px] right-2 lg:left-auto lg:right-[82px] top-[56px] min-[900px]:top-[60px] z-40 min-[900px]:z-30 flex lg:w-[440px] flex-col overflow-hidden rounded-[12px] border-amber-600/50"
    >
      <header className="border-b border-amber-600/30 bg-amber-500/10 px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-[4px] bg-amber-700 px-2 py-0.5 text-[11px] font-bold text-white">
              <Siren className="h-3 w-3" />
              <span>{isMl ? "സുരക്ഷാ മോഡ് സജീവം" : "SAFETY & WEATHER MODE ACTIVE"}</span>
            </div>
            <h2 className="mt-1 mb-0 text-[16px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "സുരക്ഷയും അണക്കെട്ടും" : "Safety, Weather & Dams"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onExitDisasterMode}
            aria-label={isMl ? "സുരക്ഷാ മോഡ് അടയ്ക്കുക" : "Close Safety & Dams"}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="text-[var(--ink-secondary)]">
            {isMl
              ? "മഴ റഡാർ, അണക്കെട്ട്, ഉരുൾപൊട്ടൽ, ദേശീയപാത & മെഡിക്കൽ കോളേജ് സജീവം"
              : "Active: Rain Radar, Dams, Landslides, Highways & Medical Colleges"}
          </span>
          <button
            type="button"
            onClick={onExitDisasterMode}
            className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{isMl ? "സാധാരണ മോഡ്" : "Restore Layers"}</span>
          </button>
        </div>

        <WhatsAppShareBar
          payload={buildDrawerWhatsAppShare("disaster", lang, { activeDamAlerts: alertDams.length })}
          lang={lang}
          compact
          labelEn="Share Live Alerts on WhatsApp"
          labelMl="മുന്നറിയിപ്പ് വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"
          className="mt-2"
        />
      </header>

      <div
        role="tablist"
        aria-label={isMl ? "സുരക്ഷാ വിഭാഗങ്ങൾ" : "Safety & Dams sections"}
        className="grid grid-cols-3 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/60"
      >
        {safetyTabs.map(({ id, labelEn, labelMl, icon: Icon }) => {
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
                  ? "border-amber-600 bg-[var(--bg-surface)] text-amber-700 dark:text-amber-400"
                  : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-full truncate">{isMl ? labelMl : labelEn}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 divide-y divide-[var(--border-hairline)] overflow-y-auto overscroll-contain">
        {/* 1. Emergency Helplines (Always pinned in Alerts & Helplines) */}
        {(tab === "alerts" || tab === "helplines") && (
        <section className="bg-[var(--bg-ground)]/50 px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--st-pending-fg)]">
            <PhoneCall className="h-3.5 w-3.5" />
            <span>{isMl ? "അടിയന്തര ഹെൽപ്‌ലൈനുകൾ (24×7)" : "24×7 Emergency Helplines"}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold tabular-nums">
            <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 border border-[var(--border-hairline)]">
              {isMl ? "സംസ്ഥാന കൺട്രോൾ (SEOC):" : "SEOC:"} <strong>1070</strong>
            </span>
            <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 border border-[var(--border-hairline)]">
              {isMl ? "ജില്ലാ കൺട്രോൾ (DEOC):" : "DEOC:"} <strong>1077</strong>
            </span>
            <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 border border-[var(--border-hairline)]">
              {isMl ? "പോലീസ്/അടിയന്തരം:" : "ERSS:"} <strong>112</strong>
            </span>
            <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 border border-[var(--border-hairline)]">
              {isMl ? "ആംബുലൻസ്:" : "Ambulance:"} <strong>108</strong>
            </span>
            <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 border border-[var(--border-hairline)]">
              {isMl ? "തീരദേശ സേന:" : "Coast Guard:"} <strong>1554</strong>
            </span>
          </div>
        </section>
        )}

        {/* 2. All 14 Districts Live Rainfall & IMD Severity Grid */}
        {tab === "alerts" && (
        <section className="px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h3 className="m-0 flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
              <CloudRain className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span>{isMl ? "14 ജില്ലകളിലെ തത്സമയ മഴ & കാലാവസ്ഥ" : "All 14 Districts Live Rainfall & Weather"}</span>
            </h3>
            <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">IMD ≥64.5 mm</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {sortedWeather.map((w) => {
              const todayMm = w.todayRainMm ?? 0;
              const isHeavy = todayMm >= 64.5 || w.rainMm >= 15;
              const isModerate = !isHeavy && (todayMm >= 20 || w.rainMm >= 5);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() =>
                    onJumpTo({
                      id: w.id,
                      title: w.name,
                      subtitle: `${w.district} · Weather`,
                      kind: "district",
                      lon: w.lon,
                      lat: w.lat,
                      zoom: 10.6,
                      payload: w,
                    })
                  }
                  className={`flex min-w-0 flex-col overflow-hidden rounded-[6px] border p-2 text-left transition-colors cursor-pointer ${
                    isHeavy
                      ? "border-red-500/60 bg-red-500/10 hover:bg-red-500/15"
                      : isModerate
                        ? "border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/15"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <div className="flex min-w-0 items-center justify-between gap-1">
                    <span className="min-w-0 truncate text-[12px] font-semibold text-[var(--ink-primary)]">
                      {isMl ? formatDistrictMl(w.name) : w.name}
                    </span>
                    <span className="shrink-0 tabular-nums text-[11px] font-bold text-[var(--ink-primary)]">
                      {todayMm.toFixed(1)} mm
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-[var(--ink-secondary)] tabular-nums">
                    <span>{w.tempC !== null ? `${Math.round(w.tempC)}°C` : "—"}</span>
                    <span>
                      {isHeavy
                        ? isMl
                          ? "കനത്ത മഴ"
                          : "Heavy"
                        : isModerate
                          ? isMl
                            ? "മിതമായ മഴ"
                            : "Moderate"
                          : isMl
                            ? "സാധാരണ"
                            : "Normal"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
        )}

        {/* 2b. GSI Landslide Hotspots (in Alerts tab) */}
        {tab === "alerts" && topLandslideDistricts.length > 0 && (
          <section className="px-4 py-3">
            <h3 className="m-0 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
              <Mountain className="h-3.5 w-3.5 text-[var(--st-pending-fg)]" />
              <span>{isMl ? "ഉരുൾപൊട്ടൽ സാധ്യതാ മേഖലകൾ (GSI)" : "GSI Landslide Hazard Hotspots"}</span>
            </h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {topLandslideDistricts.map(([dist, cnt]) => (
                <span
                  key={dist}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] tabular-nums"
                >
                  {isMl ? formatDistrictMl(dist) : dist}: {cnt}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* 3. Dams & Hydel Reservoirs (Unified in Dams tab — no more Dams inside Budget!) */}
        {tab === "dams" && (
        <>
          <section className="px-4 py-3.5">
            <div className="border-l-2 border-[var(--accent-earth-vivid)] pl-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="min-w-0 text-[13px] font-bold text-[var(--ink-primary)]">
                  {isMl ? "മുല്ലപ്പെരിയാർ അണക്കെട്ട് നിരീക്ഷണം" : "Mullaperiyar Dam Focus Watch"}
                </span>
                <span className="shrink-0 status-pill status-bill_pending">{isMl ? "പരിധി 142 അടി" : "SC Cap 142 ft"}</span>
              </div>
              <p className="m-0 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                {isMl
                  ? "1895-ൽ നിർമിച്ച അണക്കെട്ട് (FRL 152 അടി; സുപ്രീം കോടതി പരിധി 142 അടി). വള്ളക്കടവ്, വണ്ടിപ്പെരിയാർ, ഇടുക്കി അണക്കെട്ട്, ചെറുതോണി, നേര്യമംഗലം, ആലുവ എന്നിവിടങ്ങളാണ് പെരിയാർ താഴ്‌വര."
                  : "1895 masonry dam on the Periyar River (FRL 152 ft, Supreme Court permissible cap 142 ft). Downstream corridor: Vallakkadavu, Vandiperiyar, Idukki, Cheruthoni, Neriamangalam, Aluva."}
              </p>
              <div className="flex flex-wrap gap-2 pt-0.5">
                {mullaperiyarHit && (
                  <button
                    type="button"
                    onClick={() => onJumpTo(mullaperiyarHit)}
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

          {reservoirs.length > 0 && (
            <section className="px-4 py-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h3 className="m-0 min-w-0 text-[12px] font-semibold text-[var(--ink-primary)]">
                  {isMl ? "KSEB ജലവൈദ്യുത റിസർവോയർ സംഭരണം (SLDC)" : "KSEB Hydel Reservoir Storage (SLDC)"}
                </h3>
                {typeof powerGrid?.hydro_storage_pct === "number" && (
                  <span className="shrink-0 tabular-nums text-[11px] font-bold text-[var(--accent-primary)]">
                    {powerGrid.hydro_storage_pct}% {isMl ? "ആകെ" : "total"}
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {reservoirs.map((r) => (
                  <div key={r.name} className="space-y-0.5 text-[11.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[var(--ink-primary)]">{r.name}</span>
                      <span className="tabular-nums shrink-0 font-semibold text-[var(--ink-secondary)]">
                        {r.storage_pct}%{typeof r.generation_capability_mu === "number" ? ` · ${r.generation_capability_mu} MU` : ""}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-primary)]"
                        style={{ width: `${Math.min(100, Math.max(0, r.storage_pct ?? 0))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

        <section className="px-4 py-3 space-y-2.5">
          <div>
            <h3 className="m-0 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
              <Droplets className="h-3.5 w-3.5 text-[var(--st-stayed-fg)]" />
              <span>
                {isMl
                  ? `അണക്കെട്ട് നിരീക്ഷണം (${formatCount(damsFc?.features.length ?? 0)} എണ്ണം)`
                  : `Monitored Dams & Alerts (${formatCount(damsFc?.features.length ?? 0)} total)`}
              </span>
            </h3>
            <div className="mt-1.5 space-y-1.5">
              {alertDams.slice(0, 6).map((d) => {
                const p = d.properties;
                const coords = d.geometry?.coordinates;
                if (!coords || coords.length < 2) return null;
                const [lon, lat] = coords;
                const dName = String(p.name ?? "Dam");
                const dId = String(p.id ?? dName);
                const pct = p.storage_pct !== undefined && p.storage_pct !== null ? Number(p.storage_pct) : null;
                const rawAlert = String(p.alert ?? "Watch");
                const lowerAlert = rawAlert.toLowerCase();
                const alertLevel = lowerAlert.includes("red")
                  ? "red"
                  : lowerAlert.includes("orange")
                    ? "orange"
                    : lowerAlert.includes("blue")
                      ? "blue"
                      : "watch";
                const alertMl =
                  alertLevel === "red"
                    ? "റെഡ് അലേർട്ട്"
                    : alertLevel === "orange"
                      ? "ഓറഞ്ച് അലേർട്ട്"
                      : alertLevel === "blue"
                        ? "ബ്ലൂ അലേർട്ട്"
                        : "നിരീക്ഷണം";
                const cardTone =
                  alertLevel === "red"
                    ? "border-red-500/50 bg-red-500/10 hover:bg-red-500/15"
                    : alertLevel === "orange"
                      ? "border-orange-500/50 bg-orange-500/10 hover:bg-orange-500/15"
                      : alertLevel === "blue"
                        ? "border-blue-500/50 bg-blue-500/10 hover:bg-blue-500/15"
                        : "border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/15";
                const dotColor =
                  alertLevel === "red"
                    ? "bg-[#dc2626]"
                    : alertLevel === "orange"
                      ? "bg-[#ea580c]"
                      : alertLevel === "blue"
                        ? "bg-[#2563eb]"
                        : "bg-[#d97706]";
                const badgeTone =
                  alertLevel === "red"
                    ? "bg-[#dc2626] text-white"
                    : alertLevel === "orange"
                      ? "bg-[#c2410c] text-white"
                      : alertLevel === "blue"
                        ? "bg-[#1d4ed8] text-white"
                        : "bg-amber-700 text-white";
                return (
                  <button
                    key={dId}
                    type="button"
                    onClick={() =>
                      onJumpTo({
                        id: dId,
                        title: dName,
                        subtitle: `${String(p.district ?? "")} · ${rawAlert}`,
                        kind: "dam",
                        lon,
                        lat,
                        zoom: 12.2,
                        payload: {
                          kind: "dam",
                          id: dId,
                          name: dName,
                          district: String(p.district ?? ""),
                          source: String(p.source ?? "KSDMA"),
                          isMullaperiyar: Boolean(p.is_mullaperiyar),
                          storagePct: pct,
                          waterLevel: p.water_level !== undefined && p.water_level !== null ? Number(p.water_level) : null,
                          frl: p.frl !== undefined && p.frl !== null ? Number(p.frl) : null,
                          alert: String(p.alert ?? "Normal"),
                          date: String(p.date ?? ""),
                          remarks: String(p.remarks ?? ""),
                          sourceUrl: String(p.source_url ?? "https://sdma.kerala.gov.in/dam-water-level/"),
                          lon,
                          lat,
                        },
                      })
                    }
                    className={`flex w-full items-center justify-between gap-2 rounded-[6px] border px-2.5 py-2 text-left transition-colors cursor-pointer ${cardTone}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${dotColor}`}
                        />
                        <span className="truncate text-[12px] font-semibold text-[var(--ink-primary)]">{dName}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                        <span>{isMl ? formatDistrictMl(String(p.district ?? "")) : String(p.district ?? "")}</span>
                        <span className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11px] font-semibold leading-none ${badgeTone}`}>
                          {isMl ? alertMl : rawAlert}
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                  </button>
                );
              })}
            </div>
          </div>

          {dams.length > 0 && (
            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px] font-semibold text-[var(--ink-primary)]">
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
                    onClick={() => onJumpTo(d)}
                    className="flex w-full items-center justify-between gap-2 py-2 text-left hover:bg-[var(--bg-hover)] bg-transparent border-0 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-semibold text-[var(--ink-primary)]">
                        {isMl && d.titleMl ? d.titleMl : d.title}
                      </div>
                      <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                        {isMl && d.subtitleMl ? d.subtitleMl : d.subtitle}
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
        </>
        )}

        {/* 4. Official KSDMA Live Bulletins */}
        {tab === "helplines" && (
        <>
        <section className="px-4 py-3">
          <h3 className="m-0 text-[12px] font-semibold text-[var(--ink-primary)]">
            {isMl ? "ഔദ്യോഗിക KSDMA തത്സമയ മുന്നറിയിപ്പുകൾ" : "Official KSDMA Live Bulletins (sdma.kerala.gov.in)"}
          </h3>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {KSDMA_BULLETINS.map((b) => (
              <a
                key={b.url}
                href={b.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-[12px] font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <span className="truncate">{isMl ? b.labelMl : b.labelEn}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              </a>
            ))}
          </div>
        </section>

        {/* 5. National & Satellite Early-Warning Portals */}
        <section className="px-4 py-3 space-y-2">
          <h3 className="m-0 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
            <Radio className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>
              {isMl
                ? "ദേശീയ & ഉപഗ്രഹ ദുരന്ത മുന്നറിയിപ്പ് പോർട്ടലുകൾ"
                : "National & Satellite Early-Warning Portals"}
            </span>
          </h3>

          <div className="space-y-1.5">
            {NATIONAL_WARNING_PORTALS.map((res) => (
              <a
                key={res.url}
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 no-underline hover:border-[var(--accent-primary)]"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[var(--ink-primary)]">
                    {isMl ? res.labelMl : res.labelEn}
                  </div>
                  <div className="mt-0.5 text-[12px] leading-snug text-[var(--ink-secondary)]">
                    {isMl ? res.noteMl : res.noteEn}
                  </div>
                </div>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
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
