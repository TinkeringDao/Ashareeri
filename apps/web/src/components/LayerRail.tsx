import { memo, useEffect, useMemo, useState } from "react";
import {
  Anchor,
  Building,
  Building2,
  Bus,
  CloudRain,
  Construction,
  Droplets,
  Factory,
  Flame,
  GraduationCap,
  Landmark,
  Layers,
  Leaf,
  Lightbulb,
  Loader2,
  Map as MapGrid,
  MapPin,
  Mountain,
  Plane,
  Route,
  Satellite,
  Search,
  Signpost,
  TowerControl,
  TrainFront,
  Trees,
  X,
} from "lucide-react";
import { AnimatedWordmark } from "./AnimatedWordmark";
import { formatCount, formatDistrictMl } from "../lib/formatters";
import { COPY } from "../lib/i18n";
import { searchKeralaCorpus } from "../lib/plainLanguage";
import { diagnostics } from "../lib/telemetry";
import type { GeocodeResult, Language, LayerId, LiveOsintStats, SearchHit, StateSummary, ThemeMode } from "../lib/types";

interface LayerRailProps {
  lang: Language;
  theme?: ThemeMode;
  layersOpen: boolean;
  hideMobileTriggers?: boolean;
  onSetLayersOpen: (next: boolean | ((prev: boolean) => boolean)) => void;
  liveStats?: LiveOsintStats | null;
  summary: StateSummary | null;
  searchCorpus: SearchHit[];
  visibleLayers: Record<LayerId, boolean>;
  defaultLayers: Record<LayerId, boolean>;
  onToggleLayer: (id: LayerId) => void;
  onSetAllLayers: (mode: "all" | "none" | "default") => void;
  onSelectHit: (hit: SearchHit) => void;
  onResetView: () => void;
  onSearchIntent?: () => void;
  onOpenDistrictSitRep?: (district: string) => void;
}

const REGION_PRESETS = [
  { label: "All Kerala", labelMl: "കേരളം", lon: 76.2711, lat: 10.45, zoom: 6.9 },
  { label: "Mullaperiyar", labelMl: "മുല്ലപ്പെരിയാർ", lon: 77.1442, lat: 9.5284, zoom: 12.2 },
  { label: "Thiruvananthapuram", labelMl: "തിരുവനന്തപുരം", lon: 76.9366, lat: 8.5241, zoom: 11.4 },
  { label: "Kollam", labelMl: "കൊല്ലം", lon: 76.6141, lat: 8.8932, zoom: 11.6 },
  { label: "Pathanamthitta", labelMl: "പത്തനംതിട്ട", lon: 76.787, lat: 9.2648, zoom: 11.2 },
  { label: "Alappuzha", labelMl: "ആലപ്പുഴ", lon: 76.3388, lat: 9.4981, zoom: 11.4 },
  { label: "Kottayam", labelMl: "കോട്ടയം", lon: 76.5222, lat: 9.5916, zoom: 11.4 },
  { label: "Idukki", labelMl: "ഇടുക്കി", lon: 76.971, lat: 9.8494, zoom: 10.6 },
  { label: "Ernakulam", labelMl: "എറണാകുളം", lon: 76.2999, lat: 9.9816, zoom: 11.4 },
  { label: "Thrissur", labelMl: "തൃശ്ശൂർ", lon: 76.2144, lat: 10.5276, zoom: 11.4 },
  { label: "Palakkad", labelMl: "പാലക്കാട്", lon: 76.6548, lat: 10.7867, zoom: 11.0 },
  { label: "Malappuram", labelMl: "മലപ്പുറം", lon: 76.0711, lat: 11.051, zoom: 11.0 },
  { label: "Kozhikode", labelMl: "കോഴിക്കോട്", lon: 75.7804, lat: 11.2588, zoom: 11.4 },
  { label: "Wayanad", labelMl: "വയനാട്", lon: 76.132, lat: 11.6854, zoom: 10.8 },
  { label: "Kannur", labelMl: "കണ്ണൂർ", lon: 75.3704, lat: 11.8745, zoom: 11.2 },
  { label: "Kasaragod", labelMl: "കാസർഗോഡ്", lon: 74.9869, lat: 12.4996, zoom: 11.0 },
];

interface LayerGroupDef {
  id: string;
  labelEn: string;
  labelMl: string;
  items: Array<{ id: LayerId; swatch: string; icon: typeof Layers }>;
}

const LAYER_GROUPS: LayerGroupDef[] = [
  {
    id: "live",
    labelEn: "Live Weather, Sky & Sea",
    labelMl: "തത്സമയ കാലാവസ്ഥ, ആകാശം & കടൽ",
    items: [
      { id: "rain-radar", swatch: "#0e7490", icon: CloudRain },
      { id: "live-flights", swatch: "#0b5d63", icon: Plane },
      { id: "live-satellites", swatch: "#38bdf8", icon: Satellite },
      { id: "live-trains", swatch: "#ea580c", icon: TrainFront },
      { id: "airports", swatch: "#154c8a", icon: TowerControl },
      { id: "maritime", swatch: "#0e7490", icon: Anchor },
      { id: "seamarks", swatch: "#b91c1c", icon: Anchor },
      { id: "ksrtc", swatch: "#9a3412", icon: Bus },
    ],
  },
  {
    id: "infra",
    labelEn: "Roads, Energy & Public Works",
    labelMl: "റോഡുകൾ, ഊർജം & പൊതുപ്രവൃത്തികൾ",
    items: [
      { id: "nhai-highways", swatch: "#d97706", icon: Signpost },
      { id: "pwd-roads", swatch: "#0b5d63", icon: Route },
      { id: "kiifb-corridors", swatch: "#b84a27", icon: Construction },
      { id: "kiifb-projects", swatch: "#154c8a", icon: Building2 },
      { id: "public-industry", swatch: "#8a4500", icon: Factory },
      { id: "ai-cameras", swatch: "#b91c1c", icon: Route },
    ],
  },
  {
    id: "land",
    labelEn: "Forests, Dams & Hazards",
    labelMl: "വനം, അണക്കെട്ട് & ദുരന്തമേഖല",
    items: [
      { id: "forests", swatch: "#14532d", icon: Trees },
      { id: "forest-fires", swatch: "#ef4444", icon: Flame },
      { id: "dams", swatch: "#5b2c7a", icon: Droplets },
      { id: "landslides", swatch: "#dc2626", icon: Mountain },
      { id: "ecology", swatch: "#1a6b3c", icon: Leaf },
    ],
  },
  {
    id: "civic",
    labelEn: "Governance & Institutions",
    labelMl: "ഭരണകൂടം & പൊതുസ്ഥാപനങ്ങൾ",
    items: [
      { id: "lsgi", swatch: "#51696b", icon: Building },
      { id: "taluks", swatch: "#154c8a", icon: MapGrid },
      { id: "nilaavu", swatch: "#2f8588", icon: Lightbulb },
      { id: "universities", swatch: "#1d4e89", icon: GraduationCap },
      { id: "festivals", swatch: "#a66300", icon: Landmark },
    ],
  },
];

const KIND_BADGE: Record<Language, Record<SearchHit["kind"], string>> = {
  en: {
    ward: "Ward",
    place: "Street",
    lsgi: "Local Body",
    taluk: "Taluk",
    district: "District",
    airport: "Airport",
    maritime: "Port / Jetty",
    "nhai-highway": "NHAI",
    ksrtc: "KSRTC",
    "public-industry": "Solar / PSU",
    university: "Campus",
    ecology: "Ecology",
    forest: "Forest & Rights",
    festival: "Devaswom / Govt",
    "kiifb-project": "KIIFB",
    "kiifb-corridor": "KIIFB Road",
    "ai-camera": "AI Cam",
    dam: "Dam",
    landslide: "Landslide",
    office: "Public Office",
    spv: "Agency / SPV",
    policy: "G.O. / Civic",
  },
  ml: {
    ward: "വാർഡ്",
    place: "തെരുവ്",
    lsgi: "തദ്ദേശ സ്ഥാപനം",
    taluk: "താലൂക്ക്",
    district: "ജില്ല",
    airport: "വിമാനത്താവളം",
    maritime: "തുറമുഖം / ജെട്ടി",
    "nhai-highway": "ദേശീയപാത",
    ksrtc: "KSRTC",
    "public-industry": "സോളാർ / PSU",
    university: "ക്യാമ്പസ്",
    ecology: "പരിസ്ഥിതി",
    forest: "വനം · ഗോത്രമേഖല",
    festival: "ദേവസ്വം / സർക്കാർ",
    "kiifb-project": "കിഫ്ബി",
    "kiifb-corridor": "കിഫ്ബി റോഡ്",
    "ai-camera": "AI ക്യാമറ",
    dam: "അണക്കെട്ട്",
    landslide: "ഉരുൾപൊട്ടൽ",
    office: "പൊതുഓഫീസ്",
    spv: "ഏജൻസി (SPV)",
    policy: "ഉത്തരവ് / സഹായം",
  },
};

export const LayerRail = memo(function LayerRail({
  lang,
  theme = "daylight",
  layersOpen,
  hideMobileTriggers = false,
  onSetLayersOpen,
  liveStats = null,
  summary,
  searchCorpus,
  visibleLayers,
  defaultLayers,
  onToggleLayer,
  onSetAllLayers,
  onSelectHit,
  onResetView,
  onSearchIntent,
  onOpenDistrictSitRep,
}: LayerRailProps) {
  const [query, setQuery] = useState("");
  const [geoHits, setGeoHits] = useState<SearchHit[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const t = COPY[lang];
  const isMl = lang === "ml";
  const isTactical = theme === "tactical";

  const trimmedQuery = query.trim();
  const localResults = useMemo(() => searchKeralaCorpus(searchCorpus, query, 8), [query, searchCorpus]);
  const skipShortGeocode = trimmedQuery.length < 3 && localResults.length >= 4;

  useEffect(() => {
    setGeoHits([]);
    if (trimmedQuery.length < 2 || skipShortGeocode) {
      setGeoLoading(false);
      return;
    }

    const ac = new AbortController();
    setGeoLoading(true);
    const timer = window.setTimeout(() => {
      const geoT0 = typeof performance !== "undefined" ? performance.now() : 0;
      fetch(`/api/geocode?q=${encodeURIComponent(trimmedQuery)}`, { signal: ac.signal })
        .then((r) => {
          const durMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - geoT0);
          if (!r.ok) {
            diagnostics.captureClientFetchIssue("/api/geocode", r.status, durMs, "http_error");
            return null;
          }
          return r.json() as Promise<GeocodeResult[]>;
        })
        .then((rows) => {
          if (ac.signal.aborted) return;
          if (rows === null) {
            setGeoHits([]);
            setGeoLoading(false);
            return;
          }
          const durMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - geoT0);
          diagnostics.captureSearchHealth(rows.length + localResults.length, durMs);
          const mapped: SearchHit[] = rows.map((g) => {
            const subParts = [g.street && g.street !== g.name ? g.street : "", g.localBody, g.district, g.postcode]
              .filter(Boolean);
            const subtitle = subParts.length > 0 ? subParts.join(", ") : g.displayName;
            const subPartsMl = [
              g.street && g.street !== g.name ? g.street : "",
              g.localBody ? formatDistrictMl(g.localBody) : "",
              g.district ? formatDistrictMl(g.district) : "",
              g.postcode,
            ].filter(Boolean);
            const zoom = g.houseNumber || g.street ? 16.6 : 15.0;
            return {
              id: g.id,
              title: g.name,
              subtitle,
              subtitleMl: subPartsMl.length > 0 ? subPartsMl.join(" · ") : g.displayName,
              kind: "place",
              lon: g.lon,
              lat: g.lat,
              zoom,
              payload: {
                kind: "place",
                id: g.id,
                name: g.name,
                displayName: g.displayName,
                category: g.category,
                street: g.street,
                houseNumber: g.houseNumber,
                postcode: g.postcode,
                district: g.district,
                localBody: g.localBody,
                lon: g.lon,
                lat: g.lat,
              },
            };
          });
          setGeoHits(mapped);
          setGeoLoading(false);
        })
        .catch(() => {
          if (!ac.signal.aborted) {
            const durMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - geoT0);
            diagnostics.captureClientFetchIssue("/api/geocode", 0, durMs, "timeout_or_network");
            setGeoHits([]);
            setGeoLoading(false);
          }
        });
    }, 280);

    return () => {
      window.clearTimeout(timer);
      ac.abort();
    };
  }, [trimmedQuery, skipShortGeocode]);

  const combinedResults = useMemo(() => {
    const out: SearchHit[] = [];
    const seen = new Set<string>();
    for (const hit of [...localResults.slice(0, 5), ...geoHits.slice(0, 4), ...localResults.slice(5), ...geoHits.slice(4)]) {
      const k = `${hit.kind}:${hit.id}`;
      if (seen.has(k)) continue;
      const normName = hit.title.split("(")[0]!.trim().toLowerCase();
      const nearDup = out.some(
        (m) =>
          m.title.split("(")[0]!.trim().toLowerCase() === normName &&
          Math.abs(m.lat - hit.lat) < 0.004 &&
          Math.abs(m.lon - hit.lon) < 0.004,
      );
      if (nearDup) continue;
      seen.add(k);
      out.push(hit);
      if (out.length >= 14) break;
    }
    return out;
  }, [localResults, geoHits]);

  const layerKeys = Object.keys(visibleLayers) as LayerId[];
  const totalLayers = layerKeys.length;
  const activeLayerCount = layerKeys.filter((k) => visibleLayers[k]).length;
  const allOn = activeLayerCount === totalLayers;
  const allOff = activeLayerCount === 0;
  const isDefault = layerKeys.every((k) => visibleLayers[k] === defaultLayers[k]);

  const nilaavuPct =
    summary && summary.counts.nilaavu_demand > 0
      ? ((100 * summary.counts.nilaavu_done) / summary.counts.nilaavu_demand).toFixed(0)
      : "—";

  const tacticalLayerBadge = (id: LayerId): { text: string; live?: boolean } | null => {
    if (!isTactical) return null;
    if (id === "live-flights") {
      return {
        text: liveStats?.flightsCount !== null && liveStats?.flightsCount !== undefined ? formatCount(liveStats.flightsCount) : "LIVE",
        live: true,
      };
    }
    if (id === "live-satellites") {
      return {
        text: liveStats?.satellitesCount !== null && liveStats?.satellitesCount !== undefined ? formatCount(liveStats.satellitesCount) : "SGP4",
        live: true,
      };
    }
    if (id === "rain-radar") {
      return {
        text:
          liveStats && liveStats.totalWeatherDistricts > 0
            ? `${liveStats.rainTodayDistrictCount}/${liveStats.totalWeatherDistricts}`
            : "14",
        live: Boolean(liveStats && (liveStats.activeRainDistricts.length > 0 || liveStats.rainTodayDistrictCount > 0)),
      };
    }
    if (!summary) return null;
    const c = summary.counts;
    const map: Partial<Record<LayerId, number | undefined>> = {
      airports: c.airports,
      maritime: c.maritime_nodes,
      seamarks: c.lighthouses,
      ksrtc: c.ksrtc_hubs ?? c.ksrtc_live_stops,
      "nhai-highways": c.nhai_corridors,
      "pwd-roads": c.pwd_road_sections,
      "kiifb-corridors": c.kiifb_corridors,
      "kiifb-projects": c.kiifb_projects,
      "public-industry": c.public_industry_sites,
      "ai-cameras": c.ai_cameras,
      forests: c.forest_sites,
      dams: c.dams,
      landslides: c.landslides,
      ecology: c.ecology_sites,
      lsgi: c.lsgi_polygons,
      taluks: c.taluks,
      universities: c.universities,
      festivals: c.festivals,
    };
    const count = map[id];
    return typeof count === "number" && count > 0 ? { text: formatCount(count) } : null;
  };

  const collapseMobileRail = () => {
    if (typeof window !== "undefined" && window.innerWidth < 900) {
      onSetLayersOpen(false);
    }
  };

  return (
    <>
    <div
      lang={lang}
      className="pointer-events-none fixed left-2 min-[900px]:left-3 top-3 z-50 min-[900px]:z-30 flex w-[calc(100vw-16px)] min-[900px]:w-[364px] lg:w-[392px] flex-col gap-2 min-[900px]:animate-dock"
    >
      {/* Row 1: Compact Mobile Wordmark (pointer-events-none wrapper lets top-right nav receive 100% of taps) + Full Desktop Wordmark + Desktop Layers Pill */}
      <div className="pointer-events-none flex items-center justify-between gap-2 px-0.5 pt-0.5">
        <div className="pointer-events-auto inline-flex items-center">
          <span className="inline-flex min-[900px]:hidden">
            <AnimatedWordmark height={34} lang={lang} />
          </span>
          <span className="hidden min-[900px]:inline-flex">
            <AnimatedWordmark height={82} lang={lang} />
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSetLayersOpen((o) => !o)}
          aria-expanded={layersOpen}
          aria-label={t.layersHeading}
          className={`pointer-events-auto atlas-float hidden min-[900px]:inline-flex h-[40px] shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-semibold leading-none transition-colors cursor-pointer touch-manipulation active:scale-[0.97] ${
            layersOpen
              ? "!bg-[var(--accent-primary)] !border-[var(--accent-primary)] !text-[var(--btn-primary-fg)]"
              : "text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>{isMl ? "പാളികൾ" : "Layers"}</span>
          <span
            className={`tabular-nums rounded-[4px] px-1.5 py-0.5 text-[11px] font-bold ${
              layersOpen
                ? "bg-black/20 text-current"
                : activeLayerCount > 0
                  ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                  : "bg-black/15 text-[var(--ink-muted)]"
            }`}
          >
            {activeLayerCount}
          </span>
        </button>
      </div>

      {/* Row 2: Compact Right-Aligned Search Bar on Mobile (<900px, sized to sit cleanly over Karnataka/Mysuru without blocking Kerala) / Full Search Bar on Desktop */}
      <div className="pointer-events-none flex items-center justify-end min-[900px]:justify-start gap-2">
        <div
          onPointerEnter={() => onSearchIntent?.()}
          className={`pointer-events-auto relative h-[34px] min-[900px]:h-[40px] w-[min(220px,56vw)] min-[900px]:w-full min-[900px]:flex-1 items-center rounded-[10px] min-[900px]:rounded-[12px] border border-[var(--border-subtle)] dark:border-white/15 bg-white/92 dark:bg-slate-950/75 backdrop-blur-md px-2.5 min-[900px]:px-3 shadow-md min-[900px]:atlas-float ${
            hideMobileTriggers && !query ? "hidden min-[900px]:flex" : "flex"
          }`}
        >
          {geoLoading ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-primary)]" />
          ) : (
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)] min-[900px]:text-[var(--ink-muted)]" />
          )}
          <input
            type="search"
            value={query}
            onFocus={() => onSearchIntent?.()}
            onChange={(e) => {
              onSearchIntent?.();
              setQuery(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setQuery("");
              } else if (e.key === "Enter" && combinedResults.length > 0) {
                e.preventDefault();
                onSelectHit(combinedResults[0]!);
                setQuery("");
                collapseMobileRail();
              }
            }}
            placeholder={t.searchPlaceholder}
            aria-label={isMl ? "വാർഡ്, തെരുവ്, റോഡ്, വനം, പദ്ധതി തിരയുക" : "Search Kerala ward, street, road, forest, or project"}
            className="min-w-0 w-full border-0 bg-transparent py-1 pl-2 pr-5 text-[12.5px] min-[900px]:text-[13.5px] leading-tight text-[var(--ink-primary)] placeholder:text-[11.5px] min-[900px]:placeholder:text-[12.5px] placeholder:text-[var(--ink-secondary)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={isMl ? "തിരയൽ മായ്ക്കുക" : "Clear search"}
              className="absolute right-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer bg-transparent border-0 p-1 touch-manipulation"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Unfurling Search Results (Opens cleanly to the right of the single Left Rail on <lg) */}
      {trimmedQuery.length >= 2 && (
        <div className="pointer-events-auto atlas-float animate-unfurl fixed left-[64px] right-2 top-[96px] z-50 max-h-[calc(100vh-112px)] supports-[height:100dvh]:max-h-[calc(100dvh-112px)] lg:static lg:z-auto lg:max-h-[340px] overflow-y-auto overscroll-contain rounded-[10px]">
          {combinedResults.length > 0 ? (
            <ul className="m-0 divide-y divide-[var(--border-hairline)] p-0 list-none">
              {combinedResults.map((hit) => (
                <li key={`${hit.kind}-${hit.id}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectHit(hit);
                      setQuery("");
                      collapseMobileRail();
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-hover)] cursor-pointer touch-manipulation bg-transparent border-0"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-[var(--ink-primary)]">
                          {isMl && hit.titleMl ? hit.titleMl : hit.title}
                        </div>
                        <div className="truncate text-[11.5px] text-[var(--ink-secondary)]">
                          {isMl && hit.subtitleMl ? hit.subtitleMl : hit.subtitle}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10.5px] font-medium text-[var(--ink-muted)]">
                      {KIND_BADGE[lang][hit.kind]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-4 py-3 text-[12.5px] text-[var(--ink-secondary)]">
              {geoLoading ? t.searchingStreets : t.noMatches}
            </div>
          )}
        </div>
      )}

      {/* Clean Grouped Layers & Region Dashboard (Opens cleanly below Search & right of Left Rail on <lg, Docked on Desktop lg+) */}
      {layersOpen && trimmedQuery.length < 2 && (
        <aside
          aria-label={t.layersHeading}
          className="pointer-events-auto atlas-float animate-sheet-left lg:animate-unfurl fixed left-[64px] right-2 top-[96px] bottom-2.5 z-50 lg:static lg:z-auto lg:w-auto lg:max-h-[calc(100vh-204px)] lg:supports-[height:100dvh]:max-h-[calc(100dvh-204px)] flex flex-col overflow-hidden rounded-[12px]"
        >
          {/* Compact Mobile Drawer Header with Close Button */}
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/80 px-3 py-2 min-[900px]:hidden">
            <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
              <Layers className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>{isMl ? `ഭൂപട പാളികൾ (${activeLayerCount})` : `Map Layers (${activeLayerCount})`}</span>
            </span>
            <button
              type="button"
              onClick={() => onSetLayersOpen(false)}
              aria-label={isMl ? "പാളികൾ അടയ്ക്കുക" : "Close layers"}
              className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {/* Compact Kerala Ledger Pulse Strip */}
          {summary && (
            <div className="shrink-0 grid grid-cols-4 divide-x divide-[var(--border-hairline)] border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-1 py-1.5 text-center">
              <div className="px-1">
                <div className="tabular-nums text-[11.5px] font-bold text-[var(--ink-primary)]">
                  {formatCount(summary.counts.pwd_road_km)} {isMl ? "കി.മീ" : "km"}
                </div>
                <div className="text-[9.5px] text-[var(--ink-muted)]">
                  {isMl ? "PWD റോഡുകൾ" : "PWD Roads"}
                </div>
              </div>
              <div className="px-1">
                <div className="tabular-nums text-[11.5px] font-bold text-[var(--ink-primary)]">
                  {formatCount(summary.counts.kiifb_projects)}
                </div>
                <div className="text-[9.5px] text-[var(--ink-muted)]">
                  {isMl ? "കിഫ്ബി പ്രവൃത്തി" : "KIIFB Works"}
                </div>
              </div>
              <div className="px-1">
                <div className="tabular-nums text-[11.5px] font-bold text-[var(--ink-primary)]">
                  {formatCount(summary.counts.wards_indexed ?? summary.counts.wards_2025)}
                </div>
                <div className="text-[9.5px] text-[var(--ink-muted)]">
                  {isMl ? "വാർഡുകൾ" : "Wards"}
                </div>
              </div>
              <div className="px-1">
                <div className="tabular-nums text-[11.5px] font-bold text-[var(--ink-primary)]">{nilaavuPct}%</div>
                <div className="text-[9.5px] text-[var(--ink-muted)]">
                  {isMl ? "LED വിളക്ക്" : "LED Lamps"}
                </div>
              </div>
            </div>
          )}

          {/* Hairline Bulk Layer Controls: All On / All Off / Default (+ Mobile Close) */}
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3 py-1.5 bg-[var(--bg-surface)]">
            <span
              className={`tabular-nums text-[11px] font-semibold ${
                isTactical
                  ? "font-mono uppercase tracking-[0.12em] text-[#22d3ee]"
                  : "text-[var(--ink-secondary)]"
              }`}
            >
              {isTactical
                ? isMl
                  ? `പാളികൾ · ${activeLayerCount}/${totalLayers}`
                  : `LAYERS · ${activeLayerCount}/${totalLayers}`
                : isMl
                  ? `${activeLayerCount} / ${totalLayers} സജീവം`
                  : `${activeLayerCount} / ${totalLayers} active`}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <div
                role="group"
                aria-label={isMl ? "പാളി മുൻഗണനകൾ" : "Layer presets"}
                className="inline-flex shrink-0 items-center divide-x divide-[var(--border-hairline)] rounded-[6px] border border-[var(--border-subtle)] overflow-hidden"
              >
                <button
                  type="button"
                  aria-pressed={allOn}
                  onClick={() => {
                    if (!allOn) onSetAllLayers("all");
                  }}
                  className={`whitespace-nowrap border-0 px-2 py-1.5 min-[900px]:py-1 text-[11px] font-semibold leading-none transition-colors touch-manipulation ${
                    allOn
                      ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] cursor-default"
                      : "bg-transparent text-[var(--accent-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  }`}
                >
                  {isMl ? "എല്ലാം ഓൺ" : "All On"}
                </button>
                <button
                  type="button"
                  aria-pressed={allOff}
                  onClick={() => {
                    if (!allOff) onSetAllLayers("none");
                  }}
                  className={`whitespace-nowrap border-0 px-2 py-1.5 min-[900px]:py-1 text-[11px] font-semibold leading-none transition-colors touch-manipulation ${
                    allOff
                      ? "bg-[var(--accent-earth)] text-white cursor-default"
                      : "bg-transparent text-[var(--accent-earth)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  }`}
                >
                  {isMl ? "എല്ലാം ഓഫ്" : "All Off"}
                </button>
                <button
                  type="button"
                  aria-pressed={isDefault}
                  onClick={() => {
                    if (!isDefault) onSetAllLayers("default");
                  }}
                  className={`whitespace-nowrap border-0 px-2 py-1.5 min-[900px]:py-1 text-[11px] font-semibold leading-none transition-colors touch-manipulation ${
                    isDefault
                      ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] cursor-default"
                      : "bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  }`}
                >
                  {isMl ? "സാധാരണം" : "Default"}
                </button>
              </div>
            </div>
          </div>

          {/* Grouped Compact Hairline Layer Switches — 42px touch rows on compact screens, zero pointer-event blocking */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {LAYER_GROUPS.map((group) => (
              <div key={group.id} className="border-b border-[var(--border-hairline)] last:border-b-0">
                <div
                  className={`pointer-events-none sticky top-0 z-10 bg-[var(--bg-ground)]/95 px-3 py-1 text-[10px] font-bold uppercase backdrop-blur-sm ${
                    isTactical
                      ? "font-mono tracking-[0.14em] text-[#38e8ff]/85"
                      : "tracking-wider text-[var(--ink-muted)]"
                  }`}
                >
                  {isMl ? group.labelMl : group.labelEn}
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {group.items.map(({ id, swatch, icon: Icon }) => {
                    const active = visibleLayers[id];
                    const badge = tacticalLayerBadge(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        title={t.layerHelp[id]}
                        onClick={() => onToggleLayer(id)}
                        aria-pressed={active}
                        className="flex min-h-[42px] min-[900px]:min-h-0 w-full items-center justify-between gap-2.5 px-3 py-2 min-[900px]:py-1.5 text-left transition-colors hover:bg-[var(--bg-hover)] active:bg-[var(--bg-hover)] cursor-pointer touch-manipulation select-none bg-transparent border-0"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {id === "ai-cameras" ? (
                            <span
                              className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-[#b91c1c] bg-white px-1.5 text-[#0f172a] transition-opacity"
                              style={{ opacity: active ? 1 : 0.38 }}
                            >
                              <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
                                <rect x="3" y="2.5" width="10" height="8.5" rx="2" fill="#0f172a" />
                                <circle cx="8" cy="6.8" r="2.1" fill="#fff" />
                                <circle cx="8" cy="6.8" r="1.1" fill="#0f172a" />
                                <rect x="7.1" y="11" width="1.8" height="3.2" fill="#0f172a" />
                              </svg>
                              <span className="font-mono text-[10px] font-extrabold leading-none tracking-tight text-[#b91c1c]">AI</span>
                            </span>
                          ) : id === "seamarks" ? (
                            <span
                              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1d4e89] text-white transition-opacity"
                              style={{ opacity: active ? 1 : 0.38 }}
                            >
                              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                                <polygon points="8,1.5 6,4 10,4" fill="#fbbf24" />
                                <rect x="6.2" y="4" width="3.6" height="2" fill="#fff" />
                                <polygon points="6.2,6 9.8,6 10.6,13.5 5.4,13.5" fill="#fff" />
                                <polygon points="6.0,8 10.0,8 10.2,10 5.8,10" fill="#dc2626" />
                                <polygon points="5.6,11.6 10.4,11.6 10.6,13.5 5.4,13.5" fill="#dc2626" />
                                <line x1="2.2" y1="4.8" x2="5.1" y2="5.1" stroke="#fde047" strokeWidth="1.2" strokeLinecap="round" />
                                <line x1="10.9" y1="5.1" x2="13.8" y2="4.8" stroke="#fde047" strokeWidth="1.2" strokeLinecap="round" />
                              </svg>
                            </span>
                          ) : id === "landslides" ? (
                            <span
                              className="inline-flex h-5 w-5 shrink-0 items-center justify-center transition-opacity"
                              style={{ opacity: active ? 1 : 0.38 }}
                            >
                              <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" aria-hidden="true">
                                <path
                                  d="M12 2.4 L21.8 19.8 Q22.4 21 21 21 L3 21 Q1.6 21 2.2 19.8 Z"
                                  fill="#ffffff"
                                  stroke="#dc2626"
                                  strokeWidth="2.4"
                                  strokeLinejoin="round"
                                />
                                <path d="M5.2 19.2 L10.2 8.4 L11.4 11.4 L12.4 15.2 L13.8 19.2 Z" fill="#111827" />
                                <circle cx="12.5" cy="10.8" r="0.8" fill="#111827" />
                                <circle cx="14.6" cy="13.2" r="1.45" fill="#111827" />
                                <circle cx="14.3" cy="16.2" r="0.95" fill="#111827" />
                                <circle cx="16.8" cy="15.8" r="1.0" fill="#111827" />
                                <circle cx="17.4" cy="18.2" r="1.5" fill="#111827" />
                              </svg>
                            </span>
                          ) : (
                            <span
                              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white transition-opacity"
                              style={{ backgroundColor: swatch, opacity: active ? 1 : 0.38 }}
                            >
                              <Icon className="h-3 w-3" />
                            </span>
                          )}
                          <span
                            className={`truncate text-[12.5px] md:text-[12px] font-semibold leading-snug transition-colors ${
                              active ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
                            }`}
                          >
                            {badge ? t.layerNames[id].replace(/\s*\([\d,·\sA-Za-z]+\)\s*$/, "") : t.layerNames[id]}
                          </span>
                          {badge && (
                            <span
                              className={`tabular-nums inline-flex shrink-0 items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold ${
                                active && badge.live
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : active
                                    ? "bg-cyan-400/12 text-[#38e8ff]"
                                    : "bg-slate-700/35 text-[#84a0bc]"
                              }`}
                            >
                              {active && badge.live && <span className="tactical-live-dot" aria-hidden="true" />}
                              {badge.text}
                            </span>
                          )}
                        </div>
                        <span className="civic-switch" data-on={active} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Compact 14-District + Mullaperiyar Quick Jump + SitRep Launcher */}
          <div className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 px-2.5 py-1.5">
            {onOpenDistrictSitRep && (
              <div className="mb-1 flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  {isMl ? "14 ജില്ലകൾ" : "14 Districts"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onOpenDistrictSitRep("Idukki");
                    collapseMobileRail();
                  }}
                  className="inline-flex items-center gap-1 rounded-[5px] border-0 bg-[var(--accent-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)] hover:opacity-90 cursor-pointer"
                >
                  <span>{isMl ? "ജില്ലാ സ്ഥിതിവിവരം തുറക്കുക →" : "Open District SitRep →"}</span>
                </button>
              </div>
            )}
            <div className="flex flex-nowrap md:flex-wrap items-center gap-x-1 gap-y-0.5 overflow-x-auto">
            {REGION_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  if (p.label === "All Kerala") onResetView();
                  else
                    onSelectHit({
                      id: p.label,
                      title: p.label,
                      titleMl: p.labelMl,
                      subtitle: "Kerala",
                      subtitleMl: "കേരളം",
                      kind: "district",
                      lon: p.lon,
                      lat: p.lat,
                      zoom: p.zoom,
                    });
                  collapseMobileRail();
                }}
                className={`shrink-0 whitespace-nowrap rounded-[5px] border-0 bg-transparent px-2 md:px-1.5 py-1 md:py-0.5 text-[11px] font-medium transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer touch-manipulation active:scale-[0.97] ${
                  p.label === "Mullaperiyar"
                    ? "font-semibold text-[var(--accent-earth-vivid)]"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                {isMl ? p.labelMl : p.label}
              </button>
            ))}
            </div>
          </div>
        </aside>
      )}
    </div>

    {/* Standalone Mobile (<900px) Layers Trigger Pill aligned on the 8px left grid above the Left Sidebar */}
    {!hideMobileTriggers && !layersOpen && trimmedQuery.length < 2 && (
      <button
        type="button"
        onClick={() => onSetLayersOpen(true)}
        aria-expanded={false}
        aria-label={t.layersHeading}
        className="fixed left-2 top-[56px] z-30 inline-flex min-[900px]:hidden h-[34px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] dark:border-white/15 bg-white/92 dark:bg-slate-950/70 backdrop-blur-md px-2.5 text-[11.5px] font-bold leading-none text-[var(--ink-primary)] shadow-md transition-colors cursor-pointer touch-manipulation active:scale-[0.96]"
      >
        <Layers className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
        <span>{isMl ? "പാളികൾ" : "Layers"}</span>
        <span className="tabular-nums rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[var(--btn-primary-fg)]">
          {activeLayerCount}
        </span>
      </button>
    )}

    {/* Mobile Tap-Outside Scrim when Left Slide-In Layers Drawer is Open */}
    {layersOpen && trimmedQuery.length < 2 && (
      <div
        aria-hidden="true"
        onClick={() => onSetLayersOpen(false)}
        className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px] min-[900px]:hidden"
      />
    )}
    </>
  );
});
