/// <reference types="vite/client" />
import type * as GeoJSON from "geojson";
import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { normalizeProjectStatus } from "./formatters";
import { fetchCivicJson, seedCivicJsonCache, withCivicDataRelease } from "./civicCache";
import { buildKeralaStationsGeoJson, computeActiveKeralaTrains, type LiveScheduledTrain } from "./keralaRailEngine";

maplibregl.setWorkerUrl(maplibreWorkerUrl);
import {
  buildRegionLabelsIconSizeExpr,
  KERALA_REGION_LABELS,
  KIIFB_SECTOR_MAP_ICON,
  buildMaritimeVesselIconExpr,
  registerCivicMapIcons,
  registerDistrictLabelSprites,
  registerRegionLabelSprites,
  registerTrainSprites,
  registerWeatherPillSprites,
  resolvePoiHoverIconId,
  resolveSatelliteIcon,
} from "./mapIcons";
import type { CompiledSatellite, SatellitesOmmCatalog } from "./satelliteEngine";
import { diagnostics } from "./telemetry";
import { describeMaritimeLine, resolveHoverBoundaryTarget, type HoverBoundaryTarget } from "./plainLanguage";
import type {
  BasemapMode,
  DistrictMeta,
  KiifbSector,
  Language,
  LayerId,
  LiveOsintStats,
  LiveWeatherSnapshot,
  SelectedEntity,
  ThemeMode,
} from "./types";

export const KERALA_CENTER: [number, number] = [76.2711, 10.45];
export const KERALA_ZOOM = 6.9;
// Soft focus frame around Kerala: shows bordering towns in TN/KA for context without letting camera drift away
export const KERALA_MAX_BOUNDS: [[number, number], [number, number]] = [
  [73.85, 7.65],
  [78.35, 13.35],
];

const EMPTY_FC: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

// OpenFreeMap Liberty renders full street, lane, building, house-number, and POI detail up to zoom 19
const OPENFREEMAP_STREET_LIGHT = "https://tiles.openfreemap.org/styles/liberty";
const OPENFREEMAP_DARK = "https://tiles.openfreemap.org/styles/dark";

// Hybrid Satellite Style: Esri World Imagery + Zero-Key OpenFreeMap OSM Vector Street, Place & POI Labels
const HYBRID_SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    esri: {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
    },
    openmaptiles: {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
    },
  },
  layers: [
    { id: "esri-satellite", type: "raster", source: "esri" },
    {
      id: "sat-roads-overlay",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 11,
      paint: {
        "line-color": "rgba(255, 255, 255, 0.34)",
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.8, 15, 2.2, 18, 4.0],
      },
    },
    {
      id: "sat-road-names",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "transportation_name",
      minzoom: 12,
      layout: {
        "symbol-placement": "line",
        "text-field": ["coalesce", ["get", "name:latin"], ["get", "name_en"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10.5, 16, 13],
        "text-max-angle": 35,
      },
      paint: {
        "text-color": "#ffffff",
        "text-halo-color": "rgba(9, 15, 21, 0.92)",
        "text-halo-width": 2,
      },
    },
    {
      id: "sat-place-labels",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "place",
      minzoom: 6,
      filter: ["!=", ["get", "class"], "state"],
      layout: {
        "text-field": ["coalesce", ["get", "name:latin"], ["get", "name_en"], ["get", "name"]],
        "text-font": ["Noto Sans Bold"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 6, 11, 12, 13.5, 15, 15],
      },
      paint: {
        "text-color": "#ffffff",
        "text-halo-color": "rgba(9, 15, 21, 0.94)",
        "text-halo-width": 2.2,
      },
    },
  ],
};

export interface MapEngineCallbacks {
  onSelect: (entity: SelectedEntity) => void;
  onBlankClick?: (lon: number, lat: number) => void;
  onCursorMove?: (coords: { lon: number; lat: number; zoom: number }) => void;
  onHoverDistrict?: (
    hover: { name: string; sublabel?: string; district?: string; mode?: "district" | "lsgi" | "taluk"; x: number; y: number } | null,
  ) => void;
  onHoverPoi?: (hover: { name: string; category: string; color: string; x: number; y: number } | null) => void;
  onLiveStats?: (stats: LiveOsintStats) => void;
}

export interface MapEngineConfig {
  container: HTMLElement;
  theme: ThemeMode;
  basemap: BasemapMode;
  lang: Language;
  globe: boolean;
  terrain: boolean;
  visibleLayers: Record<LayerId, boolean>;
  districts: DistrictMeta[];
  callbacks: MapEngineCallbacks;
}

/**
 * Clean-room MapLibre GL JS v5 Deep Module encapsulating:
 * - OpenFreeMap full street/address vector basemaps + Hybrid Satellite with crisp street & place names (up to z19)
 * - Dynamic Malayalam (name:ml) <-> English basemap & civic label switching
 * - Kerala Focus Mask (greys out bordering states while keeping bordering towns faintly visible) + bounds lock
 * - Live Kerala PWD iROADS 8,921-section MVT tiles + iconographed KIIFB / AI Camera / Dam / University / Festival / Ecology layers
 * - Switchable animated RainViewer precipitation radar + 60fps pulsing WebGL focus beacon
 */
export function computeFocusPulseFrame(elapsedMs: number): { radius: number; opacity: number } {
  const safeElapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const cycle = (safeElapsed % 2100) / 2100;
  const eased = 1 - Math.pow(1 - cycle, 3);
  return {
    radius: Math.max(10, 10 + eased * 28),
    opacity: Math.max(0, (1 - cycle) * 0.55),
  };
}

export class AshareeriMapEngine {
  private map: MapLibreMap;
  private theme: ThemeMode;
  private basemap: BasemapMode;
  private lang: Language;
  private seaLinePopup: maplibregl.Popup | null = null;
  private globe: boolean;
  private terrain: boolean;
  private visibleLayers: Record<LayerId, boolean>;
  private districts: DistrictMeta[];
  private callbacks: MapEngineCallbacks;
  private focusPoint: { lon: number; lat: number; label: string } | null = null;
  private pulseRaf: number | null = null;
  private poiHoverPulseRaf: number | null = null;
  private hoveredPoiKey = "";
  private pointerRaf: number | null = null;
  private hoverRaf: number | null = null;
  private trainsTimer: number | null = null;
  private activeTrainsByNumber = new Map<string, LiveScheduledTrain>();
  private hoveredDistrictName = "";
  private pendingMoveCoords: { lon: number; lat: number; zoom: number } | null = null;
  private flightsTimer: number | null = null;
  private flightRouteCache = new Map<
    string,
    {
      origin?: [number, number];
      dest?: [number, number];
      originCode?: string;
      originName?: string;
      destCode?: string;
      destName?: string;
      airline?: string;
    } | null
  >();
  private activeFlightArc: { callsign: string; lon: number; lat: number; pinned: boolean } | null = null;
  private hydrateTimer: number | null = null;
  private heavyHydrateTimer: number | null = null;
  private liveFeedTimer: number | null = null;
  private flightsPending = false;
  private satellitesTimer: number | null = null;
  private satellitesPending = false;
  private compiledSatellites: CompiledSatellite[] | null = null;
  private satellitesEpochFetchedAt = "";
  private selectedSatelliteNoradId: number | null = null;
  private rainRadarPending = false;
  private weatherLoaded = false;
  private styleReady = false;
  private styleEpoch = 0;
  private hydratedSources = new Set<string>();
  private hasHydratedOnce = false;
  private liveStats: LiveOsintStats = {
    flightsCount: null,
    flightsSource: null,
    activeRainDistricts: [],
    wettestDistrict: null,
    rainTodayDistrictCount: 0,
    totalWeatherDistricts: 0,
  };
  private destroyed = false;

  constructor(cfg: MapEngineConfig) {
    this.theme = cfg.theme;
    this.basemap = cfg.basemap;
    this.lang = cfg.lang;
    this.globe = cfg.globe;
    this.terrain = cfg.terrain;
    this.visibleLayers = { ...cfg.visibleLayers };
    this.districts = cfg.districts;
    this.callbacks = cfg.callbacks;

    this.map = new maplibregl.Map({
      container: cfg.container,
      style: this.resolveStyle(),
      center: KERALA_CENTER,
      zoom: KERALA_ZOOM,
      minZoom: 5.5,
      maxZoom: 19,
      maxBounds: KERALA_MAX_BOUNDS,
      pitch: cfg.terrain ? 38 : 0,
      bearing: 0,
      maxPitch: 70,
      attributionControl: false,
    });

    // Fit all 14 Kerala districts cleanly inside the open HUD safe zone on first load across any screen size
    if (typeof window !== "undefined" && !window.location.search.includes("lat=")) {
      const isCompact = window.innerWidth < 900;
      const isShort = window.innerHeight < 760;
      this.map.fitBounds(
        [
          [74.85, 8.26],
          [77.42, 12.82],
        ],
        {
          padding: isCompact
            ? { top: isShort ? 52 : 60, bottom: isShort ? 54 : 62, left: 64, right: 64 }
            : { top: 64, bottom: 48, left: 60, right: 86 },
          animate: false,
          maxZoom: 8.2,
        },
      );
    }

    this.map.addControl(new maplibregl.NavigationControl({ showCompass: false, showZoom: true }), "bottom-right");
    this.map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    const bootStartMs = typeof performance !== "undefined" ? performance.now() : 0;

    this.map.once("load", () => {
      if (this.destroyed || typeof window === "undefined") return;
      if (window.innerWidth < 1440) {
        const attrib = cfg.container.querySelector(".maplibregl-ctrl-attrib.maplibregl-compact-show");
        attrib?.classList.remove("maplibregl-compact-show");
        attrib?.removeAttribute("open");
      }
      const readyDurMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - bootStartMs);
      const activeLayerCount = Object.values(this.visibleLayers).filter(Boolean).length;
      diagnostics.captureMapReady(readyDurMs, activeLayerCount, this.basemap, this.theme);
    });

    // Hydrate 360 KB LSGI Panchayat boundaries seamlessly on first zoom >= 8.5 (before minzoom 9.5)
    this.map.on("zoomend", () => {
      if (this.destroyed || !this.styleReady) return;
      if (this.visibleLayers.lsgi && this.map.getZoom() >= 8.5) {
        this.hydrateGeoJsonSource("lsgi", "/data/lsgi-boundaries.geojson", this.styleEpoch);
      }
    });

    const canvas = this.map.getCanvas?.();
    let webglContextLosses = 0;
    canvas?.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
      webglContextLosses += 1;
      const reason = (ev as WebGLContextEvent).statusMessage || "webglcontextlost";
      diagnostics.captureException(new Error("MapLibre WebGL context lost"), {
        handled: true,
        typeOverride: "WebGLContextLostError",
        webglReason: reason,
      });
    });
    canvas?.addEventListener("webglcontextrestored", () => {
      if (!this.destroyed) {
        if (webglContextLosses >= 2 && this.terrain) {
          this.setTerrain(false);
        }
        this.map.resize();
        this.map.triggerRepaint();
      }
    });

    this.map.on("error", (ev) => {
      const err = ev?.error as { name?: string; message?: string; stack?: string; status?: number } | undefined;
      if (!err || this.destroyed) return;
      if (err.name === "AbortError" || /abort|cancel/i.test(err.message ?? "")) return;
      const srcId = typeof (ev as { sourceId?: unknown }).sourceId === "string" ? String((ev as { sourceId?: string }).sourceId).toLowerCase() : "";
      if (srcId) {
        const tileBucket = srcId.includes("pwd")
          ? "tile:pwd-mvt"
          : srcId.includes("sat") || srcId.includes("esri")
            ? "tile:satellite"
            : srcId.includes("dem") || srcId.includes("terrain")
              ? "tile:terrain"
              : srcId.includes("sea")
                ? "tile:openseamap"
                : srcId.includes("radar") || srcId.includes("imd")
                  ? "tile:radar"
                  : "tile:openfreemap";
        const status = typeof err.status === "number" ? err.status : 0;
        diagnostics.captureClientFetchIssue(
          tileBucket,
          status,
          0,
          status >= 400 ? "http_error" : "timeout_or_network",
        );
        return;
      }
      diagnostics.captureException(err, { handled: true, typeOverride: "MapLibreRuntimeError" });
    });

    this.map.on("style.load", () => {
      if (this.destroyed) return;
      this.styleReady = true;
      this.styleEpoch += 1;
      this.hydratedSources.clear();
      const epoch = this.styleEpoch;
      this.applyProjectionAndTerrain();
      this.cleanBasemapPoisAndLocalities();
      this.applyTacticalReadabilityPass();
      const iconTheme = this.effectiveIconTheme();
      registerDistrictLabelSprites(this.map, this.districts, iconTheme);
      registerRegionLabelSprites(this.map, iconTheme);
      registerTrainSprites(this.map, iconTheme);
      registerCivicMapIcons(this.map, iconTheme);
      this.mountCivicSourcesAndLayers();
      this.applyMapLanguage();
      this.renderFocusMarkerLayer();
      this.scheduleCivicDataHydration(epoch);
    });

    const scheduleCursorFlush = () => {
      if (this.pointerRaf !== null || this.destroyed) return;
      this.pointerRaf = requestAnimationFrame(() => {
        this.pointerRaf = null;
        if (this.destroyed || !this.pendingMoveCoords) return;
        const nextCoords = this.pendingMoveCoords;
        this.pendingMoveCoords = null;
        this.callbacks.onCursorMove?.(nextCoords);
      });
    };

    this.map.on("mousemove", (ev) => {
      this.pendingMoveCoords = {
        lon: ev.lngLat.lng,
        lat: ev.lngLat.lat,
        zoom: this.map.getZoom(),
      };
      scheduleCursorFlush();
    });

    this.map.on("move", () => {
      const c = this.map.getCenter();
      this.pendingMoveCoords = {
        lon: c.lng,
        lat: c.lat,
        zoom: this.map.getZoom(),
      };
      scheduleCursorFlush();
    });

    this.bindInteractions();
  }

  private effectiveIconTheme(): ThemeMode {
    return this.basemap === "satellite" ? "tactical" : this.theme;
  }

  private resolveStyle(): string | StyleSpecification {
    if (this.basemap === "satellite") {
      return {
        ...HYBRID_SATELLITE_STYLE,
        sources: { ...HYBRID_SATELLITE_STYLE.sources },
        layers: HYBRID_SATELLITE_STYLE.layers.map((l) => ({ ...l })),
      };
    }
    return this.theme === "tactical" ? OPENFREEMAP_DARK : OPENFREEMAP_STREET_LIGHT;
  }

  /**
   * Redesigns OpenFreeMap Dark into a high-contrast Shadowbroker-inspired obsidian OSINT atlas:
   * near-black ocean (#04070e), distinctly lighter smoky slate-indigo landmass (#1c2337) so
   * Kerala's coastline & backwaters pop cleanly, silver-white admin boundaries (#b8cce0),
   * luminous cyan water labels (#38e8ff), and crisp pure-white place/street typography.
   */
  private applyTacticalReadabilityPass() {
    if (this.theme !== "tactical" || this.basemap !== "vector") return;
    const style = this.map.getStyle();
    if (!style?.layers) return;

    for (const layer of style.layers) {
      const id = layer.id.toLowerCase();
      try {
        if (layer.type === "background") {
          this.map.setPaintProperty(layer.id, "background-color", "#192136");
        } else if (layer.type === "fill") {
          if (id.includes("water")) {
            this.map.setPaintProperty(layer.id, "fill-color", "#04070e");
          } else if (id.includes("park") || id.includes("forest") || id.includes("wood") || id.includes("grass")) {
            this.map.setPaintProperty(layer.id, "fill-color", "#142b2e");
            this.map.setPaintProperty(layer.id, "fill-opacity", 0.56);
          } else if (id.includes("building")) {
            this.map.setPaintProperty(layer.id, "fill-color", "#26324d");
          } else if (id.includes("land") || id.includes("earth") || id.includes("residential") || id.includes("urban")) {
            this.map.setPaintProperty(layer.id, "fill-color", "#1f2940");
          }
        } else if (layer.type === "line") {
          if (id.includes("water") || id.includes("river") || id.includes("stream")) {
            this.map.setPaintProperty(layer.id, "line-color", "#0c3352");
          } else if (id.includes("boundary") || id.includes("border") || id.includes("admin")) {
            this.map.setPaintProperty(layer.id, "line-color", "#b8cce0");
            this.map.setPaintProperty(layer.id, "line-opacity", 0.85);
          } else if (id.includes("motorway") || id.includes("trunk") || id.includes("primary")) {
            this.map.setPaintProperty(layer.id, "line-color", "#325075");
          } else if (id.includes("road") || id.includes("street") || id.includes("secondary") || id.includes("tertiary") || id.includes("highway")) {
            this.map.setPaintProperty(layer.id, "line-color", "#223650");
          }
        } else if (layer.type === "symbol") {
          const hasText = Boolean(layer.layout && "text-field" in layer.layout);
          if (!hasText) continue;
          if (id.includes("water") || id.includes("ocean") || id.includes("sea") || id.includes("river")) {
            this.map.setPaintProperty(layer.id, "text-color", "#38e8ff");
            this.map.setPaintProperty(layer.id, "text-halo-color", "rgba(3, 6, 12, 0.96)");
            this.map.setPaintProperty(layer.id, "text-halo-width", 2.0);
            this.map.setPaintProperty(layer.id, "text-opacity", 0.96);
          } else if (
            id.includes("place") ||
            id.includes("city") ||
            id.includes("town") ||
            id.includes("village") ||
            id.includes("label") ||
            id.includes("country") ||
            id.includes("state") ||
            id.includes("settlement")
          ) {
            this.map.setPaintProperty(layer.id, "text-color", "#ffffff");
            this.map.setPaintProperty(layer.id, "text-halo-color", "rgba(3, 6, 12, 0.98)");
            this.map.setPaintProperty(layer.id, "text-halo-width", 2.3);
            this.map.setPaintProperty(layer.id, "text-opacity", 1);
          } else {
            // Streets & roads
            this.map.setPaintProperty(layer.id, "text-color", "#e2eefc");
            this.map.setPaintProperty(layer.id, "text-halo-color", "rgba(3, 6, 12, 0.96)");
            this.map.setPaintProperty(layer.id, "text-halo-width", 1.9);
            this.map.setPaintProperty(layer.id, "text-opacity", 0.97);
          }
        }
      } catch {
        // Ignore layers with incompatible paint schemas
      }
    }
  }

  private applyProjectionAndTerrain() {
    if (!this.styleReady) return;
    try {
      this.map.setProjection({ type: this.globe ? "globe" : "mercator" });
    } catch {
      // Fallback safely on styles that do not support globe projection
    }

    if (!this.map.getSource("kerala-dem")) {
      this.map.addSource("kerala-dem", {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 14,
        attribution: "Terrain © Mapzen / AWS Open Data",
      });
    }

    if (this.terrain) {
      this.map.setTerrain({ source: "kerala-dem", exaggeration: 1.45 });
      if (this.map.getPitch() < 25) {
        this.map.easeTo({ pitch: 48, duration: 750 });
      }
    } else {
      this.map.setTerrain(null);
      if (this.map.getPitch() > 5) {
        this.map.easeTo({ pitch: 0, duration: 500 });
      }
    }
  }

  private nilaavuFillExpression(): maplibregl.DataDrivenPropertyValueSpecification<string> {
    const isDark = this.theme === "tactical" || this.basemap === "satellite";
    if (this.districts.length === 0) {
      return isDark ? "#223140" : "#cad4cd";
    }
    const pairs: string[] = [];
    for (const d of this.districts) {
      const pct = d.nilaavu_pct;
      let color: string;
      if (pct >= 80) color = isDark ? "#238b8e" : "#0b5d63";
      else if (pct >= 65) color = isDark ? "#1e6e78" : "#2f8588";
      else if (pct >= 45) color = isDark ? "#32586c" : "#6ea8a7";
      else if (pct >= 25) color = isDark ? "#7c5838" : "#c89566";
      else color = isDark ? "#a34b30" : "#8e3b23";
      pairs.push(d.name, color);
      pairs.push(d.name.toUpperCase(), color);
    }
    const expr: unknown[] = ["match", ["get", "district"], ...pairs, isDark ? "#223140" : "#cad4cd"];
    return expr as maplibregl.DataDrivenPropertyValueSpecification<string>;
  }

  /**
   * Switches Kerala district WebGL canvas label sprites between HarfBuzz-shaped Malayalam
   * (e.g. തിരുവനന്തപുരം, കൊല്ലം, തൃശ്ശൂർ) and English — while keeping OpenFreeMap Latin
   * street labels intact so zero street names ever vanish due to missing PBF Indic glyphs.
   */
  private applyMapLanguage() {
    if (!this.styleReady) return;
    for (const lid of ["kerala-district-labels", "kerala-region-labels", "kerala-weather-pills"] as const) {
      if (!this.map.getLayer(lid)) continue;
      try {
        this.map.setLayoutProperty(
          lid,
          "icon-image",
          this.lang === "ml" ? ["get", "icon_ml"] : ["get", "icon_en"],
        );
      } catch {
        // ignore if style is mid-transition
      }
    }
  }

  /**
   * Strips private/commercial/religious OpenFreeMap basemap POI icons & labels
   * (stores, shops, churches, cafes, etc. from source-layer "poi") so only public
   * taxpayer/civic datasets and clean street/place geography remain on the map.
   * Also cleans non-Latin PBF glyph concatenation on place layers so zoomed locality names stay crisp.
   */
  private cleanBasemapPoisAndLocalities() {
    const style = this.map.getStyle();
    if (!style?.layers) return;
    const cleanPlaceExpr: maplibregl.ExpressionSpecification = [
      "coalesce",
      ["get", "name:latin"],
      ["get", "name_en"],
      ["get", "name"],
    ];
    // Prevent duplicate city labels where Ashareeri already renders bilingual Kerala district sprites
    const keralaDistrictNames = [
      "Kasaragod",
      "Kannur",
      "Wayanad",
      "Kozhikode",
      "Malappuram",
      "Palakkad",
      "Thrissur",
      "Ernakulam",
      "Idukki",
      "Kottayam",
      "Alappuzha",
      "Pathanamthitta",
      "Kollam",
      "Thiruvananthapuram",
    ];
    const notKeralaDistrictFilter: maplibregl.ExpressionSpecification = [
      "!",
      [
        "in",
        ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"], ""],
        ["literal", keralaDistrictNames],
      ],
    ];
    for (const layer of style.layers) {
      const sourceLayer = "source-layer" in layer ? (layer["source-layer"] as string | undefined) : undefined;
      try {
        if (sourceLayer === "poi" || layer.id === "label_state" || layer.id === "place_state") {
          this.map.setLayoutProperty(layer.id, "visibility", "none");
        } else if (
          sourceLayer === "place" &&
          layer.type === "symbol" &&
          layer.layout &&
          "text-field" in layer.layout
        ) {
          this.map.setLayoutProperty(layer.id, "text-field", cleanPlaceExpr);
          const existingFilter = this.map.getFilter(layer.id);
          if (existingFilter && Array.isArray(existingFilter)) {
            this.map.setFilter(layer.id, ["all", existingFilter as maplibregl.ExpressionSpecification, notKeralaDistrictFilter]);
          } else {
            this.map.setFilter(layer.id, notKeralaDistrictFilter);
          }
        }
      } catch {
        // ignore style transition races
      }
    }
  }

  /**
   * Mounts clean, high-contrast street & road name labels directly above civic road/corridor
   * overlays across Daylight Vector, Tactical Dark, and Hybrid Satellite styles.
   * Replaces upstream OpenFreeMap road-text layers (which hide minor streets until z15,
   * use low-contrast dark-gray text, and concatenate non-Latin glyphs missing in PBF fonts).
   */
  private mountZoomedStreetLabels(isDark: boolean) {
    if (!this.map.getSource("openmaptiles")) return;

    const legacyStreetLayers = [
      "highway-name-major",
      "highway-name-minor",
      "highway-name-path",
      "highway_name_other",
      "sat-road-names",
    ];
    for (const lid of legacyStreetLayers) {
      if (this.map.getLayer(lid)) {
        try {
          this.map.setLayoutProperty(lid, "visibility", "none");
        } catch {
          // ignore style transition races
        }
      }
    }

    const streetNameExpr: maplibregl.ExpressionSpecification = [
      "coalesce",
      ["get", "name:latin"],
      ["get", "name_en"],
      ["get", "name"],
      ["get", "ref"],
    ];

    if (!this.map.getLayer("ashareeri-street-names-major")) {
      this.map.addLayer({
        id: "ashareeri-street-names-major",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "transportation_name",
        minzoom: 10.8,
        filter: [
          "all",
          ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false],
          ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary"], true, false],
        ],
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 180,
          "text-field": streetNameExpr,
          "text-font": ["Noto Sans Bold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 10.8, 10.5, 14, 12.5, 17, 14.5],
          "text-rotation-alignment": "map",
          "text-pitch-alignment": "viewport",
          "text-max-angle": 42,
          "text-padding": 2,
        },
        paint: {
          "text-color": isDark ? "#f4f8ff" : "#14222b",
          "text-halo-color": isDark ? "rgba(5, 10, 20, 0.96)" : "rgba(255, 255, 255, 0.94)",
          "text-halo-width": isDark ? 2.2 : 2.0,
          "text-halo-blur": 0.4,
        },
      });
    }

    if (!this.map.getLayer("ashareeri-street-names-minor")) {
      this.map.addLayer({
        id: "ashareeri-street-names-minor",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "transportation_name",
        minzoom: 12.0,
        filter: [
          "all",
          ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false],
          ["!", ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary"], true, false]],
        ],
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 130,
          "text-field": streetNameExpr,
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 12.0, 10, 15, 11.8, 18, 13.5],
          "text-rotation-alignment": "map",
          "text-pitch-alignment": "viewport",
          "text-max-angle": 45,
          "text-padding": 2,
        },
        paint: {
          "text-color": isDark ? "#dbeaff" : "#223442",
          "text-halo-color": isDark ? "rgba(5, 10, 20, 0.95)" : "rgba(255, 255, 255, 0.92)",
          "text-halo-width": isDark ? 2.0 : 1.8,
          "text-halo-blur": 0.3,
        },
      });
    }

    // Official Kerala PWD road names along PWD MVT segments when PWD Roads layer is toggled on
    if (this.map.getSource("pwd-roads") && !this.map.getLayer("pwd-roads-labels")) {
      this.map.addLayer({
        id: "pwd-roads-labels",
        type: "symbol",
        source: "pwd-roads",
        "source-layer": "all",
        minzoom: 12.0,
        layout: {
          visibility: this.visibleLayers["pwd-roads"] ? "visible" : "none",
          "symbol-placement": "line",
          "symbol-spacing": 220,
          "text-field": ["coalesce", ["get", "road_name"], ["get", "section_label"]],
          "text-font": ["Noto Sans Bold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 15, 12],
          "text-rotation-alignment": "map",
          "text-max-angle": 40,
        },
        paint: {
          "text-color": isDark ? "#5ee2e8" : "#0b5d63",
          "text-halo-color": isDark ? "rgba(5, 10, 20, 0.96)" : "rgba(255, 255, 255, 0.95)",
          "text-halo-width": 2.0,
        },
      });
    }
  }

  private ensureEmptyGeoJsonSource(sourceId: string) {
    if (!this.map.getSource(sourceId)) {
      this.map.addSource(sourceId, { type: "geojson", data: EMPTY_FC });
    }
  }

  private hydrateGeoJsonSource(sourceId: string, url: string, epoch = this.styleEpoch) {
    if (this.destroyed || !this.styleReady || epoch !== this.styleEpoch) return;
    const key = `${epoch}:${sourceId}`;
    if (this.hydratedSources.has(key)) return;
    const src = this.map.getSource(sourceId) as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    this.hydratedSources.add(key);
    // Pass absolute URL directly so MapLibre's background WebWorker performs fetch + JSON.parse + tiling
    // completely off the main thread (eliminating 1.5 MB main-thread parse & postMessage structuredClone!)
    const versionedPath = withCivicDataRelease(url);
    const resolvedUrl = versionedPath.startsWith("http")
      ? versionedPath
      : `${window.location.origin}${versionedPath}`;
    src.setData(resolvedUrl);
  }

  private ensurePwdRoadsMounted() {
    if (!this.styleReady) return;
    const isDark = this.theme === "tactical" || this.basemap === "satellite";
    if (!this.map.getSource("pwd-roads")) {
      this.map.addSource("pwd-roads", {
        type: "vector",
        tiles: [`${window.location.origin}/api/pwd/mvt/{z}/{x}/{y}.mvt`],
        minzoom: 6,
        maxzoom: 14,
      });
    }
    // Place PWD road strokes BELOW basemap place-name symbol layers so town/village labels stay legible on top
    const firstBasemapSymbolId = this.map
      .getStyle()
      ?.layers?.find((l) => l.type === "symbol" && !l.id.startsWith("pwd-") && !l.id.startsWith("kerala-"))?.id;
    const beforeId =
      firstBasemapSymbolId ??
      (this.map.getLayer("nhai-highways-casing") ? "nhai-highways-casing" : undefined);

    if (isDark && !this.map.getLayer("pwd-roads-glow")) {
      this.map.addLayer(
        {
          id: "pwd-roads-glow",
          type: "line",
          source: "pwd-roads",
          "source-layer": "all",
          minzoom: 10,
          layout: {
            visibility: this.visibleLayers["pwd-roads"] ? "visible" : "none",
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "#38d4de",
            "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2.0, 14, 4.8],
            "line-blur": 3,
            "line-opacity": ["interpolate", ["linear"], ["zoom"], 10, 0.12, 13, 0.22],
          },
        },
        beforeId,
      );
    }
    if (!this.map.getLayer("pwd-roads-casing")) {
      this.map.addLayer(
        {
          id: "pwd-roads-casing",
          type: "line",
          source: "pwd-roads",
          "source-layer": "all",
          minzoom: 11,
          layout: {
            visibility: this.visibleLayers["pwd-roads"] ? "visible" : "none",
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": isDark ? "rgba(7, 13, 24, 0.78)" : "rgba(255, 255, 255, 0.85)",
            "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2.2, 13, 3.4, 15, 5.0],
            "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0.45, 13, 0.8],
          },
        },
        beforeId,
      );
    }
    if (!this.map.getLayer("pwd-roads-line")) {
      this.map.addLayer(
        {
          id: "pwd-roads-line",
          type: "line",
          source: "pwd-roads",
          "source-layer": "all",
          layout: {
            visibility: this.visibleLayers["pwd-roads"] ? "visible" : "none",
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": [
              "case",
              ["!=", ["coalesce", ["get", "dlp_id"], ""], ""],
              isDark ? "#38e8f0" : "#0d7680",
              isDark ? "#6b8ca8" : "#64828f",
            ],
            "line-width": [
              "interpolate",
              ["linear"],
              ["zoom"],
              6,
              0.45,
              9,
              0.85,
              11,
              1.35,
              13,
              2.1,
              15,
              3.2,
            ],
            "line-opacity": [
              "interpolate",
              ["linear"],
              ["zoom"],
              6,
              0.28,
              9,
              0.45,
              11,
              0.68,
              13,
              0.85,
              15,
              0.92,
            ],
          },
        },
        beforeId,
      );
    }
    if (!this.map.getLayer("pwd-roads-labels")) {
      this.map.addLayer({
        id: "pwd-roads-labels",
        type: "symbol",
        source: "pwd-roads",
        "source-layer": "all",
        minzoom: 12.0,
        layout: {
          visibility: this.visibleLayers["pwd-roads"] ? "visible" : "none",
          "symbol-placement": "line",
          "symbol-spacing": 220,
          "text-field": ["coalesce", ["get", "road_name"], ["get", "section_label"]],
          "text-font": ["Noto Sans Bold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 15, 12],
          "text-rotation-alignment": "map",
          "text-max-angle": 40,
        },
        paint: {
          "text-color": isDark ? "#5ee2e8" : "#0b5d63",
          "text-halo-color": isDark ? "rgba(5, 10, 20, 0.96)" : "rgba(255, 255, 255, 0.95)",
          "text-halo-width": 2.0,
        },
      });
    }
  }

  /**
   * Basemap-first hydration: lets OpenFreeMap vector tiles, sprites & fonts render uncontested
   * on initial startup (<1s), then streams civic GeoJSON overlays from the shared RAM cache.
   */
  private scheduleCivicDataHydration(epoch: number) {
    if (this.hydrateTimer !== null) {
      window.clearTimeout(this.hydrateTimer);
      this.hydrateTimer = null;
    }
    if (this.heavyHydrateTimer !== null) {
      window.clearTimeout(this.heavyHydrateTimer);
      this.heavyHydrateTimer = null;
    }

    // If HTTP cache already warmed by first load (e.g. Daylight <-> Dark <-> Satellite switch), hydrate in 0ms!
    if (this.hasHydratedOnce) {
      this.hydrateCivicDataSources(epoch);
      return;
    }

    let triggered = false;
    const run = () => {
      if (triggered || this.destroyed || epoch !== this.styleEpoch) return;
      triggered = true;
      if (this.hydrateTimer !== null) {
        window.clearTimeout(this.hydrateTimer);
        this.hydrateTimer = null;
      }
      this.hydrateCivicDataSources(epoch);
    };

    this.map.once("idle", run);
    this.hydrateTimer = window.setTimeout(run, 1100);
  }

  private hydrateCivicDataSources(epoch: number) {
    if (this.destroyed || !this.styleReady || epoch !== this.styleEpoch) return;
    this.hasHydratedOnce = true;

    const fastSources: Array<[string, string]> = [
      ["kerala-mask", "/data/kerala-mask.geojson"],
      ["kerala-border", "/data/kerala-border.geojson"],
      ["taluks", "/data/taluks.geojson"],
      ["nhai-highways", "/data/nhai-highways.geojson"],
      ["dams", "/data/dams.geojson"],
      ["universities", "/data/universities.geojson"],
      ["festivals", "/data/festivals.geojson"],
      ["ecology", "/data/ecology.geojson"],
      ["forests", "/data/forests-kerala.geojson"],
      ["forest-fires", "/data/forest-fires.geojson"],
      ["seamarks-kerala", "/data/seamarks-kerala.geojson"],
      ["public-industry", "/data/public-industry.geojson"],
      ["ksrtc", "/data/ksrtc-hubs.geojson"],
      ["maritime", "/data/maritime.geojson"],
      ["airports", "/data/airports.geojson"],
      ["landslides", "/data/landslides.geojson"],
      ["ai-cameras", "/data/ai-cameras.geojson"],
    ];
    void fetchCivicJson<Record<string, GeoJSON.FeatureCollection> | null>("/data/civic-fast-bundle.json", null).then(
      (bundle) => {
        if (this.destroyed || !this.styleReady || epoch !== this.styleEpoch) return;
        for (const [id, url] of fastSources) {
          const fc = bundle?.[id];
          if (fc && fc.type === "FeatureCollection") {
            seedCivicJsonCache(url, fc);
            const src = this.map.getSource(id) as maplibregl.GeoJSONSource | undefined;
            if (src && !this.hydratedSources.has(`${epoch}:${id}`)) {
              this.hydratedSources.add(`${epoch}:${id}`);
              src.setData(fc);
            }
          } else {
            this.hydrateGeoJsonSource(id, url, epoch);
          }
        }
      },
    );

    if (this.visibleLayers["rain-radar"]) {
      void this.enableRainRadar();
    }
    if (this.visibleLayers["live-trains"]) {
      this.hydrateGeoJsonSource("kerala-rail-tracks", "/rail/kerala-rail-tracks.geojson", epoch);
      this.enableLiveTrains();
    }
    if (this.visibleLayers["live-satellites"]) {
      void this.enableLiveSatellites();
    }

    // Stagger heavy statewide layers & external live feeds so vector tiles + weather pills paint uncontested first
    this.heavyHydrateTimer = window.setTimeout(() => {
      if (this.destroyed || !this.styleReady || epoch !== this.styleEpoch) return;
      // Zoom-gate 360 KB lsgi-boundaries.geojson until zoom >= 8.5 (lsgi-fill minzoom is 9.5) unless Nilaavu is active
      if ((this.visibleLayers.lsgi && this.map.getZoom() >= 8.5) || this.visibleLayers.nilaavu) {
        this.hydrateGeoJsonSource("lsgi", "/data/lsgi-boundaries.geojson", epoch);
      }
      if (this.visibleLayers["kiifb-projects"]) {
        this.hydrateGeoJsonSource("kiifb-projects", "/data/kiifb-projects.geojson", epoch);
      }
      if (this.visibleLayers["kiifb-corridors"]) {
        this.hydrateGeoJsonSource("kiifb-corridors", "/data/kiifb-corridors.geojson", epoch);
      }
    }, 180);

    if (this.liveFeedTimer !== null) {
      window.clearTimeout(this.liveFeedTimer);
      this.liveFeedTimer = null;
    }
    this.liveFeedTimer = window.setTimeout(() => {
      this.liveFeedTimer = null;
      if (this.destroyed || !this.styleReady || epoch !== this.styleEpoch) return;
      if (this.visibleLayers["live-flights"]) {
        void this.enableLiveFlights();
      }
      if (this.visibleLayers.maritime) {
        void this.enableMaritimeActivity();
      }
    }, 600);
  }

  private mountCivicSourcesAndLayers() {
    const isDark = this.theme === "tactical" || this.basemap === "satellite";

    // 0. Kerala Focus Veil — inserted strictly BEFORE basemap 'place' labels so roads/buildings in TN/KA are veiled while neighboring city names stay crisp
    const firstBasemapPlaceLayerId = this.map
      .getStyle()
      ?.layers?.find(
        (l) =>
          l.type === "symbol" &&
          (("source-layer" in l && l["source-layer"] === "place") || l.id === "sat-place-labels"),
      )?.id;
    this.ensureEmptyGeoJsonSource("kerala-mask");
    if (!this.map.getLayer("kerala-mask-fill")) {
      this.map.addLayer(
        {
          id: "kerala-mask-fill",
          type: "fill",
          source: "kerala-mask",
          paint: {
            "fill-color": isDark ? "#04070e" : "#dfe3dc",
            "fill-opacity": this.basemap === "satellite" ? 0.56 : isDark ? 0.62 : 0.62,
          },
        },
        firstBasemapPlaceLayerId,
      );
    }
    this.ensureEmptyGeoJsonSource("kerala-border");
    if (!this.map.getLayer("kerala-border-line")) {
      this.map.addLayer(
        {
          id: "kerala-border-line",
          type: "line",
          source: "kerala-border",
          paint: {
            "line-color": isDark ? "#4ef2ff" : "#0b5d63",
            "line-width": ["interpolate", ["linear"], ["zoom"], 6, isDark ? 1.8 : 1.5, 11, isDark ? 2.8 : 2.4],
            "line-opacity": isDark ? 0.92 : 0.75,
          },
        },
        firstBasemapPlaceLayerId,
      );
    }

    // 1. Kerala 1,034 LSGI Boundaries
    this.ensureEmptyGeoJsonSource("lsgi");
    if (!this.map.getLayer("lsgi-fill")) {
      this.map.addLayer({
        id: "lsgi-fill",
        type: "fill",
        source: "lsgi",
        layout: { visibility: this.visibleLayers.lsgi ? "visible" : "none" },
        paint: {
          "fill-color": isDark ? "#1c3345" : "#0b5d63",
          "fill-opacity": this.basemap === "satellite" ? 0.06 : isDark ? 0.12 : 0.055,
        },
      });
    }
    if (!this.map.getLayer("nilaavu-fill")) {
      this.map.addLayer({
        id: "nilaavu-fill",
        type: "fill",
        source: "lsgi",
        layout: { visibility: this.visibleLayers.nilaavu ? "visible" : "none" },
        paint: {
          "fill-color": this.nilaavuFillExpression(),
          "fill-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            6.5,
            isDark ? 0.16 : 0.14,
            9.5,
            isDark ? 0.28 : 0.25,
            12,
            isDark ? 0.38 : 0.34,
          ],
        },
      });
    }
    if (!this.map.getLayer("lsgi-outline")) {
      this.map.addLayer({
        id: "lsgi-outline",
        type: "line",
        source: "lsgi",
        layout: { visibility: this.visibleLayers.lsgi || this.visibleLayers.nilaavu ? "visible" : "none" },
        paint: {
          "line-color": isDark ? "#5ee2e8" : "#0b5d63",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6.5, 0.42, 9.5, 1.15, 13, 2.2, 15, 2.6],
          "line-dasharray": [4, 2],
          "line-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            6.5,
            isDark ? 0.18 : 0.16,
            8.5,
            isDark ? 0.44 : 0.4,
            11.5,
            isDark ? 0.82 : 0.78,
          ],
        },
      });
    }
    // Desktop hover-pop highlight layers for Kerala's 14 districts (zero extra GeoJSON bytes)
    if (!this.map.getLayer("district-hover-fill")) {
      this.map.addLayer({
        id: "district-hover-fill",
        type: "fill",
        source: "lsgi",
        filter: ["==", ["get", "district"], this.hoveredDistrictName || "__none__"],
        paint: {
          "fill-color": isDark ? "#38d4de" : "#0b5d63",
          "fill-opacity": isDark ? 0.24 : 0.2,
          "fill-opacity-transition": { duration: 140 },
        },
      });
    }
    if (!this.map.getLayer("district-hover-outline")) {
      this.map.addLayer({
        id: "district-hover-outline",
        type: "line",
        source: "lsgi",
        filter: ["==", ["get", "district"], this.hoveredDistrictName || "__none__"],
        paint: {
          "line-color": isDark ? "#5ee2e8" : "#0b5d63",
          "line-width": 2.0,
          "line-opacity": 0.78,
        },
      });
    }

    // 1b. Kerala 61 Revenue Taluk Boundaries
    this.ensureEmptyGeoJsonSource("taluks");
    if (!this.map.getLayer("taluks-fill")) {
      this.map.addLayer({
        id: "taluks-fill",
        type: "fill",
        source: "taluks",
        layout: { visibility: this.visibleLayers.taluks ? "visible" : "none" },
        paint: {
          "fill-color": isDark ? "#284c66" : "#154c8a",
          "fill-opacity": 0.04,
        },
      });
    }
    if (!this.map.getLayer("taluks-outline")) {
      this.map.addLayer({
        id: "taluks-outline",
        type: "line",
        source: "taluks",
        layout: { visibility: this.visibleLayers.taluks ? "visible" : "none" },
        paint: {
          "line-color": isDark ? "#74b9ff" : "#154c8a",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6.5, 0.85, 11, 2.1],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 6.5, 0.42, 10, 0.72],
        },
      });
    }

    // 2. Live Kerala PWD iROADS™ Vector Tiles (lazy-mounted strictly when enabled)
    if (this.visibleLayers["pwd-roads"]) {
      this.ensurePwdRoadsMounted();
    }

    // 3. KIIFB 699 Transport Road Corridors (3.92 MB GeoJSON — lazy-hydrated strictly when enabled)
    this.ensureEmptyGeoJsonSource("kiifb-corridors");
    if (!this.map.getLayer("kiifb-corridors-casing")) {
      this.map.addLayer({
        id: "kiifb-corridors-casing",
        type: "line",
        source: "kiifb-corridors",
        layout: { visibility: this.visibleLayers["kiifb-corridors"] ? "visible" : "none" },
        paint: {
          "line-color": isDark ? "#e87654" : "#141e22",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 3.2, 12, 6.4],
          "line-blur": isDark ? 4 : 0,
          "line-opacity": isDark ? 0.34 : 0.4,
        },
      });
    }
    if (!this.map.getLayer("kiifb-corridors-line")) {
      this.map.addLayer({
        id: "kiifb-corridors-line",
        type: "line",
        source: "kiifb-corridors",
        layout: {
          visibility: this.visibleLayers["kiifb-corridors"] ? "visible" : "none",
          "line-cap": "round",
        },
        paint: {
          "line-color": isDark ? "#f28466" : "#b84a27",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 1.8, 12, 3.6],
          "line-opacity": 0.95,
        },
      });
    }

    // 3b. Central Government NHAI / MoRTH National Highway Upgrades (NH-66 / NH-544 Old NH-47, NH-744, NH-85, NH-766)
    this.ensureEmptyGeoJsonSource("nhai-highways");
    if (!this.map.getLayer("nhai-highways-casing")) {
      this.map.addLayer({
        id: "nhai-highways-casing",
        type: "line",
        source: "nhai-highways",
        layout: {
          visibility: this.visibleLayers["nhai-highways"] ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isDark ? "#090f15" : "#1f2937",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 4.4, 12, 8.2],
          "line-opacity": 0.72,
        },
      });
    }
    if (!this.map.getLayer("nhai-highways-line")) {
      this.map.addLayer({
        id: "nhai-highways-line",
        type: "line",
        source: "nhai-highways",
        layout: {
          visibility: this.visibleLayers["nhai-highways"] ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isDark ? "#f5ae52" : "#d97706",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 2.4, 12, 4.8],
          "line-opacity": 0.96,
        },
      });
    }

    // 3c. Crisp Zoomed-In Street & Road Name Labels (mounted ABOVE highway/PWD/corridor lines across Daylight, Dark & Satellite)
    this.mountZoomedStreetLabels(isDark);

    // 4. KIIFB 3,267 Geolocated Works — Statewide Overview Dots (z6..12) + Sector/Status OSIB Icons
    this.ensureEmptyGeoJsonSource("kiifb-projects");
    if (!this.map.getLayer("kiifb-projects-dots")) {
      this.map.addLayer({
        id: "kiifb-projects-dots",
        type: "circle",
        source: "kiifb-projects",
        maxzoom: 12.2,
        layout: {
          visibility: this.visibleLayers["kiifb-projects"] ? "visible" : "none",
        },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 6.5, 2.3, 9.5, 3.4, 12, 4.2],
          "circle-color": [
            "case",
            ["in", "Return", ["coalesce", ["get", "status_raw"], ""]],
            isDark ? "#f28466" : "#8e3b23",
            ["in", "Complete", ["coalesce", ["get", "status_raw"], ""]],
            isDark ? "#6ce09c" : "#165b33",
            isDark ? "#74b9ff" : "#154c8a",
          ],
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 6.5, 0.74, 10, 0.88, 12.2, 0.25],
          "circle-stroke-width": 0.65,
          "circle-stroke-color": isDark ? "rgba(5, 10, 20, 0.88)" : "rgba(255, 255, 255, 0.88)",
        },
      });
    }
    if (!this.map.getLayer("kiifb-projects-symbol")) {
      this.map.addLayer({
        id: "kiifb-projects-symbol",
        type: "symbol",
        source: "kiifb-projects",
        layout: {
          visibility: this.visibleLayers["kiifb-projects"] ? "visible" : "none",
          "icon-image": [
            "case",
            ["in", "Return", ["coalesce", ["get", "status_raw"], ""]],
            "icon-kiifb-stalled",
            [
              "match",
              ["get", "sector"],
              "power",
              KIIFB_SECTOR_MAP_ICON.power,
              "water",
              KIIFB_SECTOR_MAP_ICON.water,
              "coastal",
              KIIFB_SECTOR_MAP_ICON.coastal,
              "school",
              KIIFB_SECTOR_MAP_ICON.school,
              "hospital",
              KIIFB_SECTOR_MAP_ICON.hospital,
              "road",
              KIIFB_SECTOR_MAP_ICON.road,
              "forest",
              KIIFB_SECTOR_MAP_ICON.forest,
              "it",
              KIIFB_SECTOR_MAP_ICON.it,
              KIIFB_SECTOR_MAP_ICON.infra,
            ],
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.34, 10, 0.56, 14, 0.82],
          "icon-allow-overlap": ["step", ["zoom"], false, 12, true],
          "icon-ignore-placement": false,
        },
      });
    }

    // 5. Safe Kerala AI Traffic Cameras (696 official units) — Overview Dots + OSIB Camera Badges
    this.ensureEmptyGeoJsonSource("ai-cameras");
    if (!this.map.getLayer("ai-cameras-dots")) {
      this.map.addLayer({
        id: "ai-cameras-dots",
        type: "circle",
        source: "ai-cameras",
        maxzoom: 11.2,
        layout: {
          visibility: this.visibleLayers["ai-cameras"] ? "visible" : "none",
        },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 6.5, 2.1, 9.5, 3.2, 11, 3.8],
          "circle-color": isDark ? "#38d4de" : "#0b5d63",
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 6.5, 0.72, 10, 0.88, 11.2, 0.25],
          "circle-stroke-width": 0.65,
          "circle-stroke-color": isDark ? "rgba(5, 10, 20, 0.88)" : "rgba(255, 255, 255, 0.88)",
        },
      });
    }
    if (!this.map.getLayer("ai-cameras-symbol")) {
      this.map.addLayer({
        id: "ai-cameras-symbol",
        type: "symbol",
        source: "ai-cameras",
        layout: {
          visibility: this.visibleLayers["ai-cameras"] ? "visible" : "none",
          "icon-image": [
            "case",
            ["==", ["get", "cam_type"], "NON_AI"],
            "icon-speed-camera",
            "icon-ai-camera",
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.36, 10, 0.6, 14, 0.86],
          "icon-allow-overlap": ["step", ["zoom"], false, 11, true],
        },
      });
    }

    // 6. Kerala Dams (Mullaperiyar Watch Shield + 37 KSEB/Irrigation reservoirs)
    this.ensureEmptyGeoJsonSource("dams");
    if (!this.map.getLayer("dams-symbol")) {
      this.map.addLayer({
        id: "dams-symbol",
        type: "symbol",
        source: "dams",
        layout: {
          visibility: this.visibleLayers.dams ? "visible" : "none",
          "icon-image": [
            "case",
            ["==", ["get", "is_mullaperiyar"], true],
            "icon-mullaperiyar-anim",
            "icon-dam",
          ],
          "icon-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            6,
            ["case", ["==", ["get", "is_mullaperiyar"], true], 0.68, 0.5],
            11,
            ["case", ["==", ["get", "is_mullaperiyar"], true], 0.96, 0.84],
          ],
          "icon-allow-overlap": true,
        },
      });
    }

    // 6b. Kerala Public Universities, INIs, Govt Medical & Engineering Campuses (50 verified campuses)
    this.ensureEmptyGeoJsonSource("universities");
    if (!this.map.getLayer("universities-symbol")) {
      this.map.addLayer({
        id: "universities-symbol",
        type: "symbol",
        source: "universities",
        layout: {
          visibility: this.visibleLayers.universities ? "visible" : "none",
          "icon-image": [
            "case",
            ["in", "Medical", ["coalesce", ["get", "category"], ""]],
            "icon-medical-campus",
            "icon-university",
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.42, 11, 0.84],
          "icon-allow-overlap": true,
        },
      });
    }

    // 6c. Statutory Devaswom Boards & Government Civic Institutions (10 verified records)
    this.ensureEmptyGeoJsonSource("festivals");
    if (!this.map.getLayer("festivals-symbol")) {
      this.map.addLayer({
        id: "festivals-symbol",
        type: "symbol",
        source: "festivals",
        layout: {
          visibility: this.visibleLayers.festivals ? "visible" : "none",
          "icon-image": [
            "case",
            ["==", ["get", "category"], "Government Civic Event"],
            "icon-civic-event",
            "icon-festival-anim",
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.5, 11, 0.84],
          "icon-allow-overlap": true,
        },
      });
    }

    // 6d. Miyawaki Forests, Permaculture & Soil Research Hubs (10 sites)
    this.ensureEmptyGeoJsonSource("ecology");
    if (!this.map.getLayer("ecology-symbol")) {
      this.map.addLayer({
        id: "ecology-symbol",
        type: "symbol",
        source: "ecology",
        layout: {
          visibility: this.visibleLayers.ecology ? "visible" : "none",
          "icon-image": "icon-ecology",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.48, 11, 0.84],
          "icon-allow-overlap": true,
        },
      });
    }

    // 7. GSI Landslides (213 risk sites — Overview Dots + Hazard Triangles)
    this.ensureEmptyGeoJsonSource("landslides");
    if (!this.map.getLayer("landslides-dots")) {
      this.map.addLayer({
        id: "landslides-dots",
        type: "circle",
        source: "landslides",
        maxzoom: 10.2,
        layout: {
          visibility: this.visibleLayers.landslides ? "visible" : "none",
        },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 6.5, 2.4, 9.5, 3.6],
          "circle-color": isDark ? "#f87171" : "#dc2626",
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 6.5, 0.82, 10.2, 0.25],
          "circle-stroke-width": 0.65,
          "circle-stroke-color": isDark ? "rgba(5, 10, 20, 0.88)" : "rgba(255, 255, 255, 0.92)",
        },
      });
    }
    if (!this.map.getLayer("landslides-symbol")) {
      this.map.addLayer({
        id: "landslides-symbol",
        type: "symbol",
        source: "landslides",
        layout: {
          visibility: this.visibleLayers.landslides ? "visible" : "none",
          "icon-image": "icon-landslide",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.44, 12, 0.84],
          "icon-allow-overlap": ["step", ["zoom"], false, 10, true],
        },
      });
    }

    // 7b. Kerala Forest Land, Protected Areas, ST/FRA Settlements & Documented Conflicts (21)
    this.ensureEmptyGeoJsonSource("forests");
    if (!this.map.getLayer("forests-fill")) {
      this.map.addLayer({
        id: "forests-fill",
        type: "fill",
        source: "forests",
        filter: ["==", ["geometry-type"], "Polygon"],
        layout: { visibility: this.visibleLayers.forests ? "visible" : "none" },
        paint: {
          "fill-color": isDark ? "#22c55e" : "#15803d",
          "fill-opacity": isDark ? 0.14 : 0.12,
        },
      });
    }
    if (!this.map.getLayer("forests-outline")) {
      this.map.addLayer({
        id: "forests-outline",
        type: "line",
        source: "forests",
        filter: ["==", ["geometry-type"], "Polygon"],
        layout: { visibility: this.visibleLayers.forests ? "visible" : "none" },
        paint: {
          "line-color": isDark ? "#4ade80" : "#14532d",
          "line-width": 1.4,
          "line-dasharray": [4, 2],
          "line-opacity": 0.72,
        },
      });
    }
    if (!this.map.getLayer("forests-symbol")) {
      this.map.addLayer({
        id: "forests-symbol",
        type: "symbol",
        source: "forests",
        filter: ["==", ["geometry-type"], "Point"],
        layout: {
          visibility: this.visibleLayers.forests ? "visible" : "none",
          "icon-image": [
            "case",
            ["==", ["get", "kind_sub"], "st-settlement"],
            "icon-forest-st",
            ["in", ["get", "kind_sub"], ["literal", ["encroachment-audit", "conflict-corridor"]]],
            "icon-forest-conflict",
            "icon-forest",
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.5, 11, 0.86],
          "icon-allow-overlap": true,
        },
      });
    }

    // 7b. Live NASA FIRMS VIIRS 375m & MODIS Thermal Fire Hotspots (7-Day Kerala Corridor)
    this.ensureEmptyGeoJsonSource("forest-fires");
    const fireVis = this.visibleLayers["forest-fires"] ? "visible" : "none";
    if (!this.map.getLayer("forest-fires-halo")) {
      this.map.addLayer({
        id: "forest-fires-halo",
        type: "circle",
        source: "forest-fires",
        layout: { visibility: fireVis },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, 9, 10, 15, 13, 21],
          "circle-color": [
            "match",
            ["get", "confidence"],
            "high",
            "#ef4444",
            "#f97316",
          ],
          "circle-opacity": isDark ? 0.34 : 0.24,
          "circle-blur": 0.65,
        },
      });
    }
    if (!this.map.getLayer("forest-fires-symbol")) {
      this.map.addLayer({
        id: "forest-fires-symbol",
        type: "symbol",
        source: "forest-fires",
        layout: {
          visibility: fireVis,
          "icon-image": "icon-forest-fire",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.48, 10, 0.72, 13, 0.88],
          "icon-allow-overlap": true,
        },
      });
    }

    // 8. Nautical Seamarks: 13 DGLL Kerala Lighthouses & Shipping Corridor (z6+) + OpenSeaMap harbour buoys (z12+ only, avoiding status:0 tile floods)
    if (!this.map.getSource("seamarks")) {
      this.map.addSource("seamarks", {
        type: "raster",
        tiles: ["https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png"],
        tileSize: 256,
        minzoom: 12,
        maxzoom: 17,
        attribution: "Nautical Seamarks © OpenSeaMap",
      });
    }
    if (!this.map.getLayer("seamarks-layer")) {
      this.map.addLayer({
        id: "seamarks-layer",
        type: "raster",
        source: "seamarks",
        minzoom: 12,
        layout: { visibility: this.visibleLayers.seamarks ? "visible" : "none" },
        paint: { "raster-opacity": 0.92 },
      });
    }
    this.ensureEmptyGeoJsonSource("seamarks-kerala");
    if (!this.map.getLayer("seamarks-lane")) {
      this.map.addLayer({
        id: "seamarks-lane",
        type: "line",
        source: "seamarks-kerala",
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { visibility: this.visibleLayers.seamarks ? "visible" : "none" },
        paint: {
          "line-color": isDark ? "#38d4de" : "#0e7490",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 2.2, 11, 3.6],
          "line-dasharray": [6, 4],
          "line-opacity": 0.85,
        },
      });
    }
    if (!this.map.getLayer("seamarks-lighthouses")) {
      this.map.addLayer({
        id: "seamarks-lighthouses",
        type: "symbol",
        source: "seamarks-kerala",
        filter: ["==", ["geometry-type"], "Point"],
        layout: {
          visibility: this.visibleLayers.seamarks ? "visible" : "none",
          "icon-image": "icon-lighthouse",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.56, 11, 0.88],
          "icon-allow-overlap": true,
        },
      });
    }

    // 9. Public Waste Plants, State PSU Factories & KINFRA/KSIDC Industrial Parks
    this.ensureEmptyGeoJsonSource("public-industry");
    if (!this.map.getLayer("public-industry-symbol")) {
      this.map.addLayer({
        id: "public-industry-symbol",
        type: "symbol",
        source: "public-industry",
        layout: {
          visibility: this.visibleLayers["public-industry"] ? "visible" : "none",
          "icon-image": [
            "case",
            ["==", ["get", "kind_sub"], "waste"],
            "icon-waste",
            ["==", ["get", "kind_sub"], "solar-farm"],
            "icon-solar",
            ["==", ["get", "kind_sub"], "industrial-park"],
            "icon-tech-park",
            "icon-psu-factory",
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.48, 11, 0.84],
          "icon-allow-overlap": true,
        },
      });
    }

    // 9b. KSRTC Public Bus Depots & Live Mobility Hubs (14 district hubs · 463 Swift stops)
    this.ensureEmptyGeoJsonSource("ksrtc");
    if (!this.map.getLayer("ksrtc-symbol")) {
      this.map.addLayer({
        id: "ksrtc-symbol",
        type: "symbol",
        source: "ksrtc",
        layout: {
          visibility: this.visibleLayers.ksrtc ? "visible" : "none",
          "icon-image": "icon-ksrtc-bus",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.34, 9, 0.50, 12, 0.74],
          "icon-allow-overlap": true,
        },
      });
    }

    // 10. Kerala Maritime: Major/Minor Ports, Harbours, Kochi Water Metro, SWTD Jetties & GFW EEZ Activity
    const maritimeVis = this.visibleLayers.maritime ? "visible" : "none";
    if (!this.map.getSource("kerala-eez-aoi")) {
      this.map.addSource("kerala-eez-aoi", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: { name: "Kerala Coast & Arabian Sea EEZ Monitoring Zone" },
              geometry: {
                type: "Polygon",
                coordinates: [
                  [
                    [72.0, 7.2],
                    [77.6, 7.2],
                    [77.6, 13.0],
                    [72.0, 13.0],
                    [72.0, 7.2],
                  ],
                ],
              },
            },
          ],
        },
      });
    }
    if (!this.map.getLayer("kerala-eez-outline")) {
      this.map.addLayer({
        id: "kerala-eez-outline",
        type: "line",
        source: "kerala-eez-aoi",
        layout: { visibility: maritimeVis },
        paint: {
          "line-color": isDark ? "rgba(56, 212, 222, 0.35)" : "rgba(14, 116, 144, 0.30)",
          "line-width": 1.3,
          "line-dasharray": [4, 4],
        },
      });
    }
    if (!this.map.getSource("maritime-activity")) {
      this.map.addSource("maritime-activity", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("maritime-activity-halo")) {
      this.map.addLayer({
        id: "maritime-activity-halo",
        type: "circle",
        source: "maritime-activity",
        layout: { visibility: maritimeVis },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 6.5, 10, 12],
          "circle-color": [
            "match",
            ["get", "event_type"],
            "port_visit",
            "#10b981",
            "sar_dark",
            "#ef4444",
            "ais_gap",
            "#ef4444",
            "encounter",
            "#f59e0b",
            "loitering",
            "#f59e0b",
            "#06b6d4",
          ],
          "circle-opacity": 0.16,
        },
      });
    }
    if (!this.map.getLayer("maritime-activity-dot")) {
      this.map.addLayer({
        id: "maritime-activity-dot",
        type: "symbol",
        source: "maritime-activity",
        layout: {
          visibility: maritimeVis,
          "icon-image": buildMaritimeVesselIconExpr(),
          "icon-size": ["interpolate", ["linear"], ["zoom"], 5, 0.62, 8, 0.84, 11, 1.05],
          "icon-rotate": ["coalesce", ["get", "heading"], 0],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });
    }
    this.ensureEmptyGeoJsonSource("maritime");
    if (!this.map.getLayer("maritime-symbol")) {
      this.map.addLayer({
        id: "maritime-symbol",
        type: "symbol",
        source: "maritime",
        layout: {
          visibility: maritimeVis,
          "icon-image": [
            "case",
            ["in", ["get", "kind_sub"], ["literal", ["port", "harbour"]]],
            "icon-port",
            "icon-jetty",
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.46, 11, 0.82],
          "icon-allow-overlap": true,
        },
      });
    }

    // 11. Kerala Airports & Naval Air Station (TRV, COK, CCJ, CNN, INS Garuda)
    this.ensureEmptyGeoJsonSource("airports");
    if (!this.map.getLayer("airports-symbol")) {
      this.map.addLayer({
        id: "airports-symbol",
        type: "symbol",
        source: "airports",
        layout: {
          visibility: this.visibleLayers.airports ? "visible" : "none",
          "icon-image": "icon-airport",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.56, 11, 0.9],
          "icon-allow-overlap": true,
        },
      });
    }

    // 12. Live ADS-B Flights over Kerala & Arabian Sea (source-verified Origin→Aircraft→Destination dotted geodesic routes)
    if (!this.map.getSource("live-flight-routes")) {
      this.map.addSource("live-flight-routes", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("live-flight-routes-line")) {
      this.map.addLayer({
        id: "live-flight-routes-line",
        type: "line",
        source: "live-flight-routes",
        layout: {
          visibility: this.visibleLayers["live-flights"] ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isDark ? "#38d4de" : "#0284c7",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 1.2, 11, 1.9],
          "line-opacity": isDark ? 0.42 : 0.36,
          "line-dasharray": [2.0, 2.6],
        },
      });
    }
    if (!this.map.getSource("live-flight-selected-path")) {
      this.map.addSource("live-flight-selected-path", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("live-flight-selected-path-line")) {
      this.map.addLayer({
        id: "live-flight-selected-path-line",
        type: "line",
        source: "live-flight-selected-path",
        layout: {
          visibility: this.visibleLayers["live-flights"] ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isDark ? "#38d4de" : "#0284c7",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 2.0, 11, 3.0],
          "line-opacity": 0.9,
          "line-dasharray": [2.2, 2.2],
        },
      });
    }
    if (!this.map.getSource("live-flights")) {
      this.map.addSource("live-flights", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("live-flights-symbol")) {
      this.map.addLayer({
        id: "live-flights-symbol",
        type: "symbol",
        source: "live-flights",
        layout: {
          visibility: this.visibleLayers["live-flights"] ? "visible" : "none",
          "icon-image": "icon-aircraft",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.52, 11, 0.84],
          "icon-rotate": ["get", "heading"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "text-field": ["get", "callsign"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 10,
          "text-offset": [0, 1.5],
          "text-optional": true,
        },
        paint: {
          "text-color": isDark ? "#5ee2e8" : "#0b5d63",
          "text-halo-color": isDark ? "rgba(9, 15, 21, 0.92)" : "rgba(255, 255, 255, 0.94)",
          "text-halo-width": 1.6,
        },
      });
    }

    // 12a-bis. Live Satellites Overhead Kerala (CelesTrak OMM + Client-Side SGP4)
    const satVis = this.visibleLayers["live-satellites"] ? "visible" : "none";
    if (!this.map.getSource("live-satellite-track")) {
      this.map.addSource("live-satellite-track", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("live-satellite-track-past")) {
      this.map.addLayer({
        id: "live-satellite-track-past",
        type: "line",
        source: "live-satellite-track",
        filter: ["==", ["get", "segment"], "past"],
        layout: { visibility: satVis, "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": isDark ? "#38bdf8" : "#0284c7",
          "line-width": 1.8,
          "line-opacity": 0.55,
          "line-dasharray": [2.2, 2.2],
        },
      });
    }
    if (!this.map.getLayer("live-satellite-track-future")) {
      this.map.addLayer({
        id: "live-satellite-track-future",
        type: "line",
        source: "live-satellite-track",
        filter: ["==", ["get", "segment"], "future"],
        layout: { visibility: satVis, "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": isDark ? "#fbbf24" : "#d97706",
          "line-width": 2.2,
          "line-opacity": 0.85,
        },
      });
    }
    if (!this.map.getSource("live-satellites")) {
      this.map.addSource("live-satellites", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("live-satellites-symbol")) {
      this.map.addLayer({
        id: "live-satellites-symbol",
        type: "symbol",
        source: "live-satellites",
        layout: {
          visibility: satVis,
          "icon-image": ["get", "sat_icon"],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 5, 0.56, 9, 0.8, 12, 0.96],
          "icon-allow-overlap": true,
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 9.5,
          "text-offset": [0, 1.45],
          "text-optional": true,
        },
        paint: {
          "text-color": [
            "match",
            ["get", "group"],
            "station",
            isDark ? "#fde68a" : "#b45309",
            "isro",
            isDark ? "#6ee7b7" : "#047857",
            "weather",
            isDark ? "#d8b4fe" : "#6d28d9",
            "earth",
            isDark ? "#d8b4fe" : "#6d28d9",
            isDark ? "#7dd3fc" : "#0369a1",
          ],
          "text-halo-color": isDark ? "rgba(9, 15, 21, 0.92)" : "rgba(255, 255, 255, 0.94)",
          "text-halo-width": 1.6,
        },
      });
    }

    // 12b. Kerala Broad-Gauge Railway Tracks (OSM), 34 Major Stations & IST Timetable-Animated Trains
    const railVis = this.visibleLayers["live-trains"] ? "visible" : "none";
    if (!this.map.getSource("kerala-rail-tracks")) {
      this.map.addSource("kerala-rail-tracks", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("kerala-rail-tracks-casing")) {
      this.map.addLayer({
        id: "kerala-rail-tracks-casing",
        type: "line",
        source: "kerala-rail-tracks",
        layout: { visibility: railVis, "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": isDark ? "#020617" : "#1e293b",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 3.2, 11, 5.8],
        },
      });
    }
    if (!this.map.getLayer("kerala-rail-tracks-line")) {
      this.map.addLayer({
        id: "kerala-rail-tracks-line",
        type: "line",
        source: "kerala-rail-tracks",
        layout: { visibility: railVis, "line-cap": "butt", "line-join": "round" },
        paint: {
          "line-color": isDark ? "#fbbf24" : "#f8fafc",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 1.8, 11, 3.2],
          "line-dasharray": [2.2, 2.2],
        },
      });
    }
    if (!this.map.getSource("kerala-rail-stations")) {
      this.map.addSource("kerala-rail-stations", {
        type: "geojson",
        data: buildKeralaStationsGeoJson(),
      });
    }
    if (!this.map.getLayer("kerala-rail-stations-symbol")) {
      this.map.addLayer({
        id: "kerala-rail-stations-symbol",
        type: "symbol",
        source: "kerala-rail-stations",
        filter: ["!=", ["get", "code"], "MAQ"],
        minzoom: 6.2,
        layout: {
          visibility: railVis,
          "icon-image": "icon-rail-station",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6.2, 0.28, 9, 0.44, 12, 0.64],
          "icon-anchor": "bottom",
          "icon-allow-overlap": true,
        },
      });
    }
    if (!this.map.getLayer("kerala-rail-stations-label")) {
      this.map.addLayer({
        id: "kerala-rail-stations-label",
        type: "symbol",
        source: "kerala-rail-stations",
        minzoom: 7.4,
        layout: {
          visibility: railVis,
          "text-field": ["get", "code"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 9.5,
          "text-offset": [0, 1.15],
          "text-optional": true,
        },
        paint: {
          "text-color": isDark ? "#fde68a" : "#1e293b",
          "text-halo-color": isDark ? "rgba(9, 15, 21, 0.9)" : "rgba(255, 255, 255, 0.94)",
          "text-halo-width": 1.4,
        },
      });
    }
    if (!this.map.getSource("live-trains")) {
      this.map.addSource("live-trains", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("live-trains-symbol")) {
      this.map.addLayer({
        id: "live-trains-symbol",
        type: "symbol",
        source: "live-trains",
        layout: {
          visibility: railVis,
          "icon-image": [
            "case",
            ["==", ["get", "category"], "Vande Bharat"],
            [
              "step",
              ["get", "heading"],
              "icon-train-vande-ne",
              90,
              "icon-train-vande-se",
              180,
              "icon-train-vande-sw",
              270,
              "icon-train-vande-nw",
            ],
            [
              "step",
              ["get", "heading"],
              "icon-train-express-ne",
              90,
              "icon-train-express-se",
              180,
              "icon-train-express-sw",
              270,
              "icon-train-express-nw",
            ],
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.36, 9, 0.58, 12, 0.92],
          "icon-rotate": ["get", "sprite_rotate"],
          "icon-rotation-alignment": "map",
          "icon-anchor": "center",
          "icon-allow-overlap": true,
        },
      });
    }
    if (!this.map.getLayer("live-trains-label")) {
      this.map.addLayer({
        id: "live-trains-label",
        type: "symbol",
        source: "live-trains",
        minzoom: 7.2,
        layout: {
          visibility: railVis,
          "text-field": ["get", "number"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 10,
          "text-offset": [0, 1.85],
          "text-allow-overlap": false,
          "text-optional": true,
        },
        paint: {
          "text-color": isDark ? "#93c5fd" : "#1e3a8a",
          "text-halo-color": isDark ? "rgba(9, 15, 21, 0.94)" : "rgba(255, 255, 255, 0.95)",
          "text-halo-width": 1.6,
        },
      });
    }

    // 13. Top-Most Cartographic Orientation Layer: 14 Kerala Districts + Bilingual State & Sea Labels
    // Mounted ABOVE civic POI symbols so state names (KERALA, TAMIL NADU, KARNATAKA, ARABIAN SEA)
    // and all 14 Kerala district names never vanish behind active markers.
    if (!this.map.getSource("kerala-districts")) {
      this.map.addSource("kerala-districts", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: this.districts.map((d) => ({
            type: "Feature",
            properties: {
              name: d.name,
              name_ml: d.name_ml,
              icon_ml: `dist-lbl-ml-${d.lsgd_id}`,
              icon_en: `dist-lbl-en-${d.lsgd_id}`,
            },
            geometry: { type: "Point", coordinates: [d.lon, d.lat] },
          })),
        },
      });
    }
    if (!this.map.getLayer("kerala-district-labels")) {
      this.map.addLayer({
        id: "kerala-district-labels",
        type: "symbol",
        source: "kerala-districts",
        minzoom: 6.2,
        maxzoom: 12.2,
        layout: {
          "icon-image": this.lang === "ml" ? ["get", "icon_ml"] : ["get", "icon_en"],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6.5, 0.78, 9.5, 1.0],
          "icon-offset": [0, 14],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });
    }

    if (!this.map.getSource("kerala-regions")) {
      this.map.addSource("kerala-regions", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: KERALA_REGION_LABELS.map((r) => ({
            type: "Feature",
            properties: {
              id: r.id,
              name: r.en,
              name_ml: r.ml,
              kind: r.kind,
              icon_en: `reg-lbl-en-${r.id}`,
              icon_ml: `reg-lbl-ml-${r.id}`,
            },
            geometry: { type: "Point", coordinates: [r.lon, r.lat] },
          })),
        },
      });
    }
    if (!this.map.getLayer("kerala-region-labels")) {
      this.map.addLayer({
        id: "kerala-region-labels",
        type: "symbol",
        source: "kerala-regions",
        minzoom: 5.5,
        maxzoom: 13.6,
        layout: {
          "icon-image": this.lang === "ml" ? ["get", "icon_ml"] : ["get", "icon_en"],
          "icon-size": buildRegionLabelsIconSizeExpr(),
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });
    }
  }

  private emitLiveStats() {
    this.callbacks.onLiveStats?.({
      ...this.liveStats,
      activeRainDistricts: [...this.liveStats.activeRainDistricts],
    });
  }

  private stopFlightsLoop() {
    if (this.flightsTimer !== null) {
      window.clearInterval(this.flightsTimer);
      this.flightsTimer = null;
    }
  }

  private async fetchAndRenderFlights() {
    if (this.destroyed || !this.visibleLayers["live-flights"]) return;
    try {
      const resp = await fetch("/api/flights");
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        aircraft?: Array<{
          hex: string;
          callsign: string;
          registration: string;
          aircraftType: string;
          originCountry: string;
          lat: number;
          lon: number;
          altitudeFt: number | null;
          speedKts: number | null;
          heading: number;
          squawk: string;
          onGround: boolean;
          source: string;
        }>;
      };
      if (this.destroyed || !this.visibleLayers["live-flights"]) return;
      const src = this.map.getSource("live-flights") as maplibregl.GeoJSONSource | undefined;
      if (!src) return;
      const features: GeoJSON.Feature[] = (data.aircraft ?? []).map((a) => ({
        type: "Feature",
        properties: {
          id: `ac-${a.hex}`,
          hex: a.hex,
          callsign: a.callsign,
          registration: a.registration,
          aircraft_type: a.aircraftType,
          origin_country: a.originCountry,
          altitude_ft: a.altitudeFt,
          speed_kts: a.speedKts,
          heading: a.heading,
          squawk: a.squawk,
          on_ground: a.onGround,
          source: a.source,
        },
        geometry: { type: "Point", coordinates: [a.lon, a.lat] },
      }));
      src.setData({ type: "FeatureCollection", features });
      this.liveStats.flightsCount = features.length;
      this.liveStats.flightsSource = data.aircraft?.[0]?.source ?? "adsb.lol";
      this.emitLiveStats();
      void this.hydrateLiveFlightRoutes(
        (data.aircraft ?? [])
          .filter((a) => !a.onGround && a.callsign && a.callsign !== "AIRCRAFT")
          .map((a) => ({ callsign: a.callsign.trim().toUpperCase(), lon: a.lon, lat: a.lat, heading: a.heading })),
      );
    } catch {
      // Ignore transient live ADS-B poll failures
    }
  }

  private haversineKm(a: [number, number], b: [number, number]): number {
    const toRad = Math.PI / 180;
    const dLat = (b[1] - a[1]) * toRad;
    const dLon = (b[0] - a[0]) * toRad;
    const s =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  private bearingDeg(a: [number, number], b: [number, number]): number {
    const toRad = Math.PI / 180;
    const lat1 = a[1] * toRad;
    const lat2 = b[1] * toRad;
    const dLon = (b[0] - a[0]) * toRad;
    const y = Math.sin(dLon) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  private isRouteConsistent(
    route: { origin?: [number, number]; dest?: [number, number] },
    ac: [number, number],
    heading?: number,
  ): boolean {
    if (route.origin && route.dest) {
      const direct = this.haversineKm(route.origin, route.dest);
      const via = this.haversineKm(route.origin, ac) + this.haversineKm(ac, route.dest);
      if (direct > 50 && via > direct * 1.25) return false;
    }
    if (route.dest && typeof heading === "number" && Number.isFinite(heading)) {
      const distToDest = this.haversineKm(ac, route.dest);
      if (distToDest > 40) {
        const brg = this.bearingDeg(ac, route.dest);
        const diff = Math.abs(((brg - heading + 540) % 360) - 180);
        if (diff > 60) return false;
      }
    }
    return true;
  }

  private renderAllCachedFlightRoutes(aircraft: Array<{ callsign: string; lon: number; lat: number; heading?: number }>) {
    const src = this.map.getSource("live-flight-routes") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    const features: GeoJSON.Feature[] = [];
    for (const ac of aircraft) {
      const route = this.flightRouteCache.get(ac.callsign);
      if (!route || (!route.origin && !route.dest)) continue;
      if (!this.isRouteConsistent(route, [ac.lon, ac.lat], ac.heading)) continue;
      const coords: Array<[number, number]> = [];
      if (route.origin) {
        coords.push(...this.interpolateGeodesic(route.origin, [ac.lon, ac.lat], 18));
      } else {
        coords.push([ac.lon, ac.lat]);
      }
      if (route.dest) {
        coords.push(...this.interpolateGeodesic([ac.lon, ac.lat], route.dest, 18).slice(1));
      }
      if (coords.length >= 2) {
        features.push({
          type: "Feature",
          properties: {
            callsign: ac.callsign,
            originCode: route.originCode ?? "",
            originName: route.originName ?? "",
            destCode: route.destCode ?? "",
            destName: route.destName ?? "",
            airline: route.airline ?? "",
            name:
              route.originCode && route.destCode
                ? `${ac.callsign} (${route.originCode} → ${route.destCode})`
                : `${ac.callsign} Airway`,
          },
          geometry: { type: "LineString", coordinates: coords },
        });
      }
    }
    src.setData({ type: "FeatureCollection", features });
  }

  private async hydrateLiveFlightRoutes(aircraft: Array<{ callsign: string; lon: number; lat: number; heading?: number }>) {
    if (this.destroyed || !this.visibleLayers["live-flights"]) return;
    // Render already-cached verified routes immediately with updated live aircraft midpoints
    this.renderAllCachedFlightRoutes(aircraft);
    const missing = aircraft.filter((a) => !this.flightRouteCache.has(a.callsign)).slice(0, 16);
    if (missing.length === 0) return;
    for (let i = 0; i < missing.length; i += 4) {
      if (this.destroyed || !this.visibleLayers["live-flights"]) return;
      const batch = missing.slice(i, i + 4);
      await Promise.allSettled(
        batch.map(async (ac) => {
          try {
            const r = await fetch(`/api/flight-route?callsign=${encodeURIComponent(ac.callsign)}`);
            if (!r.ok) {
              this.flightRouteCache.set(ac.callsign, null);
              return;
            }
            const rt = (await r.json()) as {
              available?: boolean;
              airline?: string | null;
              origin?: { lat?: number | null; lon?: number | null; iata?: string | null; icao?: string | null; name?: string | null } | null;
              destination?: { lat?: number | null; lon?: number | null; iata?: string | null; icao?: string | null; name?: string | null } | null;
            };
            const parsed =
              rt?.available
                ? {
                    origin:
                      typeof rt.origin?.lon === "number" && typeof rt.origin?.lat === "number"
                        ? ([rt.origin.lon, rt.origin.lat] as [number, number])
                        : undefined,
                    dest:
                      typeof rt.destination?.lon === "number" && typeof rt.destination?.lat === "number"
                        ? ([rt.destination.lon, rt.destination.lat] as [number, number])
                        : undefined,
                    originCode: String(rt.origin?.iata ?? rt.origin?.icao ?? "").trim() || undefined,
                    originName: String(rt.origin?.name ?? "").trim() || undefined,
                    destCode: String(rt.destination?.iata ?? rt.destination?.icao ?? "").trim() || undefined,
                    destName: String(rt.destination?.name ?? "").trim() || undefined,
                    airline: String(rt.airline ?? "").trim() || undefined,
                  }
                : null;
            this.flightRouteCache.set(ac.callsign, parsed);
          } catch {
            // Leave uncached on transient network failure
          }
        }),
      );
      if (!this.destroyed && this.visibleLayers["live-flights"]) {
        this.renderAllCachedFlightRoutes(aircraft);
      }
    }
  }

  private interpolateGeodesic(a: [number, number], b: [number, number], steps = 20): Array<[number, number]> {
    const toRad = Math.PI / 180;
    const toDeg = 180 / Math.PI;
    const lat1 = a[1] * toRad;
    const lon1 = a[0] * toRad;
    const lat2 = b[1] * toRad;
    const lon2 = b[0] * toRad;
    const x1 = Math.cos(lat1) * Math.cos(lon1);
    const y1 = Math.cos(lat1) * Math.sin(lon1);
    const z1 = Math.sin(lat1);
    const x2 = Math.cos(lat2) * Math.cos(lon2);
    const y2 = Math.cos(lat2) * Math.sin(lon2);
    const z2 = Math.sin(lat2);
    const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
    const omega = Math.acos(dot);
    if (!Number.isFinite(omega) || omega < 1e-4) return [a, b];
    const sinO = Math.sin(omega);
    const out: Array<[number, number]> = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const k1 = Math.sin((1 - t) * omega) / sinO;
      const k2 = Math.sin(t * omega) / sinO;
      const x = k1 * x1 + k2 * x2;
      const y = k1 * y1 + k2 * y2;
      const z = k1 * z1 + k2 * z2;
      out.push([Math.atan2(y, x) * toDeg, Math.atan2(z, Math.hypot(x, y)) * toDeg]);
    }
    return out;
  }

  private applyFlightArcGeometry(
    callsign: string,
    lon: number,
    lat: number,
    route: {
      origin?: [number, number];
      dest?: [number, number];
      originCode?: string;
      originName?: string;
      destCode?: string;
      destName?: string;
      airline?: string;
    } | null,
  ) {
    const s = this.map.getSource("live-flight-selected-path") as maplibregl.GeoJSONSource | undefined;
    if (!s) return;
    if (!route || (!route.origin && !route.dest)) {
      s.setData(EMPTY_FC);
      return;
    }
    const coords: Array<[number, number]> = [];
    if (route.origin) {
      coords.push(...this.interpolateGeodesic(route.origin, [lon, lat], 20));
    } else {
      coords.push([lon, lat]);
    }
    if (route.dest) {
      const seg = this.interpolateGeodesic([lon, lat], route.dest, 20);
      coords.push(...seg.slice(1));
    }
    if (coords.length >= 2) {
      s.setData({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {
              callsign,
              originCode: route.originCode ?? "",
              originName: route.originName ?? "",
              destCode: route.destCode ?? "",
              destName: route.destName ?? "",
              airline: route.airline ?? "",
              name:
                route.originCode && route.destCode
                  ? `${callsign} (${route.originCode} → ${route.destCode})`
                  : `${callsign} Airway`,
            },
            geometry: { type: "LineString", coordinates: coords },
          },
        ],
      });
    }
  }

  private renderSelectedFlightArc(callsign: string, lon: number, lat: number, pinned = true) {
    const selSrc = this.map.getSource("live-flight-selected-path") as maplibregl.GeoJSONSource | undefined;
    if (!selSrc) return;
    const clean = callsign.trim().toUpperCase();
    if (!clean || clean === "AIRCRAFT") {
      this.activeFlightArc = null;
      selSrc.setData(EMPTY_FC);
      return;
    }
    this.activeFlightArc = { callsign: clean, lon, lat, pinned };
    if (this.flightRouteCache.has(clean)) {
      this.applyFlightArcGeometry(clean, lon, lat, this.flightRouteCache.get(clean) ?? null);
      return;
    }
    // Never fabricate synthetic heading lines: clear previous arc and plot ONLY source-verified airport route coordinates
    selSrc.setData(EMPTY_FC);
    void fetch(`/api/flight-route?callsign=${encodeURIComponent(clean)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          rt: {
            available?: boolean;
            airline?: string | null;
            origin?: { lat?: number | null; lon?: number | null; iata?: string | null; icao?: string | null; name?: string | null } | null;
            destination?: { lat?: number | null; lon?: number | null; iata?: string | null; icao?: string | null; name?: string | null } | null;
          } | null,
        ) => {
          if (this.destroyed) return;
          const parsed =
            rt?.available
              ? {
                  origin:
                    typeof rt.origin?.lon === "number" && typeof rt.origin?.lat === "number"
                      ? ([rt.origin.lon, rt.origin.lat] as [number, number])
                      : undefined,
                  dest:
                    typeof rt.destination?.lon === "number" && typeof rt.destination?.lat === "number"
                      ? ([rt.destination.lon, rt.destination.lat] as [number, number])
                      : undefined,
                  originCode: String(rt.origin?.iata ?? rt.origin?.icao ?? "").trim() || undefined,
                  originName: String(rt.origin?.name ?? "").trim() || undefined,
                  destCode: String(rt.destination?.iata ?? rt.destination?.icao ?? "").trim() || undefined,
                  destName: String(rt.destination?.name ?? "").trim() || undefined,
                  airline: String(rt.airline ?? "").trim() || undefined,
                }
              : null;
        this.flightRouteCache.set(clean, parsed);
        if (this.activeFlightArc?.callsign === clean) {
          this.applyFlightArcGeometry(clean, this.activeFlightArc.lon, this.activeFlightArc.lat, parsed);
        }
      })
      .catch(() => {});
  }

  private async enableLiveFlights() {
    this.stopFlightsLoop();
    for (const lid of ["live-flights-symbol", "live-flight-routes-line", "live-flight-selected-path-line"]) {
      if (this.map.getLayer(lid)) {
        this.map.setLayoutProperty(lid, "visibility", "visible");
      }
    }
    this.flightsPending = true;
    try {
      await this.fetchAndRenderFlights();
    } finally {
      this.flightsPending = false;
    }
    if (this.destroyed || !this.visibleLayers["live-flights"]) return;
    this.flightsTimer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void this.fetchAndRenderFlights();
    }, 30_000);
  }

  private disableLiveFlights() {
    this.stopFlightsLoop();
    for (const lid of ["live-flights-symbol", "live-flight-routes-line", "live-flight-selected-path-line"]) {
      if (this.map.getLayer(lid)) {
        this.map.setLayoutProperty(lid, "visibility", "none");
      }
    }
  }

  private stopSatellitesLoop() {
    if (this.satellitesTimer !== null) {
      window.clearInterval(this.satellitesTimer);
      this.satellitesTimer = null;
    }
  }

  private async refreshLiveSatellites() {
    if (this.destroyed || !this.visibleLayers["live-satellites"] || !this.compiledSatellites) return;
    const src = this.map.getSource("live-satellites") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    const mod = await import("./satelliteEngine");
    if (this.destroyed || !this.visibleLayers["live-satellites"] || !this.compiledSatellites) return;
    const now = new Date();
    const active = mod.propagateKeralaSatellites(this.compiledSatellites, now, this.satellitesEpochFetchedAt);
    src.setData({
      type: "FeatureCollection",
      features: active.map((sat) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [sat.lon, sat.lat] },
        properties: {
          id: `sat-${sat.noradId}`,
          norad_id: sat.noradId,
          name: sat.name,
          group: sat.group,
          orbit_class: sat.orbitClass,
          sat_icon: resolveSatelliteIcon(sat.group),
          altitude_km: sat.altitudeKm,
          speed_kms: sat.speedKmS,
          heading: sat.headingDeg,
          elevation_deg: sat.elevationDeg,
          inclination_deg: sat.inclinationDeg,
          footprint_km: sat.footprintRadiusKm,
          epoch_fetched_at: sat.epochFetchedAt,
        },
      })),
    });
    this.liveStats = { ...this.liveStats, satellitesCount: active.length };
    this.callbacks.onLiveStats?.(this.liveStats);

    if (this.selectedSatelliteNoradId !== null) {
      const selSat = this.compiledSatellites.find((s) => s.noradId === this.selectedSatelliteNoradId);
      if (selSat) {
        this.renderSatelliteGroundTrack(mod.computeSatelliteGroundTrack(selSat, now));
      }
    }
  }

  private renderSatelliteGroundTrack(track: { past: [number, number][]; future: [number, number][] } | null) {
    const src = this.map.getSource("live-satellite-track") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (!track) {
      src.setData(EMPTY_FC);
      return;
    }
    const features: GeoJSON.Feature[] = [];
    if (track.past.length >= 2) {
      features.push({
        type: "Feature",
        geometry: { type: "LineString", coordinates: track.past },
        properties: { segment: "past" },
      });
    }
    if (track.future.length >= 2) {
      features.push({
        type: "Feature",
        geometry: { type: "LineString", coordinates: track.future },
        properties: { segment: "future" },
      });
    }
    src.setData({ type: "FeatureCollection", features });
  }

  private async enableLiveSatellites() {
    this.stopSatellitesLoop();
    for (const lid of ["live-satellites-symbol", "live-satellite-track-past", "live-satellite-track-future"]) {
      if (this.map.getLayer(lid)) {
        this.map.setLayoutProperty(lid, "visibility", "visible");
      }
    }
    if (!this.compiledSatellites) {
      this.satellitesPending = true;
      try {
        const [mod, res] = await Promise.all([
          import("./satelliteEngine"),
          fetch(withCivicDataRelease("/data/satellites-omm.json")),
        ]);
        if (!res.ok) return;
        const catalog = (await res.json()) as SatellitesOmmCatalog;
        if (this.destroyed) return;
        this.compiledSatellites = mod.compileSatelliteCatalog(catalog);
        this.satellitesEpochFetchedAt = catalog.fetchedAt ?? "";
      } catch {
        return;
      } finally {
        this.satellitesPending = false;
      }
    }
    if (this.destroyed || !this.visibleLayers["live-satellites"]) return;
    await this.refreshLiveSatellites();
    if (this.destroyed || !this.visibleLayers["live-satellites"]) return;
    this.satellitesTimer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void this.refreshLiveSatellites();
    }, 2_000);
  }

  private disableLiveSatellites() {
    this.stopSatellitesLoop();
    this.selectedSatelliteNoradId = null;
    this.renderSatelliteGroundTrack(null);
    for (const lid of ["live-satellites-symbol", "live-satellite-track-past", "live-satellite-track-future"]) {
      if (this.map.getLayer(lid)) {
        this.map.setLayoutProperty(lid, "visibility", "none");
      }
    }
  }

  private refreshLiveTrains() {
    if (this.destroyed || !this.visibleLayers["live-trains"]) return;
    const src = this.map.getSource("live-trains") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    const active = computeActiveKeralaTrains(Date.now());
    this.activeTrainsByNumber.clear();
    for (const tr of active) {
      this.activeTrainsByNumber.set(tr.number, tr);
    }
    src.setData({
      type: "FeatureCollection",
      features: active.map((tr) => {
        // Each 3/4 isometric quadrant sprite has a built-in visual track angle:
        // NE = 56 deg, SE = 124 deg, SW = 236 deg, NW = 304 deg.
        // Apply the exact residual angle so the 3D isometric train stays upright AND locks 100% parallel to the track!
        const h = ((tr.heading % 360) + 360) % 360;
        const baseAngle = h < 90 ? 56 : h < 180 ? 124 : h < 270 ? 236 : 304;
        const spriteRotate = Math.round(h - baseAngle);
        return {
          type: "Feature" as const,
          properties: {
            id: `train-${tr.number}`,
            number: tr.number,
            name: `${tr.number} ${tr.name}`,
            route: `${tr.source} → ${tr.destination}`,
            category: tr.category,
            heading: h,
            sprite_rotate: spriteRotate,
            next_station: tr.nextStationName,
            next_eta: tr.nextEtaIst,
          },
          geometry: {
            type: "Point" as const,
            coordinates: [tr.lon, tr.lat],
          },
        };
      }),
    });
  }

  private enableLiveTrains() {
    this.stopTrainsLoop();
    for (const lid of [
      "kerala-rail-tracks-casing",
      "kerala-rail-tracks-line",
      "kerala-rail-stations-symbol",
      "kerala-rail-stations-label",
      "live-trains-symbol",
      "live-trains-label",
    ]) {
      if (this.map.getLayer(lid)) {
        this.map.setLayoutProperty(lid, "visibility", "visible");
      }
    }
    this.refreshLiveTrains();
    this.trainsTimer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      this.refreshLiveTrains();
    }, 2_000);
  }

  private stopTrainsLoop() {
    if (this.trainsTimer !== null) {
      window.clearInterval(this.trainsTimer);
      this.trainsTimer = null;
    }
  }

  private disableLiveTrains() {
    this.stopTrainsLoop();
    for (const lid of [
      "kerala-rail-tracks-casing",
      "kerala-rail-tracks-line",
      "kerala-rail-stations-symbol",
      "kerala-rail-stations-label",
      "live-trains-symbol",
      "live-trains-label",
    ]) {
      if (this.map.getLayer(lid)) {
        this.map.setLayoutProperty(lid, "visibility", "none");
      }
    }
  }

  private maritimeActivityGeoJson: GeoJSON.FeatureCollection | null = null;
  private maritimeActivityPending = false;

  private async enableMaritimeActivity() {
    if (this.maritimeActivityGeoJson) {
      const src = this.map.getSource("maritime-activity") as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(this.maritimeActivityGeoJson);
      return;
    }
    if (this.maritimeActivityPending) return;
    this.maritimeActivityPending = true;
    try {
      const resp = await fetch("/api/maritime-activity?days=14&v=2");
      if (!resp.ok || this.destroyed) return;
      const data = (await resp.json()) as {
        available?: boolean;
        events?: Array<{
          id: string;
          eventType: "port_visit" | "ais_gap" | "loitering" | "encounter" | "fishing" | "sar_dark";
          lat: number;
          lon: number;
          start: string | null;
          end: string | null;
          durationHours: number | null;
          vesselName: string;
          flag: string | null;
          vesselType: string | null;
          ssvid: string | null;
          distanceFromShoreKm: number | null;
          detections: number | null;
          source: "gfw-events-v3" | "gfw-sar-v3";
        }>;
      };
      if (this.destroyed || !data.available || !Array.isArray(data.events) || data.events.length === 0) return;
      const fc: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: data.events.map((ev) => {
          // Orient underway offshore vessels along realistic Arabian Sea / Malabar coast tracks
          // while keeping docked port_visit ships & SAR radar diamonds upright (0 deg).
          let heading = 0;
          if (ev.eventType === "fishing" || ev.eventType === "loitering" || ev.eventType === "encounter") {
            const hash = Math.abs(Math.round(ev.lat * 1000 + ev.lon * 1000));
            const coastCourses = [335, 315, 155, 140, 290, 200];
            heading = coastCourses[hash % coastCourses.length] ?? 335;
          }
          return {
            type: "Feature" as const,
            properties: {
              id: ev.id,
              event_type: ev.eventType,
              heading,
              name: ev.vesselName,
              flag: ev.flag ?? "",
              vessel_type: ev.vesselType ?? "",
              ssvid: ev.ssvid ?? "",
              start: ev.start ?? "",
              end: ev.end ?? "",
              duration_hours: ev.durationHours ?? -1,
              distance_km: ev.distanceFromShoreKm ?? -1,
              detections: ev.detections ?? -1,
              source: ev.source,
            },
            geometry: {
              type: "Point" as const,
              coordinates: [ev.lon, ev.lat],
            },
          };
        }),
      };
      this.maritimeActivityGeoJson = fc;
      const src = this.map.getSource("maritime-activity") as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(fc);
    } catch {
      // Optional GFW maritime feed degrades silently when offline/unconfigured
    } finally {
      this.maritimeActivityPending = false;
    }
  }

  private async enableRainRadar() {
    // Live 14-District Kerala Weather & Multi-Model Consensus (ECMWF + GFS + ICON + Airport METAR).
    // Strictly renders stationary factual district pills (zero flying wind/rain canvas streaks).
    this.rainRadarPending = true;
    try {
      const wxResp = await fetch("/api/kerala-weather");
      const wxData = (await wxResp.json()) as {
        available?: boolean;
        districts?: Array<{
          id: string;
          name: string;
          lat: number;
          lon: number;
          tempC: number | null;
          cloudPct: number | null;
          rainMm: number;
          next6hRainMm?: number;
          todayRainMm?: number;
          rainProbPct?: number;
          todayRainProbPct?: number;
          peakRainHourIst?: string | null;
          metarStation?: string;
          metarRaw?: string;
          isRaining?: boolean;
          windKmh: number | null;
          windDirDeg?: number;
        }>;
      };
      if (
        !this.destroyed &&
        this.styleReady &&
        this.visibleLayers["rain-radar"] &&
        wxData.available &&
        Array.isArray(wxData.districts) &&
        wxData.districts.length > 0
      ) {
        this.weatherLoaded = true;
        const snapshots: LiveWeatherSnapshot[] = wxData.districts.map((d) => ({
          kind: "weather",
          id: `wx-${d.id}`,
          name: d.name,
          district: d.name,
          tempC: d.tempC,
          cloudPct: d.cloudPct,
          rainMm: Number(d.rainMm ?? 0),
          next6hRainMm: Number(d.next6hRainMm ?? 0),
          todayRainMm: Number(d.todayRainMm ?? 0),
          rainProbPct: Number(d.rainProbPct ?? 0),
          todayRainProbPct: Number(d.todayRainProbPct ?? d.rainProbPct ?? 0),
          peakRainHourIst: d.peakRainHourIst ?? null,
          metarStation: d.metarStation ?? "",
          metarRaw: d.metarRaw ?? "",
          isRaining: Boolean(d.isRaining && Number(d.rainMm ?? 0) >= 0.5),
          windKmh: d.windKmh,
          windDirDeg: typeof d.windDirDeg === "number" ? d.windDirDeg : 250,
          sourceUrl: "https://mausam.imd.gov.in/thiruvananthapuram/",
          lon: d.lon,
          lat: d.lat,
        }));
        const activeRain = snapshots.filter((s) => s.isRaining);
        const rainTodayCount = snapshots.filter(
          (s) => s.isRaining || (s.rainProbPct >= 75 && (s.next6hRainMm ?? 0) >= 2.5),
        ).length;
        const wettest =
          [...snapshots].sort((a, b) => {
            const scoreA = (a.rainMm ?? 0) * 20 + (a.next6hRainMm ?? 0) * 10 + (a.todayRainMm ?? 0) * 3 + a.rainProbPct * 0.05;
            const scoreB = (b.rainMm ?? 0) * 20 + (b.next6hRainMm ?? 0) * 10 + (b.todayRainMm ?? 0) * 3 + b.rainProbPct * 0.05;
            return scoreB - scoreA;
          })[0] ?? null;
        this.liveStats.activeRainDistricts = activeRain;
        this.liveStats.wettestDistrict = wettest;
        this.liveStats.rainTodayDistrictCount = rainTodayCount;
        this.liveStats.totalWeatherDistricts = snapshots.length;
        this.emitLiveStats();
        registerWeatherPillSprites(this.map, wxData.districts, this.effectiveIconTheme());
        const wxFc: GeoJSON.FeatureCollection = {
          type: "FeatureCollection",
          features: wxData.districts.map((d) => ({
            type: "Feature",
            properties: {
              id: d.id,
              name: d.name,
              temp_c: d.tempC,
              cloud_pct: d.cloudPct,
              rain_mm: d.rainMm,
              next_6h_rain_mm: d.next6hRainMm ?? 0,
              today_rain_mm: d.todayRainMm ?? 0,
              rain_prob_pct: d.rainProbPct ?? 0,
              today_rain_prob_pct: d.todayRainProbPct ?? 0,
              peak_rain_hour_ist: d.peakRainHourIst ?? "",
              metar_station: d.metarStation ?? "",
              metar_raw: d.metarRaw ?? "",
              is_raining: Boolean(d.isRaining && Number(d.rainMm ?? 0) >= 0.5),
              wind_kmh: d.windKmh,
              wind_dir_deg: d.windDirDeg ?? 250,
              icon_en: `wx-pill-en-${d.id}`,
              icon_ml: `wx-pill-ml-${d.id}`,
            },
            geometry: { type: "Point", coordinates: [d.lon, d.lat] },
          })),
        };
        const existingWx = this.map.getSource("kerala-weather") as maplibregl.GeoJSONSource | undefined;
        if (existingWx) {
          existingWx.setData(wxFc);
        } else {
          this.map.addSource("kerala-weather", { type: "geojson", data: wxFc });
        }
        if (!this.map.getLayer("kerala-weather-pills")) {
          this.map.addLayer({
            id: "kerala-weather-pills",
            type: "symbol",
            source: "kerala-weather",
            minzoom: 6.2,
            maxzoom: 11.2,
            layout: {
              visibility: "visible",
              "icon-image": this.lang === "ml" ? ["get", "icon_ml"] : ["get", "icon_en"],
              "icon-size": ["interpolate", ["linear"], ["zoom"], 6.5, 0.72, 9.5, 0.96],
              "icon-offset": [0, -24],
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            },
          });
        } else {
          this.map.setLayoutProperty("kerala-weather-pills", "visibility", "visible");
        }
      }
    } catch {
      // Non-fatal if live weather endpoint temporarily unreachable
    } finally {
      this.rainRadarPending = false;
    }
  }

  private disableRainRadar() {
    if (this.map.getLayer("kerala-weather-pills")) {
      this.map.setLayoutProperty("kerala-weather-pills", "visibility", "none");
    }
  }

  private stopPulse() {
    if (this.pulseRaf !== null) {
      cancelAnimationFrame(this.pulseRaf);
      this.pulseRaf = null;
    }
  }

  private stopPoiHoverPulse() {
    if (this.poiHoverPulseRaf !== null) {
      cancelAnimationFrame(this.poiHoverPulseRaf);
      this.poiHoverPulseRaf = null;
    }
  }

  private ensurePoiHoverLayers() {
    if (!this.map.getSource("poi-hover-halo")) {
      this.map.addSource("poi-hover-halo", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!this.map.getLayer("poi-hover-dot")) {
      this.map.addLayer({
        id: "poi-hover-dot",
        type: "circle",
        source: "poi-hover-halo",
        filter: ["==", ["get", "mode"], "dot"],
        paint: {
          "circle-radius": 8.5,
          "circle-color": ["coalesce", ["get", "color"], "#0e7c7b"],
          "circle-opacity": 0.95,
          "circle-stroke-width": 2.4,
          "circle-stroke-color": "#ffffff",
        },
      });
    }
    if (!this.map.getLayer("poi-hover-pop")) {
      this.map.addLayer({
        id: "poi-hover-pop",
        type: "symbol",
        source: "poi-hover-halo",
        filter: ["==", ["get", "mode"], "icon"],
        layout: {
          "icon-image": ["get", "icon"],
          "icon-size": 1.0,
          "icon-rotate": ["coalesce", ["get", "rotate"], 0],
          "icon-rotation-alignment": ["coalesce", ["get", "align"], "viewport"],
          "icon-anchor": ["coalesce", ["get", "anchor"], "center"],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });
    }
  }

  private resolveHoveredPoiVisual(
    hit: maplibregl.MapGeoJSONFeature,
  ): { icon: string; baseSize: number; rotate?: number; align?: "map" | "viewport"; anchor?: "center" | "bottom" } | null {
    const p = (hit.properties ?? {}) as Record<string, unknown>;
    const icon = resolvePoiHoverIconId(hit.layer.id, p);
    if (!icon) return null;
    const z = this.map.getZoom();
    const lerp = (z0: number, v0: number, z1: number, v1: number) => {
      const t = Math.max(0, Math.min(1, (z - z0) / (z1 - z0)));
      return v0 + (v1 - v0) * t;
    };
    switch (hit.layer.id) {
      case "kerala-rail-stations-symbol":
        return { icon, baseSize: z < 9 ? lerp(6.2, 0.28, 9, 0.44) : lerp(9, 0.44, 12, 0.64), anchor: "bottom" };
      case "live-trains-symbol":
        return {
          icon,
          baseSize: z < 9 ? lerp(6.5, 0.36, 9, 0.58) : lerp(9, 0.58, 12, 0.92),
          rotate: Number(p.sprite_rotate ?? 0),
          align: "map",
        };
      case "live-flights-symbol":
        return { icon, baseSize: lerp(6, 0.58, 11, 0.88), rotate: Number(p.heading ?? 0), align: "map" };
      case "airports-symbol":
        return { icon, baseSize: lerp(6, 0.56, 11, 0.9) };
      case "maritime-symbol":
        return { icon, baseSize: lerp(6, 0.46, 11, 0.82) };
      case "maritime-activity-dot":
        return {
          icon,
          baseSize: z < 8 ? lerp(5, 0.62, 8, 0.84) : lerp(8, 0.84, 11, 1.05),
          rotate: Number(p.heading ?? 0),
          align: "map",
        };
      case "seamarks-lighthouses":
        return { icon, baseSize: lerp(6, 0.56, 11, 0.88) };
      case "ksrtc-symbol":
        return { icon, baseSize: z < 9 ? lerp(6, 0.34, 9, 0.5) : lerp(9, 0.5, 12, 0.74) };
      case "universities-symbol":
        return { icon, baseSize: lerp(6, 0.42, 11, 0.84) };
      case "dams-symbol":
        return {
          icon,
          baseSize: icon === "icon-mullaperiyar-anim" ? lerp(6, 0.68, 11, 0.96) : lerp(6, 0.5, 11, 0.84),
        };
      case "landslides-symbol":
      case "landslides-dots":
        return { icon, baseSize: lerp(6, 0.46, 11, 0.82) };
      case "ai-cameras-symbol":
      case "ai-cameras-dots":
        return { icon, baseSize: z < 10 ? lerp(6, 0.36, 10, 0.6) : lerp(10, 0.6, 14, 0.86) };
      case "ecology-symbol":
        return { icon, baseSize: lerp(6, 0.46, 11, 0.8) };
      case "forests-symbol":
        return { icon, baseSize: lerp(6, 0.5, 11, 0.86) };
      case "forest-fires-symbol":
        return { icon, baseSize: z < 10 ? lerp(6, 0.48, 10, 0.72) : lerp(10, 0.72, 13, 0.88) };
      case "live-satellites-symbol":
        return { icon, baseSize: z < 9 ? lerp(5, 0.56, 9, 0.8) : lerp(9, 0.8, 12, 0.96) };
      case "festivals-symbol":
        return { icon, baseSize: lerp(6, 0.5, 11, 0.84) };
      case "public-industry-symbol":
        return { icon, baseSize: lerp(6, 0.48, 11, 0.84) };
      case "kiifb-projects-symbol":
      case "kiifb-projects-dots":
        return { icon, baseSize: z < 10 ? lerp(6, 0.34, 10, 0.56) : lerp(10, 0.56, 14, 0.82) };
      default:
        return null;
    }
  }

  private setPoiHoverPoint(
    lon: number | null,
    lat: number | null,
    color = "#0e7c7b",
    visual: { icon: string; baseSize: number; rotate?: number; align?: "map" | "viewport"; anchor?: "center" | "bottom" } | null = null,
  ) {
    if (!this.styleReady || this.destroyed) return;
    this.ensurePoiHoverLayers();
    const src = this.map.getSource("poi-hover-halo") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    this.stopPoiHoverPulse();
    if (lon === null || lat === null) {
      src.setData({ type: "FeatureCollection", features: [] });
      return;
    }
    const hasIcon = Boolean(visual && this.map.hasImage(visual.icon));
    src.setData({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: hasIcon && visual
            ? {
                mode: "icon",
                icon: visual.icon,
                rotate: visual.rotate ?? 0,
                align: visual.align ?? "viewport",
                anchor: visual.anchor ?? "center",
              }
            : { mode: "dot", color },
          geometry: { type: "Point", coordinates: [lon, lat] },
        },
      ],
    });
    if (!hasIcon || !visual || !this.map.getLayer("poi-hover-pop")) return;
    const startScale = visual.baseSize;
    const targetScale = visual.baseSize * 1.38;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.map.setLayoutProperty("poi-hover-pop", "icon-size", targetScale);
      return;
    }
    const t0 = performance.now();
    const dur = 130;
    const tick = (now: number) => {
      if (this.destroyed || !this.hoveredPoiKey) {
        this.poiHoverPulseRaf = null;
        return;
      }
      const p = Math.min(1, (now - t0) / dur);
      // Smooth ease-out pop (no endless throbbing)
      const eased = 1 - (1 - p) * (1 - p);
      if (this.map.getLayer("poi-hover-pop")) {
        this.map.setLayoutProperty("poi-hover-pop", "icon-size", startScale + (targetScale - startScale) * eased);
      }
      if (p < 1) {
        this.poiHoverPulseRaf = requestAnimationFrame(tick);
      } else {
        this.poiHoverPulseRaf = null;
      }
    };
    this.poiHoverPulseRaf = requestAnimationFrame(tick);
  }

  private startPulse() {
    this.stopPulse();
    this.stopPoiHoverPulse();
    if (!this.focusPoint || this.destroyed) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const start = performance.now();
    const tick = (now: number) => {
      if (this.destroyed || !this.focusPoint) {
        this.pulseRaf = null;
        return;
      }
      if (this.map.getLayer("focus-pin-pulse")) {
        const { radius, opacity } = computeFocusPulseFrame(now - start);
        this.map.setPaintProperty("focus-pin-pulse", "circle-radius", radius);
        this.map.setPaintProperty("focus-pin-pulse", "circle-stroke-opacity", opacity);
        this.map.setPaintProperty("focus-pin-pulse", "circle-opacity", opacity * 0.28);
      }
      this.pulseRaf = requestAnimationFrame(tick);
    };
    this.pulseRaf = requestAnimationFrame(tick);
  }

  private renderFocusMarkerLayer() {
    const isDark = this.theme === "tactical" || this.basemap === "satellite";
    const beaconColor = isDark ? "#ef8362" : "#b84a27";
    const fc: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: this.focusPoint
        ? [
            {
              type: "Feature",
              properties: { label: this.focusPoint.label },
              geometry: { type: "Point", coordinates: [this.focusPoint.lon, this.focusPoint.lat] },
            },
          ]
        : [],
    };
    const existing = this.map.getSource("focus-pin") as maplibregl.GeoJSONSource | undefined;
    if (existing) {
      existing.setData(fc);
      if (this.focusPoint) this.startPulse();
      else this.stopPulse();
      return;
    }
    this.map.addSource("focus-pin", { type: "geojson", data: fc });
    this.map.addLayer({
      id: "focus-pin-pulse",
      type: "circle",
      source: "focus-pin",
      paint: {
        "circle-radius": 18,
        "circle-color": beaconColor,
        "circle-opacity": 0.14,
        "circle-stroke-width": 2,
        "circle-stroke-color": beaconColor,
        "circle-stroke-opacity": 0.55,
      },
    });
    this.map.addLayer({
      id: "focus-pin-icon",
      type: "symbol",
      source: "focus-pin",
      layout: {
        "icon-image": "icon-focus-pin",
        "icon-size": 0.96,
        "icon-anchor": "bottom",
        "icon-allow-overlap": true,
      },
    });
    if (this.focusPoint) this.startPulse();
  }

  private bindInteractions() {
    const interactiveIds = [
      "kerala-weather-pills",
      "live-satellites-symbol",
      "live-flights-symbol",
      "live-trains-symbol",
      "kerala-rail-stations-symbol",
      "maritime-activity-dot",
      "airports-symbol",
      "maritime-symbol",
      "seamarks-lighthouses",
      "ksrtc-symbol",
      "public-industry-symbol",
      "festivals-symbol",
      "ecology-symbol",
      "forests-symbol",
      "forest-fires-symbol",
      "universities-symbol",
      "ai-cameras-symbol",
      "ai-cameras-dots",
      "dams-symbol",
      "landslides-symbol",
      "landslides-dots",
      "kiifb-projects-symbol",
      "kiifb-projects-dots",
      "nhai-highways-line",
      "kiifb-corridors-line",
      "pwd-roads-line",
      "live-flight-selected-path-line",
      "live-flight-routes-line",
      "kerala-rail-tracks-line",
      "seamarks-lane",
      "kerala-eez-outline",
      "boundary_2",
      "boundary_3",
      "lsgi-fill",
      "nilaavu-fill",
      "taluks-fill",
    ];

    this.map.on("click", (ev) => {
      if (this.seaLinePopup) {
        this.seaLinePopup.remove();
        this.seaLinePopup = null;
      }
      const present = interactiveIds.filter((id) => Boolean(this.map.getLayer(id)));
      const pad = 9;
      const hits = this.map
        .queryRenderedFeatures(
          [
            [ev.point.x - pad, ev.point.y - pad],
            [ev.point.x + pad, ev.point.y + pad],
          ],
          { layers: present },
        )
        .filter((f) => {
          if (f.layer.id === "boundary_2" || f.layer.id === "boundary_3") {
            return Number(f.properties?.maritime ?? 0) === 1 || f.properties?.maritime === true;
          }
          return true;
        })
        .sort((a, b) => interactiveIds.indexOf(a.layer.id) - interactiveIds.indexOf(b.layer.id));
      const top = hits[0];
      const lon = ev.lngLat.lng;
      const lat = ev.lngLat.lat;

      if (
        !top ||
        ((top.layer.id === "lsgi-fill" || top.layer.id === "nilaavu-fill" || top.layer.id === "taluks-fill") &&
          this.map.getZoom() >= 14.5)
      ) {
        if (this.callbacks.onBlankClick && this.map.getZoom() >= 13.5) {
          this.setFocusMarker(lon, lat, "Selected Street");
          this.callbacks.onBlankClick(lon, lat);
          return;
        }
        if (!top) return;
      }

      const p = (top.properties ?? {}) as Record<string, unknown>;

      if (top.layer.id === "kerala-weather-pills") {
        this.callbacks.onSelect({
          kind: "weather",
          id: `wx-${String(p.id ?? "kl")}`,
          name: String(p.name ?? "Kerala"),
          district: String(p.name ?? "Kerala"),
          tempC: p.temp_c !== undefined && p.temp_c !== null ? Number(p.temp_c) : null,
          cloudPct: p.cloud_pct !== undefined && p.cloud_pct !== null ? Number(p.cloud_pct) : null,
          rainMm: Number(p.rain_mm ?? 0),
          next6hRainMm: Number(p.next_6h_rain_mm ?? 0),
          todayRainMm: Number(p.today_rain_mm ?? 0),
          rainProbPct: Number(p.rain_prob_pct ?? 0),
          todayRainProbPct: Number(p.today_rain_prob_pct ?? 0),
          peakRainHourIst: p.peak_rain_hour_ist ? String(p.peak_rain_hour_ist) : null,
          metarStation: p.metar_station ? String(p.metar_station) : "",
          metarRaw: p.metar_raw ? String(p.metar_raw) : "",
          isRaining: Boolean(p.is_raining),
          windKmh: p.wind_kmh !== undefined && p.wind_kmh !== null ? Number(p.wind_kmh) : null,
          windDirDeg: Number(p.wind_dir_deg ?? 250),
          sourceUrl: "https://mausam.imd.gov.in/thiruvananthapuram/",
          lon,
          lat,
        });
      } else if (top.layer.id === "live-trains-symbol") {
        const num = String(p.number ?? "");
        const tr = this.activeTrainsByNumber.get(num);
        if (tr) {
          this.callbacks.onSelect({
            kind: "train",
            id: `train-${tr.number}`,
            number: tr.number,
            name: tr.name,
            nameMl: tr.nameMl,
            category: tr.category,
            source: tr.source,
            destination: tr.destination,
            prevStation: tr.prevStation,
            prevStationName: tr.prevStationName,
            nextStation: tr.nextStation,
            nextStationName: tr.nextStationName,
            nextEtaIst: tr.nextEtaIst,
            segmentPct: tr.segmentPct,
            heading: tr.heading,
            stops: tr.stops,
            district: "Southern Railway · Kerala",
            lon: tr.lon,
            lat: tr.lat,
          });
        }
      } else if (top.layer.id === "kerala-rail-stations-symbol") {
        const stCode = String(p.code ?? "");
        const stName = String(p.name ?? stCode);
        const stNameMl = String(p.name_ml ?? stName);
        this.callbacks.onSelect({
          kind: "rail-station",
          id: `rail-station-${stCode.toLowerCase()}`,
          code: stCode,
          name: stName,
          nameMl: stNameMl,
          district: String(p.district ?? "Kerala"),
          lon,
          lat,
        });
      } else if (
        top.layer.id === "seamarks-lane" ||
        top.layer.id === "kerala-eez-outline" ||
        top.layer.id === "live-flight-routes-line" ||
        top.layer.id === "live-flight-selected-path-line" ||
        top.layer.id === "kerala-rail-tracks-line" ||
        top.layer.id === "boundary_2" ||
        top.layer.id === "boundary_3"
      ) {
        this.openSeaLinePopup(top.layer.id, lon, lat, (top.properties ?? {}) as Record<string, unknown>);
        return;
      } else if (top.layer.id === "maritime-activity-dot") {
        const dur = Number(p.duration_hours);
        const dist = Number(p.distance_km);
        const det = Number(p.detections);
        this.callbacks.onSelect({
          kind: "maritime-activity",
          id: String(p.id ?? "gfw-ev"),
          name: String(p.name ?? "Unidentified Vessel"),
          district: "Kerala EEZ · Arabian Sea",
          eventType: (String(p.event_type ?? "fishing") as
            | "port_visit"
            | "ais_gap"
            | "loitering"
            | "encounter"
            | "fishing"
            | "sar_dark"),
          vesselName: String(p.name ?? "Unidentified Vessel"),
          flag: p.flag ? String(p.flag) : null,
          vesselType: p.vessel_type ? String(p.vessel_type) : null,
          ssvid: p.ssvid ? String(p.ssvid) : null,
          start: p.start ? String(p.start) : null,
          end: p.end ? String(p.end) : null,
          durationHours: Number.isFinite(dur) && dur >= 0 ? dur : null,
          distanceFromShoreKm: Number.isFinite(dist) && dist >= 0 ? dist : null,
          detections: Number.isFinite(det) && det > 0 ? det : null,
          source: p.source === "gfw-sar-v3" ? "gfw-sar-v3" : "gfw-events-v3",
          lon,
          lat,
        });
      } else if (top.layer.id === "live-satellites-symbol") {
        const noradId = Number(p.norad_id ?? 0);
        this.selectedSatelliteNoradId = Number.isFinite(noradId) && noradId > 0 ? noradId : null;
        if (this.selectedSatelliteNoradId !== null && this.compiledSatellites) {
          const selSat = this.compiledSatellites.find((s) => s.noradId === this.selectedSatelliteNoradId);
          if (selSat) {
            void import("./satelliteEngine").then((mod) => {
              if (!this.destroyed && this.selectedSatelliteNoradId === selSat.noradId) {
                this.renderSatelliteGroundTrack(mod.computeSatelliteGroundTrack(selSat, new Date()));
              }
            });
          }
        }
        this.callbacks.onSelect({
          kind: "satellite",
          id: `sat-${noradId}`,
          noradId,
          name: String(p.name ?? "SATELLITE"),
          group: (String(p.group ?? "starlink") as "station" | "isro" | "starlink" | "oneweb" | "weather" | "earth"),
          orbitClass: (String(p.orbit_class ?? "LEO") as "LEO" | "MEO" | "GEO" | "HEO"),
          altitudeKm: Number(p.altitude_km ?? 550),
          speedKmS: Number(p.speed_kms ?? 7.5),
          headingDeg: Number(p.heading ?? 0),
          elevationDeg: Number(p.elevation_deg ?? 0),
          inclinationDeg: Number(p.inclination_deg ?? 53),
          footprintRadiusKm: Number(p.footprint_km ?? 2000),
          epochFetchedAt: String(p.epoch_fetched_at ?? ""),
          district: "Kerala Orbit",
          sourceUrl: `https://www.n2yo.com/satellite/?s=${encodeURIComponent(String(noradId))}`,
          lon,
          lat,
        });
      } else if (top.layer.id === "live-flights-symbol") {
        const acCallsign = String(p.callsign ?? "AIRCRAFT");
        this.renderSelectedFlightArc(acCallsign, lon, lat);
        this.callbacks.onSelect({
          kind: "aircraft",
          id: String(p.id ?? p.hex ?? "ac"),
          hex: String(p.hex ?? ""),
          callsign: acCallsign,
          registration: String(p.registration ?? ""),
          aircraftType: String(p.aircraft_type ?? ""),
          originCountry: String(p.origin_country ?? ""),
          altitudeFt: p.altitude_ft !== undefined && p.altitude_ft !== null ? Number(p.altitude_ft) : null,
          speedKts: p.speed_kts !== undefined && p.speed_kts !== null ? Number(p.speed_kts) : null,
          heading: Number(p.heading ?? 0),
          squawk: String(p.squawk ?? ""),
          onGround: Boolean(p.on_ground),
          source: String(p.source ?? "adsb.lol"),
          district: "Kerala Airspace",
          lon,
          lat,
        });
      } else if (top.layer.id === "airports-symbol") {
        this.callbacks.onSelect({
          kind: "airport",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Kerala Airport"),
          nameMl: String(p.name_ml ?? ""),
          iata: String(p.iata ?? ""),
          icao: String(p.icao ?? ""),
          category: String(p.category ?? "Airport"),
          district: String(p.district ?? ""),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? "https://www.aai.aero/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "maritime-symbol" || top.layer.id === "seamarks-lighthouses") {
        const isLighthouse = top.layer.id === "seamarks-lighthouses" || p.kind_sub === "lighthouse";
        this.callbacks.onSelect({
          kind: "maritime",
          id: String(p.id ?? ""),
          name: String(p.name ?? (isLighthouse ? "DGLL Lighthouse" : "Kerala Maritime Hub")),
          nameMl: String(p.name_ml ?? ""),
          subKind: isLighthouse
            ? "lighthouse"
            : ((p.kind_sub as "port" | "harbour" | "water-metro" | "jetty") ?? "jetty"),
          category: String(p.category ?? (isLighthouse ? "DGLL Coastal Lighthouse" : "Maritime")),
          authority: String(
            p.authority ?? (isLighthouse ? "Directorate General of Lighthouses & Lightships (GoI)" : "Kerala Maritime Board"),
          ),
          district: String(p.district ?? ""),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? (isLighthouse ? "https://www.dgll.nic.in/" : "https://keralamaritimeboard.org/")),
          lon,
          lat,
        });
      } else if (top.layer.id === "nhai-highways-line") {
        this.callbacks.onSelect({
          kind: "nhai-highway",
          id: String(p.id ?? ""),
          name: String(p.name ?? "National Highway Corridor"),
          nameMl: String(p.name_ml ?? ""),
          routeCode: String(p.route_code ?? "NH-66"),
          authority: String(p.authority ?? "NHAI (MoRTH)"),
          district: String(p.district ?? "Kerala"),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? "https://nhai.gov.in/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "ksrtc-symbol") {
        this.callbacks.onSelect({
          kind: "ksrtc",
          id: String(p.id ?? ""),
          name: String(p.name ?? "KSRTC Bus Depot"),
          nameMl: String(p.name_ml ?? ""),
          district: String(p.district ?? ""),
          notes: String(p.notes ?? ""),
          stopsTotal: Number(p.stops_total ?? 463),
          routesTotal: Number(p.routes_total ?? 24944),
          sourceUrl: String(p.source_url ?? "https://onlineksrtcswift.com/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "public-industry-symbol") {
        this.callbacks.onSelect({
          kind: "public-industry",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Public Facility"),
          nameMl: String(p.name_ml ?? ""),
          subKind: (p.kind_sub as "waste" | "psu-factory" | "industrial-park" | "solar-farm") ?? "psu-factory",
          category: String(p.category ?? "Public Enterprise"),
          authority: String(p.authority ?? "Government of Kerala"),
          district: String(p.district ?? ""),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? "https://spb.kerala.gov.in/economic-review/ER2024/43.php?pid=43"),
          lon,
          lat,
        });
      } else if (top.layer.id === "festivals-symbol") {
        this.callbacks.onSelect({
          kind: "festival",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Kerala Festival"),
          nameMl: String(p.name_ml ?? ""),
          category: String(p.category ?? "Festival"),
          district: String(p.district ?? ""),
          schedule: String(p.schedule ?? ""),
          status: String(p.status ?? ""),
          hasFireworks: Boolean(p.has_fireworks),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? "https://www.keralatourism.org/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "ecology-symbol") {
        this.callbacks.onSelect({
          kind: "ecology",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Kerala Ecology Hub"),
          nameMl: String(p.name_ml ?? ""),
          category: String(p.category ?? "Miyawaki / Agro-Ecology"),
          district: String(p.district ?? ""),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? "https://keralasoils.gov.in/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "forest-fires-symbol") {
        const confRaw = String(p.confidence ?? "nominal").toLowerCase();
        const confidence: "high" | "nominal" | "low" =
          confRaw === "high" ? "high" : confRaw === "low" ? "low" : "nominal";
        const fireDistrict = String(p.district ?? "Kerala");
        const fireDate = String(p.acq_date ?? "");
        this.callbacks.onSelect({
          kind: "forest-fire",
          id: String(p.id ?? "fire"),
          name: `${fireDistrict} Thermal Hotspot (${fireDate})`,
          sensor: String(p.sensor ?? "NOAA-20 VIIRS 375m"),
          satellite: String(p.satellite ?? "N20"),
          acqDate: fireDate,
          acqTimeUtc: String(p.acq_time_utc ?? ""),
          frpMw: Number(p.frp_mw ?? 0),
          brightnessK: Number(p.brightness_k ?? 0),
          confidence,
          daynight: String(p.daynight ?? "Day"),
          district: fireDistrict,
          sourceUrl: String(p.source_url ?? "https://fire.forest.kerala.gov.in/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "forests-symbol") {
        this.callbacks.onSelect({
          kind: "forest",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Kerala Forest Reserve"),
          nameMl: String(p.name_ml ?? ""),
          subKind:
            (p.kind_sub as "protected-area" | "st-settlement" | "encroachment-audit" | "conflict-corridor") ??
            "protected-area",
          category: String(p.category ?? "Forest Reserve"),
          authority: String(p.authority ?? "Kerala Forest & Wildlife Dept."),
          district: String(p.district ?? ""),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? "https://forest.kerala.gov.in/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "universities-symbol") {
        this.callbacks.onSelect({
          kind: "university",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Kerala University"),
          nameMl: String(p.name_ml ?? ""),
          category: String(p.category ?? "University"),
          district: String(p.district ?? ""),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? "https://highereducation.kerala.gov.in/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "taluks-fill") {
        this.callbacks.onSelect({
          kind: "taluk",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Taluk"),
          district: String(p.district ?? ""),
          lon: Number(p.lon ?? lon),
          lat: Number(p.lat ?? lat),
        });
      } else if (top.layer.id === "ai-cameras-symbol" || top.layer.id === "ai-cameras-dots") {
        this.callbacks.onSelect({
          kind: "ai-camera",
          id: String(p.id ?? ""),
          location: String(p.location ?? "Safe Kerala Camera"),
          district: String(p.district ?? ""),
          camType: String(p.cam_type ?? "AICS"),
          sourceUrl: String(p.source_url ?? "https://mvd.kerala.gov.in/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "dams-symbol") {
        this.callbacks.onSelect({
          kind: "dam",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Kerala Dam"),
          district: String(p.district ?? ""),
          source: String(p.source ?? "KSEB"),
          isMullaperiyar: Boolean(p.is_mullaperiyar),
          storagePct: p.storage_pct !== undefined && p.storage_pct !== null ? Number(p.storage_pct) : null,
          waterLevel: p.water_level !== undefined && p.water_level !== null ? Number(p.water_level) : null,
          frl: p.frl !== undefined && p.frl !== null ? Number(p.frl) : null,
          alert: String(p.alert ?? "Normal"),
          date: String(p.date ?? ""),
          remarks: String(p.remarks ?? ""),
          sourceUrl: String(p.source_url ?? "https://sdma.kerala.gov.in/dam-water-level/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "landslides-symbol" || top.layer.id === "landslides-dots") {
        this.callbacks.onSelect({
          kind: "landslide",
          id: String(p.id ?? ""),
          location: String(p.location ?? "Kerala Landslide Point"),
          district: String(p.district ?? ""),
          year: String(p.year ?? ""),
          material: String(p.material ?? ""),
          sourceUrl: String(p.source_url ?? "https://bhusanket.gsi.gov.in/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "kiifb-projects-symbol" || top.layer.id === "kiifb-projects-dots") {
        const statusRaw = String(p.status_raw ?? "Approved");
        this.callbacks.onSelect({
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
        });
      } else if (top.layer.id === "kiifb-corridors-line") {
        const statusRaw = String(p.status_raw ?? "Road Corridor");
        this.callbacks.onSelect({
          kind: "kiifb-corridor",
          id: String(p.id ?? ""),
          name: String(p.name ?? "KIIFB Road Corridor"),
          district: String(p.district ?? ""),
          lac: String(p.lac ?? ""),
          spv: String(p.spv ?? ""),
          contractor: String(p.contractor ?? ""),
          asCr: p.as_cr !== undefined && p.as_cr !== null ? Number(p.as_cr) : null,
          pkgCr: p.pkg_cr !== undefined && p.pkg_cr !== null ? Number(p.pkg_cr) : null,
          contrCr: p.contr_cr !== undefined && p.contr_cr !== null ? Number(p.contr_cr) : null,
          paidCr: p.paid_cr !== undefined && p.paid_cr !== null ? Number(p.paid_cr) : null,
          achievedPct: p.achieved_pct !== undefined && p.achieved_pct !== null ? Number(p.achieved_pct) : null,
          finishDt: String(p.finish_dt ?? ""),
          isOverdue: Boolean(p.is_overdue),
          blocker: (String(p.blocker ?? "none") as "la" | "utility_shift" | "clearance" | "retender" | "court_stay" | "none"),
          progressNote: String(p.progress_note ?? ""),
          statusRaw,
          statusKey: normalizeProjectStatus(statusRaw),
          sourceUrl: String(p.source_url ?? "https://gis.kiifb.org/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "pwd-roads-line") {
        // Kerala PWD RMMS MVT reports measured_length in meters (e.g. 6850 m -> 6.85 km)
        const rawMeters =
          p.measured_length !== undefined && p.measured_length !== null ? Number(p.measured_length) : Number.NaN;
        const measuredLengthKm =
          Number.isFinite(rawMeters) && rawMeters > 0 ? Math.round((rawMeters / 1000) * 100) / 100 : null;
        this.callbacks.onSelect({
          kind: "pwd-road",
          sectionId: String(p.id ?? ""),
          sectionLabel: String(p.section_label ?? "Kerala PWD Road"),
          roadName: String(p.road_name ?? p.section_label ?? "PWD Network Section"),
          measuredLengthKm,
          dlpId: p.dlp_id ? String(p.dlp_id) : null,
          lon,
          lat,
        });
      } else if (top.layer.id === "lsgi-fill" || top.layer.id === "nilaavu-fill") {
        this.callbacks.onSelect({
          kind: "lsgi",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Local Body"),
          nameMl: String(p.name_ml ?? ""),
          district: String(p.district ?? ""),
          lsgType: String(p.lsg_type ?? "LSGI"),
          wikidata: String(p.wikidata ?? ""),
          lon: Number(p.lon ?? lon),
          lat: Number(p.lat ?? lat),
        });
      }
    });

    let lastPoint: maplibregl.Point | null = null;
    const supportsFineHover =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const applyDistrictHover = (target: HoverBoundaryTarget | null, pt: maplibregl.Point | null) => {
      const nextKey = target ? `${target.mode}:${target.filterKey}:${target.filterValue}` : "";
      if (nextKey !== this.hoveredDistrictName) {
        this.hoveredDistrictName = nextKey;
        const lsgiFilter = (
          target && (target.mode === "district" || target.mode === "lsgi")
            ? ["==", ["get", target.filterKey], target.filterValue]
            : ["==", ["get", "district"], "__none__"]
        ) as maplibregl.FilterSpecification;
        if (this.map.getLayer("district-hover-fill")) {
          this.map.setFilter("district-hover-fill", lsgiFilter);
        }
        if (this.map.getLayer("district-hover-outline")) {
          this.map.setFilter("district-hover-outline", lsgiFilter);
        }
      }
      if (target && pt) {
        this.callbacks.onHoverDistrict?.({
          name: target.label,
          sublabel: target.sublabel || undefined,
          district: target.district || undefined,
          mode: target.mode,
          x: pt.x,
          y: pt.y,
        });
      } else {
        this.callbacks.onHoverDistrict?.(null);
      }
    };

    const POI_HOVER_META: Record<string, { label: string; color: string }> = {
      "dams-symbol": { label: "Dam", color: "#7c3aed" },
      "landslides-symbol": { label: "Landslide Risk", color: "#dc2626" },
      "landslides-dots": { label: "Landslide Risk", color: "#dc2626" },
      "ai-cameras-symbol": { label: "MVD AI Camera", color: "#b91c1c" },
      "ai-cameras-dots": { label: "MVD AI Camera", color: "#b91c1c" },
      "kiifb-projects-symbol": { label: "KIIFB Project", color: "#154c8a" },
      "kiifb-projects-dots": { label: "KIIFB Project", color: "#154c8a" },
      "airports-symbol": { label: "Airport", color: "#0284c7" },
      "maritime-symbol": { label: "Port / Water Metro", color: "#0e7490" },
      "seamarks-lighthouses": { label: "Lighthouse (DGLL)", color: "#0e7490" },
      "seamarks-lane": { label: "Maritime Lane", color: "#0e7490" },
      "kerala-eez-outline": { label: "EEZ Monitoring Zone", color: "#0e7490" },
      "boundary_2": { label: "Maritime Boundary (12 NM)", color: "#0e7490" },
      "boundary_3": { label: "Coastal Maritime Boundary", color: "#0e7490" },
      "live-flight-routes-line": { label: "Airway Route (ADS-B)", color: "#0284c7" },
      "live-flight-selected-path-line": { label: "Airway Route (ADS-B)", color: "#0284c7" },
      "kerala-rail-tracks-line": { label: "Southern Railway Corridor", color: "#b45309" },
      "nhai-highways-line": { label: "National Highway (NHAI)", color: "#d97706" },
      "kiifb-corridors-line": { label: "KIIFB Highway Corridor", color: "#2563eb" },
      "pwd-roads-line": { label: "PWD Road Warranty (DLP)", color: "#ea580c" },
      "ksrtc-symbol": { label: "KSRTC Hub", color: "#c2410c" },
      "universities-symbol": { label: "University / Medical", color: "#1d4ed8" },
      "festivals-symbol": { label: "Civic Body", color: "#b45309" },
      "ecology-symbol": { label: "Ecology Hub", color: "#15803d" },
      "forest-fires-symbol": { label: "NASA FIRMS Fire Hotspot", color: "#ef4444" },
      "public-industry-symbol": { label: "Public Industry", color: "#4338ca" },
      "kerala-weather-pills": { label: "Live Weather", color: "#0284c7" },
      "live-satellites-symbol": { label: "Live Satellite (SGP4)", color: "#38bdf8" },
      "live-flights-symbol": { label: "Live Flight", color: "#0b5d63" },
      "live-trains-symbol": { label: "Kerala Train (IST)", color: "#1d4ed8" },
      "kerala-rail-stations-symbol": { label: "Railway Station", color: "#b45309" },
      "maritime-activity-dot": { label: "Kerala EEZ Vessel (GFW)", color: "#0891b2" },
    };

    const applyPoiHover = (hit: maplibregl.MapGeoJSONFeature | null, pt: maplibregl.Point | null) => {
      if (!hit || !pt) {
        if (this.hoveredPoiKey) {
          this.hoveredPoiKey = "";
          this.setPoiHoverPoint(null, null);
        }
        if (this.activeFlightArc && !this.activeFlightArc.pinned) {
          this.activeFlightArc = null;
          const selFlight = this.map.getSource("live-flight-selected-path") as maplibregl.GeoJSONSource | undefined;
          selFlight?.setData(EMPTY_FC);
        }
        this.callbacks.onHoverPoi?.(null);
        return;
      }
      const meta = POI_HOVER_META[hit.layer.id];
      if (!meta) {
        if (this.hoveredPoiKey) {
          this.hoveredPoiKey = "";
          this.setPoiHoverPoint(null, null);
        }
        if (this.activeFlightArc && !this.activeFlightArc.pinned) {
          this.activeFlightArc = null;
          const selFlight = this.map.getSource("live-flight-selected-path") as maplibregl.GeoJSONSource | undefined;
          selFlight?.setData(EMPTY_FC);
        }
        this.callbacks.onHoverPoi?.(null);
        return;
      }
      const props = (hit.properties ?? {}) as Record<string, unknown>;
      const rawName = String(
        props.name ?? props.road_name ?? props.section_label ?? props.location ?? props.callsign ?? props.route_code ?? props.district ?? meta.label,
      ).trim();
      const dynamicCategory =
        hit.layer.id === "live-trains-symbol"
          ? [
              props.route ? String(props.route) : String(props.category ?? "Southern Railway"),
              props.next_station
                ? `Next: ${String(props.next_station)}${props.next_eta ? ` (${String(props.next_eta)} IST)` : ""}`
                : "",
            ]
              .filter(Boolean)
              .join(" · ")
          : hit.layer.id === "maritime-activity-dot"
            ? String(props.event_type ?? "") === "port_visit"
              ? "Docked / Port Visit"
              : String(props.event_type ?? "") === "sar_dark"
                ? "SAR Dark Vessel"
                : "Arabian Sea Vessel"
            : hit.layer.id === "nhai-highways-line" && props.route_code
              ? `${String(props.route_code)} · NHAI`
              : meta.label;
      const dynamicColor =
        hit.layer.id === "maritime-activity-dot"
          ? String(props.event_type ?? "") === "port_visit"
            ? "#059669"
            : String(props.event_type ?? "") === "sar_dark"
              ? "#dc2626"
              : "#0891b2"
          : meta.color;

      if (hit.geometry.type === "Point") {
        const coords = hit.geometry.coordinates as [number, number];
        const key = `${hit.layer.id}:${coords[0].toFixed(4)},${coords[1].toFixed(4)}`;
        if (key !== this.hoveredPoiKey) {
          this.hoveredPoiKey = key;
          this.setPoiHoverPoint(coords[0], coords[1], dynamicColor, this.resolveHoveredPoiVisual(hit));
          if (hit.layer.id === "live-flights-symbol") {
            if (!this.activeFlightArc?.pinned) {
              this.renderSelectedFlightArc(String(props.callsign ?? ""), coords[0], coords[1], false);
            }
          } else if (this.activeFlightArc && !this.activeFlightArc.pinned) {
            this.activeFlightArc = null;
            const selFlight = this.map.getSource("live-flight-selected-path") as maplibregl.GeoJSONSource | undefined;
            selFlight?.setData(EMPTY_FC);
          }
        }
      } else {
        // LineString / Polygon line hover (NHAI / KIIFB / PWD / Shipping Corridor / EEZ):
        // show tooltip without spawning a point dot on top of the line.
        if (this.hoveredPoiKey) {
          this.hoveredPoiKey = "";
          this.setPoiHoverPoint(null, null);
        }
      }
      this.callbacks.onHoverPoi?.({
        name: rawName || meta.label,
        category: dynamicCategory,
        color: dynamicColor,
        x: pt.x,
        y: pt.y,
      });
    };

    this.map.on("mousemove", (ev) => {
      lastPoint = ev.point;
      if (this.hoverRaf !== null || this.destroyed) return;
      this.hoverRaf = requestAnimationFrame(() => {
        this.hoverRaf = null;
        if (this.destroyed || !lastPoint) return;
        const present = interactiveIds.filter(
          (id) => Boolean(this.map.getLayer(id)) && this.map.getLayoutProperty(id, "visibility") !== "none",
        );
        const hoverPad = 6;
        const hits =
          present.length > 0
            ? this.map
                .queryRenderedFeatures(
                  [
                    [lastPoint.x - hoverPad, lastPoint.y - hoverPad],
                    [lastPoint.x + hoverPad, lastPoint.y + hoverPad],
                  ],
                  { layers: present },
                )
                .filter((f) => {
                  if (f.layer.id === "boundary_2" || f.layer.id === "boundary_3") {
                    return Number(f.properties?.maritime ?? 0) === 1 || f.properties?.maritime === true;
                  }
                  return true;
                })
                .sort((a, b) => interactiveIds.indexOf(a.layer.id) - interactiveIds.indexOf(b.layer.id))
            : [];
        this.map.getCanvas().style.cursor = hits.length > 0 ? "pointer" : "";

        if (supportsFineHover) {
          const poiHit = hits.find((f) => Boolean(POI_HOVER_META[f.layer.id])) ?? null;
          applyPoiHover(poiHit, lastPoint);

          if (poiHit) {
            // Suppress background district/local-body highlight when hovering a POI, ship, lighthouse, or road line
            applyDistrictHover(null, null);
            return;
          }

          const zoom = this.map.getZoom();
          const boundaryHit =
            hits.find(
              (f) =>
                (f.layer.id === "taluks-fill" || f.layer.id === "lsgi-fill" || f.layer.id === "nilaavu-fill") &&
                f.properties,
            ) ?? null;
          let target: HoverBoundaryTarget | null = boundaryHit
            ? resolveHoverBoundaryTarget(zoom, boundaryHit.layer.id, (boundaryHit.properties ?? {}) as Record<string, unknown>)
            : null;
          if (!target && this.map.getLayer("lsgi-fill")) {
            const polyHits = this.map.queryRenderedFeatures(lastPoint, { layers: ["lsgi-fill"] });
            if (polyHits[0]?.properties) {
              target = resolveHoverBoundaryTarget(zoom, "lsgi-fill", polyHits[0].properties as Record<string, unknown>);
            }
          }
          applyDistrictHover(target, lastPoint);
        }
      });
    });

    if (supportsFineHover) {
      this.map.getCanvas().addEventListener("mouseleave", () => {
        if (!this.destroyed) {
          applyPoiHover(null, null);
          applyDistrictHover(null, null);
        }
      });
    }
  }

  public setDistricts(districts: DistrictMeta[]) {
    this.districts = districts;
    if (!this.styleReady) return;
    registerDistrictLabelSprites(this.map, this.districts, this.effectiveIconTheme());
    const distSrc = this.map.getSource("kerala-districts") as maplibregl.GeoJSONSource | undefined;
    if (distSrc) {
      distSrc.setData({
        type: "FeatureCollection",
        features: this.districts.map((d) => ({
          type: "Feature",
          properties: {
            name: d.name,
            name_ml: d.name_ml,
            icon_ml: `dist-lbl-ml-${d.lsgd_id}`,
            icon_en: `dist-lbl-en-${d.lsgd_id}`,
          },
          geometry: { type: "Point", coordinates: [d.lon, d.lat] },
        })),
      });
    }
    if (this.map.getLayer("nilaavu-fill")) {
      this.map.setPaintProperty("nilaavu-fill", "fill-color", this.nilaavuFillExpression());
    }
  }

  public setFocusMarker(lon: number, lat: number, label = "") {
    this.focusPoint = { lon, lat, label };
    if (this.styleReady) {
      this.renderFocusMarkerLayer();
    }
  }

  public clearFocusMarker() {
    this.focusPoint = null;
    this.activeFlightArc = null;
    this.stopPulse();
    this.stopPoiHoverPulse();
    if (this.styleReady) {
      this.renderFocusMarkerLayer();
      const selFlight = this.map.getSource("live-flight-selected-path") as maplibregl.GeoJSONSource | undefined;
      selFlight?.setData(EMPTY_FC);
    }
  }

  public setLanguage(lang: Language) {
    if (this.lang === lang) return;
    this.lang = lang;
    if (this.seaLinePopup) {
      this.seaLinePopup.remove();
      this.seaLinePopup = null;
    }
    this.applyMapLanguage();
  }

  public setThemeAndBasemap(theme: ThemeMode, basemap: BasemapMode) {
    if (this.theme === theme && this.basemap === basemap) return;
    this.theme = theme;
    this.basemap = basemap;
    this.styleReady = false;
    this.weatherLoaded = false;
    this.map.setStyle(this.resolveStyle(), { diff: false });
  }

  public setGlobe(globe: boolean) {
    this.globe = globe;
    if (!this.styleReady) return;
    try {
      this.map.setProjection({ type: globe ? "globe" : "mercator" });
    } catch {
      // ignore if style still loading
    }
  }

  public setTerrain(terrain: boolean) {
    this.terrain = terrain;
    if (!this.styleReady) return;
    this.applyProjectionAndTerrain();
  }

  public setAllLayersVisibility(next: Record<LayerId, boolean>) {
    for (const key of Object.keys(next) as LayerId[]) {
      this.setLayerVisibility(key, next[key]);
    }
  }

  public setLayerVisibility(id: LayerId, visible: boolean) {
    const wasVisible = this.visibleLayers[id];
    this.visibleLayers[id] = visible;
    if (!this.styleReady) return;
    if (id === "rain-radar") {
      if (visible) {
        if (!wasVisible || (!this.weatherLoaded && !this.rainRadarPending)) {
          void this.enableRainRadar();
        } else if (this.map.getLayer("kerala-weather-pills")) {
          this.map.setLayoutProperty("kerala-weather-pills", "visibility", "visible");
        }
      } else {
        this.disableRainRadar();
      }
      return;
    }
    if (id === "live-flights") {
      if (visible) {
        if (!wasVisible || (this.flightsTimer === null && !this.flightsPending)) {
          void this.enableLiveFlights();
        } else if (this.map.getLayer("live-flights-symbol")) {
          this.map.setLayoutProperty("live-flights-symbol", "visibility", "visible");
        }
      } else {
        this.disableLiveFlights();
      }
      return;
    }
    if (id === "live-satellites") {
      if (visible) {
        if (!wasVisible || (this.satellitesTimer === null && !this.satellitesPending)) {
          void this.enableLiveSatellites();
        } else {
          for (const lid of ["live-satellites-symbol", "live-satellite-track-past", "live-satellite-track-future"]) {
            if (this.map.getLayer(lid)) {
              this.map.setLayoutProperty(lid, "visibility", "visible");
            }
          }
        }
      } else {
        this.disableLiveSatellites();
      }
      return;
    }
    if (id === "live-trains") {
      if (visible) {
        this.hydrateGeoJsonSource("kerala-rail-tracks", "/rail/kerala-rail-tracks.geojson");
        this.enableLiveTrains();
      } else {
        this.disableLiveTrains();
      }
      return;
    }
    if (visible) {
      if (id === "pwd-roads") {
        this.ensurePwdRoadsMounted();
      } else if (id === "kiifb-corridors") {
        this.hydrateGeoJsonSource("kiifb-corridors", "/data/kiifb-corridors.geojson");
      } else if (id === "kiifb-projects") {
        this.hydrateGeoJsonSource("kiifb-projects", "/data/kiifb-projects.geojson");
      } else if (id === "lsgi" || id === "nilaavu") {
        this.hydrateGeoJsonSource("lsgi", "/data/lsgi-boundaries.geojson");
      } else if (id === "maritime") {
        void this.enableMaritimeActivity();
      }
    }
    const mapping: Record<Exclude<LayerId, "rain-radar" | "live-flights" | "live-satellites" | "live-trains">, string[]> = {
      airports: ["airports-symbol"],
      maritime: ["maritime-symbol", "kerala-eez-outline", "maritime-activity-halo", "maritime-activity-dot"],
      seamarks: ["seamarks-layer", "seamarks-lane", "seamarks-lighthouses"],
      ksrtc: ["ksrtc-symbol"],
      lsgi: ["lsgi-fill", "lsgi-outline"],
      taluks: ["taluks-fill", "taluks-outline"],
      nilaavu: ["nilaavu-fill", "lsgi-outline"],
      "pwd-roads": ["pwd-roads-casing", "pwd-roads-line", "pwd-roads-glow", "pwd-roads-labels"],
      "nhai-highways": ["nhai-highways-casing", "nhai-highways-line"],
      "kiifb-corridors": ["kiifb-corridors-casing", "kiifb-corridors-line"],
      "kiifb-projects": ["kiifb-projects-dots", "kiifb-projects-symbol"],
      "public-industry": ["public-industry-symbol"],
      universities: ["universities-symbol"],
      ecology: ["ecology-symbol"],
      forests: ["forests-fill", "forests-outline", "forests-symbol"],
      "forest-fires": ["forest-fires-halo", "forest-fires-symbol"],
      festivals: ["festivals-symbol"],
      "ai-cameras": ["ai-cameras-dots", "ai-cameras-symbol"],
      dams: ["dams-symbol"],
      landslides: ["landslides-dots", "landslides-symbol"],
    };
    for (const layerName of mapping[id]) {
      if (!this.map.getLayer(layerName)) continue;
      if (layerName === "lsgi-outline") {
        const showOutline = this.visibleLayers.lsgi || this.visibleLayers.nilaavu;
        this.map.setLayoutProperty(layerName, "visibility", showOutline ? "visible" : "none");
      } else {
        this.map.setLayoutProperty(layerName, "visibility", visible ? "visible" : "none");
      }
    }
  }

  public flyTo(lon: number, lat: number, zoom = 15.0) {
    this.map.flyTo({
      center: [lon, lat],
      zoom,
      pitch: this.terrain ? 48 : 0,
      curve: 1.35,
      speed: 1.45,
      essential: true,
    });
  }

  public resetView() {
    this.clearFocusMarker();
    this.map.flyTo({
      center: KERALA_CENTER,
      zoom: KERALA_ZOOM,
      pitch: this.terrain ? 38 : 0,
      bearing: 0,
      curve: 1.35,
      speed: 1.4,
      essential: true,
    });
  }

  private openSeaLinePopup(layerId: string, lon: number, lat: number, props: Record<string, unknown> = {}) {
    const info = describeMaritimeLine(layerId, this.lang, props);
    if (!info) return;
    if (this.seaLinePopup) {
      this.seaLinePopup.remove();
      this.seaLinePopup = null;
    }

    const wrap = document.createElement("div");
    wrap.className = "ashareeri-sea-popup-body";

    const badge = document.createElement("div");
    badge.className = "ashareeri-sea-popup-badge";
    badge.textContent = info.badge;
    wrap.appendChild(badge);

    const title = document.createElement("div");
    title.className = "ashareeri-sea-popup-title";
    title.textContent = info.title;
    wrap.appendChild(title);

    const desc = document.createElement("p");
    desc.className = "ashareeri-sea-popup-desc";
    desc.textContent = info.description;
    wrap.appendChild(desc);

    const meta = document.createElement("div");
    meta.className = "ashareeri-sea-popup-meta";
    meta.textContent = `${info.source} · ${lat.toFixed(3)}°N, ${lon.toFixed(3)}°E`;
    wrap.appendChild(meta);

    this.seaLinePopup = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: true,
      maxWidth: "300px",
      className: "ashareeri-sea-popup",
    })
      .setLngLat([lon, lat])
      .setDOMContent(wrap)
      .addTo(this.map);
  }

  public destroy() {
    this.destroyed = true;
    if (this.seaLinePopup) {
      this.seaLinePopup.remove();
      this.seaLinePopup = null;
    }
    if (this.pointerRaf !== null) {
      cancelAnimationFrame(this.pointerRaf);
      this.pointerRaf = null;
    }
    if (this.hoverRaf !== null) {
      cancelAnimationFrame(this.hoverRaf);
      this.hoverRaf = null;
    }
    this.stopPulse();
    this.stopPoiHoverPulse();
    this.stopFlightsLoop();
    this.stopSatellitesLoop();
    this.stopTrainsLoop();
    if (this.hydrateTimer !== null) {
      window.clearTimeout(this.hydrateTimer);
      this.hydrateTimer = null;
    }
    if (this.heavyHydrateTimer !== null) {
      window.clearTimeout(this.heavyHydrateTimer);
      this.heavyHydrateTimer = null;
    }
    if (this.liveFeedTimer !== null) {
      window.clearTimeout(this.liveFeedTimer);
      this.liveFeedTimer = null;
    }
    this.map.remove();
  }
}
