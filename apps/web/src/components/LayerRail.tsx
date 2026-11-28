import { useEffect, useMemo, useState } from "react";
import {
  Anchor,
  Building2,
  Bus,
  Camera,
  CloudRain,
  Compass,
  Droplets,
  Factory,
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
  Radar,
  Route,
  Search,
  X,
} from "lucide-react";
import { AnimatedWordmark } from "./AnimatedWordmark";
import { formatCount } from "../lib/formatters";
import { COPY } from "../lib/i18n";
import { searchKeralaCorpus } from "../lib/plainLanguage";
import type { GeocodeResult, Language, LayerId, SearchHit, StateSummary } from "../lib/types";

interface LayerRailProps {
  lang: Language;
  summary: StateSummary | null;
  searchCorpus: SearchHit[];
  visibleLayers: Record<LayerId, boolean>;
  onToggleLayer: (id: LayerId) => void;
  onSelectHit: (hit: SearchHit) => void;
  onResetView: () => void;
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

const LAYER_META: { id: LayerId; swatch: string; icon: typeof Layers }[] = [
  { id: "rain-radar", swatch: "#0e7490", icon: CloudRain },
  { id: "live-flights", swatch: "#0b5d63", icon: Radar },
  { id: "airports", swatch: "#154c8a", icon: Plane },
  { id: "maritime", swatch: "#0e7490", icon: Anchor },
  { id: "seamarks", swatch: "#1d4e89", icon: Compass },
  { id: "ksrtc", swatch: "#9a3412", icon: Bus },
  { id: "nhai-highways", swatch: "#d97706", icon: Route },
  { id: "pwd-roads", swatch: "#0b5d63", icon: Route },
  { id: "kiifb-projects", swatch: "#154c8a", icon: Building2 },
  { id: "kiifb-corridors", swatch: "#b84a27", icon: Route },
  { id: "public-industry", swatch: "#8a4500", icon: Factory },
  { id: "ai-cameras", swatch: "#0b5d63", icon: Camera },
  { id: "dams", swatch: "#5b2c7a", icon: Droplets },
  { id: "festivals", swatch: "#a66300", icon: Landmark },
  { id: "universities", swatch: "#1d4e89", icon: GraduationCap },
  { id: "ecology", swatch: "#1a6b3c", icon: Leaf },
  { id: "lsgi", swatch: "#51696b", icon: Landmark },
  { id: "taluks", swatch: "#154c8a", icon: MapGrid },
  { id: "nilaavu", swatch: "#2f8588", icon: Lightbulb },
  { id: "landslides", swatch: "#8a4500", icon: Mountain },
];

const KIND_BADGE: Record<SearchHit["kind"], string> = {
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
  festival: "Devaswom / Govt",
  "kiifb-project": "KIIFB",
  "ai-camera": "AI Cam",
  dam: "Dam",
};

export function LayerRail({
  lang,
  summary,
  searchCorpus,
  visibleLayers,
  onToggleLayer,
  onSelectHit,
  onResetView,
}: LayerRailProps) {
  // Sticky dashboard open by default on desktop; user can collapse/pin at any time
  const [layersOpen, setLayersOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 900 : true,
  );
  const [query, setQuery] = useState("");
  const [geoHits, setGeoHits] = useState<SearchHit[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const t = COPY[lang];

  const localResults = useMemo(() => searchKeralaCorpus(searchCorpus, query, 8), [query, searchCorpus]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setGeoHits([]);
      setGeoLoading(false);
      return;
    }

    const ac = new AbortController();
    setGeoLoading(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/geocode?q=${encodeURIComponent(q)}`, { signal: ac.signal })
        .then((r) => (r.ok ? (r.json() as Promise<GeocodeResult[]>) : []))
        .then((rows) => {
          if (ac.signal.aborted) return;
          const mapped: SearchHit[] = rows.map((g) => {
            const subParts = [g.street && g.street !== g.name ? g.street : "", g.localBody, g.district, g.postcode]
              .filter(Boolean);
            const subtitle = subParts.length > 0 ? subParts.join(", ") : g.displayName;
            const zoom = g.houseNumber || g.street ? 16.6 : 15.0;
            return {
              id: g.id,
              title: g.name,
              subtitle,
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
            setGeoHits([]);
            setGeoLoading(false);
          }
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      ac.abort();
    };
  }, [query]);

  const combinedResults = useMemo(() => {
    const out: SearchHit[] = [];
    const seen = new Set<string>();
    for (const hit of [...localResults.slice(0, 5), ...geoHits.slice(0, 4), ...localResults.slice(5), ...geoHits.slice(4)]) {
      const k = `${hit.kind}:${hit.id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(hit);
      if (out.length >= 14) break;
    }
    return out;
  }, [localResults, geoHits]);

  const activeLayerCount = Object.values(visibleLayers).filter(Boolean).length;
  const trimmedQuery = query.trim();

  const nilaavuPct =
    summary && summary.counts.nilaavu_demand > 0
      ? ((100 * summary.counts.nilaavu_done) / summary.counts.nilaavu_demand).toFixed(0)
      : "—";

  return (
    <div lang={lang} className="fixed left-3 top-3 z-30 flex w-[388px] max-w-[calc(100vw-24px)] flex-col gap-2 animate-dock">
      {/* Unified Architectural Search & Brand Command Bar — zero box-in-box nesting */}
      <div className="atlas-float flex h-[48px] items-center rounded-[10px] px-3">
        <div className="shrink-0 pr-3 border-r border-[var(--border-hairline)]">
          <AnimatedWordmark height={24} />
        </div>

        <div className="relative flex flex-1 items-center pl-2.5">
          {geoLoading ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-primary)]" />
          ) : (
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
          )}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full border-0 bg-transparent py-1.5 pl-2 pr-6 text-[14.5px] text-[var(--ink-primary)] placeholder:text-[13px] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer bg-transparent border-0 p-1"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setLayersOpen((o) => !o)}
          aria-expanded={layersOpen}
          aria-label={t.layersHeading}
          className={`ml-1 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[7px] border-0 px-2.5 text-[12px] font-semibold transition-colors cursor-pointer active:scale-[0.97] ${
            layersOpen
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{lang === "ml" ? "പാളികൾ" : "Layers"}</span>
          <span className="tabular-nums text-[11px] opacity-80">{activeLayerCount}</span>
        </button>
      </div>

      {/* Live Unfurling Search Results (flat hairline rows — zero sub-cards) */}
      {trimmedQuery.length >= 2 && (
        <div className="atlas-float animate-unfurl max-h-[340px] overflow-y-auto rounded-[10px]">
          {combinedResults.length > 0 ? (
            <ul className="m-0 divide-y divide-[var(--border-hairline)] p-0 list-none">
              {combinedResults.map((hit) => (
                <li key={`${hit.kind}-${hit.id}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectHit(hit);
                      setQuery("");
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-hover)] cursor-pointer bg-transparent border-0"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-semibold text-[var(--ink-primary)]">
                          {hit.title}
                        </div>
                        <div className="truncate text-[12px] text-[var(--ink-secondary)]">{hit.subtitle}</div>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-[var(--ink-muted)]">
                      {KIND_BADGE[hit.kind]}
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

      {/* Sticky Docked Layers & Region Dashboard (remains open while exploring; zero nested cards) */}
      {layersOpen && trimmedQuery.length < 2 && (
        <aside className="atlas-float animate-unfurl flex max-h-[calc(100vh-106px)] flex-col overflow-hidden rounded-[10px]">
          {/* Sticky Compact Editorial Kerala Ledger Pulse Strip */}
          {summary && (
            <div className="shrink-0 grid grid-cols-4 divide-x divide-[var(--border-hairline)] border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-1 py-2 text-center">
              <div className="px-1.5">
                <div className="tabular-nums text-[12px] font-bold text-[var(--ink-primary)]">
                  {formatCount(summary.counts.pwd_road_km)} km
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {lang === "ml" ? "PWD റോഡുകൾ" : "PWD Roads"}
                </div>
              </div>
              <div className="px-1.5">
                <div className="tabular-nums text-[12px] font-bold text-[var(--ink-primary)]">
                  {formatCount(summary.counts.kiifb_projects)}
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {lang === "ml" ? "കിഫ്ബി പണികൾ" : "KIIFB Works"}
                </div>
              </div>
              <div className="px-1.5">
                <div className="tabular-nums text-[12px] font-bold text-[var(--ink-primary)]">
                  {formatCount(summary.counts.wards_indexed ?? summary.counts.wards_2025)}
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {lang === "ml" ? "വാർഡുകൾ" : "Wards"}
                </div>
              </div>
              <div className="px-1.5">
                <div className="tabular-nums text-[12px] font-bold text-[var(--ink-primary)]">{nilaavuPct}%</div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {lang === "ml" ? "നിലാവ് വിളക്കുകൾ" : "LED Lamps"}
                </div>
              </div>
            </div>
          )}

          {/* Scrollable Hairline Layer Switches */}
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
            {LAYER_META.map(({ id, swatch, icon: Icon }) => {
              const active = visibleLayers[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onToggleLayer(id)}
                  aria-pressed={active}
                  className="flex w-full items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[var(--bg-hover)] cursor-pointer bg-transparent border-0"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white transition-opacity"
                      style={{ backgroundColor: swatch, opacity: active ? 1 : 0.38 }}
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`truncate text-[12.5px] font-semibold transition-colors ${
                          active ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
                        }`}
                      >
                        {t.layerNames[id]}
                      </div>
                      <div className="text-[10.5px] leading-snug text-[var(--ink-secondary)]">{t.layerHelp[id]}</div>
                    </div>
                  </div>
                  <span className="civic-switch" data-on={active} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* Sticky Bottom: All 14 Kerala Districts + Mullaperiyar Quick Jump (stays open on click) */}
          <div className="shrink-0 flex flex-wrap items-center gap-x-1 gap-y-0.5 border-t border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 px-2.5 py-2">
            {REGION_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  if (p.label === "All Kerala") onResetView();
                  else
                    onSelectHit({
                      id: p.label,
                      title: lang === "ml" ? p.labelMl : p.label,
                      subtitle: "Kerala",
                      kind: "district",
                      lon: p.lon,
                      lat: p.lat,
                      zoom: p.zoom,
                    });
                }}
                className={`rounded-[5px] border-0 bg-transparent px-1.5 py-0.5 text-[11px] font-medium transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer active:scale-[0.97] ${
                  p.label === "Mullaperiyar"
                    ? "font-semibold text-[var(--accent-earth-vivid)]"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                {lang === "ml" ? p.labelMl : p.label}
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
