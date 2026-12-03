import type { DataDrivenPropertyValueSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { DistrictMeta, KiifbSector, ThemeMode } from "./types";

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
  | "icon-tech-park"
  | "icon-solar"
  | "icon-ksrtc"
  | "icon-lighthouse"
  | "icon-ai-camera"
  | "icon-speed-camera"
  | "icon-dam"
  | "icon-mullaperiyar-anim"
  | "icon-festival-anim"
  | "icon-civic-event"
  | "icon-university"
  | "icon-medical-campus"
  | "icon-ecology"
  | "icon-forest"
  | "icon-forest-st"
  | "icon-forest-conflict"
  | "icon-forest-fire"
  | "icon-landslide"
  | "icon-kiifb-school"
  | "icon-kiifb-hospital"
  | "icon-kiifb-road"
  | "icon-kiifb-water"
  | "icon-kiifb-power"
  | "icon-kiifb-infra"
  | "icon-kiifb-stalled"
  | "icon-focus-pin"
  | "icon-vessel-ais"
  | "icon-vessel-port"
  | "icon-vessel-alert"
  | "icon-vessel-sar"
  | "icon-sat-starlink"
  | "icon-sat-station"
  | "icon-sat-isro"
  | "icon-sat-earth";

export type SatelliteIconId =
  | "icon-sat-starlink"
  | "icon-sat-station"
  | "icon-sat-isro"
  | "icon-sat-earth";

export function resolveSatelliteIcon(group: string): SatelliteIconId {
  const g = group.trim().toLowerCase();
  if (g === "station") return "icon-sat-station";
  if (g === "isro") return "icon-sat-isro";
  if (g === "weather" || g === "earth") return "icon-sat-earth";
  return "icon-sat-starlink";
}

export type MaritimeVesselIconId =
  | "icon-vessel-ais"
  | "icon-vessel-port"
  | "icon-vessel-alert"
  | "icon-vessel-sar";

export function resolveMaritimeVesselIcon(eventType: string): MaritimeVesselIconId {
  const t = eventType.trim().toLowerCase();
  if (t === "port_visit" || t.includes("port")) return "icon-vessel-port";
  if (t === "sar_dark" || t === "ais_gap" || t.includes("sar") || t.includes("gap")) {
    return "icon-vessel-sar";
  }
  if (t === "encounter" || t === "loitering" || t.includes("encounter") || t.includes("loiter")) {
    return "icon-vessel-alert";
  }
  return "icon-vessel-ais";
}

export const REGISTERED_MAP_ICON_IDS: readonly MapIconId[] = [
  "icon-aircraft",
  "icon-airport",
  "icon-port",
  "icon-jetty",
  "icon-waste",
  "icon-psu-factory",
  "icon-tech-park",
  "icon-solar",
  "icon-ksrtc",
  "icon-lighthouse",
  "icon-ai-camera",
  "icon-speed-camera",
  "icon-dam",
  "icon-mullaperiyar-anim",
  "icon-festival-anim",
  "icon-civic-event",
  "icon-university",
  "icon-medical-campus",
  "icon-ecology",
  "icon-forest",
  "icon-forest-st",
  "icon-forest-conflict",
  "icon-forest-fire",
  "icon-landslide",
  "icon-kiifb-school",
  "icon-kiifb-hospital",
  "icon-kiifb-road",
  "icon-kiifb-water",
  "icon-kiifb-power",
  "icon-kiifb-infra",
  "icon-kiifb-stalled",
  "icon-focus-pin",
  "icon-vessel-ais",
  "icon-vessel-port",
  "icon-vessel-alert",
  "icon-vessel-sar",
  "icon-sat-starlink",
  "icon-sat-station",
  "icon-sat-isro",
  "icon-sat-earth",
] as const;

export function resolvePoiHoverIconId(layerId: string, props: Record<string, unknown>): string | null {
  switch (layerId) {
    case "kerala-rail-stations-symbol":
      return "icon-rail-station";
    case "live-trains-symbol":
      return String(props.sprite_id ?? "icon-train-express-se");
    case "live-flights-symbol":
      return "icon-aircraft";
    case "live-satellites-symbol":
      return resolveSatelliteIcon(String(props.group ?? "starlink"));
    case "airports-symbol":
      return "icon-airport";
    case "maritime-symbol":
      return ["port", "harbour"].includes(String(props.kind_sub ?? "")) ? "icon-port" : "icon-jetty";
    case "maritime-activity-dot":
      return resolveMaritimeVesselIcon(String(props.event_type ?? "fishing"));
    case "seamarks-lighthouses":
      return "icon-lighthouse";
    case "ksrtc-symbol":
      return "icon-ksrtc-bus";
    case "universities-symbol":
      return String(props.category ?? "").includes("Medical") ? "icon-medical-campus" : "icon-university";
    case "dams-symbol":
      return props.is_mullaperiyar === true || String(props.is_mullaperiyar ?? "") === "true"
        ? "icon-mullaperiyar-anim"
        : "icon-dam";
    case "landslides-symbol":
    case "landslides-dots":
      return "icon-landslide";
    case "ai-cameras-symbol":
    case "ai-cameras-dots":
      return String(props.cam_type ?? "") === "NON_AI" ? "icon-speed-camera" : "icon-ai-camera";
    case "ecology-symbol":
      return "icon-ecology";
    case "forests-symbol": {
      const sub = String(props.kind_sub ?? "");
      if (sub === "st-settlement") return "icon-forest-st";
      if (sub === "encroachment-audit" || sub === "conflict-corridor") return "icon-forest-conflict";
      return "icon-forest";
    }
    case "forest-fires-symbol":
      return "icon-forest-fire";
    case "festivals-symbol":
      return String(props.category ?? "") === "Government Civic Event" ? "icon-civic-event" : "icon-festival-anim";
    case "public-industry-symbol": {
      const sub = String(props.kind_sub ?? "");
      if (sub === "waste") return "icon-waste";
      if (sub === "solar-farm") return "icon-solar";
      if (sub === "industrial-park") return "icon-tech-park";
      return "icon-psu-factory";
    }
    case "kiifb-projects-symbol":
    case "kiifb-projects-dots":
      return resolveKiifbMapIcon(props.sector as KiifbSector | undefined, String(props.status_raw ?? ""));
    default:
      return null;
  }
}

export function buildMaritimeVesselIconExpr(): DataDrivenPropertyValueSpecification<string> {
  return [
    "match",
    ["get", "event_type"],
    "port_visit",
    "icon-vessel-port",
    "sar_dark",
    "icon-vessel-sar",
    "ais_gap",
    "icon-vessel-sar",
    "encounter",
    "icon-vessel-alert",
    "loitering",
    "icon-vessel-alert",
    "icon-vessel-ais",
  ];
}

export const KIIFB_SECTOR_MAP_ICON: Record<KiifbSector, MapIconId> = {
  power: "icon-kiifb-power",
  water: "icon-kiifb-water",
  coastal: "icon-port",
  school: "icon-kiifb-school",
  hospital: "icon-kiifb-hospital",
  road: "icon-kiifb-road",
  forest: "icon-forest",
  it: "icon-tech-park",
  infra: "icon-kiifb-infra",
};

export function resolveKiifbMapIcon(sector: KiifbSector | undefined, statusRaw = ""): MapIconId {
  if (statusRaw.includes("Return")) return "icon-kiifb-stalled";
  return sector ? KIIFB_SECTOR_MAP_ICON[sector] : "icon-kiifb-infra";
}

interface IconSpec {
  id: MapIconId;
  bg: string;
  ring: string;
  fg: string;
  shape: "circle" | "shield" | "triangle" | "pin" | "hex" | "pill";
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
  const isPill = spec.shape === "pill";
  const wPx = isPill ? 104 : 72;
  const hPx = isPill ? 60 : 72;
  const canvas = document.createElement("canvas");
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.save();
  ctx.scale(2, 2);
  ctx.fillStyle = spec.bg;
  ctx.strokeStyle = spec.ring;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (isPill) {
    ctx.beginPath();
    ctx.arc(14.5, 15, 12.5, Math.PI / 2, -Math.PI / 2);
    ctx.arc(37.5, 15, 12.5, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = spec.fg;
    ctx.strokeStyle = spec.fg;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    spec.draw(ctx, spec.fg);
    ctx.restore();
    return ctx.getImageData(0, 0, wPx, hPx);
  }

  if (spec.shape === "triangle") {
    const p = new Path2D("M18 3 L33 30 Q34 32 32 32 L4 32 Q2 32 3 30 Z");
    ctx.fill(p);
    if (spec.id === "icon-landslide") {
      ctx.save();
      ctx.lineWidth = 4.2;
      ctx.lineJoin = "round";
      ctx.strokeStyle = spec.ring;
      ctx.stroke(p);
      ctx.restore();
    } else {
      ctx.stroke(p);
    }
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

  return ctx.getImageData(0, 0, wPx, hPx);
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
      id: "icon-tech-park",
      bg: isDark ? "#60A5FA" : "#1E40AF",
      ring,
      fg,
      shape: "hex",
      draw: (ctx) => {
        strokePath(ctx, "M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4");
        fillCircle(ctx, 12, 12, 1.6);
      },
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
      bg: isDark ? "#38D4DE" : "#154C8A",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => {
        // Original geometric striped coastal lighthouse with lantern dome & twin light beams
        // Twin light beams fanning left & right from lantern room
        strokePath(ctx, "M7.5 6.8 L2.5 5.0 M7.5 8.2 L2.5 10.0 M16.5 6.8 L21.5 5.0 M16.5 8.2 L21.5 10.0", 1.5);
        // Dome cap + lantern room + gallery deck
        fillPath(ctx, "M12 2.2 C10.3 2.2 9.4 3.4 9.4 4.8 H14.6 C14.6 3.4 13.7 2.2 12 2.2 Z");
        strokePath(ctx, "M9.6 4.8 H14.4 V9.2 H9.6 Z", 1.5);
        strokePath(ctx, "M8.0 9.4 H16.0", 1.7);
        // Tapered striped tower body + broad stone base
        strokePath(ctx, "M9.6 9.4 L7.8 20.6 H16.2 L14.4 9.4 Z", 1.6);
        fillPath(ctx, "M9.0 12.6 H15.0 L15.4 15.0 H8.6 Z");
        fillPath(ctx, "M8.2 17.4 H15.8 L16.2 19.6 H7.8 Z");
        strokePath(ctx, "M6.0 21.0 H18.0", 1.9);
      },
    },
    {
      id: "icon-ai-camera",
      bg: isDark ? "#111827" : "#1E293B",
      ring,
      fg: "#FFFFFF",
      shape: "pill",
      draw: (ctx) => {
        // Left: Red-ring white-disc front-facing pole speed-camera symbol (cx=14.5, cy=15)
        ctx.fillStyle = "#C81E00";
        fillCircle(ctx, 14.5, 15, 10.4);
        ctx.fillStyle = "#FFFFFF";
        fillCircle(ctx, 14.5, 15, 7.5);
        ctx.fillStyle = "#18181B";
        fillPath(
          ctx,
          "M9.8 10.7 H19.2 A1.2 1.2 0 0 1 20.4 11.9 V13.7 H19.5 V16.9 A1.1 1.1 0 0 1 18.4 18.0 H15.6 V20.3 H13.4 V18.0 H10.6 A1.1 1.1 0 0 1 9.5 16.9 V13.7 H8.6 V11.9 A1.2 1.2 0 0 1 9.8 10.7 Z",
        );
        ctx.fillStyle = "#FFFFFF";
        fillCircle(ctx, 14.5, 14.7, 2.2);
        // Right: Crisp bold "AI" next to the speed-camera symbol
        ctx.strokeStyle = "#FFFFFF";
        strokePath(ctx, "M28.2 20.0 L32.0 10.0 L35.8 20.0 M29.4 17.0 H34.6", 2.3);
        strokePath(ctx, "M40.0 10.0 V20.0 M38.2 10.0 H41.8 M38.2 20.0 H41.8", 2.3);
      },
    },
    {
      id: "icon-speed-camera",
      bg: "#C81E00",
      ring,
      fg: "#18181B",
      shape: "circle",
      draw: (ctx) => {
        // Standard non-AI speed-camera symbol (red ring, white disc, black front-facing pole camera)
        ctx.fillStyle = "#FFFFFF";
        fillCircle(ctx, 12, 12, 10.8);
        ctx.fillStyle = "#18181B";
        fillPath(
          ctx,
          "M6.0 6.8 H18.0 A1.5 1.5 0 0 1 19.5 8.3 V10.6 H18.4 V14.6 A1.4 1.4 0 0 1 17.0 16.0 H13.4 V19.0 H10.6 V16.0 H7.0 A1.4 1.4 0 0 1 5.6 14.6 V10.6 H4.5 V8.3 A1.5 1.5 0 0 1 6.0 6.8 Z",
        );
        ctx.fillStyle = "#FFFFFF";
        fillCircle(ctx, 12, 12.0, 2.8);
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
      id: "icon-medical-campus",
      bg: isDark ? "#34D399" : "#0F766E",
      ring,
      fg,
      shape: "hex",
      draw: (ctx) => strokePath(ctx, "M12 5v14M5 12h14", 3.2),
    },
    {
      id: "icon-civic-event",
      bg: isDark ? "#FBBF24" : "#B45309",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M8 4h8v5a4 4 0 0 1-8 0V4zM6 5H4v2a3 3 0 0 0 3 3M18 5h2v2a3 3 0 0 1-3 3M12 13v5M8 18h8", 2.1),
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
      bg: "#FFFFFF",
      ring: "#DC2626",
      fg: "#111827",
      shape: "triangle",
      draw: (ctx) => {
        // Steep black cliff slope on left + cascading falling boulders on right (IRC / Vienna Convention sign)
        fillPath(ctx, "M1.6 24.4 L9.6 5.8 L11.0 8.5 L12.0 13.5 L13.8 18.2 L15.6 24.4 Z");
        fillCircle(ctx, 12.6, 8.6, 1.0);
        fillCircle(ctx, 13.9, 10.9, 1.25);
        fillCircle(ctx, 13.2, 13.4, 0.85);
        fillCircle(ctx, 16.2, 14.3, 2.05);
        fillCircle(ctx, 15.8, 18.6, 1.35);
        fillCircle(ctx, 19.3, 18.1, 1.45);
        fillCircle(ctx, 17.2, 22.0, 0.95);
        fillCircle(ctx, 20.6, 22.2, 2.35);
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
      id: "icon-forest-fire",
      bg: isDark ? "#ef4444" : "#dc2626",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => strokePath(ctx, "M12 3c1.6 2.8 4.5 4.8 4.5 8.5a4.5 4.5 0 0 1-9 0c0-1.6.6-3 1.5-4.1.2 1.2 1 2 1.8 2.2C10.5 7.4 11 5 12 3z"),
    },
    {
      id: "icon-mullaperiyar-anim",
      bg: isDark ? "#F5AE52" : "#B84A27",
      ring,
      fg: "#FFFFFF",
      shape: "shield",
      draw: (ctx) => {
        strokePath(ctx, "M4 17l3-11h10l3 11", 2.4);
        strokePath(ctx, "M5 13q3.5-3 7 0t7 0", 2.2);
      },
    },
    {
      id: "icon-festival-anim",
      bg: isDark ? "#E6C96E" : "#A66300",
      ring,
      fg,
      shape: "circle",
      draw: (ctx) => {
        strokePath(ctx, "M4 10l8-6l8 6z", 2.2);
        strokePath(ctx, "M6 10v8M12 10v8M18 10v8M3.5 18.5h17", 2.2);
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

const STATIC_ICON_CACHE = new Map<string, ImageData>();

/**
 * Renders standalone maritime OSINT vessel symbols (MarineTraffic / VesselFinder /
 * Global Fishing Watch / WorldView convention):
 * - `icon-vessel-ais`: pointed AIS directional ship chevron (offshore underway vessel)
 * - `icon-vessel-port`: top-down cargo/vessel hull with deckhouse (docked / port visit)
 * - `icon-vessel-alert`: amber directional ship chevron (loitering / encounter)
 * - `icon-vessel-sar`: crimson Sentinel-1 SAR radar diamond with target reticles (AIS off)
 */
function renderMaritimeVesselIconData(id: MaritimeVesselIconId, theme: ThemeMode): ImageData | null {
  const isDark = theme === "tactical";
  const canvas = document.createElement("canvas");
  canvas.width = 56;
  canvas.height = 56;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.save();
  ctx.scale(2, 2); // 28x28 logical coordinate space
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.shadowColor = isDark ? "rgba(0, 0, 0, 0.72)" : "rgba(15, 23, 42, 0.34)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;

  const outline = isDark ? "#06101a" : "#ffffff";

  if (id === "icon-vessel-port") {
    // Top-down docked ship hull with pointed bow, squared stern & wheelhouse
    const hull = new Path2D("M14 2.5 L19.2 8.8 L19.2 23.2 Q19.2 24.5 17.8 24.5 L10.2 24.5 Q8.8 24.5 8.8 23.2 L8.8 8.8 Z");
    ctx.fillStyle = isDark ? "#34d399" : "#059669";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1;
    ctx.fill(hull);
    ctx.stroke(hull);

    // Clear shadow for crisp interior deckhouse details
    ctx.shadowColor = "transparent";
    ctx.fillStyle = isDark ? "#062c22" : "rgba(255, 255, 255, 0.92)";
    ctx.fillRect(11.3, 17.6, 5.4, 3.6); // aft bridge / wheelhouse
    ctx.fillStyle = isDark ? "rgba(6, 44, 34, 0.55)" : "rgba(255, 255, 255, 0.55)";
    ctx.fillRect(11.6, 11.4, 4.8, 2.2); // forward cargo hatch
    ctx.fillRect(11.6, 14.5, 4.8, 2.0); // midship cargo hatch
  } else if (id === "icon-vessel-ais" || id === "icon-vessel-alert") {
    // Classic MarineTraffic / WorldView pointed AIS vessel arrowhead chevron
    const chevron = new Path2D("M14 2.2 L21.8 23.4 L14 19.2 L6.2 23.4 Z");
    ctx.fillStyle =
      id === "icon-vessel-alert"
        ? isDark
          ? "#fbbf24"
          : "#d97706"
        : isDark
          ? "#22d3ee"
          : "#0891b2";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1;
    ctx.fill(chevron);
    ctx.stroke(chevron);

    // Subtle centerline keel highlight
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = isDark ? "rgba(6, 16, 26, 0.65)" : "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(14, 7.2);
    ctx.lineTo(14, 16.5);
    ctx.stroke();
  } else {
    // Sentinel-1 SAR Dark Vessel (AIS Off): crimson radar diamond + crosshair ticks
    const diamond = new Path2D("M14 4.2 L23.8 14 L14 23.8 L4.2 14 Z");
    ctx.fillStyle = isDark ? "#f87171" : "#dc2626";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.0;
    ctx.fill(diamond);
    ctx.stroke(diamond);

    ctx.shadowColor = "transparent";
    // Center radar echo pip
    ctx.fillStyle = isDark ? "#06101a" : "#ffffff";
    ctx.beginPath();
    ctx.arc(14, 14, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle corner SAR target brackets
    ctx.strokeStyle = isDark ? "#fca5a5" : "#991b1b";
    ctx.lineWidth = 1.5;
    strokePath(ctx, "M14 1.4 V3.6 M14 24.4 V26.6 M1.4 14 H3.6 M24.4 14 H26.6", 1.5);
  }

  ctx.restore();
  return ctx.getImageData(0, 0, 56, 56);
}

const MARITIME_VESSEL_ICONS: readonly MaritimeVesselIconId[] = [
  "icon-vessel-ais",
  "icon-vessel-port",
  "icon-vessel-alert",
  "icon-vessel-sar",
];

const SATELLITE_ICONS: readonly SatelliteIconId[] = [
  "icon-sat-starlink",
  "icon-sat-station",
  "icon-sat-isro",
  "icon-sat-earth",
];

/**
 * Renders crisp HiDPI (56x56 @2x) OSINT satellite glyphs with solar-array wings:
 * - `icon-sat-starlink`: cyan/sky micro-satellite (Starlink / OneWeb)
 * - `icon-sat-station`: bright gold space station with twin solar truss (ISS / Tiangong)
 * - `icon-sat-isro`: emerald/amber ISRO satellite (NavIC / INSAT / Cartosat / EOS)
 * - `icon-sat-earth`: violet weather & Earth-observation satellite
 */
function renderSatelliteIconData(id: SatelliteIconId, theme: ThemeMode): ImageData | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 56;
  canvas.height = 56;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const isDark = theme === "tactical";
  const palette: Record<SatelliteIconId, { wing: string; body: string; glow: string; stroke: string }> = {
    "icon-sat-starlink": {
      wing: isDark ? "#38bdf8" : "#0284c7",
      body: isDark ? "#e0f2fe" : "#0c4a6e",
      glow: "rgba(56, 189, 248, 0.55)",
      stroke: isDark ? "#082f49" : "#ffffff",
    },
    "icon-sat-station": {
      wing: isDark ? "#fbbf24" : "#d97706",
      body: isDark ? "#fef3c7" : "#78350f",
      glow: "rgba(251, 191, 36, 0.65)",
      stroke: isDark ? "#451a03" : "#ffffff",
    },
    "icon-sat-isro": {
      wing: isDark ? "#34d399" : "#059669",
      body: isDark ? "#fb923c" : "#ea580c",
      glow: "rgba(52, 211, 153, 0.6)",
      stroke: isDark ? "#052e16" : "#ffffff",
    },
    "icon-sat-earth": {
      wing: isDark ? "#c084fc" : "#7c3aed",
      body: isDark ? "#f3e8ff" : "#4c1d95",
      glow: "rgba(192, 132, 252, 0.55)",
      stroke: isDark ? "#2e1065" : "#ffffff",
    },
  };
  const pal = palette[id];

  ctx.save();
  ctx.scale(2, 2);
  ctx.translate(14, 14);
  ctx.rotate(-Math.PI / 4);

  if (isDark) {
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 5;
  }

  // Twin solar array wings
  ctx.fillStyle = pal.wing;
  ctx.strokeStyle = pal.stroke;
  ctx.lineWidth = 1.1;
  if (id === "icon-sat-station") {
    // Wide ISS/Tiangong dual solar truss
    ctx.fillRect(-11.5, -3.5, 7.5, 7);
    ctx.strokeRect(-11.5, -3.5, 7.5, 7);
    ctx.fillRect(4, -3.5, 7.5, 7);
    ctx.strokeRect(4, -3.5, 7.5, 7);
    // Truss bar
    ctx.fillStyle = pal.body;
    ctx.fillRect(-4, -1.6, 8, 3.2);
    ctx.fillRect(-2, -4.5, 4, 9);
    ctx.strokeRect(-2, -4.5, 4, 9);
  } else {
    // Compact satellite solar panels + bus
    ctx.fillRect(-10.5, -2.6, 6.8, 5.2);
    ctx.strokeRect(-10.5, -2.6, 6.8, 5.2);
    ctx.fillRect(3.7, -2.6, 6.8, 5.2);
    ctx.strokeRect(3.7, -2.6, 6.8, 5.2);
    // Central spacecraft bus
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.roundRect(-3.4, -3.4, 6.8, 6.8, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
  return ctx.getImageData(0, 0, 56, 56);
}

export function registerCivicMapIcons(map: MapLibreMap, theme: ThemeMode): void {
  const specs = getStaticSpecs(theme);
  for (const spec of specs) {
    const cacheKey = `${theme}:${spec.id}`;
    let imgData = STATIC_ICON_CACHE.get(cacheKey) ?? null;
    if (!imgData) {
      imgData = renderStaticIconData(spec);
      if (imgData) STATIC_ICON_CACHE.set(cacheKey, imgData);
    }
    if (!imgData) continue;
    if (map.hasImage(spec.id)) {
      map.removeImage(spec.id);
    }
    map.addImage(spec.id, imgData, { pixelRatio: 2 });
  }
  for (const vesselIconId of MARITIME_VESSEL_ICONS) {
    const cacheKey = `${theme}:${vesselIconId}`;
    let imgData = STATIC_ICON_CACHE.get(cacheKey) ?? null;
    if (!imgData) {
      imgData = renderMaritimeVesselIconData(vesselIconId, theme);
      if (imgData) STATIC_ICON_CACHE.set(cacheKey, imgData);
    }
    if (!imgData) continue;
    if (map.hasImage(vesselIconId)) {
      map.removeImage(vesselIconId);
    }
    map.addImage(vesselIconId, imgData, { pixelRatio: 2 });
  }
  for (const satIconId of SATELLITE_ICONS) {
    const cacheKey = `${theme}:${satIconId}`;
    let imgData = STATIC_ICON_CACHE.get(cacheKey) ?? null;
    if (!imgData) {
      imgData = renderSatelliteIconData(satIconId, theme);
      if (imgData) STATIC_ICON_CACHE.set(cacheKey, imgData);
    }
    if (!imgData) continue;
    if (map.hasImage(satIconId)) {
      map.removeImage(satIconId);
    }
    map.addImage(satIconId, imgData, { pixelRatio: 2 });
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
 * (bilingual EN/ML) so turning on "Live District Weather & Sky" displays stationary, factual
 * district temperature, cloud cover, and verified rainfall without synthetic canvas streaks.
 */
function drawWeatherGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  raining: boolean,
  cloudPct: number | null,
  isDark: boolean,
): void {
  ctx.save();
  if (raining) {
    // Crisp white rain cloud + sky-blue rain drops
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 1, 6, 0, Math.PI * 2);
    ctx.arc(cx + 2, cy - 4, 7.5, 0, Math.PI * 2);
    ctx.arc(cx + 8, cy - 0.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 6, cy - 1, 14, 6);
    ctx.strokeStyle = "#7DD3FC";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (const dx of [-5, 1, 7]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 8);
      ctx.lineTo(cx + dx - 2.2, cy + 13);
      ctx.stroke();
    }
  } else if (cloudPct === null || cloudPct <= 25) {
    // Vivid golden sun with crisp rays
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 9.2, cy + Math.sin(a) * 9.2);
      ctx.lineTo(cx + Math.cos(a) * 12.2, cy + Math.sin(a) * 12.2);
      ctx.stroke();
    }
  } else if (cloudPct <= 65) {
    // Golden sun peeking behind a crisp cloud
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 5, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDark ? "#E2E8F0" : "#64748B";
    ctx.beginPath();
    ctx.arc(cx - 3, cy + 2, 5.5, 0, Math.PI * 2);
    ctx.arc(cx + 3, cy - 0.5, 6.8, 0, Math.PI * 2);
    ctx.arc(cx + 8.5, cy + 2.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 3.5, cy + 2, 12.5, 5.2);
  } else {
    // Overcast cloud
    ctx.fillStyle = isDark ? "#CBD5E1" : "#475569";
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 1, 5.8, 0, Math.PI * 2);
    ctx.arc(cx + 1.5, cy - 2.5, 7.4, 0, Math.PI * 2);
    ctx.arc(cx + 8, cy + 1, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 5.5, cy + 1, 14, 5.5);
  }
  ctx.restore();
}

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
    const rainingNow = Boolean(d.isRaining && d.rainMm >= 0.5);

    const bg = rainingNow
      ? isDark
        ? "rgba(3, 89, 148, 0.96)"
        : "rgba(3, 105, 161, 0.96)"
      : isDark
        ? "rgba(15, 23, 42, 0.95)"
        : "rgba(255, 255, 255, 0.96)";

    const border = rainingNow
      ? "rgba(125, 211, 252, 0.95)"
      : isDark
        ? "rgba(148, 163, 184, 0.55)"
        : "rgba(15, 23, 42, 0.18)";

    const tempColor = rainingNow || isDark ? "#FFFFFF" : "#0F172A";
    const subColor = rainingNow
      ? "#E0F2FE"
      : isDark
        ? "#CBD5E1"
        : "#475569";
    const dividerColor = rainingNow
      ? "rgba(255, 255, 255, 0.32)"
      : isDark
        ? "rgba(148, 163, 184, 0.35)"
        : "rgba(15, 23, 42, 0.14)";

    const skyEn = rainingNow
      ? `${d.rainMm.toFixed(1)}mm/h`
      : d.cloudPct === null
        ? ""
        : d.cloudPct <= 25
          ? "Clear"
          : d.cloudPct <= 65
            ? "Partly Cloudy"
            : `${d.cloudPct}% Cloud`;
    const skyMl = rainingNow
      ? `${d.rainMm.toFixed(1)}mm മഴ`
      : d.cloudPct === null
        ? ""
        : d.cloudPct <= 25
          ? "തെളിഞ്ഞത്"
          : d.cloudPct <= 65
            ? "ഭാഗിക മേഘം"
            : `${d.cloudPct}% മേഘം`;

    for (const [suffix, condText, tempFont, subFont] of [
      [
        "en",
        skyEn,
        '800 24px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',
        '600 18px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',
      ],
      [
        "ml",
        skyMl,
        '800 24px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',
        '600 17px "Noto Sans Malayalam", "Malayalam Sangam MN", sans-serif',
      ],
    ] as const) {
      const id = `wx-pill-${suffix}-${d.id}`;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.font = tempFont;
      const tempW = Math.ceil(ctx.measureText(tempStr).width);
      ctx.font = subFont;
      const subW = condText ? Math.ceil(ctx.measureText(condText).width) : 0;

      const padL = 14;
      const iconW = 28;
      const gapIconTemp = 8;
      const divGap = condText ? 18 : 0;
      const padR = 16;
      const w = padL + iconW + gapIconTemp + tempW + divGap + subW + padR;
      const h = 52;
      const padShadow = 4;
      canvas.width = w + padShadow * 2;
      canvas.height = h + padShadow * 2;

      const x0 = padShadow;
      const y0 = padShadow;
      const r = h / 2;

      ctx.save();
      ctx.shadowColor = isDark ? "rgba(0, 0, 0, 0.55)" : "rgba(15, 23, 42, 0.22)";
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.moveTo(x0 + r, y0);
      ctx.lineTo(x0 + w - r, y0);
      ctx.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
      ctx.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
      ctx.lineTo(x0 + r, y0 + h);
      ctx.quadraticCurveTo(x0, y0 + h, x0, y0 + r);
      ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(x0 + r, y0);
      ctx.lineTo(x0 + w - r, y0);
      ctx.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
      ctx.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
      ctx.lineTo(x0 + r, y0 + h);
      ctx.quadraticCurveTo(x0, y0 + h, x0, y0 + r);
      ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
      ctx.closePath();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = border;
      ctx.stroke();

      const midY = y0 + h / 2;
      drawWeatherGlyph(ctx, x0 + padL + iconW / 2, midY, rainingNow, d.cloudPct, isDark);

      const tempX = x0 + padL + iconW + gapIconTemp;
      ctx.font = tempFont;
      ctx.fillStyle = tempColor;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(tempStr, tempX, midY + 0.5);

      if (condText) {
        const divX = tempX + tempW + 9;
        ctx.strokeStyle = dividerColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(divX, y0 + 13);
        ctx.lineTo(divX, y0 + h - 13);
        ctx.stroke();

        ctx.font = subFont;
        ctx.fillStyle = subColor;
        ctx.fillText(condText, divX + 9, midY + 0.5);
      }

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      if (map.hasImage(id)) map.removeImage(id);
      map.addImage(id, imgData, { pixelRatio: 2 });
    }
  }
}

export interface RegionLabelDef {
  id: string;
  en: string;
  ml: string;
  lon: number;
  lat: number;
  kind: "home-state" | "neighbor-state" | "sea" | "enclave";
}

export const KERALA_REGION_LABELS: readonly RegionLabelDef[] = [
  {
    id: "kerala",
    en: "KERALA",
    ml: "കേരളം",
    lon: 76.54,
    lat: 10.28,
    kind: "home-state",
  },
  {
    id: "tn-central",
    en: "TAMIL NADU",
    ml: "തമിഴ്‌നാട്",
    lon: 77.52,
    lat: 10.45,
    kind: "neighbor-state",
  },
  {
    id: "tn-south",
    en: "TAMIL NADU",
    ml: "തമിഴ്‌നാട്",
    lon: 77.54,
    lat: 8.86,
    kind: "neighbor-state",
  },
  {
    id: "karnataka",
    en: "KARNATAKA",
    ml: "കർണാടക",
    lon: 75.95,
    lat: 12.36,
    kind: "neighbor-state",
  },
  {
    id: "arabian-sea",
    en: "ARABIAN SEA",
    ml: "അറബിക്കടൽ",
    lon: 75.46,
    lat: 9.55,
    kind: "sea",
  },
  {
    id: "mahe",
    en: "MAHE (PUDUCHERRY)",
    ml: "മാഹി (പുതുച്ചേരി)",
    lon: 75.536,
    lat: 11.701,
    kind: "enclave",
  },
];

/**
 * Step-based MapLibre icon-size expression so regional orientation labels appear at crisp
 * full-legibility scale (>= 0.84x) inside their active zoom window and step cleanly to 0
 * outside it — never rendering micro-scaled text between zoom stops.
 */
export function buildRegionLabelsIconSizeExpr(): DataDrivenPropertyValueSpecification<number> {
  return [
    "step",
    ["zoom"],
    ["match", ["get", "id"], ["mahe", "tn-south"], 0, 0.86],
    7.5,
    ["match", ["get", "id"], "mahe", 0, 0.96],
    8.6,
    ["match", ["get", "id"], "mahe", 0.92, 1.0],
    9.0,
    ["match", ["get", "id"], "kerala", 0, "mahe", 0.95, 0.96],
    10.4,
    ["match", ["get", "id"], "mahe", 0.96, 0],
  ];
}

/**
 * Renders crisp HiDPI bilingual (EN/ML) state, bordering-state, sea & enclave orientation
 * sprites via browser HarfBuzz 2D Canvas so KERALA, TAMIL NADU, KARNATAKA, ARABIAN SEA,
 * and MAHE remain unmistakably legible across Daylight Vector, Tactical Dark & Satellite.
 */
export function registerRegionLabelSprites(map: MapLibreMap, theme: ThemeMode): void {
  const isDark = theme === "tactical";

  for (const r of KERALA_REGION_LABELS) {
    const fg =
      r.kind === "home-state"
        ? isDark
          ? "#5EE2E8"
          : "#074348"
        : r.kind === "sea"
          ? isDark
            ? "#38E8FF"
            : "#0E6078"
          : r.kind === "enclave"
            ? isDark
              ? "#CFA0F0"
              : "#5B2C7A"
            : isDark
              ? "#D5E4F4"
              : "#24353C";

    const halo = isDark ? "rgba(4, 8, 16, 0.98)" : "rgba(251, 252, 249, 0.96)";
    const enTracked =
      r.kind === "enclave" ? r.en : r.en.split("").join("\u200A");
    const enFont =
      r.kind === "home-state"
        ? '800 32px -apple-system, BlinkMacSystemFont, "Inter", sans-serif'
        : r.kind === "sea"
          ? 'italic 700 25px -apple-system, BlinkMacSystemFont, "Inter", sans-serif'
          : r.kind === "enclave"
            ? '700 21px -apple-system, BlinkMacSystemFont, "Inter", sans-serif'
            : '800 26px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    const mlFont =
      r.kind === "home-state"
        ? '800 34px "Noto Sans Malayalam", "Malayalam Sangam MN", sans-serif'
        : r.kind === "enclave"
          ? '700 22px "Noto Sans Malayalam", "Malayalam Sangam MN", sans-serif'
          : '800 27px "Noto Sans Malayalam", "Malayalam Sangam MN", sans-serif';

    for (const [suffix, text, font] of [
      ["en", enTracked, enFont],
      ["ml", r.ml, mlFont],
    ] as const) {
      const id = `reg-lbl-${suffix}-${r.id}`;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.font = font;
      const metrics = ctx.measureText(text);
      const padX = 20;
      const w = Math.max(88, Math.ceil(metrics.width) + padX * 2);
      const h = r.kind === "home-state" ? 58 : 50;
      canvas.width = w;
      canvas.height = h;
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = r.kind === "home-state" ? (isDark ? 9 : 8) : isDark ? 8 : 6.5;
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
 * Loads studio-lit 3D stylized miniature Indian Railways train PNG sprites
 * (pointing North 0 deg) so MapLibre `icon-rotate: ["get", "heading"]` aligns them seamlessly along Kerala's rail tracks.
 */
export function registerTrainSprites(map: MapLibreMap, theme: ThemeMode): void {
  const isDark = theme === "tactical";
  const dirs = ["ne", "se", "sw", "nw"] as const;
  const sprites: Array<{ id: string; url: string }> = [
    ...dirs.map((d) => ({ id: `icon-train-express-${d}`, url: `/rail/train-blue-iso-${d}.png` })),
    ...dirs.map((d) => ({ id: `icon-train-vande-${d}`, url: `/rail/train-vande-iso-${d}.png` })),
    { id: "icon-rail-station", url: "/rail/kerala-railway-station.png" },
    { id: "icon-ksrtc-bus", url: "/rail/ksrtc-aanavandi.png" },
  ];

  // Register lightweight placeholder synchronously so the layer never warns while PNGs load (~15ms)
  for (const { id } of sprites) {
    if (!map.hasImage(id)) {
      const c = document.createElement("canvas");
      c.width = 4;
      c.height = 4;
      const ctx = c.getContext("2d");
      if (ctx) {
        map.addImage(id, ctx.getImageData(0, 0, 4, 4), { pixelRatio: 2 });
      }
    }
  }

  // Load 4-quadrant 3/4 isometric 3D miniature Indian Blue Train & Vande Bharat PNG sprites
  for (const { id, url } of sprites) {
    void map
      .loadImage(url)
      .then((res) => {
        const img = res?.data;
        if (!img) return;
        if (map.hasImage(id)) map.removeImage(id);
        map.addImage(id, img, { pixelRatio: isDark ? 2.4 : 2.6 });
      })
      .catch(() => {
        // Ignore if map was destroyed during async load
      });
  }
}
