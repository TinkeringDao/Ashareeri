import maplibregl, { type Map as MapLibreMap, type StyleSpecification } from "maplibre-gl";
import { normalizeProjectStatus } from "./formatters";
import { registerCivicMapIcons, registerDistrictLabelSprites } from "./mapIcons";
import type { BasemapMode, DistrictMeta, Language, LayerId, SelectedEntity, ThemeMode } from "./types";

export const KERALA_CENTER: [number, number] = [76.2711, 10.45];
export const KERALA_ZOOM = 6.9;
// Soft focus frame around Kerala: shows bordering towns in TN/KA for context without letting camera drift away
export const KERALA_MAX_BOUNDS: [[number, number], [number, number]] = [
  [73.85, 7.65],
  [78.35, 13.35],
];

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
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10.5, 16, 13],
        "text-max-angle": 30,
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
      layout: {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]],
        "text-font": ["Noto Sans Bold"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 6, 11, 12, 13.5, 15, 15],
      },
      paint: {
        "text-color": "#ffffff",
        "text-halo-color": "rgba(9, 15, 21, 0.94)",
        "text-halo-width": 2.2,
      },
    },
    {
      id: "sat-poi-labels",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "poi",
      minzoom: 14.5,
      layout: {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": 11,
      },
      paint: {
        "text-color": "#eef6fa",
        "text-halo-color": "rgba(9, 15, 21, 0.92)",
        "text-halo-width": 1.8,
      },
    },
  ],
};

export interface MapEngineCallbacks {
  onSelect: (entity: SelectedEntity) => void;
  onBlankClick?: (lon: number, lat: number) => void;
  onCursorMove?: (coords: { lon: number; lat: number; zoom: number }) => void;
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
export class AshareeriMapEngine {
  private map: MapLibreMap;
  private theme: ThemeMode;
  private basemap: BasemapMode;
  private lang: Language;
  private globe: boolean;
  private terrain: boolean;
  private visibleLayers: Record<LayerId, boolean>;
  private districts: DistrictMeta[];
  private callbacks: MapEngineCallbacks;
  private focusPoint: { lon: number; lat: number; label: string } | null = null;
  private pulseRaf: number | null = null;
  private radarTimer: number | null = null;
  private flightsTimer: number | null = null;
  private radarFrames: string[] = [];
  private radarFrameIdx = 0;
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
      minZoom: 6.4,
      maxZoom: 19,
      maxBounds: KERALA_MAX_BOUNDS,
      pitch: 0,
      bearing: 0,
      maxPitch: 70,
      attributionControl: { compact: true },
    });

    this.map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    this.map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");

    this.map.on("style.load", () => {
      if (this.destroyed) return;
      this.applyProjectionAndTerrain();
      const iconTheme = this.effectiveIconTheme();
      registerDistrictLabelSprites(this.map, this.districts, iconTheme);
      void registerCivicMapIcons(this.map, iconTheme).then(() => {
        if (this.destroyed) return;
        this.mountCivicSourcesAndLayers();
        this.applyMapLanguage();
        this.renderFocusMarkerLayer();
        if (this.visibleLayers["rain-radar"]) {
          void this.enableRainRadar();
        }
        if (this.visibleLayers["live-flights"]) {
          void this.enableLiveFlights();
        }
      });
    });

    this.map.on("mousemove", (ev) => {
      this.callbacks.onCursorMove?.({
        lon: ev.lngLat.lng,
        lat: ev.lngLat.lat,
        zoom: this.map.getZoom(),
      });
    });

    this.map.on("move", () => {
      const c = this.map.getCenter();
      this.callbacks.onCursorMove?.({
        lon: c.lng,
        lat: c.lat,
        zoom: this.map.getZoom(),
      });
    });

    this.bindInteractions();
  }

  private effectiveIconTheme(): ThemeMode {
    return this.basemap === "satellite" ? "tactical" : this.theme;
  }

  private resolveStyle(): string | StyleSpecification {
    if (this.basemap === "satellite") return HYBRID_SATELLITE_STYLE;
    return this.theme === "tactical" ? OPENFREEMAP_DARK : OPENFREEMAP_STREET_LIGHT;
  }

  private applyProjectionAndTerrain() {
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
    if (!this.map.isStyleLoaded()) return;
    if (this.map.getLayer("kerala-district-labels")) {
      try {
        this.map.setLayoutProperty(
          "kerala-district-labels",
          "icon-image",
          this.lang === "ml" ? ["get", "icon_ml"] : ["get", "icon_en"],
        );
      } catch {
        // ignore if style is mid-transition
      }
    }
  }

  private mountCivicSourcesAndLayers() {
    const isDark = this.theme === "tactical" || this.basemap === "satellite";

    // 0. Kerala Focus Veil (softly greys out bordering TN/KA states while preserving faint bordering town orientation)
    if (!this.map.getSource("kerala-mask")) {
      this.map.addSource("kerala-mask", { type: "geojson", data: "/data/kerala-mask.geojson" });
    }
    if (!this.map.getLayer("kerala-mask-fill")) {
      this.map.addLayer({
        id: "kerala-mask-fill",
        type: "fill",
        source: "kerala-mask",
        paint: {
          "fill-color": isDark ? "#060b10" : "#dfe3dc",
          "fill-opacity": this.basemap === "satellite" ? 0.62 : isDark ? 0.72 : 0.68,
        },
      });
    }
    if (!this.map.getSource("kerala-border")) {
      this.map.addSource("kerala-border", { type: "geojson", data: "/data/kerala-border.geojson" });
    }
    if (!this.map.getLayer("kerala-border-line")) {
      this.map.addLayer({
        id: "kerala-border-line",
        type: "line",
        source: "kerala-border",
        paint: {
          "line-color": isDark ? "#38d4de" : "#0b5d63",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 1.5, 11, 2.4],
          "line-opacity": 0.75,
        },
      });
    }

    // 0b. Crisp HarfBuzz-Shaped Bilingual Kerala 14-District Sprites (works in Vector & Hybrid Satellite!)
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
          "icon-allow-overlap": true,
        },
      });
    }

    // 1. Kerala 1,034 LSGI Boundaries
    if (!this.map.getSource("lsgi")) {
      this.map.addSource("lsgi", { type: "geojson", data: "/data/lsgi-boundaries.geojson" });
    }
    if (!this.map.getLayer("lsgi-fill")) {
      this.map.addLayer({
        id: "lsgi-fill",
        type: "fill",
        source: "lsgi",
        layout: { visibility: this.visibleLayers.lsgi ? "visible" : "none" },
        paint: {
          "fill-color": isDark ? "#1c3345" : "#0b5d63",
          "fill-opacity": this.basemap === "satellite" ? 0.05 : isDark ? 0.1 : 0.03,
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
          "fill-opacity": isDark ? 0.36 : 0.3,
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
          "line-color": isDark ? "#7bc6d4" : "#3f5b5e",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.55, 11, 1.35, 15, 2.0],
          "line-dasharray": [3, 2],
          "line-opacity": isDark ? 0.62 : 0.48,
        },
      });
    }

    // 1b. Kerala 61 Revenue Taluk Boundaries
    if (!this.map.getSource("taluks")) {
      this.map.addSource("taluks", { type: "geojson", data: "/data/taluks.geojson" });
    }
    if (!this.map.getLayer("taluks-fill")) {
      this.map.addLayer({
        id: "taluks-fill",
        type: "fill",
        source: "taluks",
        layout: { visibility: this.visibleLayers.taluks ? "visible" : "none" },
        paint: {
          "fill-color": isDark ? "#284c66" : "#154c8a",
          "fill-opacity": 0.05,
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
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 1.1, 11, 2.2],
          "line-opacity": 0.72,
        },
      });
    }

    // 2. Live Kerala PWD iROADS™ Vector Tiles (8,921 road sections / 31,296 km)
    if (!this.map.getSource("pwd-roads")) {
      this.map.addSource("pwd-roads", {
        type: "vector",
        tiles: [`${window.location.origin}/api/pwd/mvt/{z}/{x}/{y}.mvt`],
        minzoom: 6,
        maxzoom: 14,
      });
    }
    if (isDark && !this.map.getLayer("pwd-roads-glow")) {
      this.map.addLayer({
        id: "pwd-roads-glow",
        type: "line",
        source: "pwd-roads",
        "source-layer": "kstp_network_sections",
        layout: { visibility: this.visibleLayers["pwd-roads"] ? "visible" : "none" },
        paint: {
          "line-color": "#38d4de",
          "line-width": ["interpolate", ["linear"], ["zoom"], 7, 3.5, 13, 8.0],
          "line-blur": 4,
          "line-opacity": 0.3,
        },
      });
    }
    if (!this.map.getLayer("pwd-roads-line")) {
      this.map.addLayer({
        id: "pwd-roads-line",
        type: "line",
        source: "pwd-roads",
        "source-layer": "kstp_network_sections",
        layout: {
          visibility: this.visibleLayers["pwd-roads"] ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": [
            "case",
            ["!=", ["coalesce", ["get", "dlp_id"], ""], ""],
            isDark ? "#5ee2e8" : "#0b5d63",
            isDark ? "#8ea8be" : "#4a5c62",
          ],
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 1.3, 10, 2.5, 14, 4.4],
          "line-opacity": 0.9,
        },
      });
    }

    // 3. KIIFB 699 Transport Road Corridors
    if (!this.map.getSource("kiifb-corridors")) {
      this.map.addSource("kiifb-corridors", { type: "geojson", data: "/data/kiifb-corridors.geojson" });
    }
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
    if (!this.map.getSource("nhai-highways")) {
      this.map.addSource("nhai-highways", { type: "geojson", data: "/data/nhai-highways.geojson" });
    }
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

    // 4. KIIFB 3,267 Geolocated Works — Iconographed by Sector & Factual Status
    if (!this.map.getSource("kiifb-projects")) {
      this.map.addSource("kiifb-projects", { type: "geojson", data: "/data/kiifb-projects.geojson" });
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
            ["==", ["get", "sector"], "school"],
            "icon-kiifb-school",
            ["==", ["get", "sector"], "hospital"],
            "icon-kiifb-hospital",
            ["==", ["get", "sector"], "road"],
            "icon-kiifb-road",
            ["==", ["get", "sector"], "water"],
            "icon-kiifb-water",
            ["==", ["get", "sector"], "power"],
            "icon-kiifb-power",
            "icon-kiifb-infra",
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.34, 10, 0.56, 14, 0.82],
          "icon-allow-overlap": ["step", ["zoom"], false, 12, true],
          "icon-ignore-placement": false,
        },
      });
    }

    // 5. Safe Kerala AI Traffic Cameras (696 official units)
    if (!this.map.getSource("ai-cameras")) {
      this.map.addSource("ai-cameras", { type: "geojson", data: "/data/ai-cameras.geojson" });
    }
    if (!this.map.getLayer("ai-cameras-symbol")) {
      this.map.addLayer({
        id: "ai-cameras-symbol",
        type: "symbol",
        source: "ai-cameras",
        layout: {
          visibility: this.visibleLayers["ai-cameras"] ? "visible" : "none",
          "icon-image": "icon-ai-camera",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.36, 10, 0.6, 14, 0.86],
          "icon-allow-overlap": ["step", ["zoom"], false, 11, true],
        },
      });
    }

    // 6. Kerala Dams (Mullaperiyar Animated Watch Beacon + 37 KSEB/Irrigation reservoirs)
    if (!this.map.getSource("dams")) {
      this.map.addSource("dams", { type: "geojson", data: "/data/dams.geojson" });
    }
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
            ["case", ["==", ["get", "is_mullaperiyar"], true], 0.72, 0.5],
            11,
            ["case", ["==", ["get", "is_mullaperiyar"], true], 1.05, 0.84],
          ],
          "icon-allow-overlap": true,
        },
      });
    }

    // 6b. Kerala Universities & Premier Campuses (21 verified campuses)
    if (!this.map.getSource("universities")) {
      this.map.addSource("universities", { type: "geojson", data: "/data/universities.geojson" });
    }
    if (!this.map.getLayer("universities-symbol")) {
      this.map.addLayer({
        id: "universities-symbol",
        type: "symbol",
        source: "universities",
        layout: {
          visibility: this.visibleLayers.universities ? "visible" : "none",
          "icon-image": "icon-university",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.48, 11, 0.84],
          "icon-allow-overlap": true,
        },
      });
    }

    // 6c. Kerala Pooram, Fireworks & Cultural Festivals (12 animated spark beacons)
    if (!this.map.getSource("festivals")) {
      this.map.addSource("festivals", { type: "geojson", data: "/data/festivals.geojson" });
    }
    if (!this.map.getLayer("festivals-symbol")) {
      this.map.addLayer({
        id: "festivals-symbol",
        type: "symbol",
        source: "festivals",
        layout: {
          visibility: this.visibleLayers.festivals ? "visible" : "none",
          "icon-image": "icon-festival-anim",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.54, 11, 0.88],
          "icon-allow-overlap": true,
        },
      });
    }

    // 6d. Miyawaki Forests, Permaculture & Soil Research Hubs (10 sites)
    if (!this.map.getSource("ecology")) {
      this.map.addSource("ecology", { type: "geojson", data: "/data/ecology.geojson" });
    }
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

    // 7. GSI Landslides
    if (!this.map.getSource("landslides")) {
      this.map.addSource("landslides", { type: "geojson", data: "/data/landslides.geojson" });
    }
    if (!this.map.getLayer("landslides-symbol")) {
      this.map.addLayer({
        id: "landslides-symbol",
        type: "symbol",
        source: "landslides",
        layout: {
          visibility: this.visibleLayers.landslides ? "visible" : "none",
          "icon-image": "icon-landslide",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.48, 12, 0.84],
          "icon-allow-overlap": true,
        },
      });
    }

    // 8. WorldView / God's Eye — OpenSeaMap Nautical Seamarks (Buoys, Lighthouses, Channels)
    if (!this.map.getSource("seamarks")) {
      this.map.addSource("seamarks", {
        type: "raster",
        tiles: ["https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 17,
        attribution: "Nautical Seamarks © OpenSeaMap",
      });
    }
    if (!this.map.getLayer("seamarks-layer")) {
      this.map.addLayer({
        id: "seamarks-layer",
        type: "raster",
        source: "seamarks",
        layout: { visibility: this.visibleLayers.seamarks ? "visible" : "none" },
        paint: { "raster-opacity": 0.9 },
      });
    }

    // 9. Public Waste Plants, State PSU Factories & KINFRA/KSIDC Industrial Parks
    if (!this.map.getSource("public-industry")) {
      this.map.addSource("public-industry", { type: "geojson", data: "/data/public-industry.geojson" });
    }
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
            "icon-psu-factory",
          ],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.48, 11, 0.84],
          "icon-allow-overlap": true,
        },
      });
    }

    // 9b. KSRTC Public Bus Depots & Live Mobility Hubs (14 district hubs · 463 Swift stops)
    if (!this.map.getSource("ksrtc")) {
      this.map.addSource("ksrtc", { type: "geojson", data: "/data/ksrtc-hubs.geojson" });
    }
    if (!this.map.getLayer("ksrtc-symbol")) {
      this.map.addLayer({
        id: "ksrtc-symbol",
        type: "symbol",
        source: "ksrtc",
        layout: {
          visibility: this.visibleLayers.ksrtc ? "visible" : "none",
          "icon-image": "icon-ksrtc",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.46, 11, 0.82],
          "icon-allow-overlap": true,
        },
      });
    }

    // 10. Kerala Maritime: Major/Minor Ports, Harbours, Kochi Water Metro & SWTD Boat Jetties
    if (!this.map.getSource("maritime")) {
      this.map.addSource("maritime", { type: "geojson", data: "/data/maritime.geojson" });
    }
    if (!this.map.getLayer("maritime-symbol")) {
      this.map.addLayer({
        id: "maritime-symbol",
        type: "symbol",
        source: "maritime",
        layout: {
          visibility: this.visibleLayers.maritime ? "visible" : "none",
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
    if (!this.map.getSource("airports")) {
      this.map.addSource("airports", { type: "geojson", data: "/data/airports.geojson" });
    }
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

    // 12. Live ADS-B Flights over Kerala & Arabian Sea (heading-rotated real-time aircraft vectors)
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
    } catch {
      // Ignore transient live ADS-B poll failures
    }
  }

  private async enableLiveFlights() {
    this.stopFlightsLoop();
    if (this.map.getLayer("live-flights-symbol")) {
      this.map.setLayoutProperty("live-flights-symbol", "visibility", "visible");
    }
    await this.fetchAndRenderFlights();
    this.flightsTimer = window.setInterval(() => {
      void this.fetchAndRenderFlights();
    }, 15_000);
  }

  private disableLiveFlights() {
    this.stopFlightsLoop();
    if (this.map.getLayer("live-flights-symbol")) {
      this.map.setLayoutProperty("live-flights-symbol", "visibility", "none");
    }
  }

  private stopRadarLoop() {
    if (this.radarTimer !== null) {
      window.clearInterval(this.radarTimer);
      this.radarTimer = null;
    }
  }

  private async enableRainRadar() {
    this.stopRadarLoop();
    if (this.radarFrames.length === 0) {
      try {
        const resp = await fetch("/api/radar");
        const data = (await resp.json()) as { host?: string; frames?: Array<{ path: string }> };
        if (data.host && Array.isArray(data.frames) && data.frames.length > 0) {
          // Universal Blue (scheme 2) renders vivid precipitation echoes on both light and dark basemaps
          this.radarFrames = data.frames.map((f) => `${data.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`);
        }
      } catch {
        return;
      }
    }
    if (this.destroyed || !this.visibleLayers["rain-radar"] || this.radarFrames.length === 0) return;

    this.radarFrames.forEach((tileUrl, idx) => {
      const srcId = `rain-radar-${idx}`;
      const lyrId = `rain-radar-layer-${idx}`;
      if (!this.map.getSource(srcId)) {
        // RainViewer free public tiles serve radar up to z7; MapLibre smoothly overzooms z7 up to street zoom z19
        this.map.addSource(srcId, { type: "raster", tiles: [tileUrl], tileSize: 256, maxzoom: 7 });
      }
      if (!this.map.getLayer(lyrId)) {
        this.map.addLayer(
          {
            id: lyrId,
            type: "raster",
            source: srcId,
            paint: {
              "raster-opacity": idx === this.radarFrameIdx ? 0.68 : 0,
              "raster-opacity-transition": { duration: 350, delay: 0 },
            },
          },
          this.map.getLayer("pwd-roads-line") ? "pwd-roads-line" : undefined,
        );
      } else {
        this.map.setLayoutProperty(lyrId, "visibility", "visible");
        this.map.setPaintProperty(lyrId, "raster-opacity", idx === this.radarFrameIdx ? 0.68 : 0);
      }
    });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.radarTimer = window.setInterval(() => {
      if (this.destroyed || !this.visibleLayers["rain-radar"] || this.radarFrames.length <= 1) return;
      const prevIdx = this.radarFrameIdx;
      this.radarFrameIdx = (this.radarFrameIdx + 1) % this.radarFrames.length;
      const prevLyr = `rain-radar-layer-${prevIdx}`;
      const nextLyr = `rain-radar-layer-${this.radarFrameIdx}`;
      if (this.map.getLayer(prevLyr)) this.map.setPaintProperty(prevLyr, "raster-opacity", 0);
      if (this.map.getLayer(nextLyr)) this.map.setPaintProperty(nextLyr, "raster-opacity", 0.68);
    }, 950);
  }

  private disableRainRadar() {
    this.stopRadarLoop();
    this.radarFrames.forEach((_, idx) => {
      const lyrId = `rain-radar-layer-${idx}`;
      if (this.map.getLayer(lyrId)) {
        this.map.setLayoutProperty(lyrId, "visibility", "none");
      }
    });
  }

  private stopPulse() {
    if (this.pulseRaf !== null) {
      cancelAnimationFrame(this.pulseRaf);
      this.pulseRaf = null;
    }
  }

  private startPulse() {
    this.stopPulse();
    if (!this.focusPoint || this.destroyed) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const start = performance.now();
    const tick = (now: number) => {
      if (this.destroyed || !this.focusPoint) {
        this.pulseRaf = null;
        return;
      }
      if (this.map.getLayer("focus-pin-pulse")) {
        const cycle = ((now - start) % 2100) / 2100;
        const eased = 1 - Math.pow(1 - cycle, 3);
        const radius = 10 + eased * 28;
        const opacity = Math.max(0, (1 - cycle) * 0.55);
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
      "live-flights-symbol",
      "airports-symbol",
      "maritime-symbol",
      "ksrtc-symbol",
      "public-industry-symbol",
      "festivals-symbol",
      "ecology-symbol",
      "universities-symbol",
      "ai-cameras-symbol",
      "dams-symbol",
      "landslides-symbol",
      "kiifb-projects-symbol",
      "nhai-highways-line",
      "kiifb-corridors-line",
      "pwd-roads-line",
      "taluks-fill",
      "lsgi-fill",
      "nilaavu-fill",
    ];

    this.map.on("click", (ev) => {
      const present = interactiveIds.filter((id) => Boolean(this.map.getLayer(id)));
      const hits = this.map.queryRenderedFeatures(ev.point, { layers: present });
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

      if (top.layer.id === "live-flights-symbol") {
        this.callbacks.onSelect({
          kind: "aircraft",
          id: String(p.id ?? p.hex ?? "ac"),
          hex: String(p.hex ?? ""),
          callsign: String(p.callsign ?? "AIRCRAFT"),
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
      } else if (top.layer.id === "maritime-symbol") {
        this.callbacks.onSelect({
          kind: "maritime",
          id: String(p.id ?? ""),
          name: String(p.name ?? "Kerala Maritime Hub"),
          nameMl: String(p.name_ml ?? ""),
          subKind: (p.kind_sub as "port" | "harbour" | "water-metro" | "jetty") ?? "jetty",
          category: String(p.category ?? "Maritime"),
          authority: String(p.authority ?? "Kerala Maritime Board"),
          district: String(p.district ?? ""),
          notes: String(p.notes ?? ""),
          sourceUrl: String(p.source_url ?? "https://keralamaritimeboard.org/"),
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
      } else if (top.layer.id === "ai-cameras-symbol") {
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
      } else if (top.layer.id === "landslides-symbol") {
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
      } else if (top.layer.id === "kiifb-projects-symbol") {
        const statusRaw = String(p.status_raw ?? "Approved");
        this.callbacks.onSelect({
          kind: "kiifb-project",
          id: String(p.id ?? ""),
          name: String(p.name ?? "KIIFB Project"),
          department: String(p.department ?? ""),
          sector: (p.sector as "school" | "hospital" | "road" | "water" | "power" | "infra") ?? "infra",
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
          contractor: String(p.contractor ?? ""),
          asCr: p.as_cr !== undefined && p.as_cr !== null ? Number(p.as_cr) : null,
          paidCr: p.paid_cr !== undefined && p.paid_cr !== null ? Number(p.paid_cr) : null,
          achievedPct: p.achieved_pct !== undefined && p.achieved_pct !== null ? Number(p.achieved_pct) : null,
          statusRaw,
          statusKey: normalizeProjectStatus(statusRaw),
          sourceUrl: String(p.source_url ?? "https://gis.kiifb.org/"),
          lon,
          lat,
        });
      } else if (top.layer.id === "pwd-roads-line") {
        this.callbacks.onSelect({
          kind: "pwd-road",
          sectionId: String(p.id ?? ""),
          sectionLabel: String(p.section_label ?? "Kerala PWD Road"),
          roadName: String(p.road_name ?? p.section_label ?? "PWD Network Section"),
          measuredLengthKm:
            p.measured_length !== undefined && p.measured_length !== null ? Number(p.measured_length) : null,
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

    this.map.on("mousemove", (ev) => {
      const present = interactiveIds.filter((id) => Boolean(this.map.getLayer(id)));
      const hits = this.map.queryRenderedFeatures(ev.point, { layers: present });
      this.map.getCanvas().style.cursor = hits.length > 0 ? "pointer" : "";
    });
  }

  public setFocusMarker(lon: number, lat: number, label = "") {
    this.focusPoint = { lon, lat, label };
    if (this.map.isStyleLoaded()) {
      this.renderFocusMarkerLayer();
    }
  }

  public clearFocusMarker() {
    this.focusPoint = null;
    this.stopPulse();
    if (this.map.isStyleLoaded()) {
      this.renderFocusMarkerLayer();
    }
  }

  public setLanguage(lang: Language) {
    if (this.lang === lang) return;
    this.lang = lang;
    this.applyMapLanguage();
  }

  public setThemeAndBasemap(theme: ThemeMode, basemap: BasemapMode) {
    if (this.theme === theme && this.basemap === basemap) return;
    this.theme = theme;
    this.basemap = basemap;
    this.map.setStyle(this.resolveStyle());
  }

  public setGlobe(globe: boolean) {
    this.globe = globe;
    try {
      this.map.setProjection({ type: globe ? "globe" : "mercator" });
    } catch {
      // ignore if style still loading
    }
  }

  public setTerrain(terrain: boolean) {
    this.terrain = terrain;
    this.applyProjectionAndTerrain();
  }

  public setLayerVisibility(id: LayerId, visible: boolean) {
    this.visibleLayers[id] = visible;
    if (id === "rain-radar") {
      if (visible) void this.enableRainRadar();
      else this.disableRainRadar();
      return;
    }
    if (id === "live-flights") {
      if (visible) void this.enableLiveFlights();
      else this.disableLiveFlights();
      return;
    }
    const mapping: Record<Exclude<LayerId, "rain-radar" | "live-flights">, string[]> = {
      airports: ["airports-symbol"],
      maritime: ["maritime-symbol"],
      seamarks: ["seamarks-layer"],
      ksrtc: ["ksrtc-symbol"],
      lsgi: ["lsgi-fill", "lsgi-outline"],
      taluks: ["taluks-fill", "taluks-outline"],
      nilaavu: ["nilaavu-fill", "lsgi-outline"],
      "pwd-roads": ["pwd-roads-line", "pwd-roads-glow"],
      "nhai-highways": ["nhai-highways-casing", "nhai-highways-line"],
      "kiifb-corridors": ["kiifb-corridors-casing", "kiifb-corridors-line"],
      "kiifb-projects": ["kiifb-projects-symbol"],
      "public-industry": ["public-industry-symbol"],
      universities: ["universities-symbol"],
      ecology: ["ecology-symbol"],
      festivals: ["festivals-symbol"],
      "ai-cameras": ["ai-cameras-symbol"],
      dams: ["dams-symbol"],
      landslides: ["landslides-symbol"],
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

  public destroy() {
    this.destroyed = true;
    this.stopPulse();
    this.stopRadarLoop();
    this.stopFlightsLoop();
    this.map.remove();
  }
}
