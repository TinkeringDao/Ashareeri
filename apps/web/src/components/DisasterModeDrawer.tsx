import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CloudRain,
  Download,
  Droplets,
  Mountain,
  PhoneCall,
  Radio,
  RotateCcw,
  X,
} from "lucide-react";
import { fetchCivicJson } from "../lib/civicCache";
import {
  buildDisasterKmlExport,
  buildDisasterTakCotXmlExport,
  formatCount,
  formatDistrictMl,
  type DisasterExportPoint,
} from "../lib/formatters";
import type { Language, LiveWeatherSnapshot, SearchHit } from "../lib/types";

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

const MOBILIZATION_RESOURCES = [
  {
    labelEn: "OpenTAKServer (ATAK / iTAK / WinTAK)",
    labelMl: "OpenTAKServer (ATAK / iTAK / WinTAK)",
    noteEn: "Open-source TAK server for live field map & team sync",
    noteMl: "ഫീൽഡ് ടീമുകൾക്കുള്ള ഓപ്പൺ സോഴ്‌സ് TAK സെർവർ",
    url: "https://docs.opentakserver.io/",
  },
  {
    labelEn: "Meshtastic Off-Grid Radio (IN865)",
    labelMl: "Meshtastic ഓഫ്-ഗ്രിഡ് ലോറ റേഡിയോ (IN865)",
    noteEn: "865–867 MHz license-free LoRa mesh when cell towers fail",
    noteMl: "മൊബൈൽ ടവർ നിലച്ചാൽ 865–867 MHz ഓഫ്-ഗ്രിഡ് മെഷ് സന്ദേശങ്ങൾ",
    url: "https://meshtastic.org/",
  },
  {
    labelEn: "Organic Maps (Offline Kerala Maps)",
    labelMl: "Organic Maps (ഓഫ്‌ലൈൻ കേരള മാപ്പ്)",
    noteEn: "Offline vector maps & KML import with zero internet",
    noteMl: "ഇന്റർനെറ്റില്ലാതെ പ്രവർത്തിക്കുന്ന ഓഫ്‌ലൈൻ ഭൂപടവും KML ഇമ്പോർട്ടും",
    url: "https://organicmaps.app/",
  },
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

function triggerClientDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function DisasterModeDrawer({
  open,
  lang,
  onJumpTo,
  onExitDisasterMode,
}: DisasterModeDrawerProps) {
  const isMl = lang === "ml";
  const [districtsWx, setDistrictsWx] = useState<LiveWeatherSnapshot[]>([]);
  const [damsFc, setDamsFc] = useState<PointGeoJson | null>(null);
  const [landslidesFc, setLandslidesFc] = useState<PointGeoJson | null>(null);
  const [universitiesFc, setUniversitiesFc] = useState<PointGeoJson | null>(null);
  const [airportsFc, setAirportsFc] = useState<PointGeoJson | null>(null);
  const [ksrtcFc, setKsrtcFc] = useState<PointGeoJson | null>(null);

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
      fetchCivicJson<PointGeoJson>("/data/universities.geojson", { features: [] }),
      fetchCivicJson<PointGeoJson>("/data/airports.geojson", { features: [] }),
      fetchCivicJson<PointGeoJson>("/data/ksrtc-hubs.geojson", { features: [] }),
    ]).then(([dams, ls, univs, airports, ksrtc]) => {
      if (ac.signal.aborted) return;
      setDamsFc(dams);
      setLandslidesFc(ls);
      setUniversitiesFc(univs);
      setAirportsFc(airports);
      setKsrtcFc(ksrtc);
    });

    return () => ac.abort();
  }, [open]);

  const exportPoints = useMemo<DisasterExportPoint[]>(() => {
    const pts: DisasterExportPoint[] = [];
    for (const f of damsFc?.features ?? []) {
      const [lon, lat] = f.geometry?.coordinates ?? [];
      pts.push({
        id: String(f.properties.id ?? f.properties.name ?? "dam"),
        name: String(f.properties.name ?? "Dam"),
        category: "dam",
        district: String(f.properties.district ?? "Kerala"),
        lat: Number(lat),
        lon: Number(lon),
        detail: String(f.properties.alert ?? "Monitored"),
      });
    }
    for (const f of landslidesFc?.features ?? []) {
      const [lon, lat] = f.geometry?.coordinates ?? [];
      pts.push({
        id: String(f.properties.id ?? f.properties.name ?? "ls"),
        name: String(f.properties.name ?? f.properties.location ?? "Landslide Point"),
        category: "landslide",
        district: String(f.properties.district ?? "Kerala"),
        lat: Number(lat),
        lon: Number(lon),
        detail: String(f.properties.year ?? f.properties.type ?? "GSI Hazard"),
      });
    }
    for (const f of universitiesFc?.features ?? []) {
      const cat = String(f.properties.category ?? "").toLowerCase();
      if (!cat.includes("medical")) continue;
      const [lon, lat] = f.geometry?.coordinates ?? [];
      pts.push({
        id: String(f.properties.id ?? f.properties.name ?? "med"),
        name: String(f.properties.name ?? "Govt Medical College"),
        category: "medical",
        district: String(f.properties.district ?? "Kerala"),
        lat: Number(lat),
        lon: Number(lon),
        detail: "Government Medical College",
      });
    }
    for (const f of airportsFc?.features ?? []) {
      const [lon, lat] = f.geometry?.coordinates ?? [];
      pts.push({
        id: String(f.properties.id ?? f.properties.iata ?? f.properties.name ?? "air"),
        name: String(f.properties.name ?? "Airport"),
        category: "airport",
        district: String(f.properties.district ?? "Kerala"),
        lat: Number(lat),
        lon: Number(lon),
        detail: String(f.properties.iata ?? f.properties.category ?? "Airfield"),
      });
    }
    for (const f of ksrtcFc?.features ?? []) {
      const [lon, lat] = f.geometry?.coordinates ?? [];
      pts.push({
        id: String(f.properties.id ?? f.properties.name ?? "ksrtc"),
        name: String(f.properties.name ?? "KSRTC Hub"),
        category: "ksrtc",
        district: String(f.properties.district ?? "Kerala"),
        lat: Number(lat),
        lon: Number(lon),
        detail: "KSRTC Mobility Hub",
      });
    }
    return pts;
  }, [damsFc, landslidesFc, universitiesFc, airportsFc, ksrtcFc]);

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

  return (
    <aside
      aria-label={isMl ? "ദുരന്തനിവാരണ & പ്രളയ സഹായ മോഡ്" : "KSDMA Disaster and Flood Recovery Mode"}
      className="atlas-float animate-dock fixed bottom-[48px] min-[900px]:bottom-12 right-3 top-[102px] min-[900px]:top-[60px] z-40 min-[900px]:z-30 flex w-[440px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[10px] border-amber-600/50"
    >
      <header className="border-b border-amber-600/30 bg-amber-500/10 px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-[4px] bg-amber-700 px-2 py-0.5 text-[11px] font-bold text-white">
              <AlertTriangle className="h-3 w-3" />
              <span>{isMl ? "ദുരന്തനിവാരണ മോഡ് സജീവം" : "DISASTER RECOVERY MODE ACTIVE"}</span>
            </div>
            <h2 className="mt-1 mb-0 text-[16px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "കേരള പ്രളയ · കാലാവസ്ഥ · അണക്കെട്ട് നിരീക്ഷണം" : "Kerala Flood, Weather & Dam Command"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onExitDisasterMode}
            aria-label={isMl ? "ദുരന്ത മോഡ് അടയ്ക്കുക" : "Exit Disaster Recovery Mode"}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="text-[var(--ink-secondary)]">
            {isMl
              ? "മഴ റഡാർ, അണക്കെട്ട്, ഉരുൾപൊട്ടൽ, ദേശീയപാത, മെഡിക്കൽ കോളേജ്, KSRTC & 3D സജീവം"
              : "Active: Rain Radar, Dams, Landslides, Highways, Medical Colleges, KSRTC & 3D"}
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
      </header>

      <div className="flex-1 divide-y divide-[var(--border-hairline)] overflow-y-auto">
        {/* 1. Emergency Helplines */}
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

        {/* 2. All 14 Districts Live Rainfall & IMD Severity Grid */}
        <section className="px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
              <CloudRain className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>{isMl ? "14 ജില്ലകളിലെ തത്സമയ മഴ & കാലാവസ്ഥ" : "All 14 Districts Live Rainfall & Weather"}</span>
            </h3>
            <span className="text-[11px] text-[var(--ink-muted)]">IMD ≥64.5 mm</span>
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
                  className={`flex flex-col rounded-[6px] border p-2 text-left transition-colors cursor-pointer ${
                    isHeavy
                      ? "border-red-500/60 bg-red-500/10 hover:bg-red-500/15"
                      : isModerate
                        ? "border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/15"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[12px] font-semibold text-[var(--ink-primary)]">
                      {isMl ? formatDistrictMl(w.name) : w.name}
                    </span>
                    <span className="tabular-nums text-[11px] font-bold text-[var(--ink-primary)]">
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

        {/* 3. Dams & Landslide Hotspots */}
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

          {topLandslideDistricts.length > 0 && (
            <div>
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
            </div>
          )}
        </section>

        {/* 4. Official KSDMA Live Bulletins */}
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

        {/* 5. Field Mobilization & Off-Grid Coordination Kit (TAK / ATAK · Meshtastic · Offline Maps · National Feeds) */}
        <section className="px-4 py-3 space-y-2.5">
          <div>
            <h3 className="m-0 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
              <Radio className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>
                {isMl
                  ? "ഫീൽഡ് മൊബിലൈസേഷൻ & ഓഫ്-ഗ്രിഡ് കിറ്റ് (TAK · Meshtastic)"
                  : "Field Mobilization & Off-Grid Kit (TAK / ATAK · Meshtastic)"}
              </span>
            </h3>
            <p className="mt-1 mb-0 text-[12px] leading-snug text-[var(--ink-secondary)]">
              {isMl
                ? `അണക്കെട്ടുകൾ, ഉരുൾപൊട്ടൽ മേഖലകൾ, മെഡിക്കൽ കോളേജുകൾ, വിമാനത്താവളങ്ങൾ, KSRTC ഹബ്ബുകൾ (${formatCount(exportPoints.length)} പോയിന്റുകൾ) ATAK / OpenTAKServer / Organic Maps എന്നിവയിലേക്ക് ഓഫ്‌ലൈനായി ഡൗൺലോഡ് ചെയ്യുക.`
                : `Export ${formatCount(exportPoints.length)} verified dams, GSI landslide points, Govt Medical Colleges, airports & KSRTC hubs directly into ATAK / OpenTAKServer / Organic Maps for offline response.`}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={exportPoints.length === 0}
                onClick={() =>
                  triggerClientDownload(
                    "ashareeri-kerala-disaster-overlay.kml",
                    buildDisasterKmlExport(exportPoints),
                    "application/vnd.google-earth.kml+xml;charset=utf-8",
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 px-2.5 py-1.5 text-[12px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/15 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{isMl ? "ATAK / ഓഫ്‌ലൈൻ .KML" : "Download ATAK / Offline .KML"}</span>
              </button>
              <button
                type="button"
                disabled={exportPoints.length === 0}
                onClick={() =>
                  triggerClientDownload(
                    "ashareeri-kerala-tak-cot.xml",
                    buildDisasterTakCotXmlExport(exportPoints),
                    "application/xml;charset=utf-8",
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{isMl ? "TAK സെർവർ .CoT XML" : "Download TAK .CoT XML"}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {MOBILIZATION_RESOURCES.map((res) => (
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
      </div>
    </aside>
  );
}
