import type { Map as MapLibreMap, StyleImageInterface } from "maplibre-gl";
import type { DistrictMeta, ThemeMode } from "./types";

/**
 * OSIB-inspired (osintbuddy/osib-icons, MIT 24x24 2px-stroke geometry) dual-mode
 * HiDPI civic & OSINT map iconography — pairing crisp static vector badges with
 * GPU-accelerated WebGL animated beacons for live civic hotspots (Mullaperiyar Watch,
 * Active Pooram/Festivals, and Safe Kerala AI Cameras).
 */
export type MapIconId =
  | "icon-aircraft"
  | "icon-airport"
  | "icon-port"
  | "icon-jetty"
  | "icon-waste"
  | "icon-psu-factory"
  | "icon-solar"
  | "icon-ksrtc"
  | "icon-lighthouse"
  | "icon-ai-camera"
  | "icon-dam"
  | "icon-mullaperiyar-anim"
  | "icon-festival-anim"
  | "icon-university"
  | "icon-ecology"
  | "icon-forest"
  | "icon-forest-st"
  | "icon-forest-conflict"
  | "icon-landslide"
  | "icon-kiifb-school"
  | "icon-kiifb-hospital"
  | "icon-kiifb-road"
  | "icon-kiifb-water"
  | "icon-kiifb-power"
  | "icon-kiifb-infra"
  | "icon-kiifb-completed"
  | "icon-kiifb-stalled"
  | "icon-focus-pin";

interface IconSpec {
  id: MapIconId;
  bg: string;
  ring: string;
  fg: string;
  shape: "circle" | "shield" | "triangle" | "pin" | "hex";
  draw: (ctx: CanvasRenderingContext2D, fg: string) => void;
}

function strokePath(ctx: CanvasRenderingContext2D, d: string, lineWidth = 2.2) {
  ctx.lineWidth = lineWidth;
  ctx.stroke(new Path2D(d));
}

function fillPath(ctx: CanvasRenderingContext2D, d: string) {
  ctx.fill(new Path2D(d));
}

function strokeCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, lineWidth = 2.2) {
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

function fillCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Rasterizes an OSIB-inspired vector badge synchronously onto a 72x72 HiDPI 2D Canvas
 * and returns raw RGBA ImageData — eliminating async SVG data-URL decoding races and
 * Safari/WebKit HTMLImageElement WebGL texture blanking during `style.load`.
 */
function renderStaticIconData(spec: IconSpec): ImageData | null {
  const canvas = document.createElement("canvas");
  canvas.width = 72;
  canvas.height = 72;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.save();
  ctx.scale(2, 2);
  ctx.fillStyle = spec.bg;
  ctx.strokeStyle = spec.ring;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (spec.shape === "triangle") {
    const p = new Path2D("M18 3 L33 30 Q34 32 32 32 L4 32 Q2 32 3 30 Z");
    ctx.fill(p);
    ctx.stroke(p);
  } else if (spec.shape === "shield") {
    const p = new Path2D("M18 3 L31 8 V17 C31 25 25 30.5 18 33 C11 30.5 5 25 5 17 V8 Z");
    ctx.fill(p);
    ctx.stroke(p);
  } else if (spec.shape === "hex") {
    const p = new Path2D("M18 2.8 L31.2 10.4 V25.6 L18 33.2 L4.8 25.6 V10.4 Z");
    ctx.fill(p);
    ctx.stroke(p);
  } else if (spec.shape === "pin") {
    const p = new Path2D("M18 2 C10.8 2 5 7.8 5 15 C5 23.5 18 35 18 35 C18 35 31 23.5 31 15 C31 7.8 25.2 2 18 2 Z");
    ctx.fill(p);
    ctx.stroke(p);
  } else {
    ctx.beginPath();
    ctx.arc(18, 18, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.translate(8, 8);
  ctx.scale(0.833, 0.833);
  ctx.fillStyle = spec.fg;
  ctx.strokeStyle = spec.fg;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  spec.draw(ctx, spec.fg);
  ctx.restore();

  return ctx.getImageData(0, 0, 72, 72);
}

function getStaticSpecs(theme: ThemeMode): IconSpec[] {
  const isDark = theme === "tactical";
  const ring = isDark ? "#090F15" : "#FFFFFF";
  const fg = isDark ? "#090F15" : "#FFFFFF";

  return [
    {
      id: "icon-aircraft",
      bg: isDark ? "#38D4DE" : "#0B5D63",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) =>
        fillPath(
          ctx,
          "M12 2l2.2 6.8L21 11.5v2.2l-6.8-1.5L13.5 18l2.5 1.8V21l-4-1l-4 1v-1.2l2.5-1.8l-.7-5.8L3 13.7v-2.2l6.8-2.7L12 2z",
        ),
    },
    {
      id: "icon-airport",
      bg: isDark ? "#74B9FF" : "#154C8A",
      ring,
      fg,
      shape: "hex",
      draw: (ctx) =>
        fillPath(
          ctx,
          "M12 3l1.8 6L20 11.5v1.8l-6.2-1.2L13.3 17.5l2.2 1.5V20.2L12 19.3l-3.5.9V19l2.2-1.5l-.5-5.4L4 13.3v-1.8L10.2 9L12 3z",
        ),
    },
    {
      id: "icon-port",
      bg: isDark ? "#5EE2E8" : "#0B5D63",
      ring,
      fg,
      shape: "shield",
      draw: (ctx) => {
        strokeCircle(ctx, 12, 5.5, 2);
        strokePath(ctx, "M12 7.5V20M5 13c0 4 3 7 7 7s7-3 7-7M8.5 10.5h7");
      },
    },
    {
      id: "icon-jetty",
      bg: isDark ? "#38D4DE" : "#0E7490",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M3 16l2 3h14l2-3H3zM6 16l1.5-6h9L18 16M10 10V7h4v3"),
    },
    {
      id: "icon-waste",
      bg: isDark ? "#F5AE52" : "#8A4500",
      ring,
      fg,
      shape: "hex",
      draw: (ctx) =>
        strokePath(
          ctx,
          "M7 19H4.8a1.8 1.8 0 0 1-1.5-2.7L6 11m4-6l1.2-2a1.8 1.8 0 0 1 3.1 0L17 7.5M18 12l2.2 3.8A1.8 1.8 0 0 1 18.7 19H14M10 19h4",
        ),
    },
    {
      id: "icon-psu-factory",
      bg: isDark ? "#CFA0F0" : "#5B2C7A",
      ring,
      fg,
      shape: "hex",
      draw: (ctx) => strokePath(ctx, "M3 20h18V9l-5 3V9l-5 3V4H6v8l-3 2v6z"),
    },
    {
      id: "icon-solar",
      bg: isDark ? "#E6C96E" : "#B45309",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => {
        strokeCircle(ctx, 12, 12, 4);
        strokePath(ctx, "M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1");
      },
    },
    {
      id: "icon-ksrtc",
      bg: isDark ? "#EF8362" : "#9A3412",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => {
        strokePath(ctx, "M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z");
        strokePath(ctx, "M5 11h14M8 17v2M16 17v2");
        fillCircle(ctx, 8.5, 14, 1.1);
        fillCircle(ctx, 15.5, 14, 1.1);
      },
    },
    {
      id: "icon-lighthouse",
      bg: isDark ? "#F5AE52" : "#B84A27",
      ring,
      fg,
      shape: "triangle",
      draw: (ctx) => strokePath(ctx, "M12 3v3M9 7h6l1 13H8L9 7zM5 7l2 1M19 7l-2 1"),
    },
    {
      id: "icon-ai-camera",
      bg: isDark ? "#38D4DE" : "#0B5D63",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => {
        strokePath(
          ctx,
          "M5 7h1a2 2 0 0 0 2-2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2",
        );
        strokeCircle(ctx, 12, 13, 3);
      },
    },
    {
      id: "icon-dam",
      bg: isDark ? "#CFA0F0" : "#5B2C7A",
      ring,
      fg,
      shape: "shield",
      draw: (ctx) => fillPath(ctx, "M12 3.5C12 3.5 6 10.5 6 14.5a6 6 0 0 0 12 0C18 10.5 12 3.5 12 3.5Z"),
    },
    {
      id: "icon-university",
      bg: isDark ? "#74B9FF" : "#1D4E89",
      ring,
      fg,
      shape: "hex",
      draw: (ctx) => strokePath(ctx, "M22 9l-10-4l-10 4l10 4l10-4v6M6 10.6v5.4a6 3 0 0 0 12 0v-5.4"),
    },
    {
      id: "icon-ecology",
      bg: isDark ? "#6CE09C" : "#1A6B3C",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M5 21c.5-4.5 2.5-8 7-10M9 18c6.2 0 10-3.3 10-12c-7.5 0-11.5 2.8-11.5 8.5c0 1.4.5 2.6 1.5 3.5z"),
    },
    {
      id: "icon-landslide",
      bg: isDark ? "#F5AE52" : "#8A4500",
      ring,
      fg,
      shape: "triangle",
      draw: (ctx) => {
        strokePath(ctx, "M12 8v5");
        fillCircle(ctx, 12, 17.2, 1.3);
      },
    },
    {
      id: "icon-kiifb-school",
      bg: isDark ? "#74B9FF" : "#154C8A",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M22 9l-10-4l-10 4l10 4l10-4v6M6 10.6v5.4a6 3 0 0 0 12 0v-5.4"),
    },
    {
      id: "icon-kiifb-hospital",
      bg: isDark ? "#6CE09C" : "#165B33",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M12 5v14M5 12h14", 3.2),
    },
    {
      id: "icon-kiifb-road",
      bg: isDark ? "#F28466" : "#B84A27",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M4 19l4-14M16 5l4 14M12 8v-2M12 13v-2M12 18v-2"),
    },
    {
      id: "icon-kiifb-water",
      bg: isDark ? "#5EE2E8" : "#0E7C7B",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M12 4C12 4 6.5 10.5 6.5 14.3a5.5 5.5 0 0 0 11 0C17.5 10.5 12 4 12 4Z"),
    },
    {
      id: "icon-kiifb-power",
      bg: isDark ? "#E6C96E" : "#8A6500",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => fillPath(ctx, "M13 3l-8 10h7l-1 8l8-10h-7z"),
    },
    {
      id: "icon-kiifb-infra",
      bg: isDark ? "#74B9FF" : "#2D5A7B",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M3 21h18M5 21V9l7-4l7 4v12M9 21v-5h6v5"),
    },
    {
      id: "icon-kiifb-completed",
      bg: isDark ? "#6CE09C" : "#165B33",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M5 12l5 5l10-10", 3),
    },
    {
      id: "icon-kiifb-stalled",
      bg: isDark ? "#F28466" : "#8E3B23",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M9 6v12M15 6v12", 3),
    },
    {
      id: "icon-forest",
      bg: isDark ? "#4ade80" : "#14532d",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M12 3l-5 7h3l-4 6h12l-4-6h3l-5-7zM12 16v5"),
    },
    {
      id: "icon-forest-st",
      bg: isDark ? "#2dd4bf" : "#0f766e",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-4zM9 12l2 2 4-4"),
    },
    {
      id: "icon-forest-conflict",
      bg: isDark ? "#fb923c" : "#9a3412",
      ring,
      fg,
      shape: "triangle",
      draw: (ctx) => {
        strokePath(ctx, "M12 7v5", 2.6);
        fillCircle(ctx, 12, 16.5, 1.3);
      },
    },
    {
      id: "icon-focus-pin",
      bg: isDark ? "#EF8362" : "#B84A27",
      ring,
      fg: "#FFFFFF",
      shape: "pin",
      draw: (ctx) => fillCircle(ctx, 12, 10, 4),
    },
  ];
}

/**
 * Creates a GPU-accelerated pulsing MapLibre StyleImageInterface icon for live beacons
 * (Mullaperiyar Dam Watch & Active Kerala Pooram/Fireworks Venues).
 */
function createAnimatedBeaconImage(
  map: MapLibreMap,
  opts: { primary: string; ring: string; glyphType: "dam-watch" | "fireworks"; periodMs: number },
): StyleImageInterface {
  const size = 96;
  const reducedMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const image: StyleImageInterface & { context?: CanvasRenderingContext2D | null } = {
    width: size,
    height: size,
    data: new Uint8Array(size * size * 4),

    onAdd() {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      this.context = canvas.getContext("2d", { willReadFrequently: true });
    },

    render() {
      const ctx = this.context;
      if (!ctx) return false;
      const t = reducedMotion ? 0.35 : (performance.now() % opts.periodMs) / opts.periodMs;
      const eased = 1 - Math.pow(1 - t, 3);
      const cx = size / 2;
      const cy = size / 2;

      ctx.clearRect(0, 0, size, size);

      // Expanding organic sonar/spark pulse ring
      const outerR = 19 + eased * 25;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = opts.primary;
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.28);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = opts.primary;
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.8);
      ctx.stroke();

      // Solid core badge
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = opts.primary;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = opts.ring;
      ctx.stroke();

      // Crisp inner OSIB-style vector emblem
      ctx.strokeStyle = "#FFFFFF";
      ctx.fillStyle = "#FFFFFF";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (opts.glyphType === "dam-watch") {
        // Wave + dam crest mark
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy + 5);
        ctx.lineTo(cx - 5, cy - 6);
        ctx.lineTo(cx + 5, cy - 6);
        ctx.lineTo(cx + 8, cy + 5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy + 1);
        ctx.quadraticCurveTo(cx - 3.5, cy - 2, cx, cy + 1);
        ctx.quadraticCurveTo(cx + 3.5, cy + 4, cx + 7, cy + 1);
        ctx.stroke();
      } else {
        // Architectural Statutory Devaswom / Civic Institution pillared roof emblem (zero AI sparkle stars)
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy - 2);
        ctx.lineTo(cx, cy - 8);
        ctx.lineTo(cx + 8, cy - 2);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 2);
        ctx.lineTo(cx - 6, cy + 6);
        ctx.moveTo(cx, cy - 2);
        ctx.lineTo(cx, cy + 6);
        ctx.moveTo(cx + 6, cy - 2);
        ctx.lineTo(cx + 6, cy + 6);
        ctx.moveTo(cx - 8.5, cy + 6.5);
        ctx.lineTo(cx + 8.5, cy + 6.5);
        ctx.stroke();
      }

      this.data = ctx.getImageData(0, 0, size, size).data;
      if (!reducedMotion) {
        map.triggerRepaint();
      }
      return true;
    },
  };
  return image;
}

export function registerCivicMapIcons(map: MapLibreMap, theme: ThemeMode): void {
  const isDark = theme === "tactical";
  const ring = isDark ? "#090F15" : "#FFFFFF";

  // 1. Register GPU-animated WebGL beacons (Mullaperiyar Watch & Pooram/Festivals)
  const animBeacons: Array<{ id: MapIconId; spec: StyleImageInterface }> = [
    {
      id: "icon-mullaperiyar-anim",
      spec: createAnimatedBeaconImage(map, {
        primary: isDark ? "#F5AE52" : "#B84A27",
        ring,
        glyphType: "dam-watch",
        periodMs: 1800,
      }),
    },
    {
      id: "icon-festival-anim",
      spec: createAnimatedBeaconImage(map, {
        primary: isDark ? "#E6C96E" : "#A66300",
        ring,
        glyphType: "fireworks",
        periodMs: 2400,
      }),
    },
  ];
  for (const b of animBeacons) {
    if (map.hasImage(b.id)) map.removeImage(b.id);
    map.addImage(b.id, b.spec, { pixelRatio: 2 });
  }

  // 2. Register crisp static HiDPI OSIB-inspired vector icons synchronously via Path2D ImageData
  const specs = getStaticSpecs(theme);
  for (const spec of specs) {
    const imgData = renderStaticIconData(spec);
    if (!imgData) continue;
    if (map.hasImage(spec.id)) {
      map.removeImage(spec.id);
    }
    map.addImage(spec.id, imgData, { pixelRatio: 2 });
  }
}

/**
 * Renders crisp HarfBuzz-shaped Malayalam (or English) map label sprites via browser 2D Canvas
 * so complex Malayalam conjuncts & atomic chillus render cleanly in WebGL (bypassing PBF glyph gaps).
 */
export function registerDistrictLabelSprites(
  map: MapLibreMap,
  districts: DistrictMeta[],
  theme: ThemeMode,
): void {
  const isDark = theme === "tactical";
  const fg = isDark ? "#FFFFFF" : "#12242A";
  const halo = isDark ? "rgba(4, 8, 16, 0.98)" : "rgba(251, 252, 249, 0.96)";

  for (const d of districts) {
    for (const [suffix, text, font] of [
      ["ml", d.name_ml, '700 26px "Noto Sans Malayalam", "Malayalam Sangam MN", sans-serif'],
      ["en", d.name, '700 25px -apple-system, BlinkMacSystemFont, "Inter", sans-serif'],
    ] as const) {
      const id = `dist-lbl-${suffix}-${d.lsgd_id}`;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.font = font;
      const metrics = ctx.measureText(text);
      const padX = 18;
      const w = Math.max(68, Math.ceil(metrics.width) + padX * 2);
      const h = 50;
      canvas.width = w;
      canvas.height = h;
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = isDark ? 8 : 6;
      ctx.strokeStyle = halo;
      ctx.strokeText(text, w / 2, h / 2);
      ctx.fillStyle = fg;
      ctx.fillText(text, w / 2, h / 2);
      const imgData = ctx.getImageData(0, 0, w, h);
      if (map.hasImage(id)) map.removeImage(id);
      map.addImage(id, imgData, { pixelRatio: 2 });
    }
  }
}

/**
 * Renders crisp live weather & cloud-cover pill sprites hovering over Kerala's 14 districts
 * (bilingual EN/ML) so turning on "Live Rain Radar & Clouds" visibly displays live weather
 * & cloud cover even during dry skies when precipitation radar tiles are transparent.
 */
export function registerWeatherPillSprites(
  map: MapLibreMap,
  districts: Array<{
    id: string;
    tempC: number | null;
    cloudPct: number | null;
    rainMm: number;
    next6hRainMm?: number;
    todayRainMm?: number;
    rainProbPct?: number;
    todayRainProbPct?: number;
    isRaining?: boolean;
  }>,
  theme: ThemeMode,
): void {
  const isDark = theme === "tactical";

  for (const d of districts) {
    const tempStr = d.tempC !== null ? `${d.tempC}°C` : "—";
    const rainingNow = Boolean(d.isRaining);
    const next6hMm = d.next6hRainMm ?? 0;
    const imminentProb = d.rainProbPct ?? 0;
    const rainImminent = !rainingNow && imminentProb >= 65 && next6hMm >= 1.5;

    const border = rainingNow
      ? isDark
        ? "rgba(56, 189, 248, 0.96)"
        : "rgba(255, 255, 255, 0.96)"
      : rainImminent
        ? isDark
          ? "rgba(56, 212, 222, 0.9)"
          : "rgba(255, 255, 255, 0.95)"
        : isDark
          ? "rgba(148, 180, 207, 0.72)"
          : "rgba(255, 255, 255, 0.92)";

    const bg = rainingNow
      ? isDark
        ? "rgba(7, 65, 115, 0.95)"
        : "rgba(3, 105, 161, 0.95)"
      : rainImminent
        ? isDark
          ? "rgba(11, 40, 68, 0.93)"
          : "rgba(14, 116, 144, 0.93)"
        : isDark
          ? "rgba(11, 22, 34, 0.90)"
          : "rgba(20, 83, 94, 0.88)";

    const skyEn =
      d.cloudPct === null
        ? ""
        : d.cloudPct <= 25
          ? "Clear"
          : d.cloudPct <= 60
            ? "Partly Cloudy"
            : `${d.cloudPct}% Cloud`;
    const skyMl =
      d.cloudPct === null
        ? ""
        : d.cloudPct <= 25
          ? "തെളിഞ്ഞ ആകാശം"
          : d.cloudPct <= 60
            ? "ഭാഗിക മേഘം"
            : `${d.cloudPct}% മേഘം`;

    const enLabel = rainingNow
      ? `${tempStr} · ${d.rainMm > 0 ? `${d.rainMm.toFixed(1)}mm/h Rain` : "Rain Now"}`
      : rainImminent
        ? `${tempStr} · Rain Soon (${imminentProb}%)`
        : skyEn
          ? `${tempStr} · ${skyEn}`
          : tempStr;
    const mlLabel = rainingNow
      ? `${tempStr} · ${d.rainMm > 0 ? `${d.rainMm.toFixed(1)}mm മഴ` : "ഇപ്പോൾ മഴ"}`
      : rainImminent
        ? `${tempStr} · ഉടൻ മഴ (${imminentProb}%)`
        : skyMl
          ? `${tempStr} · ${skyMl}`
          : tempStr;

    for (const [suffix, text, font] of [
      ["en", enLabel, '700 20px -apple-system, BlinkMacSystemFont, "Inter", sans-serif'],
      ["ml", mlLabel, '700 20px "Noto Sans Malayalam", "Malayalam Sangam MN", sans-serif'],
    ] as const) {
      const id = `wx-pill-${suffix}-${d.id}`;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.font = font;
      const metrics = ctx.measureText(text);
      const padX = 16;
      const w = Math.max(88, Math.ceil(metrics.width) + padX * 2);
      const h = 38;
      canvas.width = w;
      canvas.height = h;
      const r = 19;
      ctx.beginPath();
      ctx.moveTo(r, 2);
      ctx.lineTo(w - r, 2);
      ctx.quadraticCurveTo(w - 2, 2, w - 2, r);
      ctx.quadraticCurveTo(w - 2, h - 2, w - r, h - 2);
      ctx.lineTo(r, h - 2);
      ctx.quadraticCurveTo(2, h - 2, 2, r);
      ctx.quadraticCurveTo(2, 2, r, 2);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = border;
      ctx.stroke();

      ctx.font = font;
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, w / 2, h / 2 + 0.5);

      const imgData = ctx.getImageData(0, 0, w, h);
      if (map.hasImage(id)) map.removeImage(id);
      map.addImage(id, imgData, { pixelRatio: 2 });
    }
  }
}
