import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Compass,
  Copy,
  Check,
  ExternalLink,
  FileCheck2,
  Flame,
  MapPin,
  Phone,
  ShieldCheck,
  Trees,
  X,
} from "lucide-react";
import { withCivicDataRelease } from "../lib/civicCache";
import { formatDistrictMl } from "../lib/formatters";
import type { Language } from "../lib/types";
import { buildDrawerWhatsAppShare } from "../lib/whatsappShare";
import { WhatsAppShareBar } from "./WhatsAppShareBar";

export type ForestTabId = "fires" | "timber" | "protected" | "ecotourism";

interface ForestDrawerProps {
  lang: Language;
  initialTab?: ForestTabId;
  mapCenter: { lon: number; lat: number };
  firesLayerVisible: boolean;
  onEnableFiresLayer: () => void;
  onFlyTo: (lon: number, lat: number, zoom?: number) => void;
  onClose: () => void;
}

interface FireFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    id: string;
    sensor: string;
    acq_date: string;
    acq_time_utc: string;
    frp_mw: number;
    brightness_k: number;
    confidence: "high" | "nominal" | "low";
    daynight: string;
    district: string;
  };
}

interface ForestSiteFeature {
  geometry: { type: string; coordinates: [number, number] };
  properties: {
    id: string;
    name: string;
    name_ml?: string;
    kind_sub: string;
    category: string;
    authority: string;
    district: string;
    notes: string;
    source_url: string;
  };
}

interface TimberServiceStat {
  received: number;
  approved: number;
  pending: number;
  rejected: number;
  rtsDays: number | null;
  feeInr: number;
}

interface ForestTelemetryPayload {
  syncedAt: string;
  mode: string;
  divisionsCount: number;
  helplineTollFree: string;
  firewatchUrl: string;
  timberPortalUrl: string;
  ecotourismAppUrl: string;
  timber: {
    lastUpdatedIst: string;
    services: {
      cuttingPermit: TimberServiceStat;
      transitPass: TimberServiceStat;
      nocLand: TimberServiceStat;
      sandalwood: TimberServiceStat;
    };
  };
}

interface EcotourismHub {
  id: string;
  nameEn: string;
  nameMl: string;
  district: string;
  highlightsEn: string;
  highlightsMl: string;
  lat: number;
  lon: number;
  url: string;
}

const SFDA_ECOTOURISM_HUBS: readonly EcotourismHub[] = [
  {
    id: "eco-periyar",
    nameEn: "Periyar Tiger Reserve (Thekkady)",
    nameMl: "പെരിയാർ കടുവാ സങ്കേതം (തേക്കടി)",
    district: "Idukki",
    highlightsEn: "Boating, Bamboo Rafting, Border Hiking & EDC Tribal Treks",
    highlightsMl: "ബോട്ടിംഗ്, ബാംബൂ റാഫ്റ്റിംഗ്, ബോർഡർ ഹൈക്കിംഗ് & ആദിവാസി EDC ട്രെക്കുകൾ",
    lat: 9.468,
    lon: 77.235,
    url: "https://www.periyartigerreserve.org/",
  },
  {
    id: "eco-parambikulam",
    nameEn: "Parambikulam Tiger Reserve",
    nameMl: "പറമ്പിക്കുളം കടുവാ സങ്കേതം",
    district: "Palakkad",
    highlightsEn: "Kannimara Teak Safari, Treetop Lodges & Bamboo Rafting",
    highlightsMl: "കന്നിമാര തേക്ക് സഫാരി, ട്രീടോപ്പ് താമസം & ബാംബൂ റാഫ്റ്റിംഗ്",
    lat: 10.392,
    lon: 76.775,
    url: "https://www.parambikulam.org/",
  },
  {
    id: "eco-eravikulam",
    nameEn: "Eravikulam National Park (Rajamala)",
    nameMl: "ഇരവികുളം നാഷണൽ പാർക്ക് (രാജമല)",
    district: "Idukki",
    highlightsEn: "Nilgiri Tahr Habitat, Anamudi Shola & Online Slot Entry",
    highlightsMl: "വരയാട് ആവാസകേന്ദ്രം, ആനമുടി ഷോല & ഓൺലൈൻ പ്രവേശന സ്ലോട്ട്",
    lat: 10.1985,
    lon: 77.0585,
    url: "https://eravikulamnationalpark.in/",
  },
  {
    id: "eco-silent-valley",
    nameEn: "Silent Valley National Park (Sairandhri)",
    nameMl: "സൈലന്റ് വാലി നാഷണൽ പാർക്ക് (സൈരന്ധ്രി)",
    district: "Palakkad",
    highlightsEn: "Guided Safari to Sairandhri Watchtower & Kunthipuzha Valley",
    highlightsMl: "സൈരന്ധ്രി വാച്ച്‌ടവർ സഫാരി & കുന്തിപ്പുഴ താഴ്‌വര",
    lat: 11.09,
    lon: 76.44,
    url: "https://forest.kerala.gov.in/",
  },
  {
    id: "eco-gavi",
    nameEn: "Gavi Ecotourism (KFDC)",
    nameMl: "ഗവി ഇക്കോടൂറിസം (KFDC)",
    district: "Pathanamthitta",
    highlightsEn: "Day Package Safari, Forest Boating & Guided Cardamom Hill Trek",
    highlightsMl: "ഡേ പാക്കേജ് സഫാരി, വന ബോട്ടിംഗ് & ഏലമല ട്രെക്കിംഗ്",
    lat: 9.436,
    lon: 77.166,
    url: "https://gavi.kfdcecotourism.com/",
  },
  {
    id: "eco-thenmala",
    nameEn: "Thenmala & Shendurney Wildlife Sanctuary",
    nameMl: "തെന്മല & ശെന്തുരുണി വന്യജീവി സങ്കേതം",
    district: "Kollam",
    highlightsEn: "India's First Planned Ecotourism Hub, Canopy Walk & Reservoir Safari",
    highlightsMl: "ഇന്ത്യയിലെ ആദ്യ ആസൂത്രിത ഇക്കോടൂറിസം കേന്ദ്രം, കനോപ്പി വാക്ക് & ബോട്ടിംഗ്",
    lat: 8.963,
    lon: 77.065,
    url: "https://forest.kerala.gov.in/",
  },
  {
    id: "eco-muthanga",
    nameEn: "Wayanad Wildlife Sanctuary (Muthanga & Tholpetty)",
    nameMl: "വയനാട് വന്യജീവി സങ്കേതം (മുത്തങ്ങ & തോൽപ്പെട്ടി)",
    district: "Wayanad",
    highlightsEn: "Morning & Evening Jeep Safaris in Nilgiri Biosphere Corridor",
    highlightsMl: "നീലഗിരി ബയോസ്ഫിയർ മേഖലയിലെ രാവിലെയും വൈകുന്നേരവും ജീപ്പ് സഫാരി",
    lat: 11.652,
    lon: 76.332,
    url: "https://forest.kerala.gov.in/",
  },
  {
    id: "eco-aralam",
    nameEn: "Aralam Wildlife Sanctuary",
    nameMl: "ആറളം വന്യജീവി സങ്കേതം",
    district: "Kannur",
    highlightsEn: "Butterfly Migration Trail, Meenmutty Falls & Western Ghats Trek",
    highlightsMl: "ശലഭ ദേശാടന പാത, മീൻമുട്ടി വെള്ളച്ചാട്ടം & പശ്ചിമഘട്ട ട്രെക്കിംഗ്",
    lat: 11.933,
    lon: 75.833,
    url: "https://forest.kerala.gov.in/",
  },
  {
    id: "eco-chimmony",
    nameEn: "Chimmony Wildlife Sanctuary & Dam",
    nameMl: "ചിമ്മിനി വന്യജീവി സങ്കേതം & അണക്കെട്ട്",
    district: "Thrissur",
    highlightsEn: "Bamboo Rafting, Birding Trails & Overnight Forest Camp",
    highlightsMl: "ബാംബൂ റാഫ്റ്റിംഗ്, പക്ഷിനിരീക്ഷണം & വന ക്യാമ്പ്",
    lat: 10.44,
    lon: 76.462,
    url: "https://forest.kerala.gov.in/",
  },
  {
    id: "eco-peppara",
    nameEn: "Peppara & Neyyar Wildlife Sanctuaries",
    nameMl: "പേപ്പാറ & നെയ്യാർ വന്യജീവി സങ്കേതങ്ങൾ",
    district: "Thiruvananthapuram",
    highlightsEn: "Agasthyamalai Biosphere Foothills, Lion Safari Park & Dam Boating",
    highlightsMl: "അഗസ്ത്യമല ബയോസ്ഫിയർ, ലയൺ സഫാരി പാർക്ക് & ബോട്ടിംഗ്",
    lat: 8.625,
    lon: 77.136,
    url: "https://forest.kerala.gov.in/",
  },
];

export function ForestDrawer({
  lang,
  initialTab = "fires",
  mapCenter,
  firesLayerVisible,
  onEnableFiresLayer,
  onFlyTo,
  onClose,
}: ForestDrawerProps) {
  const isMl = lang === "ml";
  const [tab, setTab] = useState<ForestTabId>(initialTab);
  const [fires, setFires] = useState<FireFeature[]>([]);
  const [firesGeneratedAt, setFiresGeneratedAt] = useState<string>("");
  const [telemetry, setTelemetry] = useState<ForestTelemetryPayload | null>(null);
  const [forestSites, setForestSites] = useState<ForestSiteFeature[]>([]);
  const [siteFilter, setSiteFilter] = useState<"all" | "protected-area" | "st-settlement" | "conflict">("all");
  const [copiedCoords, setCopiedCoords] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let active = true;
    void fetch(withCivicDataRelease("/data/forest-fires.geojson"))
      .then((r) => (r.ok ? r.json() : null))
      .then((doc) => {
        if (!active || !doc) return;
        setFires(Array.isArray(doc.features) ? doc.features : []);
        setFiresGeneratedAt(String(doc.generatedAt ?? ""));
      })
      .catch(() => {});

    void fetch(withCivicDataRelease("/data/forest-telemetry.json"))
      .then((r) => (r.ok ? r.json() : null))
      .then((doc: ForestTelemetryPayload | null) => {
        if (!active || !doc) return;
        setTelemetry(doc);
      })
      .catch(() => {});

    void fetch(withCivicDataRelease("/data/forests-kerala.geojson"))
      .then((r) => (r.ok ? r.json() : null))
      .then((doc) => {
        if (!active || !doc || !Array.isArray(doc.features)) return;
        const pts = doc.features.filter(
          (f: ForestSiteFeature) => f?.geometry?.type === "Point" && f?.properties?.name,
        );
        setForestSites(pts);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const filteredSites = useMemo(() => {
    if (siteFilter === "all") return forestSites;
    if (siteFilter === "conflict") {
      return forestSites.filter(
        (s) => s.properties.kind_sub === "conflict-corridor" || s.properties.kind_sub === "encroachment-audit",
      );
    }
    return forestSites.filter((s) => s.properties.kind_sub === siteFilter);
  }, [forestSites, siteFilter]);

  const maxFrp = useMemo(
    () => fires.reduce((acc, f) => Math.max(acc, Number(f.properties?.frp_mw ?? 0)), 0),
    [fires],
  );

  const sharePayload = useMemo(
    () => buildDrawerWhatsAppShare("disaster", lang, { activeDamAlerts: fires.length }),
    [lang, fires.length],
  );

  const handleCopyCoords = () => {
    const txt = `${mapCenter.lat.toFixed(5)}°N, ${mapCenter.lon.toFixed(5)}°E (Kerala Forest / Wildlife Alert — Ashareeri)`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard
        .writeText(txt)
        .then(() => {
          setCopiedCoords(true);
          window.setTimeout(() => setCopiedCoords(false), 2000);
        })
        .catch(() => {});
    }
  };

  const timberServices = telemetry?.timber?.services;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-surface)] text-[var(--ink-primary)]">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-emerald-500/15 text-emerald-500">
            <Trees className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="m-0 truncate text-[14px] font-bold leading-tight">
              {isMl ? "കേരള വനം, കാട്ടുതീ & വന്യജീവി" : "Kerala Forest, Fire & Wildlife"}
            </h2>
            <p className="m-0 truncate text-[11px] text-[var(--ink-muted)]">
              {isMl
                ? "NASA FIRMS · TIMBER BRAP 2026 · 36 വനം ഡിവിഷനുകൾ"
                : "NASA FIRMS · TIMBER BRAP 2026 · 36 Forest Divisions"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isMl ? "അടയ്ക്കുക" : "Close Forest drawer"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border-0 bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      {/* Sub-Tabs */}
      <div className="grid shrink-0 grid-cols-4 gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-1.5">
        {(
          [
            { id: "fires", icon: Flame, en: "Fire & HWC", ml: "തീ & വന്യജീവി" },
            { id: "timber", icon: FileCheck2, en: "Timber", ml: "തടി പെർമിറ്റ്" },
            { id: "protected", icon: ShieldCheck, en: "Protected", ml: "സംരക്ഷിതം" },
            { id: "ecotourism", icon: Compass, en: "Ecotourism", ml: "ഇക്കോടൂറിസം" },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1.5 py-1.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                  : "bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{isMl ? item.ml : item.en}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-3">
        {tab === "fires" && (
          <>
            {/* 24x7 Forest & Wildlife Helpline Card */}
            <section className="rounded-[10px] border border-emerald-500/30 bg-emerald-500/8 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-400">
                    {isMl ? "24×7 വനം & വന്യജീവി അടിയന്തര കേന്ദ്രം" : "24×7 KFD Wildlife & Fire Emergency"}
                  </div>
                  <p className="mt-1 mb-0 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
                    {isMl
                      ? "കാട്ടുതീ, വന്യജീവി ആക്രമണം, അനധികൃത മരംമുറി എന്നിവ 36 വനം ഡിവിഷനുകളിലെ RRT സംഘങ്ങളെ അറിയിക്കാൻ:"
                      : "Single-window Rapid Response Team (RRT) dispatch across all 36 Kerala Forest Divisions:"}
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <a
                  href="tel:18004254733"
                  className="inline-flex items-center gap-1.5 rounded-[7px] bg-emerald-600 px-3 py-1.5 text-[12px] font-bold text-white no-underline hover:bg-emerald-500"
                >
                  <Phone className="h-3.5 w-3.5" />
                  1800-425-4733
                </a>
                <button
                  type="button"
                  onClick={handleCopyCoords}
                  className="inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  {copiedCoords ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCoords
                    ? isMl
                      ? "സ്ഥാനം പകർത്തി"
                      : "Coords Copied"
                    : `${mapCenter.lat.toFixed(3)}°N, ${mapCenter.lon.toFixed(3)}°E`}
                </button>
                <a
                  href="https://fire.forest.kerala.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-secondary)] no-underline hover:bg-[var(--bg-hover)]"
                >
                  FIREWATCH
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </section>

            {/* NASA FIRMS 7-Day Thermal Summary */}
            <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-ground)]/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12px] font-bold">
                  <Flame className="h-4 w-4 text-orange-500" />
                  <span>{isMl ? "NASA FIRMS താപ-തീ സൂചനകൾ (7 ദിവസം)" : "NASA FIRMS Thermal Hotspots (7d)"}</span>
                </div>
                {!firesLayerVisible && (
                  <button
                    type="button"
                    onClick={onEnableFiresLayer}
                    className="rounded-[6px] border-0 bg-orange-500 px-2 py-1 text-[10.5px] font-bold text-white cursor-pointer hover:bg-orange-600"
                  >
                    {isMl ? "മാപ്പിൽ കാണിക്കൂ" : "Show on Map"}
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div className="rounded-[7px] bg-[var(--bg-surface)] p-2">
                  <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "ആകെ സൂചനകൾ" : "Hotspots (7d)"}</div>
                  <div className="font-mono text-[16px] font-bold text-orange-500">{fires.length}</div>
                </div>
                <div className="rounded-[7px] bg-[var(--bg-surface)] p-2">
                  <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "ഉയർന്ന FRP" : "Peak FRP"}</div>
                  <div className="font-mono text-[16px] font-bold">{maxFrp > 0 ? `${maxFrp.toFixed(1)} MW` : "0 MW"}</div>
                </div>
                <div className="rounded-[7px] bg-[var(--bg-surface)] p-2">
                  <div className="text-[10px] text-[var(--ink-muted)]">{isMl ? "സെൻസർ" : "Sensors"}</div>
                  <div className="text-[11px] font-semibold leading-tight mt-0.5">VIIRS 375m · MODIS</div>
                </div>
              </div>
              {firesGeneratedAt && (
                <div className="mt-1.5 text-[10px] text-[var(--ink-muted)]">
                  {isMl ? "അവസാന സിങ്ക്:" : "Last synced:"} {firesGeneratedAt}
                </div>
              )}

              {/* Clickable Hotspots List */}
              <div className="mt-2.5 max-h-[260px] space-y-1.5 overflow-y-auto pr-0.5">
                {fires.length === 0 ? (
                  <p className="m-0 py-3 text-center text-[11.5px] text-[var(--ink-muted)]">
                    {isMl
                      ? "കഴിഞ്ഞ 7 ദിവസത്തിൽ കേരളത്തിൽ സജീവ ഉപഗ്രഹ തീ സൂചനകൾ രേഖപ്പെടുത്തിയിട്ടില്ല."
                      : "No active satellite thermal hotspots recorded in Kerala over the past 7 days."}
                  </p>
                ) : (
                  fires.slice(0, 25).map((f) => {
                    const [lon, lat] = f.geometry.coordinates;
                    const p = f.properties;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          if (!firesLayerVisible) onEnableFiresLayer();
                          onFlyTo(lon, lat, 12.2);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                p.confidence === "high" ? "bg-red-500" : "bg-orange-400"
                              }`}
                            />
                            <span className="truncate">
                              {isMl ? formatDistrictMl(p.district) : p.district} · {p.acq_date}
                            </span>
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">
                            {p.sensor} · {p.acq_time_utc} · {p.daynight}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-mono text-[11.5px] font-bold text-orange-500">
                            {Number(p.frp_mw).toFixed(1)} MW
                          </div>
                          <div className="text-[9.5px] uppercase text-[var(--ink-muted)]">{p.confidence}</div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>
          </>
        )}

        {tab === "timber" && (
          <>
            <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-ground)]/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="m-0 text-[12.5px] font-bold">
                    {isMl ? "TIMBER പോർട്ടൽ തത്സമയ കണക്കുകൾ (BRAP 2026)" : "TIMBER Portal Live Analytics (BRAP 2026)"}
                  </h3>
                  <p className="m-0 mt-0.5 text-[10.5px] text-[var(--ink-muted)]">
                    {telemetry?.timber?.lastUpdatedIst
                      ? `${isMl ? "പുതുക്കിയത്:" : "Portal timestamp:"} ${telemetry.timber.lastUpdatedIst} IST`
                      : "timber.forest.kerala.gov.in"}
                  </p>
                </div>
                <a
                  href="https://timber.forest.kerala.gov.in/app/user_analytics/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[10.5px] font-semibold text-[var(--accent-primary)] no-underline hover:bg-[var(--bg-hover)]"
                >
                  {isMl ? "പോർട്ടൽ" : "Live Portal"}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {timberServices && (
                <div className="mt-3 space-y-2">
                  {(
                    [
                      {
                        key: "cuttingPermit",
                        en: "Tree Felling Permit (Cutting)",
                        ml: "മരംമുറി അനുമതി (Cutting Permit)",
                        data: timberServices.cuttingPermit,
                      },
                      {
                        key: "transitPass",
                        en: "Tree Transit Pass",
                        ml: "തടി കടത്തൽ പാസ് (Transit Pass)",
                        data: timberServices.transitPass,
                      },
                      {
                        key: "nocLand",
                        en: "NOC for Land",
                        ml: "ഭൂമി NOC",
                        data: timberServices.nocLand,
                      },
                      {
                        key: "sandalwood",
                        en: "Sandalwood Cutting Permit",
                        ml: "ചന്ദനമരം മുറിക്കൽ അനുമതി",
                        data: timberServices.sandalwood,
                      },
                    ] as const
                  ).map((svc) => (
                    <div
                      key={svc.key}
                      className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-bold">{isMl ? svc.ml : svc.en}</span>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9.5px] font-semibold text-emerald-400">
                          {svc.data.rtsDays
                            ? isMl
                              ? `RTS ${svc.data.rtsDays} ദിവസം · ₹0`
                              : `RTS ${svc.data.rtsDays}d · ₹0 Fee`
                            : isMl
                              ? "ഫീസ്: ₹0"
                              : "Fee: ₹0"}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
                        <div className="rounded-[6px] bg-[var(--bg-ground)]/70 py-1">
                          <div className="font-mono text-[13px] font-bold">{svc.data.received.toLocaleString("en-IN")}</div>
                          <div className="text-[9.5px] text-[var(--ink-muted)]">{isMl ? "ലഭിച്ചത്" : "Received"}</div>
                        </div>
                        <div className="rounded-[6px] bg-emerald-500/10 py-1">
                          <div className="font-mono text-[13px] font-bold text-emerald-400">{svc.data.approved.toLocaleString("en-IN")}</div>
                          <div className="text-[9.5px] text-[var(--ink-muted)]">{isMl ? "അംഗീകാരം" : "Approved"}</div>
                        </div>
                        <div className="rounded-[6px] bg-amber-500/10 py-1">
                          <div className="font-mono text-[13px] font-bold text-amber-400">{svc.data.pending.toLocaleString("en-IN")}</div>
                          <div className="text-[9.5px] text-[var(--ink-muted)]">{isMl ? "ബാക്കി" : "Pending"}</div>
                        </div>
                        <div className="rounded-[6px] bg-rose-500/10 py-1">
                          <div className="font-mono text-[13px] font-bold text-rose-400">{svc.data.rejected.toLocaleString("en-IN")}</div>
                          <div className="text-[9.5px] text-[var(--ink-muted)]">{isMl ? "നിരസിച്ചത്" : "Rej/Ret"}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Direct Citizen Verification & Clearance Portals */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  { en: "Track Permit Status", ml: "അപേക്ഷാ നില പരിശോധിക്കുക", url: "https://timber.forest.kerala.gov.in/app/track_status/" },
                  { en: "Verify Transit Pass", ml: "ട്രാൻസിറ്റ് പാസ് പരിശോധിക്കുക", url: "https://timber.forest.kerala.gov.in/app/verification/" },
                  { en: "PARIVESH Forest Clearance", ml: "പരിവേഷ് വനാനുമതി (MoEFCC)", url: "https://parivesh.nic.in/" },
                  { en: "KFD Act & Rules", ml: "വനം നിയമങ്ങളും ചട്ടങ്ങളും", url: "https://timber.forest.kerala.gov.in/app/act_rules/" },
                ].map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-1 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11px] font-semibold text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-hover)]"
                  >
                    <span className="truncate">{isMl ? link.ml : link.en}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                  </a>
                ))}
              </div>
            </section>
          </>
        )}

        {tab === "protected" && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", en: "All", ml: "എല്ലാം" },
                  { id: "protected-area", en: "Parks & Reserves", ml: "സംരക്ഷിത വനങ്ങൾ" },
                  { id: "st-settlement", en: "FRA 2006 ST", ml: "ഗോത്ര ഊരുകൾ (FRA)" },
                  { id: "conflict", en: "HWC & EFL Audits", ml: "സംഘർഷം & EFL" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSiteFilter(f.id)}
                  className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer ${
                    siteFilter === f.id
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {isMl ? f.ml : f.en}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {filteredSites.map((s) => {
                const [lon, lat] = s.geometry.coordinates;
                const p = s.properties;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onFlyTo(lon, lat, 11.5)}
                    className="w-full rounded-[9px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5 text-left transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[12px] font-bold leading-snug">
                          {isMl && p.name_ml ? p.name_ml : p.name}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-[var(--accent-primary)]">
                          {isMl ? formatDistrictMl(p.district) : p.district} · {p.category}
                        </div>
                      </div>
                      {p.kind_sub === "conflict-corridor" ? (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                      ) : (
                        <MapPin className="h-4 w-4 shrink-0 text-emerald-500" />
                      )}
                    </div>
                    <p className="mt-1.5 mb-0 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                      {p.notes}
                    </p>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {tab === "ecotourism" && (
          <>
            <section className="rounded-[10px] border border-emerald-500/25 bg-emerald-500/8 p-3">
              <div className="text-[12px] font-bold text-emerald-400">
                {isMl ? "SFDA ഔദ്യോഗിക കേരള വനം ഇക്കോടൂറിസം" : "Official SFDA Kerala Forest Ecotourism"}
              </div>
              <p className="mt-1 mb-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {isMl
                  ? "80-ലധികം കേന്ദ്രങ്ങളിലെ ട്രെക്കിംഗ്, സഫാരി, ഫോറസ്റ്റ് ലോഡ്ജ് സ്ലോട്ടുകൾ ഔദ്യോഗിക SFDA ആപ്പ് വഴി ബുക്ക് ചെയ്യാം."
                  : "Live trekking slots, safaris, and forest lodges across 80+ destinations are managed by the State Forest Development Agency (SFDA)."}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href="https://play.google.com/store/apps/details?id=com.sfda.kerala_forest_ecotourism"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-[7px] bg-emerald-600 px-3 py-1.5 text-[11.5px] font-bold text-white no-underline hover:bg-emerald-500"
                >
                  {isMl ? "SFDA ഇക്കോടൂറിസം ആപ്പ്" : "SFDA Ecotourism App"}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://forest.kerala.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-hover)]"
                >
                  forest.kerala.gov.in
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </section>

            <div className="space-y-2">
              {SFDA_ECOTOURISM_HUBS.map((hub) => (
                <div
                  key={hub.id}
                  className="rounded-[9px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onFlyTo(hub.lon, hub.lat, 11.8)}
                      className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left cursor-pointer"
                    >
                      <div className="text-[12px] font-bold text-[var(--ink-primary)] hover:text-[var(--accent-primary)]">
                        {isMl ? hub.nameMl : hub.nameEn}
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-[var(--accent-primary)]">
                        {isMl ? formatDistrictMl(hub.district) : hub.district}
                      </div>
                      <p className="mt-1 mb-0 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                        {isMl ? hub.highlightsMl : hub.highlightsEn}
                      </p>
                    </button>
                    <a
                      href={hub.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${hub.nameEn}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Footer Share Bar (WhatsApp + Arattai + Copy) */}
      <footer className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 p-2.5">
        <WhatsAppShareBar payload={sharePayload} lang={lang} compact />
      </footer>
    </div>
  );
}
