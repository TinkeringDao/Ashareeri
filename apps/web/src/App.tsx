import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { ArrowUpRight, Droplets, FileText, Globe, IndianRupee, Info, Landmark, Languages, Map as MapIcon, Megaphone, Moon, Satellite, Scale, Shield, ShieldAlert, ShieldCheck, Siren, Store, Sun, Trees, Wallet, X, Zap } from "lucide-react";
import { LayerRail } from "./components/LayerRail";
import { NarangamittayiCandyIcon, NarangamittayiSheet } from "./components/NarangamittayiSheet";
import type { MoneyTabId } from "./components/CitizenFinanceDrawer";
import type { SafetyTabId } from "./components/DisasterModeDrawer";
import type { GovOpsTabId } from "./components/DistrictSitRepSheet";
import {
  buildAtlasPermalink,
  buildCivicIntelligenceSearchHits,
  buildIssueTelemetry,
  buildLayerPreset,
  buildTacticalRainfallAlert,
  canonicalDistrictName,
  findNearestKeralaDistrict,
  formatCount,
  formatDistrictMl,
  formatIstDateTime,
  formatLsgTypeMl,
  normalizeProjectStatus,
  parseAtlasPermalink,
} from "./lib/formatters";
import { COPY } from "./lib/i18n";
import { evaluatePipelineFreshness, formatLastRefreshed } from "./lib/keralaCalendar";
import { fetchCivicJson } from "./lib/civicCache";
import type { AshareeriMapEngine } from "./lib/mapEngine";
import { normalizeMalayalamChillus, prewarmSearchCorpusSlice } from "./lib/plainLanguage";
import { applyDocumentSeoMeta } from "./lib/seoHead";
import { diagnostics } from "./lib/telemetry";
import type {
  BasemapMode,
  CivicChangeEntry,
  CivicSlabTab,
  CivicSlabsPayload,
  KiifbCorridorIndexRow,
  KiifbSector,
  Language,
  LayerId,
  LiveOsintStats,
  LsgiIndexItem,
  ReverseAddress,
  SearchHit,
  SelectedEntity,
  StateSummary,
  TalukIndexItem,
  ThemeMode,
  WardIndexRow,
} from "./lib/types";

function getSafeBrowserStorage(kind: "local" | "session"): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    // Safari "Block All Cookies" and strict privacy WebViews throw SecurityError on the getter itself
    return null;
  }
}

export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /dynamically imported module|importing a module script|mime type for module script|chunkloaderror|loading chunk/i.test(
    msg,
  );
}

export function reloadOnceForStaleChunk(opts?: {
  getSessionStorage?: () => Storage | null;
  getSearch?: () => string;
  reload?: () => void;
  nowMs?: () => number;
}): boolean {
  const now = opts?.nowMs ? opts.nowMs() : Date.now();
  const doReload = opts?.reload ?? (() => window.location.reload());
  try {
    const store = opts?.getSessionStorage ? opts.getSessionStorage() : getSafeBrowserStorage("session");
    if (!store) return false;
    const lastReload = Number(store.getItem("ashareeri.chunkReloadAt") ?? "0");
    if (now - lastReload > 15_000) {
      store.setItem("ashareeri.chunkReloadAt", String(now));
      doReload();
      return true;
    }
  } catch {
    // Never unconditionally reload when sessionStorage is blocked (avoids infinite Safari reload loops)
  }
  return false;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
) {
  return lazy<T>(() =>
    loader().catch((err) => {
      if (typeof window !== "undefined" && isChunkLoadError(err) && reloadOnceForStaleChunk()) {
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }),
  );
}

class DrawerErrorBoundary extends Component<
  { children: ReactNode; onClose: () => void; lang: Language },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    const isMl = this.props.lang === "ml";
    return (
      <aside className="atlas-float fixed right-3 top-[102px] min-[900px]:top-[60px] z-40 w-[340px] max-w-[calc(100vw-24px)] rounded-[10px] p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="m-0 text-[13px] font-semibold text-[var(--ink-primary)]">
            {isMl ? "പാനൽ ലോഡ് ചെയ്യാനായില്ല" : "Panel could not load"}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onClose();
            }}
            aria-label={isMl ? "അടയ്ക്കുക" : "Close"}
            className="inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 mb-3 text-[12px] text-[var(--ink-secondary)]">
          {isMl
            ? "പുതിയ അപ്‌ഡേറ്റ് വന്നതിനാൽ പേജ് ഒന്ന് റീലോഡ് ചെയ്യുക."
            : "A newer version was deployed or the connection dropped. Reload to open this panel."}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-[6px] border-0 bg-[var(--accent-primary)] px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer"
        >
          {isMl ? "റീലോഡ് ചെയ്യുക" : "Reload Ashareeri"}
        </button>
      </aside>
    );
  }
}

const LazyCivicAlmanac = lazyWithRetry(() =>
  import("./components/CivicAlmanac").then((m) => ({ default: m.CivicAlmanac })),
);

const LazyCivicInspector = lazyWithRetry(() =>
  import("./components/CivicInspector").then((m) => ({ default: m.CivicInspector })),
);

const LazyDistrictSitRepSheet = lazyWithRetry(() =>
  import("./components/DistrictSitRepSheet").then((m) => ({ default: m.DistrictSitRepSheet })),
);

const LazyCivicSlabsDrawer = lazyWithRetry(() =>
  import("./components/CivicSlabsDrawer").then((m) => ({ default: m.CivicSlabsDrawer })),
);

const LazyDisasterModeDrawer = lazyWithRetry(() =>
  import("./components/DisasterModeDrawer").then((m) => ({ default: m.DisasterModeDrawer })),
);
const LazyForestDrawer = lazyWithRetry(() =>
  import("./components/ForestDrawer").then((m) => ({ default: m.ForestDrawer })),
);

const LazyCitizenFinanceDrawer = lazyWithRetry(() =>
  import("./components/CitizenFinanceDrawer").then((m) => ({ default: m.CitizenFinanceDrawer })),
);

export const DISASTER_TRIAGE_LAYERS: Record<LayerId, boolean> = {
  "rain-radar": true,
  "live-flights": false,
  "live-satellites": false,
  "live-trains": true,
  airports: true,
  maritime: true,
  seamarks: false,
  ksrtc: true,
  lsgi: true,
  taluks: false,
  nilaavu: false,
  "pwd-roads": false,
  "nhai-highways": true,
  "kiifb-corridors": false,
  "kiifb-projects": false,
  "public-industry": false,
  universities: true,
  ecology: false,
  forests: false,
  "forest-fires": true,
  festivals: false,
  "ai-cameras": false,
  dams: true,
  landslides: true,
};

// Prefetch mapEngine + maplibre chunks immediately in parallel with initial UI paint (saves 1 RTT on LCP)
const mapEngineModulePromise =
  typeof window !== "undefined" ? import("./lib/mapEngine") : null;

// Launch with 19 of 21 civic layers active so first-time visitors immediately see Kerala's rich public map;
// only the two dense statewide road-polyline overlays stay off until toggled, and user choices persist locally.
export const INITIAL_LAYERS: Record<LayerId, boolean> = {
  "rain-radar": true,
  "live-flights": true,
  "live-satellites": false,
  "live-trains": true,
  airports: true,
  maritime: true,
  seamarks: true,
  ksrtc: true,
  lsgi: true,
  taluks: true,
  nilaavu: true,
  "pwd-roads": false,
  "nhai-highways": true,
  "kiifb-corridors": false,
  "kiifb-projects": true,
  "public-industry": true,
  universities: true,
  ecology: true,
  forests: true,
  "forest-fires": true,
  festivals: true,
  "ai-cameras": true,
  dams: true,
  landslides: true,
};

export const VISIBLE_LAYERS_STORAGE_KEY = "ashareeri.visibleLayers.v3";

export function loadInitialVisibleLayers(
  storage?: Pick<Storage, "getItem"> | null,
): Record<LayerId, boolean> {
  const base: Record<LayerId, boolean> = { ...INITIAL_LAYERS };
  const target = storage !== undefined ? storage : getSafeBrowserStorage("local");
  if (!target) return base;
  try {
    const raw = target.getItem(VISIBLE_LAYERS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return base;
    for (const key of Object.keys(INITIAL_LAYERS) as LayerId[]) {
      if (typeof parsed[key] === "boolean") {
        base[key] = parsed[key];
      }
    }
  } catch {
    // Ignore blocked or malformed localStorage
  }
  return base;
}

export function persistVisibleLayers(
  layers: Record<LayerId, boolean>,
  storage?: Pick<Storage, "setItem" | "removeItem"> | null,
  resetToDefault = false,
): void {
  const target = storage !== undefined ? storage : getSafeBrowserStorage("local");
  if (!target) return;
  const matchesDefault = (Object.keys(INITIAL_LAYERS) as LayerId[]).every(
    (k) => layers[k] === INITIAL_LAYERS[k],
  );
  try {
    if (resetToDefault || matchesDefault) {
      target.removeItem(VISIBLE_LAYERS_STORAGE_KEY);
    } else {
      target.setItem(VISIBLE_LAYERS_STORAGE_KEY, JSON.stringify(layers));
    }
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export const THEME_STORAGE_KEY = "ashareeri.theme.v2";
export const LANG_STORAGE_KEY = "ashareeri.lang.v1";

function isThemeMode(v: unknown): v is ThemeMode {
  return v === "daylight" || v === "tactical";
}

function isLanguage(v: unknown): v is Language {
  return v === "en" || v === "ml";
}

/** Explicit user choice wins; otherwise default to OSINT dark (`tactical`). */
export function loadInitialTheme(
  storage?: Pick<Storage, "getItem"> | null,
  _prefersDark?: boolean,
): ThemeMode {
  const target = storage !== undefined ? storage : getSafeBrowserStorage("local");
  try {
    const saved = target?.getItem(THEME_STORAGE_KEY);
    if (isThemeMode(saved)) return saved;
  } catch {
    // Ignore blocked storage
  }
  return "tactical";
}

export function hasStoredTheme(storage?: Pick<Storage, "getItem"> | null): boolean {
  const target = storage !== undefined ? storage : getSafeBrowserStorage("local");
  try {
    return isThemeMode(target?.getItem(THEME_STORAGE_KEY));
  } catch {
    return false;
  }
}

/** Persist an explicit theme choice; clear when returning to the default (`tactical`). */
export function persistTheme(
  theme: ThemeMode,
  storage?: Pick<Storage, "setItem" | "removeItem"> | null,
  _prefersDark?: boolean,
): void {
  const target = storage !== undefined ? storage : getSafeBrowserStorage("local");
  if (!target) return;
  try {
    if (theme === "tactical") target.removeItem(THEME_STORAGE_KEY);
    else target.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

/** Permalink `?lang=` wins, then saved choice, otherwise default to Malayalam (`ml`). */
export function loadInitialLang(
  permalinkLang?: Language | null,
  storage?: Pick<Storage, "getItem"> | null,
): Language {
  if (isLanguage(permalinkLang)) return permalinkLang;
  const target = storage !== undefined ? storage : getSafeBrowserStorage("local");
  try {
    const saved = target?.getItem(LANG_STORAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    // Ignore blocked storage
  }
  return "ml";
}

export function persistLang(
  lang: Language,
  storage?: Pick<Storage, "setItem" | "removeItem"> | null,
): void {
  const target = storage !== undefined ? storage : getSafeBrowserStorage("local");
  if (!target) return;
  try {
    if (lang === "ml") target.removeItem(LANG_STORAGE_KEY);
    else target.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

type PointFC = {
  features: Array<{ properties: Record<string, unknown>; geometry: { type?: string; coordinates: [number, number] } }>;
};

type LineFC = {
  features: Array<{ properties: Record<string, unknown>; geometry: { type?: string; coordinates: unknown } }>;
};

function firstLonLatFromGeometry(coords: unknown): [number, number] | null {
  if (!Array.isArray(coords) || coords.length === 0) return null;
  if (typeof coords[0] === "number" && typeof coords[1] === "number") {
    return [coords[0], coords[1]];
  }
  const mid = coords[Math.floor(coords.length / 2)] ?? coords[0];
  return firstLonLatFromGeometry(mid);
}

function MoonPhaseGlyph({ phase, illuminationPct }: { phase: number; illuminationPct: number }) {
  const r = 8.5;
  const rx = Math.max(0.01, Math.abs(Math.cos(2 * Math.PI * phase)) * r);
  const waxing = phase < 0.5;
  let litPath = "";
  if (illuminationPct >= 99) {
    litPath = `M 0 ${-r} A ${r} ${r} 0 1 1 0 ${r} A ${r} ${r} 0 1 1 0 ${-r} Z`;
  } else if (illuminationPct > 1) {
    const outerSweep = waxing ? 1 : 0;
    const innerSweep = waxing ? (phase < 0.25 ? 0 : 1) : phase < 0.75 ? 0 : 1;
    litPath = `M 0 ${-r} A ${r} ${r} 0 0 ${outerSweep} 0 ${r} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} 0 ${-r} Z`;
  }

  return (
    <svg
      width="18"
      height="18"
      viewBox="-12 -12 24 24"
      aria-hidden="true"
      className="h-[18px] w-[18px] shrink-0 overflow-visible"
    >
      <defs>
        <radialGradient id="ashareeri-moon-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ashareeri-moon-lit" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="55%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      {/* Animated lunar glow halo */}
      <circle cx="0" cy="0" r="11.5" fill="url(#ashareeri-moon-glow)" className="moon-halo-anim" />
      {/* Subtle rotating orbital ring */}
      <circle
        cx="0"
        cy="0"
        r="10.4"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="0.6"
        strokeDasharray="2.5 3.5"
        className="moon-orbit-anim"
      />
      {/* Unlit lunar disc */}
      <circle cx="0" cy="0" r={r} fill="#0f172a" stroke="#64748b" strokeOpacity="0.55" strokeWidth="0.7" />
      {/* Subtle lunar maria texture */}
      <circle cx="-2.4" cy="-1.8" r="1.4" fill="#334155" fillOpacity="0.45" />
      <circle cx="2.6" cy="2.1" r="1.1" fill="#334155" fillOpacity="0.38" />
      {/* Exact illuminated phase terminator */}
      {litPath && <path d={litPath} fill="url(#ashareeri-moon-lit)" />}
    </svg>
  );
}

function IstClockBadge({ lang, hidden }: { lang: Language; hidden: boolean }) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (hidden) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [hidden]);

  if (hidden) return null;

  const { dateText, timeText, malayalaMasam, moon, ariaLabel } = formatIstDateTime(now, lang);
  const moonName = lang === "ml" ? moon.nameMl : moon.nameEn;

  return (
    <div
      role="status"
      aria-live="off"
      aria-label={ariaLabel}
      title={ariaLabel}
      className="atlas-float pointer-events-none select-none fixed right-2 top-[96px] min-[900px]:right-3 min-[900px]:top-[58px] z-20 flex flex-col items-end gap-1 rounded-[9px] px-2.5 py-1.5 leading-none"
    >
      <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[var(--ink-secondary)]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]" aria-hidden="true" />
        <span className="whitespace-nowrap">{dateText}</span>
        <span className="opacity-40" aria-hidden="true">·</span>
        <span className="font-mono font-semibold tabular-nums tracking-tight text-[var(--ink-primary)] whitespace-nowrap">
          {timeText}
        </span>
      </div>
      <div className="text-[10px] font-medium text-[var(--accent-primary)] whitespace-nowrap">
        {malayalaMasam}
      </div>
      <div className="flex items-center gap-1.5 text-[10px] text-[var(--ink-secondary)] whitespace-nowrap">
        <MoonPhaseGlyph phase={moon.phase} illuminationPct={moon.illuminationPct} />
        <span>{moonName}</span>
        <span className="opacity-40" aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-[var(--ink-primary)]">{moon.illuminationPct}%</span>
      </div>
    </div>
  );
}

export function App() {
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AshareeriMapEngine | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);

  const initialPermalink = useMemo(
    () => (typeof window !== "undefined" ? parseAtlasPermalink(window.location.search) : parseAtlasPermalink("")),
    [],
  );
  const pendingPermalinkEntityRef = useRef<{ kind: string; id: string } | null>(
    initialPermalink.entityKind && initialPermalink.entityId
      ? { kind: initialPermalink.entityKind, id: initialPermalink.entityId }
      : null,
  );

  const [theme, setTheme] = useState<ThemeMode>(() => loadInitialTheme());
  const [basemap, setBasemap] = useState<BasemapMode>("vector");
  const [globe, setGlobe] = useState(false);
  // Default 3D Terrain ON for desktop GPUs; start in crisp 2D on compact/low-memory mobile WebViews to prevent WebGL context loss
  const [terrain, setTerrain] = useState(() => {
    if (typeof window === "undefined") return true;
    const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
    return window.innerWidth >= 900 && mem >= 4;
  });
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [lang, setLang] = useState<Language>(() => loadInitialLang(initialPermalink.lang));
  const [layersOpen, setLayersOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 900 : true,
  );
  const [rightSheet, setRightSheet] = useState<"almanac" | "about" | "narangamittayi" | "sitrep" | "slabs" | "disaster" | "finance" | "forest" | null>(() => {
    if (initialPermalink.view === "slabs") return "sitrep";
    if (initialPermalink.view === "almanac") return "finance";
    return initialPermalink.view ? initialPermalink.view : null;
  });
  const preDisasterLayersRef = useRef<Record<LayerId, boolean> | null>(null);
  const preDisasterTerrainRef = useRef<boolean | null>(null);
  const [sitrepDistrict, setSitrepDistrict] = useState<string>(() => initialPermalink.district ?? "Idukki");
  const [slabsTab, setSlabsTab] = useState<CivicSlabTab>("policies");
  const [civicSlabs, setCivicSlabs] = useState<CivicSlabsPayload | null>(null);
  const [almanacInitialTab, setAlmanacInitialTab] = useState<"report" | "vigilance" | "antidrug" | "changes" | "welfare" | "pravasi">("report");
  const [moneyInitialTab, setMoneyInitialTab] = useState<MoneyTabId>(() =>
    initialPermalink.view === "almanac" ? "budget" : "prices",
  );
  const [safetyInitialTab, setSafetyInitialTab] = useState<SafetyTabId>("alerts");
  const [govInitialTab, setGovInitialTab] = useState<GovOpsTabId>(() =>
    initialPermalink.view === "slabs" ? "orders" : "district",
  );
  const [visibleLayers, setVisibleLayers] = useState<Record<LayerId, boolean>>(() =>
    loadInitialVisibleLayers(),
  );
  const layersOpenRef = useRef(layersOpen);
  layersOpenRef.current = layersOpen;
  const visibleLayersRef = useRef(visibleLayers);
  visibleLayersRef.current = visibleLayers;
  const viewStateRef = useRef({ theme, basemap, lang, globe, terrain });
  viewStateRef.current = { theme, basemap, lang, globe, terrain };
  const pendingCameraRef = useRef<{ lon: number; lat: number; zoom: number; label: string } | null>(null);

  const almanacOpen = rightSheet === "almanac";
  const aboutOpen = rightSheet === "about";
  const [geoFactsDismissed, setGeoFactsDismissed] = useState(false);
  const narangamittayiOpen = rightSheet === "narangamittayi";
  const sitrepOpen = rightSheet === "sitrep";
  const slabsOpen = rightSheet === "slabs";
  const disasterOpen = rightSheet === "disaster";
  const financeOpen = rightSheet === "finance";
  const forestOpen = rightSheet === "forest";
  const collapseLayersOnCompact = () => {
    if (typeof window !== "undefined" && window.innerWidth < 900) {
      layersOpenRef.current = false;
      setLayersOpen(false);
    }
  };
  const handleSetLayersOpen = useCallback((nextOrUpdater: boolean | ((prev: boolean) => boolean)) => {
    const next =
      typeof nextOrUpdater === "function" ? nextOrUpdater(layersOpenRef.current) : nextOrUpdater;
    layersOpenRef.current = next;
    setLayersOpen(next);
    if (next && typeof window !== "undefined" && window.innerWidth < 900) {
      reverseAbortRef.current?.abort();
      setRightSheet(null);
      setSelected(null);
      engineRef.current?.clearFocusMarker();
    }
  }, []);
  const toggleRightSheet = (target: "almanac" | "about" | "narangamittayi" | "sitrep" | "finance" | "forest", initialTab?: "report" | "vigilance" | "antidrug" | "changes" | "welfare" | "pravasi") => {
    reverseAbortRef.current?.abort();
    const shouldSwitchAlmanacTab =
      target === "almanac" && rightSheet === "almanac" && initialTab !== undefined && initialTab !== almanacInitialTab;
    if (target === "almanac") {
      setAlmanacInitialTab(initialTab ?? "report");
    }
    if (target === "finance" && rightSheet !== "finance") {
      setMoneyInitialTab("prices");
    }
    if (target === "sitrep" && rightSheet !== "sitrep") {
      setGovInitialTab("district");
    }
    const next = shouldSwitchAlmanacTab ? "almanac" : rightSheet === target ? null : target;
    setRightSheet(next);
    if (next !== null) {
      setSelected(null);
      engineRef.current?.clearFocusMarker();
      collapseLayersOnCompact();
    }
  };

  const openMoneyTab = (tab: MoneyTabId) => {
    reverseAbortRef.current?.abort();
    if (rightSheet === "finance" && moneyInitialTab === tab) {
      setRightSheet(null);
      return;
    }
    setMoneyInitialTab(tab);
    setRightSheet("finance");
    setSelected(null);
    engineRef.current?.clearFocusMarker();
    collapseLayersOnCompact();
  };

  const openGovTab = (tab: GovOpsTabId) => {
    reverseAbortRef.current?.abort();
    if (rightSheet === "sitrep" && govInitialTab === tab) {
      setRightSheet(null);
      return;
    }
    setGovInitialTab(tab);
    setRightSheet("sitrep");
    setSelected(null);
    engineRef.current?.clearFocusMarker();
    collapseLayersOnCompact();
  };

  const openSafetyTab = (tab: SafetyTabId) => {
    if (rightSheet === "disaster" && safetyInitialTab === tab) {
      exitDisasterMode();
      return;
    }
    setSafetyInitialTab(tab);
    if (rightSheet !== "disaster") {
      toggleDisasterMode();
    }
  };

  const restorePreDisasterState = useCallback(() => {
    if (preDisasterLayersRef.current) {
      const restored = preDisasterLayersRef.current;
      preDisasterLayersRef.current = null;
      visibleLayersRef.current = restored;
      setVisibleLayers(restored);
      for (const [lid, vis] of Object.entries(restored) as Array<[LayerId, boolean]>) {
        engineRef.current?.setLayerVisibility(lid, vis);
      }
    }
    if (preDisasterTerrainRef.current !== null) {
      const prevTerrain = preDisasterTerrainRef.current;
      preDisasterTerrainRef.current = null;
      setTerrain(prevTerrain);
    }
  }, []);

  const exitDisasterMode = useCallback(() => {
    setRightSheet((curr) => (curr === "disaster" ? null : curr));
    restorePreDisasterState();
  }, [restorePreDisasterState]);

  const toggleDisasterMode = useCallback(() => {
    if (rightSheet === "disaster") {
      exitDisasterMode();
      return;
    }
    reverseAbortRef.current?.abort();
    if (!preDisasterLayersRef.current) {
      preDisasterLayersRef.current = { ...visibleLayersRef.current };
    }
    if (preDisasterTerrainRef.current === null) {
      preDisasterTerrainRef.current = terrain;
    }
    visibleLayersRef.current = { ...DISASTER_TRIAGE_LAYERS };
    setVisibleLayers({ ...DISASTER_TRIAGE_LAYERS });
    for (const [lid, vis] of Object.entries(DISASTER_TRIAGE_LAYERS) as Array<[LayerId, boolean]>) {
      engineRef.current?.setLayerVisibility(lid, vis);
    }
    setTerrain(true);
    setSelected(null);
    engineRef.current?.clearFocusMarker();
    setRightSheet("disaster");
    collapseLayersOnCompact();
  }, [rightSheet, terrain, exitDisasterMode]);

  const openCivicSlabTab = useCallback((tab: CivicSlabTab) => {
    reverseAbortRef.current?.abort();
    setSlabsTab(tab);
    if (tab === "migration") {
      setAlmanacInitialTab("pravasi");
      setRightSheet("almanac");
    } else {
      setGovInitialTab(tab === "policies" ? "orders" : tab);
      setRightSheet("sitrep");
    }
    setSelected(null);
    engineRef.current?.clearFocusMarker();
    collapseLayersOnCompact();
  }, []);

  const openDistrictSitRep = useCallback((districtName: string) => {
    const canonical = canonicalDistrictName(districtName) ?? "Idukki";
    reverseAbortRef.current?.abort();
    setSitrepDistrict(canonical);
    setGovInitialTab("district");
    setRightSheet("sitrep");
    setSelected(null);
    engineRef.current?.clearFocusMarker();
    collapseLayersOnCompact();
    diagnostics.captureDistrictExplored(canonical, "district");
    const distMeta = summaryRef.current?.districts.find(
      (d) => d.name.toLowerCase() === canonical.toLowerCase(),
    );
    if (distMeta && engineRef.current) {
      engineRef.current.flyTo(distMeta.lon, distMeta.lat, 10.4);
    }
  }, []);

  const [summary, setSummary] = useState<StateSummary | null>(null);
  const summaryRef = useRef<StateSummary | null>(null);
  summaryRef.current = summary;
  const [changelog, setChangelog] = useState<CivicChangeEntry[]>([]);
  const [searchCorpus, setSearchCorpus] = useState<SearchHit[]>([]);
  const [festivalHits, setFestivalHits] = useState<SearchHit[]>([]);
  const [damHits, setDamHits] = useState<SearchHit[]>([]);
  const [selected, setSelected] = useState<SelectedEntity | null>(null);
  useEffect(() => {
    if (!selected) return;
    const dist = "district" in selected && typeof selected.district === "string" ? selected.district : "";
    if (dist) {
      diagnostics.captureDistrictExplored(dist, selected.kind);
    }
  }, [selected]);
  const [cursor, setCursor] = useState({ lon: 76.2711, lat: 10.45, zoom: 6.9 });
  const [hoverDistrict, setHoverDistrict] = useState<{
    name: string;
    sublabel?: string;
    district?: string;
    mode?: "district" | "lsgi" | "taluk";
    x: number;
    y: number;
  } | null>(null);
  const [hoverPoi, setHoverPoi] = useState<{ name: string; category: string; color: string; x: number; y: number } | null>(null);
  const [liveStats, setLiveStats] = useState<LiveOsintStats | null>(null);
  const [dismissedAlerts, setDismissedAlerts] = useState<{ rain?: boolean; mullaperiyar?: boolean }>({});

  const t = COPY[lang];
  const hoveredDistrict = useMemo(
    () => findNearestKeralaDistrict(cursor.lat, cursor.lon, summary?.districts ?? []),
    [cursor.lat, cursor.lon, summary?.districts],
  );
  const rainfallAlert = useMemo(() => buildTacticalRainfallAlert(liveStats, lang), [liveStats, lang]);
  const pipelineFreshness = useMemo(
    () =>
      evaluatePipelineFreshness(
        summary?.retrieved_at,
        summary?.pipeline_status?.max_healthy_age_hours ?? 9,
      ),
    [summary?.retrieved_at, summary?.pipeline_status?.max_healthy_age_hours],
  );
  const hasRightDrawer = Boolean(selected || rightSheet !== null);
  const tacticalStyleLabel =
    basemap === "satellite"
      ? lang === "ml"
        ? "ഹൈബ്രിഡ് ഉപഗ്രഹം"
        : "HYBRID SAT"
      : terrain
        ? lang === "ml"
          ? "3D ഭൂപ്രകൃതി"
          : "3D TERRAIN"
        : globe
          ? lang === "ml"
            ? "3D ഭൂഗോളം"
            : "3D GLOBE"
          : lang === "ml"
            ? "ടാക്ടിക്കൽ ഡാർക്ക്"
            : "OSINT DARK";
  const issueTelemetry = useMemo(() => {
    const allKeys = Object.keys(visibleLayers) as LayerId[];
    const active = allKeys.filter((k) => visibleLayers[k]);
    const selectedLabel = selected
      ? `${selected.kind}:${selected.kind === "pwd-road" ? selected.sectionId : selected.id}`
      : null;
    return buildIssueTelemetry({
      theme,
      basemap,
      lang,
      terrain,
      globe,
      cursor,
      activeLayers: active,
      totalLayers: allKeys.length,
      selectedLabel,
      dataAsOf: summary?.as_of_date ?? null,
    });
  }, [theme, basemap, lang, terrain, globe, cursor, visibleLayers, selected, summary?.as_of_date]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme === "tactical" ? "tactical" : "";
  }, [theme]);

  // OSINT Dark (`tactical`) is the unconditional default unless the user explicitly toggles theme.

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (selected) {
      setRightSheet(null);
      if (typeof window !== "undefined" && window.innerWidth < 900) {
        setLayersOpen(false);
      }
    }
  }, [selected]);

  // Whenever the user leaves Disaster Mode for another drawer (SitRep, Slabs, Almanac, About)
  // or closes both Disaster Mode and an inspected disaster feature, cleanly restore prior layers & terrain.
  useEffect(() => {
    if (
      rightSheet !== "disaster" &&
      selected === null &&
      (preDisasterLayersRef.current !== null || preDisasterTerrainRef.current !== null)
    ) {
      restorePreDisasterState();
    }
  }, [rightSheet, selected, restorePreDisasterState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (rightSheet !== null) {
        setRightSheet(null);
      } else if (selected !== null) {
        setSelected(null);
        engineRef.current?.clearFocusMarker();
      } else if (layersOpen && typeof window !== "undefined" && window.innerWidth < 900) {
        setLayersOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [layersOpen, rightSheet, selected]);

  // Three-tier zero-jank civic data & search hydration:
  // Tier 0 (T=0ms): fetch ONLY tiny shell manifests (~27 KB) so OpenFreeMap vector tiles load uncontested.
  // Tier 1 (T=1,600ms idle OR immediate on Search hover/focus): reuse shared RAM cache (fetchCivicJson)
  //   for active GeoJSONs + compact 162 KB kiifb-corridors-index.json (never 3.92 MB polyline GeoJSON).
  // Tier 2 (Search hover/focus OR T=4,200ms post-LCP idle): slice 20,999 wards in non-blocking 2,500-row chunks;
  //   Unicode/phonetic keys are lazily memoized on demand inside searchKeralaCorpus (zero startup regex freeze).
  const mountedRef = useRef(true);
  const coreHydrationStartedRef = useRef(false);
  const wardsHydratedRef = useRef(false);
  const wardSliceTimerRef = useRef<number | null>(null);

  const mergeSearchHits = useCallback((incoming: SearchHit[]) => {
    if (incoming.length === 0 || !mountedRef.current) return;
    setSearchCorpus((prev) => {
      if (prev.length === 0) return incoming;
      const seen = new Set<string>();
      for (let i = 0; i < prev.length; i += 1) {
        const h = prev[i]!;
        seen.add(`${h.kind}:${h.id}`);
      }
      const added: SearchHit[] = [];
      for (let i = 0; i < incoming.length; i += 1) {
        const h = incoming[i]!;
        const k = `${h.kind}:${h.id}`;
        if (!seen.has(k)) {
          seen.add(k);
          added.push(h);
        }
      }
      return added.length > 0 ? [...prev, ...added] : prev;
    });
  }, []);

  const ensureWardsHydrated = useCallback(() => {
    if (wardsHydratedRef.current) return;
    wardsHydratedRef.current = true;
    fetchCivicJson<WardIndexRow[]>("/data/wards-index.json", [])
      .then((wards) => {
        if (!mountedRef.current || wards.length === 0) return;
        const wardHits: SearchHit[] = new Array(wards.length);
        const CHUNK = 2500;
        let cursorIdx = 0;

        const processNextSlice = () => {
          if (!mountedRef.current) return;
          const end = Math.min(cursorIdx + CHUNK, wards.length);
          for (let i = cursorIdx; i < end; i += 1) {
            const w = wards[i]!;
            const mlClean = normalizeMalayalamChillus(w.ml);
            wardHits[i] = {
              id: w.id,
              title: mlClean ? `${w.n} (${mlClean})` : w.n,
              titleMl: mlClean ? `വാർഡ് ${w.w}, ${mlClean}` : `വാർഡ് ${w.w}, ${w.n}`,
              subtitle: `Ward ${w.w}, ${w.l} (${w.t}), ${w.d}`,
              subtitleMl: `${formatDistrictMl(w.l)} (${formatLsgTypeMl(w.t)}) · ${formatDistrictMl(w.d)}`,
              kind: "ward",
              lon: w.x,
              lat: w.y,
              zoom: 15.2,
              payload: {
                kind: "ward",
                id: w.id,
                wardNo: w.w,
                wardName: w.n,
                wardNameMl: mlClean,
                lsgiName: w.l,
                lsgType: w.t,
                district: w.d,
                lbCode: w.c,
                lon: w.x,
                lat: w.y,
              },
            };
          }
          prewarmSearchCorpusSlice(wardHits.slice(cursorIdx, end));
          cursorIdx = end;
          if (cursorIdx < wards.length) {
            wardSliceTimerRef.current = window.setTimeout(processNextSlice, 0);
          } else {
            wardSliceTimerRef.current = null;
            mergeSearchHits(wardHits);
          }
        };

        wardSliceTimerRef.current = window.setTimeout(processNextSlice, 0);
      })
      .catch(() => {
        wardsHydratedRef.current = false;
      });
  }, [mergeSearchHits]);

  const startCoreSearchHydration = useCallback(() => {
    if (coreHydrationStartedRef.current) return;
    coreHydrationStartedRef.current = true;

    Promise.all([
      fetchCivicJson<LsgiIndexItem[]>("/data/lsgi-index.json", []),
      fetchCivicJson<TalukIndexItem[]>("/data/taluks-index.json", []),
      fetchCivicJson<PointFC>("/data/airports.geojson", { features: [] }),
      fetchCivicJson<PointFC>("/data/maritime.geojson", { features: [] }),
      fetchCivicJson<LineFC>("/data/seamarks-kerala.geojson", { features: [] }),
      fetchCivicJson<PointFC>("/data/ksrtc-hubs.geojson", { features: [] }),
      fetchCivicJson<PointFC>("/data/public-industry.geojson", { features: [] }),
      fetchCivicJson<LineFC>("/data/nhai-highways.geojson", { features: [] }),
      fetchCivicJson<PointFC>("/data/universities.geojson", { features: [] }),
      fetchCivicJson<PointFC>("/data/ecology.geojson", { features: [] }),
      fetchCivicJson<{ features: Array<{ properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } }> }>(
        "/data/forests-kerala.geojson",
        { features: [] },
      ),
      fetchCivicJson<PointFC>("/data/kiifb-projects.geojson", { features: [] }),
      fetchCivicJson<KiifbCorridorIndexRow[]>("/data/kiifb-corridors-index.json", []),
      fetchCivicJson<PointFC>("/data/ai-cameras.geojson", { features: [] }),
      fetchCivicJson<PointFC>("/data/landslides.geojson", { features: [] }),
    ])
      .then(([lsgis, taluks, airports, maritime, seamarks, ksrtcHubs, pubInd, nhai, univs, eco, forests, kiifb, kiifbCorridors, cams, landslides]) => {
        if (!mountedRef.current) return;
        const hits: SearchHit[] = [];

        for (const tk of taluks) {
          hits.push({
            id: tk.id,
            title: `${tk.name} Taluk`,
            titleMl: `${tk.name} താലൂക്ക്`,
            subtitle: `Revenue Taluk, ${tk.district} District`,
            subtitleMl: `റവന്യൂ താലൂക്ക് · ${formatDistrictMl(tk.district)}`,
            kind: "taluk",
            lon: tk.lon,
            lat: tk.lat,
            zoom: 11.4,
            payload: {
              kind: "taluk",
              id: tk.id,
              name: tk.name,
              district: tk.district,
              lon: tk.lon,
              lat: tk.lat,
            },
          });
        }

        for (const l of lsgis) {
          const mlClean = normalizeMalayalamChillus(l.name_ml);
          hits.push({
            id: l.id,
            title: mlClean ? `${l.name} (${mlClean})` : l.name,
            titleMl: mlClean || l.name,
            subtitle: `${l.lsg_type}, ${l.district}`,
            subtitleMl: `${formatLsgTypeMl(l.lsg_type)} · ${formatDistrictMl(l.district)}`,
            kind: "lsgi",
            lon: l.lon,
            lat: l.lat,
            zoom: 12.6,
            payload: {
              kind: "lsgi",
              id: l.id,
              name: l.name,
              nameMl: mlClean,
              district: l.district,
              lsgType: l.lsg_type,
              wikidata: l.wikidata,
              lon: l.lon,
              lat: l.lat,
            },
          });
        }

        for (const f of airports.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          const iataRaw = String(p.iata ?? "");
          const hasValidIata = /^[A-Z]{3}$/.test(iataRaw);
          hits.push({
            id: String(p.id ?? ""),
            title: hasValidIata ? `${String(p.name ?? "")} (${iataRaw})` : String(p.name ?? ""),
            titleMl: mlClean ? (hasValidIata ? `${mlClean} (${iataRaw})` : mlClean) : String(p.name ?? ""),
            subtitle: `${String(p.category ?? "Airport")}, ${String(p.district ?? "")}`,
            subtitleMl: `വിമാനത്താവളം · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "airport",
            lon,
            lat,
            zoom: 13.5,
            payload: {
              kind: "airport",
              id: String(p.id ?? ""),
              name: String(p.name ?? "Kerala Airport"),
              nameMl: mlClean,
              iata: iataRaw,
              icao: String(p.icao ?? ""),
              category: String(p.category ?? "Airport"),
              district: String(p.district ?? ""),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://www.aai.aero/"),
              lon,
              lat,
            },
          });
        }

        for (const f of maritime.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          const subKind = (p.kind_sub as "port" | "harbour" | "water-metro" | "jetty" | "lighthouse") ?? "jetty";
          hits.push({
            id: String(p.id ?? ""),
            title: mlClean ? `${String(p.name ?? "")} (${mlClean})` : String(p.name ?? ""),
            titleMl: mlClean || String(p.name ?? ""),
            subtitle: `${String(p.category ?? "Maritime")}, ${String(p.district ?? "")}`,
            subtitleMl: `${subKind === "water-metro" ? "വാട്ടർ മെട്രോ" : subKind === "jetty" ? "ബോട്ട് ജെട്ടി" : subKind === "harbour" ? "മത്സ്യബന്ധന തുറമുഖം" : "തുറമുഖം"} · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "maritime",
            lon,
            lat,
            zoom: 14.4,
            payload: {
              kind: "maritime",
              id: String(p.id ?? ""),
              name: String(p.name ?? "Maritime Hub"),
              nameMl: mlClean,
              subKind,
              category: String(p.category ?? "Maritime"),
              authority: String(p.authority ?? "Kerala Maritime Board"),
              district: String(p.district ?? ""),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://keralamaritimeboard.org/"),
              lon,
              lat,
            },
          });
        }

        for (const f of seamarks.features) {
          if (f.geometry.type !== "Point" || !Array.isArray(f.geometry.coordinates)) continue;
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates as [number, number];
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          hits.push({
            id: String(p.id ?? ""),
            title: mlClean ? `${String(p.name ?? "")} (${mlClean})` : String(p.name ?? ""),
            titleMl: mlClean || String(p.name ?? ""),
            subtitle: `${String(p.category ?? "DGLL Coastal Lighthouse")}, ${String(p.district ?? "")}`,
            subtitleMl: `ലൈറ്റ്ഹൗസ് (DGLL) · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "maritime",
            lon,
            lat,
            zoom: 14.2,
            payload: {
              kind: "maritime",
              id: String(p.id ?? ""),
              name: String(p.name ?? "Kerala Lighthouse"),
              nameMl: mlClean,
              subKind: "lighthouse",
              category: String(p.category ?? "DGLL Coastal Lighthouse"),
              authority: String(p.authority ?? "Directorate General of Lighthouses & Lightships (GoI)"),
              district: String(p.district ?? ""),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://www.dgll.nic.in/"),
              lon,
              lat,
            },
          });
        }

        for (const f of ksrtcHubs.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          hits.push({
            id: String(p.id ?? ""),
            title: mlClean ? `${String(p.name ?? "")} (${mlClean})` : String(p.name ?? ""),
            titleMl: mlClean || String(p.name ?? ""),
            subtitle: `KSRTC Bus Terminal, ${String(p.district ?? "")}`,
            subtitleMl: `KSRTC ബസ് ടെർമിനൽ · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "ksrtc",
            lon,
            lat,
            zoom: 14.5,
            payload: {
              kind: "ksrtc",
              id: String(p.id ?? ""),
              name: String(p.name ?? "KSRTC Terminal"),
              nameMl: mlClean,
              district: String(p.district ?? ""),
              notes: String(p.notes ?? ""),
              stopsTotal: Number(p.stops_total ?? 463),
              routesTotal: Number(p.routes_total ?? 24944),
              sourceUrl: String(p.source_url ?? "https://onlineksrtcswift.com/"),
              lon,
              lat,
            },
          });
        }

        for (const f of pubInd.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          const subKind = (p.kind_sub as "waste" | "psu-factory" | "industrial-park" | "solar-farm") ?? "psu-factory";
          hits.push({
            id: String(p.id ?? ""),
            title: mlClean ? `${String(p.name ?? "")} (${mlClean})` : String(p.name ?? ""),
            titleMl: mlClean || String(p.name ?? ""),
            subtitle: `${String(p.category ?? "Public Facility")}, ${String(p.district ?? "")}`,
            subtitleMl: `${subKind === "solar-farm" ? "പൊതു സോളാർ പാർക്ക്" : subKind === "waste" ? "മാലിന്യ സംസ്കരണം" : subKind === "industrial-park" ? "പൊതു വ്യവസായ പാർക്ക്" : "പൊതുമേഖലാ സ്ഥാപനം"} · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "public-industry",
            lon,
            lat,
            zoom: 14.2,
            payload: {
              kind: "public-industry",
              id: String(p.id ?? ""),
              name: String(p.name ?? "Public Facility"),
              nameMl: mlClean,
              subKind,
              category: String(p.category ?? "Public Facility"),
              authority: String(p.authority ?? "Government of Kerala"),
              district: String(p.district ?? ""),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://spb.kerala.gov.in/economic-review/ER2024/43.php?pid=43"),
              lon,
              lat,
            },
          });
        }

        for (const f of nhai.features) {
          const p = f.properties;
          const mid = firstLonLatFromGeometry(f.geometry.coordinates) ?? [76.27, 10.45];
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          hits.push({
            id: String(p.id ?? ""),
            title: String(p.name ?? "National Highway"),
            titleMl: mlClean || String(p.name ?? "National Highway"),
            subtitle: `${String(p.route_code ?? "NHAI")} · ${String(p.authority ?? "NHAI")}`,
            subtitleMl: `ദേശീയപാത · ${formatDistrictMl(String(p.district ?? "Kerala"))}`,
            kind: "nhai-highway",
            lon: mid[0],
            lat: mid[1],
            zoom: 9.2,
            payload: {
              kind: "nhai-highway",
              id: String(p.id ?? ""),
              name: String(p.name ?? "National Highway"),
              nameMl: mlClean,
              routeCode: String(p.route_code ?? "NH-66"),
              authority: String(p.authority ?? "NHAI (MoRTH)"),
              district: String(p.district ?? "Kerala"),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://nhai.gov.in/"),
              lon: mid[0],
              lat: mid[1],
            },
          });
        }

        for (const f of univs.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          const catRaw = String(p.category ?? "University");
          const catLow = catRaw.toLowerCase();
          hits.push({
            id: String(p.id ?? ""),
            title: mlClean ? `${String(p.name ?? "")} (${mlClean})` : String(p.name ?? ""),
            titleMl: mlClean || String(p.name ?? ""),
            subtitle: `${catRaw}, ${String(p.district ?? "")}`,
            subtitleMl: `${catLow.includes("medical") ? "ഗവ. മെഡിക്കൽ കോളേജ്" : catLow.includes("engineering") ? "ഗവ. എൻജിനീയറിംഗ് കോളേജ്" : catLow.includes("national importance") ? "ദേശീയ പ്രാധാന്യമുള്ള സ്ഥാപനം" : "പൊതു സർവകലാശാല"} · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "university",
            lon,
            lat,
            zoom: 14.2,
            payload: {
              kind: "university",
              id: String(p.id ?? ""),
              name: String(p.name ?? ""),
              nameMl: mlClean,
              category: catRaw,
              district: String(p.district ?? ""),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://highereducation.kerala.gov.in/"),
              lon,
              lat,
            },
          });
        }

        for (const f of eco.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          hits.push({
            id: String(p.id ?? ""),
            title: mlClean ? `${String(p.name ?? "")} (${mlClean})` : String(p.name ?? ""),
            titleMl: mlClean || String(p.name ?? ""),
            subtitle: `${String(p.category ?? "Ecology")}, ${String(p.district ?? "")}`,
            subtitleMl: `പരിസ്ഥിതി & കൃഷി · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "ecology",
            lon,
            lat,
            zoom: 14.0,
            payload: {
              kind: "ecology",
              id: String(p.id ?? ""),
              name: String(p.name ?? ""),
              nameMl: mlClean,
              category: String(p.category ?? "Ecology"),
              district: String(p.district ?? ""),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://keralasoils.gov.in/"),
              lon,
              lat,
            },
          });
        }

        for (const f of forests.features) {
          if (f.geometry.type !== "Point" || !Array.isArray(f.geometry.coordinates)) continue;
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates as [number, number];
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          const subKind =
            (p.kind_sub as "protected-area" | "st-settlement" | "encroachment-audit" | "conflict-corridor") ??
            "protected-area";
          hits.push({
            id: String(p.id ?? ""),
            title: mlClean ? `${String(p.name ?? "")} (${mlClean})` : String(p.name ?? ""),
            titleMl: mlClean || String(p.name ?? ""),
            subtitle: `${String(p.category ?? "Forest")}, ${String(p.district ?? "")}`,
            subtitleMl: `${subKind === "st-settlement" ? "ഗോത്ര വനാവകാശ മേഖല" : subKind === "encroachment-audit" ? "കയ്യേറ്റ ഓഡിറ്റ്" : subKind === "conflict-corridor" ? "വന്യജീവി സംഘർഷ മേഖല" : "സംരക്ഷിത വനം"} · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "forest",
            lon,
            lat,
            zoom: 11.4,
            payload: {
              kind: "forest",
              id: String(p.id ?? ""),
              name: String(p.name ?? ""),
              nameMl: mlClean,
              subKind,
              category: String(p.category ?? "Forest Reserve"),
              authority: String(p.authority ?? "Kerala Forest & Wildlife Dept."),
              district: String(p.district ?? ""),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://forest.kerala.gov.in/"),
              lon,
              lat,
            },
          });
        }

        for (const f of kiifb.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const statusRaw = String(p.status_raw ?? "Approved");
          hits.push({
            id: String(p.id ?? ""),
            title: String(p.name ?? ""),
            titleMl: String(p.name ?? ""),
            subtitle: `${String(p.department ?? "KIIFB")}, ${String(p.district ?? "")}`,
            subtitleMl: `കിഫ്ബി പ്രവൃത്തി · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "kiifb-project",
            lon,
            lat,
            zoom: 15.0,
            payload: {
              kind: "kiifb-project",
              id: String(p.id ?? ""),
              name: String(p.name ?? "KIIFB Project"),
              department: String(p.department ?? ""),
              sector: (p.sector as KiifbSector) ?? "infra",
              district: String(p.district ?? ""),
              lac: String(p.lac ?? ""),
              spv: String(p.spv ?? ""),
              amountCr: p.amount_cr !== undefined && p.amount_cr !== null ? Number(p.amount_cr) : null,
              expenditureCr: p.expenditure_cr !== undefined && p.expenditure_cr !== null ? Number(p.expenditure_cr) : null,
              statusRaw,
              statusKey: normalizeProjectStatus(statusRaw),
              sourceUrl: String(p.source_url ?? "https://gis.kiifb.org/"),
              lon,
              lat,
            },
          });
        }

        for (const corr of kiifbCorridors) {
          const statusRaw = String(corr.status_raw ?? "Approved");
          hits.push({
            id: `kcorr-${String(corr.id ?? "")}`,
            title: String(corr.name ?? "KIIFB Road Corridor"),
            titleMl: String(corr.name ?? "KIIFB Road Corridor"),
            subtitle: `KIIFB Highway Upgrade, ${String(corr.district ?? "")}`,
            subtitleMl: `കിഫ്ബി റോഡ് ഇടനാഴി · ${formatDistrictMl(String(corr.district ?? ""))}`,
            kind: "kiifb-corridor",
            lon: corr.lon,
            lat: corr.lat,
            zoom: 12.6,
            payload: {
              kind: "kiifb-corridor",
              id: String(corr.id ?? ""),
              name: String(corr.name ?? "KIIFB Road Corridor"),
              district: String(corr.district ?? ""),
              lac: String(corr.lac ?? ""),
              spv: String(corr.spv ?? ""),
              contractor: String(corr.contractor ?? ""),
              asCr: corr.as_cr !== undefined && corr.as_cr !== null ? Number(corr.as_cr) : null,
              pkgCr: corr.pkg_cr !== undefined && corr.pkg_cr !== null ? Number(corr.pkg_cr) : null,
              contrCr: corr.contr_cr !== undefined && corr.contr_cr !== null ? Number(corr.contr_cr) : null,
              paidCr: corr.paid_cr !== undefined && corr.paid_cr !== null ? Number(corr.paid_cr) : null,
              achievedPct:
                corr.achieved_pct !== undefined && corr.achieved_pct !== null ? Number(corr.achieved_pct) : null,
              finishDt: String(corr.finish_dt ?? ""),
              isOverdue: Boolean(corr.is_overdue),
              blocker: corr.blocker ?? "none",
              progressNote: String(corr.progress_note ?? ""),
              statusRaw,
              statusKey: normalizeProjectStatus(statusRaw),
              sourceUrl: String(corr.source_url ?? "https://gis.kiifb.org/"),
              lon: corr.lon,
              lat: corr.lat,
            },
          });
        }
        for (const f of cams.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          hits.push({
            id: String(p.id ?? ""),
            title: String(p.location ?? p.id ?? ""),
            titleMl: String(p.location ?? p.id ?? ""),
            subtitle: `Safe Kerala AI Camera, ${String(p.district ?? "")}`,
            subtitleMl: `സേഫ് കേരള AI ക്യാമറ · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "ai-camera",
            lon,
            lat,
            zoom: 15.8,
            payload: {
              kind: "ai-camera",
              id: String(p.id ?? ""),
              location: String(p.location ?? p.id ?? ""),
              district: String(p.district ?? ""),
              camType: String(p.cam_type ?? "AICS"),
              sourceUrl: String(p.source_url ?? "https://mvd.kerala.gov.in/"),
              lon,
              lat,
            },
          });
        }

        for (const f of landslides.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const loc = String(p.location ?? p.id ?? "Landslide Site");
          hits.push({
            id: String(p.id ?? ""),
            title: loc,
            titleMl: loc,
            subtitle: `GSI Landslide Risk Site, ${String(p.district ?? "")}`,
            subtitleMl: `GSI ഉരുൾപൊട്ടൽ മേഖല · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "landslide",
            lon,
            lat,
            zoom: 13.8,
            payload: {
              kind: "landslide",
              id: String(p.id ?? ""),
              location: loc,
              district: String(p.district ?? ""),
              year: String(p.year ?? ""),
              material: String(p.material ?? ""),
              sourceUrl: String(p.source_url ?? "https://bhusanket.gsi.gov.in/"),
              lon,
              lat,
            },
          });
        }

        mergeSearchHits(hits);
      })
      .catch(() => {
        coreHydrationStartedRef.current = false;
      });
  }, [mergeSearchHits]);

  const handleSearchIntent = useCallback(() => {
    startCoreSearchHydration();
    ensureWardsHydrated();
  }, [startCoreSearchHydration, ensureWardsHydrated]);

  useEffect(() => {
    mountedRef.current = true;

    Promise.all([
      fetchCivicJson<StateSummary | null>("/data/state-summary.json", null),
      fetchCivicJson<CivicChangeEntry[]>("/data/changelog.json", []),
      fetchCivicJson<PointFC>("/data/dams.geojson", { features: [] }),
      fetchCivicJson<PointFC>("/data/festivals.geojson", { features: [] }),
      fetchCivicJson<CivicSlabsPayload | null>("/data/civic-slabs.json", null),
    ])
      .then(([sum, changes, dams, fests, slabs]) => {
        if (!mountedRef.current) return;
        if (sum) setSummary(sum);
        if (slabs) setCivicSlabs(slabs);
        setChangelog(changes);

        const initialHits: SearchHit[] = [];
        if (sum) {
          for (const d of sum.districts) {
            initialHits.push({
              id: `dist-${d.lsgd_id}`,
              title: d.name,
              titleMl: d.name_ml,
              subtitle: `District, LGD ${d.lgd_code}, Nilaavu LED ${d.nilaavu_pct}%`,
              subtitleMl: `ജില്ല · നിലാവ് LED ${d.nilaavu_pct}%`,
              kind: "district",
              lon: d.lon,
              lat: d.lat,
              zoom: 10.4,
            });
          }
        }

        const fList: SearchHit[] = [];
        for (const f of fests.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const mlClean = normalizeMalayalamChillus(String(p.name_ml ?? ""));
          const fHit: SearchHit = {
            id: String(p.id ?? ""),
            title: mlClean ? `${String(p.name ?? "")} (${mlClean})` : String(p.name ?? ""),
            titleMl: mlClean || String(p.name ?? ""),
            subtitle: `${String(p.schedule ?? "")}, ${String(p.district ?? "")}`,
            subtitleMl: `ദേവസ്വം / സർക്കാർ സ്ഥാപനം · ${formatDistrictMl(String(p.district ?? ""))}`,
            kind: "festival",
            lon,
            lat,
            zoom: 14.2,
            payload: {
              kind: "festival",
              id: String(p.id ?? ""),
              name: String(p.name ?? ""),
              nameMl: mlClean,
              category: String(p.category ?? "Festival"),
              district: String(p.district ?? ""),
              schedule: String(p.schedule ?? ""),
              status: String(p.status ?? ""),
              hasFireworks: Boolean(p.has_fireworks),
              notes: String(p.notes ?? ""),
              sourceUrl: String(p.source_url ?? "https://www.keralatourism.org/"),
              lon,
              lat,
            },
          };
          initialHits.push(fHit);
          fList.push(fHit);
        }
        setFestivalHits(fList);

        const dList: SearchHit[] = [];
        for (const f of dams.features) {
          const p = f.properties;
          const [lon, lat] = f.geometry.coordinates;
          const pct = p.storage_pct !== undefined && p.storage_pct !== null ? Number(p.storage_pct) : null;
          const dHit: SearchHit = {
            id: String(p.id ?? ""),
            title: String(p.name ?? ""),
            titleMl: Boolean(p.is_mullaperiyar) ? "മുല്ലപ്പെരിയാർ അണക്കെട്ട്" : `${String(p.name ?? "")} അണക്കെട്ട്`,
            subtitle: `${String(p.district ?? "")}${pct !== null ? ` · ${pct}% full` : ""} (${String(p.source ?? "KSDMA")})`,
            subtitleMl: `${formatDistrictMl(String(p.district ?? ""))}${pct !== null ? ` · ${pct}% ജലനിരപ്പ്` : ""}`,
            kind: "dam",
            lon,
            lat,
            zoom: 12.6,
            payload: {
              kind: "dam",
              id: String(p.id ?? ""),
              name: String(p.name ?? "Kerala Dam"),
              district: String(p.district ?? ""),
              source: String(p.source ?? "KSEB"),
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
          };
          initialHits.push(dHit);
          dList.push(dHit);
        }
        setDamHits(dList);
        mergeSearchHits(initialHits);
      })
      .catch(() => {
        // Non-fatal if static data not synced yet
      });

    const deferredSearchTimer = window.setTimeout(() => {
      startCoreSearchHydration();
    }, 1600);

    // Only prewarm the 20,999-ward index automatically on desktop/fast connections;
    // on mobile/3G/saveData, load it lazily when the user focuses Search to protect mobile LCP & data usage.
    const conn = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const isSlowOrMobile =
      typeof window !== "undefined" &&
      (window.innerWidth < 900 || Boolean(conn?.saveData) || conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g" || conn?.effectiveType === "3g");
    const wardPrewarmTimer = !isSlowOrMobile
      ? window.setTimeout(() => {
          ensureWardsHydrated();
        }, 4200)
      : null;

    return () => {
      mountedRef.current = false;
      window.clearTimeout(deferredSearchTimer);
      if (wardPrewarmTimer !== null) window.clearTimeout(wardPrewarmTimer);
      if (wardSliceTimerRef.current !== null) {
        window.clearTimeout(wardSliceTimerRef.current);
        wardSliceTimerRef.current = null;
      }
    };
  }, [ensureWardsHydrated, mergeSearchHits, startCoreSearchHydration]);

  useEffect(() => {
    const container = mapHostRef.current;
    if (!container || engineRef.current) return;
    let cancelled = false;

    void (mapEngineModulePromise ?? import("./lib/mapEngine")).then(({ AshareeriMapEngine: Engine }) => {
      if (cancelled || !mapHostRef.current || engineRef.current) return;
      const vs = viewStateRef.current;
      let engine: AshareeriMapEngine;
      try {
        engine = new Engine({
        container: mapHostRef.current,
        theme: vs.theme,
        basemap: vs.basemap,
        lang: vs.lang,
        globe: vs.globe,
        terrain: vs.terrain,
        visibleLayers: visibleLayersRef.current,
        districts: summaryRef.current?.districts ?? [],
        callbacks: {
          onSelect: (entity) => {
            reverseAbortRef.current?.abort();
            setRightSheet(null);
            setSelected(entity);
          },
          onBlankClick: (lon, lat) => {
            reverseAbortRef.current?.abort();
            const ac = new AbortController();
            reverseAbortRef.current = ac;
            setRightSheet(null);
            fetch(`/api/reverse?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`, { signal: ac.signal })
              .then((r) => (r.ok ? (r.json() as Promise<ReverseAddress>) : ({ available: false } as ReverseAddress)))
              .then((rev: ReverseAddress) => {
                if (ac.signal.aborted || !rev.available || !rev.displayName) return;
                const name =
                  [rev.houseNumber, rev.street].filter(Boolean).join(" ") ||
                  rev.locality ||
                  rev.displayName.split(",")[0] ||
                  "Kerala Street";
                setSelected({
                  kind: "place",
                  id: `rev-${lat.toFixed(4)}-${lon.toFixed(4)}`,
                  name,
                  displayName: rev.displayName,
                  category: rev.street ? "street" : "locality",
                  street: rev.street ?? "",
                  houseNumber: rev.houseNumber ?? "",
                  postcode: rev.postcode ?? "",
                  district: rev.district ?? "",
                  localBody: rev.locality ?? "",
                  lon,
                  lat,
                });
              })
              .catch(() => {
                // ignore reverse geocode abort or network error
              });
          },
          onCursorMove: (coords) => setCursor(coords),
          onHoverDistrict: (hover) => setHoverDistrict(hover),
          onHoverPoi: (hover) => setHoverPoi(hover),
          onLiveStats: (stats) => setLiveStats(stats),
        },
      });
      } catch (err) {
        setWebglUnavailable(true);
        diagnostics.captureException(err instanceof Error ? err : new Error(String(err)), {
          handled: true,
          typeOverride: "GPUInitializationError",
        });
        return;
      }
      engineRef.current = engine;
      if (pendingCameraRef.current) {
        const cam = pendingCameraRef.current;
        pendingCameraRef.current = null;
        engine.setFocusMarker(cam.lon, cam.lat, cam.label);
        engine.flyTo(cam.lon, cam.lat, cam.zoom);
      }
    });

    return () => {
      cancelled = true;
      reverseAbortRef.current?.abort();
      engineRef.current?.destroy();
      engineRef.current = null;
    };
    // Mount MapLibre asynchronously on first render so initial UI shell paints without 1MB maplibre parse
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (summary?.districts) {
      engineRef.current?.setDistricts(summary.districts);
    }
  }, [summary]);

  useEffect(() => {
    if (!summary && !civicSlabs) return;
    mergeSearchHits(buildCivicIntelligenceSearchHits(summary, civicSlabs));
  }, [summary, civicSlabs, mergeSearchHits]);

  useEffect(() => {
    engineRef.current?.setAllLayersVisibility(visibleLayers);
  }, [visibleLayers]);

  useEffect(() => {
    engineRef.current?.setThemeAndBasemap(theme, basemap);
  }, [theme, basemap]);

  useEffect(() => {
    engineRef.current?.setLanguage(lang);
  }, [lang]);

  useEffect(() => {
    engineRef.current?.setGlobe(globe);
  }, [globe]);

  useEffect(() => {
    engineRef.current?.setTerrain(terrain);
  }, [terrain]);

  const handleToggleLayer = useCallback(
    (id: LayerId) => {
      const prev = visibleLayersRef.current;
      const next = !prev[id];
      const updated = { ...prev, [id]: next };
      visibleLayersRef.current = updated;
      persistVisibleLayers(updated);
      setVisibleLayers(updated);
      engineRef.current?.setLayerVisibility(id, next);
      diagnostics.captureLayerToggle(id, next, lang);
    },
    [lang],
  );

  const handleSetAllLayers = useCallback(
    (mode: "all" | "none" | "default") => {
      const next = buildLayerPreset(mode, INITIAL_LAYERS);
      visibleLayersRef.current = next;
      persistVisibleLayers(next, undefined, mode === "default");
      setVisibleLayers(next);
      engineRef.current?.setAllLayersVisibility(next);
      diagnostics.captureLayerPreset(mode, lang);
    },
    [lang],
  );

  const handleSelectHit = useCallback(
    (hit: SearchHit) => {
      reverseAbortRef.current?.abort();

      if (hit.action) {
        if (hit.action.type === "sitrep") {
          if (engineRef.current) {
            engineRef.current.flyTo(hit.lon, hit.lat, hit.zoom);
          }
          openDistrictSitRep(hit.action.district);
          return;
        }
        if (hit.action.type === "slabs") {
          openCivicSlabTab(hit.action.tab);
          return;
        }
        if (hit.action.type === "disaster") {
          if (rightSheet !== "disaster") {
            toggleDisasterMode();
          }
          return;
        }
        if (hit.action.type === "finance") {
          setSelected(null);
          engineRef.current?.clearFocusMarker();
          setRightSheet("finance");
          return;
        }
        if (hit.action.type === "almanac") {
          setSelected(null);
          engineRef.current?.clearFocusMarker();
          if (hit.action.tab === "budget" || !hit.action.tab) {
            setMoneyInitialTab("budget");
            setRightSheet("finance");
          } else {
            setAlmanacInitialTab(hit.action.tab);
            setRightSheet("almanac");
          }
          return;
        }
      }

      setRightSheet(null);
      // If clicking the Mullaperiyar quick-jump preset, resolve its full dam dossier & ensure target layer is ON
      const resolvedHit =
        !hit.payload && (hit.id === "Mullaperiyar" || hit.id === "mullaperiyar-watch")
          ? damHits.find((d) => d.id === "mullaperiyar-watch") ?? hit
          : hit;

      const kindToLayer: Partial<Record<SelectedEntity["kind"], LayerId>> = {
        dam: "dams",
        forest: "forests",
        maritime: "maritime",
        ksrtc: "ksrtc",
        "public-industry": "public-industry",
        university: "universities",
        ecology: "ecology",
        festival: "festivals",
        "kiifb-project": "kiifb-projects",
        "kiifb-corridor": "kiifb-corridors",
        "ai-camera": "ai-cameras",
        taluk: "taluks",
        lsgi: "lsgi",
        landslide: "landslides",
        airport: "airports",
        "nhai-highway": "nhai-highways",
      };
      const targetLayer =
        resolvedHit.payload?.kind === "maritime" && resolvedHit.payload.subKind === "lighthouse"
          ? "seamarks"
          : resolvedHit.payload
            ? kindToLayer[resolvedHit.payload.kind]
            : undefined;
      if (targetLayer && !visibleLayersRef.current[targetLayer]) {
        const updated = { ...visibleLayersRef.current, [targetLayer]: true };
        visibleLayersRef.current = updated;
        persistVisibleLayers(updated);
        setVisibleLayers(updated);
        engineRef.current?.setLayerVisibility(targetLayer, true);
      }

      if (engineRef.current) {
        engineRef.current.setFocusMarker(resolvedHit.lon, resolvedHit.lat, resolvedHit.title);
        engineRef.current.flyTo(resolvedHit.lon, resolvedHit.lat, resolvedHit.zoom);
      } else {
        pendingCameraRef.current = {
          lon: resolvedHit.lon,
          lat: resolvedHit.lat,
          zoom: resolvedHit.zoom,
          label: resolvedHit.title,
        };
      }
      if (!resolvedHit.payload && resolvedHit.kind === "district") {
        diagnostics.captureDistrictExplored(resolvedHit.title, "district");
      }
      setSelected(resolvedHit.payload ?? null);
    },
    [damHits, openDistrictSitRep, openCivicSlabTab, rightSheet, toggleDisasterMode],
  );

  const handleResetView = useCallback(() => {
    engineRef.current?.resetView();
    setSelected(null);
  }, []);

  // Hydrate stateless ?entity=<kind>:<id> permalink once searchCorpus loads
  useEffect(() => {
    const pending = pendingPermalinkEntityRef.current;
    if (!pending) return;
    startCoreSearchHydration();
    if (pending.kind === "ward") ensureWardsHydrated();
    const match = searchCorpus.find(
      (h) =>
        h.kind === pending.kind &&
        ((h.payload && "id" in h.payload && h.payload.id === pending.id) ||
          h.id === pending.id ||
          h.id === `kcorr-${pending.id}`),
    );
    if (match) {
      pendingPermalinkEntityRef.current = null;
      handleSelectHit(match);
    }
  }, [searchCorpus, startCoreSearchHydration, ensureWardsHydrated, handleSelectHit]);

  // Sync stateless URL permalink cleanly without polluting browser history or telemetry
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pendingPermalinkEntityRef.current !== null) return;
    const nextUrl =
      rightSheet === "sitrep"
        ? buildAtlasPermalink({ district: sitrepDistrict, view: "sitrep", lang })
        : rightSheet === "almanac" || rightSheet === "finance" || rightSheet === "disaster" || rightSheet === "slabs"
          ? buildAtlasPermalink({ view: rightSheet, lang })
          : selected && "id" in selected && selected.id
            ? buildAtlasPermalink({ entityKind: selected.kind, entityId: selected.id, lang })
            : buildAtlasPermalink({ lang });
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
    applyDocumentSeoMeta({
      lang,
      rightSheet,
      district: rightSheet === "sitrep" ? sitrepDistrict : null,
      selectedTitle: selected && "name" in selected && typeof selected.name === "string" ? selected.name : null,
    });
  }, [rightSheet, sitrepDistrict, selected, lang]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* 100% Edge-to-Edge Full-Bleed MapLibre GL JS v5 Canvas */}
      <main className="relative h-full w-full">
        <div ref={mapHostRef} className="h-full w-full" />

        {/* Graceful Non-Crashing Fallback when Mobile WebView / GPU lacks WebGL2 */}
        {webglUnavailable && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg-canvas)] p-6">
            <div className="atlas-float max-w-[420px] rounded-[12px] p-5 text-center">
              <h2 className="m-0 text-[16px] font-semibold text-[var(--ink-primary)]">
                {lang === "ml" ? "3D ഭൂപടം ഈ ബ്രൗസറിൽ ലഭ്യമല്ല" : "Interactive 3D Map Unavailable in This Browser"}
              </h2>
              <p className="mt-2 mb-4 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                {lang === "ml"
                  ? "ഈ ഇൻ-ആപ്പ് ബ്രൗസറിൽ WebGL2 GPU പിന്തുണയില്ല. ഭൂപടം കാണാൻ Chrome അല്ലെങ്കിൽ Safari-യിൽ തുറക്കുക — അല്ലെങ്കിൽ താഴെ കാണുന്ന സിവിക് പാനലുകൾ നേരിട്ട് ഉപയോഗിക്കുക."
                  : "This in-app browser or device does not have WebGL2 enabled. Open in Chrome or Safari for the full map, or use Kerala SitRep, Disaster Recon & Almanac directly below."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleRightSheet("sitrep")}
                  className="rounded-[6px] border-0 bg-[var(--accent-primary)] px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer"
                >
                  {lang === "ml" ? "ജില്ലാ സ്ഥിതിവിവരം (SitRep)" : "District SitRep"}
                </button>
                <button
                  type="button"
                  onClick={toggleDisasterMode}
                  className="rounded-[6px] border border-amber-600/40 bg-amber-500/15 px-3 py-1.5 text-[12px] font-semibold text-[var(--st-pending-fg)] cursor-pointer"
                >
                  {lang === "ml" ? "ദുരന്ത നിരീക്ഷണം" : "Disaster Recon"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleRightSheet("almanac")}
                  className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] cursor-pointer"
                >
                  {lang === "ml" ? "ബജറ്റ് & വിവരങ്ങൾ" : "Civic Almanac"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tactile Hover-Pop POI Tooltip Pill (takes priority over District Pill when pointing directly at any POI) */}
        {hoverPoi ? (
          <div
            aria-hidden="true"
            style={{
              left: `${Math.min(typeof window !== "undefined" ? window.innerWidth - 260 : hoverPoi.x + 18, hoverPoi.x + 18)}px`,
              top: `${Math.max(64, hoverPoi.y - 40)}px`,
            }}
            className="atlas-float animate-dock pointer-events-none fixed z-30 inline-flex max-w-[248px] items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] shadow-lg"
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span
                className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                style={{ backgroundColor: hoverPoi.color }}
              />
              <span
                className="relative inline-flex h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: hoverPoi.color }}
              />
            </span>
            <span className="truncate">{hoverPoi.name}</span>
            <span className="shrink-0 rounded-[4px] bg-[var(--bg-ground)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]">
              {hoverPoi.category}
            </span>
          </div>
        ) : hoverDistrict ? (
          <div
            aria-hidden="true"
            style={{
              left: `${Math.min(typeof window !== "undefined" ? window.innerWidth - 220 : hoverDistrict.x + 16, hoverDistrict.x + 16)}px`,
              top: `${Math.max(64, hoverDistrict.y - 36)}px`,
            }}
            className="atlas-float pointer-events-none fixed z-20 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold text-[var(--ink-primary)] shadow-md"
          >
            <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
            <span>
              {hoverDistrict.mode === "lsgi" || hoverDistrict.mode === "taluk"
                ? hoverDistrict.name
                : lang === "ml"
                  ? formatDistrictMl(hoverDistrict.name)
                  : hoverDistrict.name}
            </span>
            {hoverDistrict.sublabel && (
              <span className="shrink-0 rounded-[4px] bg-[var(--bg-ground)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]">
                {hoverDistrict.sublabel}
                {hoverDistrict.district && hoverDistrict.district !== hoverDistrict.name
                  ? ` · ${hoverDistrict.district}`
                  : ""}
              </span>
            )}
          </div>
        ) : null}

        {theme === "tactical" && (
          <div className="tactical-reticle" aria-hidden="true">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
              <circle cx="32" cy="32" r="20" stroke="#38D4DE" strokeWidth="1" strokeDasharray="3 4" />
              <line x1="32" y1="4" x2="32" y2="16" stroke="#38D4DE" strokeWidth="1" />
              <line x1="32" y1="48" x2="32" y2="60" stroke="#38D4DE" strokeWidth="1" />
              <line x1="4" y1="32" x2="16" y2="32" stroke="#38D4DE" strokeWidth="1" />
              <line x1="48" y1="32" x2="60" y2="32" stroke="#38D4DE" strokeWidth="1" />
            </svg>
          </div>
        )}
      </main>

      {/* Top-Left Pop-Out Brand, Full-Width Search & Grouped Zero-Clutter Layers Dock */}
      <LayerRail
        lang={lang}
        theme={theme}
        layersOpen={layersOpen}
        hideMobileTriggers={hasRightDrawer || Boolean(selected)}
        onSetLayersOpen={handleSetLayersOpen}
        liveStats={liveStats}
        summary={summary}
        searchCorpus={searchCorpus}
        visibleLayers={visibleLayers}
        defaultLayers={INITIAL_LAYERS}
        onToggleLayer={handleToggleLayer}
        onSetAllLayers={handleSetAllLayers}
        onSelectHit={handleSelectHit}
        onResetView={handleResetView}
        onSearchIntent={handleSearchIntent}
        onOpenDistrictSitRep={openDistrictSitRep}
      />

      {/* Top-Right Ultra-Slim Map Utility Dock (Map/Sat + 3D + Globe + Theme + Lang + Narangamittayi + About) */}
      <nav
        aria-label={lang === "ml" ? "ഭൂപട നിയന്ത്രണങ്ങൾ" : "Map view and language controls"}
        className="atlas-float animate-dock fixed right-2 min-[900px]:right-3 top-3 z-30 flex h-[40px] max-w-[calc(100vw-16px)] min-[900px]:max-w-[calc(100vw-400px)] lg:max-w-[calc(100vw-428px)] items-center divide-x divide-[var(--border-hairline)] overflow-x-auto overflow-y-hidden whitespace-nowrap rounded-[10px]"
      >
        {/* Map vs Hybrid Satellite (with crisp street labels) */}
        <button
          type="button"
          onClick={() =>
            setBasemap((b) => {
              const next: BasemapMode = b === "vector" ? "satellite" : "vector";
              diagnostics.captureViewChange({ viewToggle: "basemap", basemap: next, locale: lang });
              return next;
            })
          }
          aria-pressed={basemap === "satellite"}
          aria-label={lang === "ml" ? "ഉപഗ്രഹ ദൃശ്യം (ഹൈബ്രിഡ്)" : "Hybrid satellite view"}
          title={basemap === "vector" ? t.satellite : t.vector}
          className={`inline-flex h-full shrink-0 items-center gap-1.5 border-0 px-2 sm:px-2.5 text-[12px] font-semibold transition-colors cursor-pointer active:scale-[0.98] ${
            basemap === "satellite"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          {basemap === "vector" ? <Satellite className="h-3.5 w-3.5 shrink-0" /> : <MapIcon className="h-3.5 w-3.5 shrink-0" />}
          <span className="hidden min-[400px]:inline 2xl:hidden">
            {basemap === "vector" ? (lang === "ml" ? "ഉപഗ്രഹം" : "Sat") : lang === "ml" ? "ഭൂപടം" : "Map"}
          </span>
          <span className="hidden 2xl:inline">{basemap === "vector" ? t.satellite : t.vector}</span>
        </button>

        {/* Clear 3D / 2D Map Terrain Toggle (hidden on narrow phones to preserve wordmark clearance) */}
        <button
          type="button"
          onClick={() =>
            setTerrain((v) => {
              const next = !v;
              diagnostics.captureViewChange({ viewToggle: "terrain", enabled: next, locale: lang });
              return next;
            })
          }
          aria-pressed={terrain}
          aria-label={terrain ? (lang === "ml" ? "3D ഭൂപടം (2D ആക്കാൻ ക്ലിക്ക് ചെയ്യുക)" : "3D Terrain active (click for 2D)") : (lang === "ml" ? "2D ഭൂപടം (3D ആക്കാൻ ക്ലിക്ക് ചെയ്യുക)" : "2D flat map (click for 3D)")}
          title={terrain ? (lang === "ml" ? "3D ഭൂപടം · 2D ആക്കാൻ അമർത്തുക" : "3D view active · Click for 2D") : (lang === "ml" ? "2D ഭൂപടം · 3D ആക്കാൻ അമർത്തുക" : "2D view active · Click for 3D")}
          className={`hidden sm:inline-flex h-full items-center justify-center border-0 px-2.5 text-[12px] font-bold tracking-tight transition-colors cursor-pointer active:scale-[0.98] ${
            terrain
              ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
              : "bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <span className="font-mono">{terrain ? "3D" : "2D"}</span>
        </button>

        {/* 3D Globe (desktop lg+ only — avoids confusing mobile users who mistake globe icon for language) */}
        <button
          type="button"
          onClick={() =>
            setGlobe((g) => {
              const next = !g;
              diagnostics.captureViewChange({ viewToggle: "globe", enabled: next, locale: lang });
              return next;
            })
          }
          aria-pressed={globe}
          aria-label={t.globe}
          title={globe ? t.flat : t.globe}
          className={`hidden lg:inline-flex h-full items-center gap-1.5 border-0 px-2.5 text-[12px] font-semibold transition-colors cursor-pointer active:scale-[0.98] ${
            globe
              ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
              : "bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
        </button>

        {/* Civic Daylight <-> Tactical OSINT */}
        <button
          type="button"
          onClick={() =>
            setTheme((prev) => {
              const next: ThemeMode = prev === "daylight" ? "tactical" : "daylight";
              persistTheme(next);
              diagnostics.captureViewChange({ viewToggle: "theme", theme: next, locale: lang });
              return next;
            })
          }
          aria-label={theme === "daylight" ? t.tactical : t.daylight}
          title={theme === "daylight" ? t.tactical : t.daylight}
          className="inline-flex h-full items-center gap-1 border-0 bg-transparent px-2 sm:px-2.5 text-[12px] font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)] cursor-pointer active:scale-[0.98]"
        >
          {theme === "daylight" ? (
            <Moon className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
          ) : (
            <Sun className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
          )}
          <span className="hidden sm:inline lg:hidden">
            {theme === "daylight" ? (lang === "ml" ? "രാത്രി" : "Dark") : lang === "ml" ? "പകൽ" : "Light"}
          </span>
        </button>

        {/* Bilingual EN / മലയാളം (updates BOTH UI and Map Labels!) */}
        <button
          type="button"
          onClick={() =>
            setLang((l) => {
              const next = l === "en" ? "ml" : "en";
              persistLang(next);
              diagnostics.captureLocaleChange(next);
              return next;
            })
          }
          aria-label={lang === "en" ? "Switch interface and map labels to Malayalam" : "ഇംഗ്ലീഷിലേക്ക് മാറുക"}
          title={lang === "en" ? "Switch to Malayalam" : "ഇംഗ്ലീഷിലേക്ക് മാറുക"}
          className="inline-flex h-full items-center gap-1.5 border-0 bg-transparent px-2 sm:px-3 text-[12px] font-semibold leading-none text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)] cursor-pointer active:scale-[0.98]"
        >
          <Languages className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          {lang === "en" ? (
            <>
              <span className="min-[400px]:hidden">മല</span>
              <span className="hidden min-[400px]:inline">മലയാളം</span>
            </>
          ) : (
            <span>EN</span>
          )}
        </button>

        {/* Gift a Narangamittayi Forward — Zero-Touch Charity Forward */}
        <button
          type="button"
          onClick={() => toggleRightSheet("narangamittayi")}
          aria-pressed={narangamittayiOpen}
          aria-label={
            lang === "ml"
              ? "ഒരു നാരങ്ങമിഠായി — നന്മയ്ക്കായി പങ്കുവെക്കൂ"
              : "Gift a Narangamittayi Forward"
          }
          title={
            lang === "ml"
              ? "ഒരു നാരങ്ങമിഠായി — നന്മയ്ക്കായി പങ്കുവെക്കൂ"
              : "Gift a Narangamittayi Forward"
          }
          className={`nm-trigger relative inline-flex h-full items-center gap-1.5 border-0 px-2 sm:px-2.5 text-[12px] font-semibold transition-colors cursor-pointer active:scale-[0.98] ${
            narangamittayiOpen
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <span className="relative inline-flex items-center justify-center">
            <span className="nm-beacon-ring" aria-hidden="true" />
            <NarangamittayiCandyIcon active={narangamittayiOpen} className="relative z-10 h-[18px] w-auto shrink-0" />
          </span>
          <span className="hidden 2xl:inline">
            {lang === "ml" ? "നാരങ്ങമിഠായി" : "Narangamittayi"}
          </span>
        </button>

        {/* About the Developer & TinkeringDao Labs Sheet */}
        <button
          type="button"
          onClick={() => toggleRightSheet("about")}
          aria-pressed={aboutOpen}
          aria-label={lang === "ml" ? "അശരീരിയെക്കുറിച്ച്" : "About Ashareeri & TinkeringDao Labs"}
          title={lang === "ml" ? "അശരീരിയെക്കുറിച്ച്" : "About Ashareeri & TinkeringDao Labs"}
          className={`inline-flex h-full shrink-0 items-center gap-1.5 border-0 px-2 sm:px-2.5 text-[12px] font-semibold transition-colors cursor-pointer active:scale-[0.98] ${
            aboutOpen
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Info className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" style={aboutOpen ? { color: "currentColor" } : undefined} />
          <span className="hidden sm:inline">{lang === "ml" ? "ആമുഖം" : "About"}</span>
        </button>
      </nav>

      {/* Top-Right Live IST Date & Time HUD Pill */}
      <IstClockBadge lang={lang} hidden={hasRightDrawer || Boolean(selected)} />

      {/* Desktop (lg+) Right-Edge OSINT Vertical Icon Rail — Direct 1-Click Discovery (Citizen + GovOps) */}
      <nav
        aria-label={lang === "ml" ? "പ്രധാന വിഭാഗങ്ങൾ (പൊതുജനം · ഭരണം)" : "Primary OSINT workspace rail (Citizen & GovOps)"}
        className="atlas-float animate-dock fixed right-3 top-[calc(50%+38px)] -translate-y-1/2 z-30 hidden lg:flex w-[68px] max-h-[calc(100vh-196px)] flex-col items-center gap-0.5 overflow-y-auto rounded-[12px] p-1"
      >
        <button
          type="button"
          onClick={() => openMoneyTab("prices")}
          aria-pressed={financeOpen && moneyInitialTab === "prices"}
          title={lang === "ml" ? "സ്വർണവില & സപ്ലൈകോ വിലകൾ" : "Today's 22K Gold & Supplyco Prices"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            financeOpen && moneyInitialTab === "prices"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-teal-500/[0.08] dark:bg-transparent text-teal-900 dark:text-[var(--ink-primary)] hover:bg-teal-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Store className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "വിലകൾ" : "Prices"}</span>
        </button>

        <button
          type="button"
          onClick={() => openMoneyTab("power")}
          aria-pressed={financeOpen && moneyInitialTab === "power"}
          title={lang === "ml" ? "KSEB വൈദ്യുതി ബിൽ, തത്സമയ ഡിമാൻഡ് & പരാതി" : "KSEB Power — Live Demand, Bill Estimator & Outages"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            financeOpen && moneyInitialTab === "power"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-emerald-500/[0.08] dark:bg-transparent text-emerald-900 dark:text-[var(--ink-primary)] hover:bg-emerald-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Zap className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "വൈദ്യുതി" : "Power"}</span>
        </button>

        <button
          type="button"
          onClick={() => openMoneyTab("savings")}
          aria-pressed={financeOpen && moneyInitialTab === "savings"}
          title={lang === "ml" ? "നിക്ഷേപ സുരക്ഷ, പോസ്റ്റ് ഓഫീസ്/KSFE പലിശ, സ്വർണ വായ്പ" : "Savings, DICGC Deposit Safety, Gold Loans & Stamp Duty"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            financeOpen && moneyInitialTab === "savings"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-cyan-500/[0.08] dark:bg-transparent text-cyan-900 dark:text-[var(--ink-primary)] hover:bg-cyan-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Wallet className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "നിക്ഷേപം" : "Savings"}</span>
        </button>

        <button
          type="button"
          onClick={() => openMoneyTab("budget")}
          aria-pressed={financeOpen && moneyInitialTab === "budget"}
          title={lang === "ml" ? "കേരള സംസ്ഥാന ബജറ്റ് (₹100 വിഭജനം)" : "Kerala State Budget (₹100 Taxpayer Breakdown)"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            financeOpen && moneyInitialTab === "budget"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-sky-500/[0.08] dark:bg-transparent text-sky-900 dark:text-[var(--ink-primary)] hover:bg-sky-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <IndianRupee className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "ബജറ്റ്" : "Budget"}</span>
        </button>

        <div className="my-0.5 w-full border-t border-[var(--border-hairline)]" />

        <button
          type="button"
          onClick={() => openSafetyTab("alerts")}
          aria-pressed={disasterOpen && safetyInitialTab === "alerts"}
          title={lang === "ml" ? "മഴ മുന്നറിയിപ്പ്, പ്രളയം, ഉരുൾപൊട്ടൽ & ഹെൽപ്പ്‌ലൈൻ" : "Safety & Weather — Live Rain, Alerts & Emergency Helplines"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            disasterOpen && safetyInitialTab === "alerts"
              ? "bg-amber-700 text-white"
              : "bg-amber-500/[0.10] dark:bg-transparent text-amber-900 dark:text-[var(--st-pending-fg)] hover:bg-amber-500/[0.18]"
          }`}
        >
          <Siren className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "സുരക്ഷ" : "Safety"}</span>
        </button>

        <button
          type="button"
          onClick={() => openSafetyTab("dams")}
          aria-pressed={disasterOpen && safetyInitialTab === "dams"}
          title={lang === "ml" ? "മുല്ലപ്പെരിയാർ, 38 അണക്കെട്ടുകൾ & KSEB റിസർവോയർ" : "Dams — Mullaperiyar, 38 Kerala Dams & KSEB Reservoirs"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            disasterOpen && safetyInitialTab === "dams"
              ? "bg-amber-700 text-white"
              : "bg-sky-500/[0.09] dark:bg-transparent text-sky-900 dark:text-[var(--ink-primary)] hover:bg-sky-500/[0.18]"
          }`}
        >
          <Droplets className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "അണക്കെട്ട്" : "Dams"}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleRightSheet("forest")}
          aria-pressed={forestOpen}
          title={lang === "ml" ? "വനം — കാട്ടുതീ (NASA FIRMS), തടി പെർമിറ്റ്, സംരക്ഷിത വനം & ഇക്കോടൂറിസം" : "Forest — Live Fire Hotspots (NASA FIRMS), TIMBER Analytics, Protected Areas & Ecotourism"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            forestOpen
              ? "bg-emerald-700 text-white"
              : "bg-emerald-500/[0.09] dark:bg-transparent text-emerald-900 dark:text-[var(--ink-primary)] hover:bg-emerald-500/[0.18]"
          }`}
        >
          <Trees className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "വനം" : "Forest"}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleRightSheet("almanac", "report")}
          aria-pressed={almanacOpen && almanacInitialTab === "report"}
          title={lang === "ml" ? "പരാതി നൽകുക, RTI" : "Fix & RTI — Civic Complaint Router & RTI"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            almanacOpen && almanacInitialTab === "report"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-violet-500/[0.08] dark:bg-transparent text-violet-900 dark:text-[var(--ink-primary)] hover:bg-violet-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Megaphone className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "പരാതി" : "Fix & RTI"}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleRightSheet("almanac", "vigilance")}
          aria-pressed={almanacOpen && almanacInitialTab === "vigilance"}
          title={lang === "ml" ? "കൈക്കൂലി പരാതി — കേരള വിജിലൻസ് (1064)" : "Report Bribery — Kerala Vigilance (VACB 1064)"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            almanacOpen && almanacInitialTab === "vigilance"
              ? "bg-amber-700 text-white"
              : "bg-orange-500/[0.09] dark:bg-transparent text-orange-900 dark:text-[var(--st-pending-fg)] hover:bg-orange-500/[0.18]"
          }`}
        >
          <Scale className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "കൈക്കൂലി" : "Anti-Bribe"}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleRightSheet("almanac", "antidrug")}
          aria-pressed={almanacOpen && almanacInitialTab === "antidrug"}
          title={lang === "ml" ? "ലഹരി വിരുദ്ധ സഹായം — യോദ്ധാവ് (9995966666), വിമുക്തി 14 കേന്ദ്രങ്ങൾ, NDPS 64A, ഹൈക്കോടതി RTI" : "Anti-Drug Help & Accountability — Yodhav Tip, 14 Vimukthi Centres, NDPS 64A & HC RTIs"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            almanacOpen && almanacInitialTab === "antidrug"
              ? "bg-rose-700 text-white"
              : "bg-rose-500/[0.09] dark:bg-transparent text-rose-900 dark:text-[var(--st-pending-fg)] hover:bg-rose-500/[0.18]"
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "ലഹരി" : "Anti-Drug"}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleRightSheet("almanac", "welfare")}
          aria-pressed={almanacOpen && almanacInitialTab === "welfare"}
          title={lang === "ml" ? "സാമൂഹിക ക്ഷേമ പെൻഷനുകൾ & പദ്ധതികൾ" : "Kerala Welfare Schemes & Pensions"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            almanacOpen && almanacInitialTab === "welfare"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-emerald-500/[0.08] dark:bg-transparent text-emerald-900 dark:text-[var(--ink-primary)] hover:bg-emerald-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "ക്ഷേമം" : "Welfare"}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleRightSheet("almanac", "pravasi")}
          aria-pressed={almanacOpen && almanacInitialTab === "pravasi"}
          title={lang === "ml" ? "പ്രവാസി & NORKA സേവനങ്ങൾ" : "Pravasi & NORKA Roots Services"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            almanacOpen && almanacInitialTab === "pravasi"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-cyan-500/[0.08] dark:bg-transparent text-cyan-900 dark:text-[var(--ink-primary)] hover:bg-cyan-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Globe className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "പ്രവാസി" : "Pravasi"}</span>
        </button>

        <div className="my-0.5 w-full border-t border-[var(--border-hairline)] pt-0.5 text-center text-[7.5px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
          {lang === "ml" ? "ഭരണം" : "GOV"}
        </div>

        <button
          type="button"
          onClick={() => openGovTab("district")}
          aria-pressed={sitrepOpen && govInitialTab === "district"}
          title={lang === "ml" ? "14 ജില്ലകളുടെ Civic SitRep അവലോകനം" : "SitRep — 14-District Civic & DDMA SitRep"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            sitrepOpen && govInitialTab === "district"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-indigo-500/[0.08] dark:bg-transparent text-indigo-900 dark:text-[var(--ink-primary)] hover:bg-indigo-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Landmark className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "സിറ്റ്‌റെപ്" : "SitRep"}</span>
        </button>

        <button
          type="button"
          onClick={() => openGovTab("orders")}
          aria-pressed={sitrepOpen && govInitialTab === "orders"}
          title={lang === "ml" ? "സർക്കാർ ഉത്തരവുകൾ (G.O.s) & നിയമസഭാ ബില്ലുകൾ" : "Statutory Government Orders (G.O.s) & Passed Bills"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            sitrepOpen && govInitialTab === "orders"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-slate-500/[0.08] dark:bg-transparent text-slate-800 dark:text-[var(--ink-primary)] hover:bg-slate-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "ഉത്തരവ്" : "Orders"}</span>
        </button>

        <button
          type="button"
          onClick={() => openGovTab("police")}
          aria-pressed={sitrepOpen && govInitialTab === "police"}
          title={lang === "ml" ? "കേരള പോലീസ് (SCRB) & കുറ്റകൃത്യ വിവരങ്ങൾ" : "Kerala Police (SCRB) & Enforcement"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9.5px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            sitrepOpen && govInitialTab === "police"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-blue-500/[0.08] dark:bg-transparent text-blue-900 dark:text-[var(--ink-primary)] hover:bg-blue-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Shield className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "പോലീസ്" : "Police"}</span>
        </button>

        <button
          type="button"
          onClick={() => openGovTab("vigilance")}
          aria-pressed={sitrepOpen && govInitialTab === "vigilance"}
          title={lang === "ml" ? "സിറ്റിസൺ ഓഡിറ്റ് — CAG & വിജിലൻസ് ഓഡിറ്റ്" : "Citizen Audit — CAG & Public Accountability"}
          className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[7px] border-0 px-1 py-1.5 text-[9px] font-semibold leading-tight transition-colors cursor-pointer active:scale-[0.97] ${
            sitrepOpen && govInitialTab === "vigilance"
              ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
              : "bg-teal-500/[0.08] dark:bg-transparent text-teal-900 dark:text-[var(--ink-primary)] hover:bg-teal-500/[0.16] dark:hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Scale className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-full truncate">{lang === "ml" ? "വിജിലൻസ്" : "Vigilance"}</span>
        </button>
      </nav>

      {/* Mobile Portrait (< lg) Single Unified Left-Edge Translucent OSINT Rail over the open Arabian Sea */}
      {/* Compact content-fit height & translucent glass — zero empty tail, never blocks map */}
      <nav
        aria-label={lang === "ml" ? "അശരീരി പ്രധാന മെനു" : "Ashareeri civic and OSINT menu"}
        className={`fixed left-2 ${!hasRightDrawer && !selected && !layersOpen && !geoFactsDismissed ? "bottom-[164px] max-h-[calc(100dvh-268px)]" : "bottom-2.5 max-h-[calc(100dvh-112px)]"} z-50 flex w-[50px] flex-col items-center gap-0.5 overflow-y-auto overscroll-contain rounded-[13px] border border-black/10 dark:border-white/15 bg-white/55 dark:bg-slate-950/45 backdrop-blur-md p-1 shadow-sm lg:hidden`}
      >
          <button
            type="button"
            onClick={() => toggleRightSheet("finance")}
            aria-pressed={financeOpen}
            title={lang === "ml" ? "ധനകാര്യം — സ്വർണവില, KSEB, ബജറ്റ്" : "Finance — Prices, KSEB Power, Savings & Budget"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[9px] border-0 px-0.5 py-1.5 text-[7.5px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              financeOpen
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] shadow-sm"
                : "bg-teal-500/[0.10] dark:bg-white/[0.04] text-teal-950 dark:text-slate-100"
            }`}
          >
            <Wallet className={`h-[18px] w-[18px] shrink-0 ${financeOpen ? "text-current" : "text-teal-700 dark:text-teal-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "ധനകാര്യം" : "Finance"}</span>
          </button>

          <button
            type="button"
            onClick={toggleDisasterMode}
            aria-pressed={disasterOpen}
            title={lang === "ml" ? "സുരക്ഷ — മഴ മുന്നറിയിപ്പ് & 38 അണക്കെട്ടുകൾ" : "Safety — Weather Alerts, 38 Dams & Triage"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[9px] border-0 px-0.5 py-1.5 text-[7.5px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              disasterOpen
                ? "bg-amber-700 text-white shadow-sm"
                : "bg-amber-500/[0.11] dark:bg-white/[0.04] text-amber-950 dark:text-amber-300"
            }`}
          >
            <Siren className={`h-[18px] w-[18px] shrink-0 ${disasterOpen ? "text-current" : "text-amber-700 dark:text-amber-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "സുരക്ഷ" : "Safety"}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleRightSheet("forest")}
            aria-pressed={forestOpen}
            title={lang === "ml" ? "വനം — കാട്ടുതീ, തടി പെർമിറ്റ് & ഇക്കോടൂറിസം" : "Forest — Fire Hotspots, TIMBER & Ecotourism"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[9px] border-0 px-0.5 py-1.5 text-[7.5px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              forestOpen
                ? "bg-emerald-700 text-white shadow-sm"
                : "bg-emerald-500/[0.11] dark:bg-white/[0.04] text-emerald-950 dark:text-emerald-300"
            }`}
          >
            <Trees className={`h-[18px] w-[18px] shrink-0 ${forestOpen ? "text-current" : "text-emerald-700 dark:text-emerald-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "വനം" : "Forest"}</span>
          </button>

          <div className="my-0.5 w-full border-t border-black/10 dark:border-white/15" />

          <button
            type="button"
            onClick={() => openGovTab("district")}
            aria-pressed={sitrepOpen && govInitialTab === "district"}
            title={lang === "ml" ? "14 ജില്ലാ സിറ്റ്‌റെപ് അവലോകനം" : "14-District Civic SitRep"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[9px] border-0 px-0.5 py-1.5 text-[7.5px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              sitrepOpen && govInitialTab === "district"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] shadow-sm"
                : "bg-indigo-500/[0.10] dark:bg-white/[0.04] text-indigo-950 dark:text-slate-100"
            }`}
          >
            <Landmark className={`h-[18px] w-[18px] shrink-0 ${sitrepOpen && govInitialTab === "district" ? "text-current" : "text-indigo-700 dark:text-indigo-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "സിറ്റ്‌റെപ്" : "SitRep"}</span>
          </button>

          <button
            type="button"
            onClick={() => openGovTab("police")}
            aria-pressed={sitrepOpen && govInitialTab === "police"}
            title={lang === "ml" ? "കേരള പോലീസ് (SCRB)" : "Kerala Police (SCRB)"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[9px] border-0 px-0.5 py-1.5 text-[7.5px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              sitrepOpen && govInitialTab === "police"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] shadow-sm"
                : "bg-blue-500/[0.10] dark:bg-white/[0.04] text-blue-950 dark:text-slate-100"
            }`}
          >
            <Shield className={`h-[18px] w-[18px] shrink-0 ${sitrepOpen && govInitialTab === "police" ? "text-current" : "text-blue-700 dark:text-blue-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "പോലീസ്" : "Police"}</span>
          </button>

          <button
            type="button"
            onClick={() => openGovTab("vigilance")}
            aria-pressed={sitrepOpen && govInitialTab === "vigilance"}
            title={lang === "ml" ? "വിജിലൻസ് (VACB) & സിറ്റിസൺ ഓഡിറ്റ്" : "Vigilance (VACB) & Citizen Audit"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[9px] border-0 px-0.5 py-1.5 text-[7px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              sitrepOpen && govInitialTab === "vigilance"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] shadow-sm"
                : "bg-sky-500/[0.10] dark:bg-white/[0.04] text-sky-950 dark:text-slate-100"
            }`}
          >
            <Scale className={`h-[18px] w-[18px] shrink-0 ${sitrepOpen && govInitialTab === "vigilance" ? "text-current" : "text-sky-700 dark:text-sky-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "വിജിലൻസ്" : "Vigilance"}</span>
          </button>

          <button
            type="button"
            onClick={() => openGovTab("orders")}
            aria-pressed={sitrepOpen && govInitialTab === "orders"}
            title={lang === "ml" ? "സർക്കാർ ഉത്തരവുകൾ & നിയമങ്ങൾ" : "Government Orders & Passed Bills"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[8px] border-0 px-0.5 py-1.5 text-[7px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              sitrepOpen && govInitialTab === "orders"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] shadow-sm"
                : "bg-slate-500/[0.10] dark:bg-white/[0.04] text-slate-900 dark:text-slate-100"
            }`}
          >
            <FileText className={`h-[16px] w-[16px] shrink-0 ${sitrepOpen && govInitialTab === "orders" ? "text-current" : "text-slate-700 dark:text-slate-300"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "ഉത്തരവ്" : "Orders"}</span>
          </button>

          <div className="my-0.5 w-full border-t border-black/10 dark:border-white/15" />

          <button
            type="button"
            onClick={() => toggleRightSheet("almanac", "antidrug")}
            aria-pressed={almanacOpen && almanacInitialTab === "antidrug"}
            title={lang === "ml" ? "ലഹരി വിരുദ്ധ സഹായം (യോദ്ധാവ് / വിമുക്തി)" : "Anti-Drug Help (Yodhav / Vimukthi)"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[8px] border-0 px-0.5 py-1.5 text-[7px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              almanacOpen && almanacInitialTab === "antidrug"
                ? "bg-rose-700 text-white shadow-sm"
                : "bg-rose-500/[0.10] dark:bg-white/[0.04] text-rose-950 dark:text-amber-300"
            }`}
          >
            <ShieldAlert className={`h-[16px] w-[16px] shrink-0 ${almanacOpen && almanacInitialTab === "antidrug" ? "text-current" : "text-rose-700 dark:text-amber-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "ലഹരി" : "Anti-Drug"}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleRightSheet("almanac", "vigilance")}
            aria-pressed={almanacOpen && almanacInitialTab === "vigilance"}
            title={lang === "ml" ? "കൈക്കൂലി വിരുദ്ധ പരാതി (വിജിലൻസ് 1064)" : "Anti-Bribe — Report Bribery (Vigilance 1064)"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[8px] border-0 px-0.5 py-1.5 text-[7px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              almanacOpen && almanacInitialTab === "vigilance"
                ? "bg-amber-700 text-white shadow-sm"
                : "bg-orange-500/[0.10] dark:bg-white/[0.04] text-orange-950 dark:text-slate-100"
            }`}
          >
            <Scale className={`h-[16px] w-[16px] shrink-0 ${almanacOpen && almanacInitialTab === "vigilance" ? "text-current" : "text-orange-700 dark:text-amber-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "കൈക്കൂലി" : "Anti-Bribe"}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleRightSheet("almanac", "report")}
            aria-pressed={almanacOpen && almanacInitialTab === "report"}
            title={lang === "ml" ? "റോഡ്, വൈദ്യുതി, വെള്ളം പരാതി & RTI" : "Fix & RTI — Civic Complaint Router"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[8px] border-0 px-0.5 py-1.5 text-[7px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              almanacOpen && almanacInitialTab === "report"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] shadow-sm"
                : "bg-violet-500/[0.10] dark:bg-white/[0.04] text-violet-950 dark:text-slate-100"
            }`}
          >
            <Megaphone className={`h-[16px] w-[16px] shrink-0 ${almanacOpen && almanacInitialTab === "report" ? "text-current" : "text-violet-700 dark:text-violet-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "പരാതി" : "Fix & RTI"}</span>
          </button>

          <div className="my-0.5 w-full border-t border-black/10 dark:border-white/15" />

          <button
            type="button"
            onClick={() => toggleRightSheet("almanac", "welfare")}
            aria-pressed={almanacOpen && almanacInitialTab === "welfare"}
            title={lang === "ml" ? "സാമൂഹിക ക്ഷേമ പെൻഷനുകളും പദ്ധതികളും" : "Welfare Schemes & Pensions"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[8px] border-0 px-0.5 py-1.5 text-[7px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              almanacOpen && almanacInitialTab === "welfare"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] shadow-sm"
                : "bg-emerald-500/[0.10] dark:bg-white/[0.04] text-emerald-950 dark:text-slate-100"
            }`}
          >
            <ShieldCheck className={`h-[16px] w-[16px] shrink-0 ${almanacOpen && almanacInitialTab === "welfare" ? "text-current" : "text-emerald-700 dark:text-emerald-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "ക്ഷേമം" : "Welfare"}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleRightSheet("almanac", "pravasi")}
            aria-pressed={almanacOpen && almanacInitialTab === "pravasi"}
            title={lang === "ml" ? "പ്രവാസി & NORKA സേവനങ്ങൾ" : "Pravasi & NORKA Services"}
            className={`flex w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-[8px] border-0 px-0.5 py-1.5 text-[7px] font-bold tracking-tight leading-none cursor-pointer touch-manipulation active:scale-[0.95] transition-colors ${
              almanacOpen && almanacInitialTab === "pravasi"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)] shadow-sm"
                : "bg-cyan-500/[0.10] dark:bg-white/[0.04] text-cyan-950 dark:text-slate-100"
            }`}
          >
            <Globe className={`h-[16px] w-[16px] shrink-0 ${almanacOpen && almanacInitialTab === "pravasi" ? "text-current" : "text-cyan-700 dark:text-cyan-400"}`} />
            <span className="whitespace-nowrap">{lang === "ml" ? "പ്രവാസി" : "Pravasi"}</span>
          </button>
        </nav>

      {/* About Ashareeri, TinkeringDao Labs & Open Prior-Art Sheet */}
      {aboutOpen && (
        <aside
          role="dialog"
          aria-label={lang === "ml" ? "അശരീരിയെക്കുറിച്ചും നിർമാതാവിനെക്കുറിച്ചും" : "About Ashareeri & TinkeringDao Labs"}
          lang={lang}
          className="atlas-sheet animate-sheet-left lg:animate-sheet-right fixed left-[64px] right-2 lg:left-auto lg:right-[82px] top-[56px] min-[900px]:top-[60px] bottom-2.5 lg:bottom-12 z-40 min-[900px]:z-30 flex lg:w-[416px] flex-col overflow-hidden rounded-[12px]"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
            <div>
              <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
                {lang === "ml" ? "സ്വതന്ത്ര പൊതുവിവര ഗവേഷണ സംരംഭം" : "Independent Open-Source Civic Lab"}
              </div>
              <h2 className="mt-0.5 mb-0 text-[16.5px] font-bold leading-snug text-[var(--ink-primary)]">
                {lang === "ml" ? "അശരീരിയെക്കുറിച്ചും നിർമാതാവിനെക്കുറിച്ചും" : "About Ashareeri & TinkeringDao Labs"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setRightSheet(null)}
              aria-label={lang === "ml" ? "വിവരങ്ങൾ അടയ്ക്കുക" : "Close about panel"}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-[var(--border-hairline)] text-[12.5px]">
            <section className="px-4 py-3.5 space-y-2.5 leading-relaxed text-[var(--ink-secondary)]">
              <p className="m-0">
                {lang === "ml"
                  ? "കേരളത്തിലെ പൊതു ബജറ്റ്, റോഡ് പരിപാലന കാലാവധി, ഉദ്യോഗസ്ഥ ചുമതലകൾ എന്നിവ ഏതൊരു സാധാരണക്കാരനും വിദ്യാർത്ഥിക്കും പരസ്യങ്ങളോ കുക്കികളോ ഇല്ലാതെ ലളിതമായ മലയാളത്തിലും ഇംഗ്ലീഷിലും പരിശോധിക്കാൻ TinkeringDao Labs നിർമിച്ച സ്വതന്ത്ര പൊതുസേവന ഭൂപടമാണ് അശരീരി."
                  : "Ashareeri is an independent, non-commercial, non-partisan civic map built by TinkeringDao Labs so every resident, student, and journalist can inspect Kerala's public budgets, road warranties, and official accountability chains in plain English and Malayalam — with zero ads, zero cookies, and zero tracking."}
              </p>
              <a
                href="https://tinkeringdao.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-[7px] bg-[var(--accent-primary)] px-3 py-2.5 text-[12.5px] font-semibold text-[var(--btn-primary-fg)] no-underline"
              >
                <span>
                  {lang === "ml"
                    ? "TinkeringDao Labs വെബ്സൈറ്റ് (tinkeringdao.dev)"
                    : "Built by TinkeringDao Labs (tinkeringdao.dev)"}
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>
              <button
                type="button"
                onClick={() => setRightSheet("narangamittayi")}
                className="nm-trigger flex w-full items-center justify-between rounded-[7px] border border-[var(--border-subtle)] bg-transparent px-3 py-2 text-[12px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <NarangamittayiCandyIcon active={narangamittayiOpen} className="h-4 w-auto shrink-0" />
                  <span>
                    {lang === "ml"
                      ? "ഒരു നാരങ്ങമിഠായി — നന്മയ്ക്കായി പങ്കുവെക്കൂ"
                      : "Gift a Narangamittayi Forward"}
                  </span>
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              </button>
              <div className="flex items-center justify-between gap-3 pt-1 text-[11px] text-[var(--ink-muted)]">
                <a
                  href="https://tinkeringdao.dev/impressum/"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="underline decoration-dotted underline-offset-2 hover:text-[var(--ink-primary)]"
                >
                  {lang === "ml" ? "നിയമ അറിയിപ്പ് (Legal Notice)" : "Legal Notice"}
                </a>
                <a
                  href="https://tinkeringdao.dev/datenschutz/"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="underline decoration-dotted underline-offset-2 hover:text-[var(--ink-primary)]"
                >
                  {lang === "ml" ? "സ്വകാര്യതാ നയം (Privacy)" : "Privacy"}
                </a>
              </div>
            </section>

            <section className="px-4 py-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {lang === "ml"
                  ? "പൊതു പേറ്റന്റ് സംരക്ഷണവും ഓപ്പൺ സോഴ്സും"
                  : "Open Patent Shield & Defensive Prior Art"}
              </div>
              <p className="m-0 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
                {lang === "ml"
                  ? "ഈ സാങ്കേതികവിദ്യ എന്നും പൊതുജനങ്ങൾക്കായി സ്വതന്ത്രമായി തുടരാൻ Apache-2.0 ലൈസൻസിലും CERN Zenodo പൊതു ഗവേഷണ രേഖയായും (RFC 3161 സമയമുദ്രയോടെ) സംരക്ഷിച്ചിരിക്കുന്നു."
                  : "Licensed under Apache-2.0 (Section 3 royalty-free patent grant & defensive litigation shield) and permanently archived as public prior art on CERN Zenodo with DigiCert RFC 3161 SHA-512 timestamping so no private vendor can enclose this civic infrastructure."}
              </p>
              <div className="divide-y divide-[var(--border-hairline)] pt-0.5 text-[12px]">
                <a
                  href="https://github.com/TinkeringDao/Ashareeri"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between py-2 font-semibold text-[var(--ink-primary)] no-underline hover:text-[var(--accent-primary)]"
                >
                  <span>
                    {lang === "ml" ? "ഗിറ്റ്ഹബ് സോഴ്സ് കോഡ് & വിദ്യാർത്ഥി കൈപ്പുസ്തകം" : "GitHub Source & Student Guide"}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                </a>
                <a
                  href="https://doi.org/10.5281/zenodo.24615300"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between py-2 font-semibold text-[var(--ink-primary)] no-underline hover:text-[var(--accent-primary)]"
                >
                  <span>
                    {lang === "ml"
                      ? "CERN Zenodo ഗവേഷണ രേഖ (10.5281/zenodo.24615300)"
                      : "CERN Zenodo Monograph (10.5281/zenodo.24615300)"}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                </a>
                <a
                  href="https://doi.org/10.5281/zenodo.24615302"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between py-2 font-semibold text-[var(--ink-primary)] no-underline hover:text-[var(--accent-primary)]"
                >
                  <span>
                    {lang === "ml"
                      ? "CERN Zenodo സോഫ്റ്റ്‌വെയർ ആർക്കൈവ് (10.5281/zenodo.24615302)"
                      : "CERN Zenodo Software Archive (10.5281/zenodo.24615302)"}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                </a>
                <a
                  href="https://tinkeringdao.dev/impressum/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between py-2 font-semibold text-[var(--ink-primary)] no-underline hover:text-[var(--accent-primary)]"
                >
                  <span>{lang === "ml" ? "നിയമ വിവരം / Impressum" : "Legal Notice / Impressum"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                </a>
                <a
                  href="https://tinkeringdao.dev/datenschutz/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between py-2 font-semibold text-[var(--ink-primary)] no-underline hover:text-[var(--accent-primary)]"
                >
                  <span>{lang === "ml" ? "സ്വകാര്യത നയം / Datenschutz" : "Privacy Policy / Datenschutz"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                </a>
              </div>
            </section>
          </div>
        </aside>
      )}

      {/* Gift a Narangamittayi Forward — Zero-Touch Charity Forward Sheet */}
      <NarangamittayiSheet
        open={narangamittayiOpen}
        lang={lang}
        onClose={() => setRightSheet(null)}
      />

      {/* Pillar 3: Report & Rights (Complaints, RTI, Welfare, Pravasi) */}
      {almanacOpen && (
        <DrawerErrorBoundary lang={lang} onClose={() => setRightSheet(null)}>
          <Suspense fallback={null}>
            <LazyCivicAlmanac
              open={almanacOpen}
              lang={lang}
              summary={summary}
              civicSlabs={civicSlabs}
              changelog={changelog}
              festivals={festivalHits}
              dams={damHits}
              cursor={cursor}
              defaultDistrict={hoveredDistrict?.name ?? sitrepDistrict}
              issueTelemetry={issueTelemetry}
              initialTab={almanacInitialTab}
              onClose={() => setRightSheet(null)}
              onJumpTo={handleSelectHit}
            />
          </Suspense>
        </DrawerErrorBoundary>
      )}

      {/* Pillar 4: District & GovOps (14-District DDC/DDMA Brief, G.O.s, Police SCRB & VACB/CAG Audit) */}
      {sitrepOpen && (
        <DrawerErrorBoundary lang={lang} onClose={() => setRightSheet(null)}>
          <Suspense fallback={null}>
            <LazyDistrictSitRepSheet
              open={sitrepOpen}
              district={sitrepDistrict}
              lang={lang}
              summary={summary}
              civicSlabs={civicSlabs}
              initialTab={govInitialTab}
              weatherSnapshots={liveStats?.activeRainDistricts ?? []}
              onChangeDistrict={openDistrictSitRep}
              onJumpTo={handleSelectHit}
              onClose={() => setRightSheet(null)}
            />
          </Suspense>
        </DrawerErrorBoundary>
      )}

      {/* Pillar 1: Money & Bills (Daily Prices, KSEB Power, Savings & Loans, State Budget) */}
      {financeOpen && (
        <DrawerErrorBoundary lang={lang} onClose={() => setRightSheet(null)}>
          <Suspense fallback={null}>
            <LazyCitizenFinanceDrawer
              open={financeOpen}
              lang={lang}
              asOfDate={summary?.as_of_date}
              powerGrid={summary?.power_grid}
              summary={summary}
              initialTab={moneyInitialTab}
              onClose={() => setRightSheet(null)}
            />
          </Suspense>
        </DrawerErrorBoundary>
      )}

      {/* Pillar 2: Safety & Dams (Live Rain & Alerts, Mullaperiyar & 38 Dams, KSEB Reservoirs, Helplines) */}
      {disasterOpen && (
        <DrawerErrorBoundary lang={lang} onClose={exitDisasterMode}>
          <Suspense fallback={null}>
            <LazyDisasterModeDrawer
              open={disasterOpen}
              lang={lang}
              dams={damHits}
              powerGrid={summary?.power_grid}
              initialTab={safetyInitialTab}
              onJumpTo={handleSelectHit}
              onExitDisasterMode={exitDisasterMode}
            />
          </Suspense>
        </DrawerErrorBoundary>
      )}

      {/* Forest, Live Fire Hotspots (NASA FIRMS), TIMBER BRAP 2026 & SFDA Ecotourism */}
      {forestOpen && (
        <aside
          aria-label={lang === "ml" ? "കേരള വനം, കാട്ടുതീ & വന്യജീവി" : "Kerala Forest, Fire & Wildlife"}
          className="atlas-sheet animate-sheet-left lg:animate-sheet-right fixed left-[64px] right-2 lg:left-auto lg:right-[82px] top-[56px] min-[900px]:top-[60px] bottom-2.5 lg:bottom-12 z-40 min-[900px]:z-30 flex lg:w-[416px] flex-col overflow-hidden rounded-[12px]"
        >
          <DrawerErrorBoundary lang={lang} onClose={() => setRightSheet(null)}>
            <Suspense fallback={null}>
              <LazyForestDrawer
                lang={lang}
                mapCenter={{ lon: cursor.lon, lat: cursor.lat }}
                firesLayerVisible={visibleLayers["forest-fires"]}
                onEnableFiresLayer={() => {
                  if (!visibleLayers["forest-fires"]) handleToggleLayer("forest-fires");
                }}
                onFlyTo={(lon, lat, zoom = 12) => {
                  engineRef.current?.flyTo(lon, lat, zoom);
                  if (typeof window !== "undefined" && window.innerWidth < 900) {
                    setRightSheet(null);
                  }
                }}
                onClose={() => setRightSheet(null)}
              />
            </Suspense>
          </DrawerErrorBoundary>
        </aside>
      )}

      {/* Legacy Direct Slabs Fallback */}
      {slabsOpen && (
        <DrawerErrorBoundary lang={lang} onClose={() => setRightSheet(null)}>
          <Suspense fallback={null}>
            <LazyCivicSlabsDrawer
              open={slabsOpen}
              tab={slabsTab}
              lang={lang}
              data={civicSlabs}
              onChangeTab={setSlabsTab}
              onClose={() => setRightSheet(null)}
            />
          </Suspense>
        </DrawerErrorBoundary>
      )}

      {/* Right Contextual Editorial Dossier */}
      {rightSheet === null && selected !== null && (
        <DrawerErrorBoundary
          lang={lang}
          onClose={() => {
            setSelected(null);
            engineRef.current?.clearFocusMarker();
          }}
        >
          <Suspense fallback={null}>
            <LazyCivicInspector
              entity={selected}
              summary={summary}
              lang={lang}
              issueTelemetry={issueTelemetry}
              onOpenDistrictSitRep={openDistrictSitRep}
              onClose={() => {
                setSelected(null);
                engineRef.current?.clearFocusMarker();
              }}
            />
          </Suspense>
        </DrawerErrorBoundary>
      )}

      {/* Dismissible Dashed-Amber Civic Watch Callouts (Both Light & Dark modes, auto-hidden when any right drawer opens) */}
      {!hasRightDrawer && (
        <div
          aria-label={lang === "ml" ? "തത്സമയ കേരള ജാഗ്രതാ അറിയിപ്പുകൾ" : "Live Kerala civic watch alerts"}
          className="fixed bottom-[170px] right-3 lg:right-[88px] z-20 hidden w-[288px] max-w-[calc(100vw-24px)] flex-col gap-2 min-[900px]:flex"
        >
          {rainfallAlert && !dismissedAlerts.rain && (
            <div
              className={`${
                theme === "tactical" ? "tactical-alert-card" : "daylight-alert-card"
              } animate-dock relative rounded-[6px] px-3 py-2.5 text-center`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDismissedAlerts((prev) => ({ ...prev, rain: true }));
                }}
                aria-label={lang === "ml" ? "മഴ മുന്നറിയിപ്പ് ഒഴിവാക്കുക" : "Dismiss rainfall watch callout"}
                className={`absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded border-0 bg-transparent cursor-pointer ${
                  theme === "tactical"
                    ? "text-[#f5b731]/80 hover:bg-amber-400/15 hover:text-[#fde047]"
                    : "text-[#92400e]/80 hover:bg-amber-900/10 hover:text-[#78350f]"
                }`}
              >
                <X className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = rainfallAlert.target;
                  setRightSheet(null);
                  setSelected(target);
                  engineRef.current?.setFocusMarker(target.lon, target.lat, target.name);
                  engineRef.current?.flyTo(target.lon, target.lat, 10.2);
                }}
                className="w-full border-0 bg-transparent p-0 text-center cursor-pointer"
              >
                <div
                  className={`pr-4 text-[11px] font-bold tracking-[0.14em] ${
                    theme === "tactical" ? "text-[#f5b731]" : "text-[#92400e]"
                  }`}
                >
                  {rainfallAlert.title}
                </div>
                <p
                  className={`mt-1 mb-0 text-[12px] leading-snug ${
                    theme === "tactical" ? "text-[#f4f8ff]" : "text-[#1c1917]"
                  }`}
                >
                  {rainfallAlert.detail}
                </p>
              </button>
            </div>
          )}

          {!dismissedAlerts.mullaperiyar && (
            <div
              className={`${
                theme === "tactical" ? "tactical-alert-card" : "daylight-alert-card"
              } animate-dock relative rounded-[6px] px-3 py-2.5 text-center`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDismissedAlerts((prev) => ({ ...prev, mullaperiyar: true }));
                }}
                aria-label={lang === "ml" ? "മുല്ലപ്പെരിയാർ അറിയിപ്പ് ഒഴിവാക്കുക" : "Dismiss Mullaperiyar watch callout"}
                className={`absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded border-0 bg-transparent cursor-pointer ${
                  theme === "tactical"
                    ? "text-[#f5b731]/80 hover:bg-amber-400/15 hover:text-[#fde047]"
                    : "text-[#92400e]/80 hover:bg-amber-900/10 hover:text-[#78350f]"
                }`}
              >
                <X className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() =>
                  handleSelectHit({
                    id: "mullaperiyar-watch",
                    title: "Mullaperiyar Dam",
                    titleMl: "മുല്ലപ്പെരിയാർ അണക്കെട്ട്",
                    subtitle: "Idukki · Statutory Watch",
                    kind: "dam",
                    lon: 77.1442,
                    lat: 9.5284,
                    zoom: 12.2,
                  })
                }
                className="w-full border-0 bg-transparent p-0 text-center cursor-pointer"
              >
                <div
                  className={`pr-4 text-[11px] font-bold tracking-[0.14em] ${
                    theme === "tactical" ? "text-[#f5b731]" : "text-[#92400e]"
                  }`}
                >
                  {lang === "ml" ? "!! മുല്ലപ്പെരിയാർ സുരക്ഷാ നിരീക്ഷണം !!" : "!! MULLAPERIYAR WATCH !!"}
                </div>
                <p
                  className={`mt-1 mb-0 text-[12px] leading-snug ${
                    theme === "tactical" ? "text-[#f4f8ff]" : "text-[#1c1917]"
                  }`}
                >
                  {lang === "ml"
                    ? "സുപ്രീം കോടതി പരിധി 142 അടി · FRL 152 അടി · NDSA മേൽനോട്ടം — അണക്കെട്ട് രേഖ കാണുക"
                    : "SC Cap 142 ft · FRL 152 ft · NDSA Inter-State Oversight — inspect live dam dossier"}
                </p>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Shadowbroker-Inspired Bottom Map-Corridor Tactical Telemetry Console (Tactical Dark >=900px only; unified with Narangamittayi & legal links so 0px overlap) */}
      {theme === "tactical" && (
        <div
          aria-label={lang === "ml" ? "തത്സമയ ടാക്ടിക്കൽ നിരീക്ഷണ കൺസോൾ" : "Live Tactical OSINT telemetry console"}
          className="tactical-hud-bar animate-dock fixed bottom-3 xl:left-[412px] 2xl:left-1/2 z-20 hidden 2xl:-translate-x-1/2 max-w-[calc(100vw-476px)] 2xl:max-w-[calc(100vw-880px)] items-center gap-2.5 overflow-hidden whitespace-nowrap rounded-[7px] px-3 py-1 xl:flex"
        >
          <div className="flex flex-col leading-tight">
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-[#6e8aa8]">
              {lang === "ml" ? "സ്ഥാനം" : "COORDINATES"}
            </span>
            <span className="tabular-nums text-[11px] font-semibold text-[#5ee2e8]">
              {cursor.lat.toFixed(4)}°N, {cursor.lon.toFixed(4)}°E{" "}
              <span className="text-[9.5px] text-[#84a0bc]">z{cursor.zoom.toFixed(1)}</span>
            </span>
          </div>

          <div className="flex flex-col border-l border-cyan-300/15 pl-2.5 leading-tight">
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-[#6e8aa8]">
              {lang === "ml" ? "മേഖല" : "LOCATION"}
            </span>
            <span className="max-w-[118px] truncate text-[11px] font-semibold text-[#e2eefc]">
              {hoveredDistrict
                ? lang === "ml"
                  ? hoveredDistrict.name_ml
                  : hoveredDistrict.name.toUpperCase()
                : lang === "ml"
                  ? "കേരള മേഖല"
                  : "KERALA SECTOR"}
            </span>
          </div>

          <div className="hidden flex-col border-l border-cyan-300/15 pl-2.5 leading-tight xl:flex">
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-[#6e8aa8]">
              {lang === "ml" ? "ശൈലി" : "STYLE"}
            </span>
            <span className="text-[11px] font-bold tracking-[0.06em] text-[#22d3ee]">
              {tacticalStyleLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 border-l border-cyan-300/15 pl-2.5 text-[10.5px] font-semibold">
            <span className="inline-flex items-center gap-1 text-[#9eb8d2]">
              <span className="tactical-live-dot" aria-hidden="true" />
              <span className="text-[9px] tracking-wider text-[#6e8aa8]">{lang === "ml" ? "വിമാനം" : "ADS-B"}</span>
              <span className="tabular-nums text-[#5ee2e8]">
                {liveStats?.flightsCount !== null && liveStats?.flightsCount !== undefined
                  ? formatCount(liveStats.flightsCount)
                  : "—"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[#9eb8d2]">
              <span className="tactical-live-dot" aria-hidden="true" />
              <span className="text-[9px] tracking-wider text-[#6e8aa8]">{lang === "ml" ? "മഴ" : "RAIN"}</span>
              <span className="tabular-nums text-[#5ee2e8]">
                {liveStats && liveStats.totalWeatherDistricts > 0
                  ? `${liveStats.rainTodayDistrictCount}/${liveStats.totalWeatherDistricts}`
                  : "—"}
              </span>
            </span>
            <span className="hidden items-center gap-1 text-[#9eb8d2] xl:inline-flex">
              <span className="tactical-live-dot" aria-hidden="true" />
              <span className="text-[9px] tracking-wider text-[#6e8aa8]">{lang === "ml" ? "അണക്കെട്ട്" : "DAMS"}</span>
              <span className="tabular-nums text-[#5ee2e8]">
                {summary ? formatCount(summary.counts.dams) : "—"}
              </span>
            </span>
            <span className="hidden items-center gap-1 text-[#9eb8d2] 2xl:inline-flex">
              <span className="tactical-live-dot" aria-hidden="true" />
              <span className="text-[9px] tracking-wider text-[#6e8aa8]">{lang === "ml" ? "ക്യാമറ" : "CAMS"}</span>
              <span className="tabular-nums text-[#5ee2e8]">
                {summary ? formatCount(summary.counts.ai_cameras) : "—"}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2 border-l border-cyan-300/15 pl-2.5 text-[11px]">
            {summary?.retrieved_at && (
              <button
                type="button"
                onClick={() => toggleRightSheet("almanac", "changes")}
                title={lang === "ml" ? "സ്വയം പ്രവർത്തിക്കുന്ന ഡാറ്റാ പൈപ്പ്‌ലൈൻ പരിശോധിക്കുക" : "Inspect autonomous 6h data pipeline health"}
                className="inline-flex shrink-0 items-center gap-1.5 border-0 bg-transparent p-0 text-[11px] font-semibold text-[#e2eefc] hover:underline cursor-pointer"
              >
                <span
                  className={`h-2 w-2 rounded-full ${pipelineFreshness.stale ? "bg-amber-400" : "bg-emerald-400"}`}
                  aria-hidden="true"
                />
                <span>
                  {pipelineFreshness.stale
                    ? lang === "ml"
                      ? "സിങ്ക് വൈകി"
                      : "Sync Stale"
                    : lang === "ml"
                      ? "ഓട്ടോ-സിങ്ക്"
                      : "Auto-Sync"}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => toggleRightSheet("narangamittayi")}
              className="nm-trigger inline-flex shrink-0 items-center gap-1 border-0 border-l border-cyan-300/15 bg-transparent py-0 pl-2 pr-0 text-[11px] font-semibold text-[#fbbf24] hover:underline cursor-pointer"
            >
              <NarangamittayiCandyIcon active={narangamittayiOpen} className="h-[15px] w-auto shrink-0" />
              <span>{lang === "ml" ? "നാരങ്ങമിഠായി" : "Narangamittayi"}</span>
            </button>
            <a
              href="https://tinkeringdao.dev/impressum/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden shrink-0 border-l border-cyan-300/15 pl-2 text-[#84a0bc] no-underline hover:text-[#e2eefc] hover:underline lg:inline"
            >
              {lang === "ml" ? "നിയമ വിവരം" : "Impressum"}
            </a>
            <a
              href="https://tinkeringdao.dev/datenschutz/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden shrink-0 border-l border-cyan-300/15 pl-2 text-[#84a0bc] no-underline hover:text-[#e2eefc] hover:underline xl:inline"
            >
              {lang === "ml" ? "സ്വകാര്യത" : "Privacy"}
            </a>
          </div>
        </div>
      )}

      {/* Vertical Kerala Geographic Scale & Population Card (bottom-left on mobile & desktop web view; avoids bottom-left MapLibre scale clutter) */}
      {!geoFactsDismissed && (
        <aside
          aria-label={lang === "ml" ? "കേരള ഭൂമിശാസ്ത്ര അളവുകൾ" : "Kerala Geographic Scale"}
          className={`fixed bottom-2.5 left-2 z-20 w-[120px] min-[900px]:w-[132px] rounded-[11px] border border-[var(--border-subtle)] dark:border-cyan-400/20 bg-white/90 dark:bg-[#07111b]/86 backdrop-blur-md px-2.5 py-2 shadow-md transition-all ${
            hasRightDrawer || selected || layersOpen ? "max-[899px]:hidden" : ""
          } ${
            layersOpen
              ? "min-[900px]:left-[412px] min-[900px]:bottom-[56px]"
              : "min-[900px]:left-3 min-[900px]:bottom-3"
          }`}
        >
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] dark:border-cyan-300/15 pb-1 mb-1.5">
            <span className="text-[8.5px] font-bold uppercase tracking-[0.12em] text-[var(--accent-primary)] dark:text-cyan-300">
              {lang === "ml" ? "കേരളം" : "KERALA"}
            </span>
            <button
              type="button"
              onClick={() => setGeoFactsDismissed(true)}
              aria-label={lang === "ml" ? "അടയ്ക്കുക" : "Dismiss"}
              className="inline-flex h-4 w-4 items-center justify-center rounded border-0 bg-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="flex flex-col gap-1.5 leading-none">
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-[8.5px] font-medium text-[var(--ink-secondary)] dark:text-slate-400">{lang === "ml" ? "നീളം" : "N–S"}</span>
              <span className="text-[11px] font-bold tabular-nums text-[var(--ink-primary)] dark:text-slate-100">~560 km</span>
            </div>
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-[8.5px] font-medium text-[var(--ink-secondary)] dark:text-slate-400">{lang === "ml" ? "തീരം" : "Coast"}</span>
              <span className="text-[11px] font-bold tabular-nums text-cyan-700 dark:text-cyan-300">590 km</span>
            </div>
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-[8.5px] font-medium text-[var(--ink-secondary)] dark:text-slate-400">{lang === "ml" ? "വീതി" : "Width"}</span>
              <span className="text-[10.5px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">15–120 km</span>
            </div>
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-[8.5px] font-medium text-[var(--ink-secondary)] dark:text-slate-400">{lang === "ml" ? "വിസ്തൃതി" : "Area"}</span>
              <span className="text-[10.5px] font-bold tabular-nums text-amber-700 dark:text-amber-300">38,863 km²</span>
            </div>
            <div className="flex items-baseline justify-between gap-1 border-t border-[var(--border-hairline)] dark:border-cyan-300/10 pt-1">
              <span className="text-[8.5px] font-medium text-[var(--ink-secondary)] dark:text-slate-400">{lang === "ml" ? "നദികൾ" : "Rivers"}</span>
              <span className="text-[10.5px] font-bold tabular-nums text-[var(--ink-primary)] dark:text-sky-300">44</span>
            </div>
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-[8.5px] font-medium text-[var(--ink-secondary)] dark:text-slate-400">{lang === "ml" ? "ജനസംഖ്യ" : "Pop."}</span>
              <span className="text-[10.5px] font-bold tabular-nums text-violet-700 dark:text-violet-300">
                {lang === "ml" ? "3.58 കോടി" : "3.58 Cr"}
              </span>
            </div>
          </div>
        </aside>
      )}

      {/* Bottom Map-Corridor Coordinate, Narangamittayi Goodwill & Legal Whisper Pill (flush bottom-2.5 beside Zoom on mobile; full Whisper Pill on desktop) */}
      <div
        className={`fixed bottom-2.5 right-[44px] min-[900px]:right-auto min-[900px]:left-[388px] lg:left-[412px] z-20 ${
          theme === "tactical"
            ? hasRightDrawer || selected || layersOpen
              ? "hidden"
              : "flex min-[900px]:hidden"
            : hasRightDrawer || selected || layersOpen
              ? "hidden lg:flex"
              : "flex"
        } h-[30px] min-[900px]:h-[28px] max-w-[calc(100vw-96px)] min-[900px]:max-w-[calc(100vw-452px)] lg:max-w-[calc(100vw-476px)] items-center justify-center min-[900px]:justify-start gap-2 overflow-hidden whitespace-nowrap rounded-[10px] min-[900px]:rounded-[8px] border border-[var(--border-subtle)] dark:border-white/15 bg-white/92 dark:bg-slate-950/70 backdrop-blur-md px-3 min-[900px]:px-2.5 text-[10.5px] min-[900px]:text-[11px] text-[var(--ink-secondary)] shadow-md min-[900px]:atlas-float`}
      >
        <span className="tabular-nums shrink-0 font-medium text-[var(--ink-primary)]">
          {cursor.lat.toFixed(3)}°N {cursor.lon.toFixed(3)}°E
        </span>
        <span className="hidden min-[900px]:inline tabular-nums shrink-0 text-[var(--ink-muted)]">
          z{cursor.zoom.toFixed(1)}
        </span>
        {summary?.retrieved_at && (
          <button
            type="button"
            onClick={() => toggleRightSheet("almanac", "changes")}
            title={lang === "ml" ? "സ്വയം പ്രവർത്തിക്കുന്ന 6-മണിക്കൂർ ഡാറ്റാ പൈപ്പ്‌ലൈൻ നില കാണുക" : "Inspect autonomous 6-hour data pipeline freshness"}
            aria-label={
              pipelineFreshness.stale
                ? lang === "ml"
                  ? "പുതുക്കൽ വൈകി"
                  : "Sync Stale"
                : lang === "ml"
                  ? "ഓട്ടോ-സിങ്ക് നില"
                  : "Auto-Sync status"
            }
            className="hidden min-[900px]:inline-flex shrink-0 items-center gap-1.5 border-0 border-l border-[var(--border-hairline)] bg-transparent py-0 pl-2 pr-0 text-[11px] font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            <span
              className={`h-2 w-2 rounded-full ${pipelineFreshness.stale ? "bg-amber-500" : "bg-emerald-600"}`}
              aria-hidden="true"
            />
            <span>
              {pipelineFreshness.stale
                ? lang === "ml"
                  ? "പുതുക്കൽ വൈകി"
                  : "Sync Stale"
                : lang === "ml"
                  ? `ഓട്ടോ-സിങ്ക് · ${formatLastRefreshed(summary.retrieved_at, lang)}`
                  : `Auto-Sync · ${formatLastRefreshed(summary.retrieved_at, lang)}`}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={() => toggleRightSheet("narangamittayi")}
          className="nm-trigger relative hidden min-[900px]:inline-flex shrink-0 items-center gap-1.5 border-0 border-l border-[var(--border-hairline)] bg-transparent py-0 pl-2 pr-0 text-[11px] font-semibold text-[var(--accent-earth)] hover:underline cursor-pointer"
        >
          <span className="relative inline-flex items-center justify-center">
            <span className="nm-beacon-ring" aria-hidden="true" />
            <NarangamittayiCandyIcon active={narangamittayiOpen} className="relative z-10 h-[16px] w-auto shrink-0" />
          </span>
          <span className="xl:hidden">{lang === "ml" ? "നാരങ്ങമിഠായി" : "Narangamittayi"}</span>
          <span className="hidden xl:inline">
            {lang === "ml" ? "ഒരു നാരങ്ങമിഠായി — നന്മയ്ക്കായി പങ്കുവെക്കൂ" : "Gift a Narangamittayi Forward"}
          </span>
        </button>
        <a
          href="https://tinkeringdao.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden shrink-0 border-l border-[var(--border-hairline)] pl-2 font-semibold text-[var(--accent-primary)] no-underline hover:underline lg:inline"
        >
          TinkeringDao Labs ↗
        </a>
        <a
          href="https://tinkeringdao.dev/impressum/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden min-[900px]:inline shrink-0 border-l border-[var(--border-hairline)] pl-2 text-[var(--ink-muted)] no-underline hover:text-[var(--ink-primary)] hover:underline"
        >
          {lang === "ml" ? "നിയമ വിവരം" : "Impressum"}
        </a>
        <a
          href="https://tinkeringdao.dev/datenschutz/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden shrink-0 border-l border-[var(--border-hairline)] pl-2 text-[var(--ink-muted)] no-underline hover:text-[var(--ink-primary)] hover:underline sm:inline"
        >
          {lang === "ml" ? "സ്വകാര്യത" : "Privacy"}
        </a>
      </div>
    </div>
  );
}
