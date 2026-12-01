import { scrubPiiText } from "./formatters";
import type { BasemapMode, Language, LayerId, ThemeMode } from "./types";

declare const __ASHAREERI_RELEASE__: string | undefined;

interface TelemetryStackFrame {
  filename: string;
  function: string;
  lineno?: number;
  colno?: number;
}

export type WebVitalMetricName = "LCP" | "CLS" | "INP" | "FCP" | "TTFB";
export type WebVitalRating = "good" | "needs-improvement" | "poor";
export type ViewportClass = "mobile" | "tablet" | "desktop";
export type VitalTargetLandmark =
  | "map-canvas"
  | "layer-rail"
  | "inspector"
  | "top-nav"
  | "search-bar"
  | "footer"
  | "document";
export type NetEffectiveType = "slow-2g" | "2g" | "3g" | "4g" | "unknown";
export type MemGbBucket = 1 | 2 | 4 | 8;
export type CpuBucket = "1-2" | "3-4" | "5-8" | "9+";
export type ClientFetchFailureKind = "http_error" | "timeout_or_network" | "slow_response";

export interface CoarseDeviceContext {
  net_type?: NetEffectiveType;
  mem_gb_bucket?: MemGbBucket;
  cpu_bucket?: CpuBucket;
}

export interface BootWaterfallMetrics {
  dns_ms?: number;
  tcp_tls_ms?: number;
  ttfb_ms?: number;
  dom_parse_ms?: number;
  map_load_ms?: number;
}

export interface SendBatchOutcome {
  telemetryEnabled?: boolean;
}

export interface DiagnosticsReporterOptions {
  endpoint?: string;
  distinctId?: string;
  releaseVersion?: string;
  disabled?: boolean;
  flushIntervalMs?: number;
  maxBatchSize?: number;
  maxExceptionsPerSession?: number;
  maxFetchIssuesPerSession?: number;
  getPathname?: () => string;
  getViewportClass?: () => ViewportClass;
  getDeviceContext?: () => CoarseDeviceContext;
  sendImpl?: (url: string, body: string) => Promise<SendBatchOutcome | void> | SendBatchOutcome | void;
}

export interface DiagnosticsReporter {
  captureException: (
    error: unknown,
    opts?: { handled?: boolean; typeOverride?: string; webglReason?: string },
  ) => void;
  captureWebVital: (
    metricName: WebVitalMetricName,
    value: number,
    vitalTarget?: VitalTargetLandmark,
  ) => void;
  captureMapReady: (
    durationMs: number,
    layerCount: number,
    basemap: BasemapMode,
    theme: ThemeMode,
    waterfall?: BootWaterfallMetrics,
  ) => void;
  captureLayerToggle: (layerId: LayerId, enabled: boolean, locale: Language) => void;
  captureLayerPreset: (presetMode: "all" | "none" | "default", locale: Language) => void;
  captureLocaleChange: (locale: Language) => void;
  captureViewChange: (change: {
    viewToggle: "theme" | "basemap" | "terrain" | "globe";
    theme?: ThemeMode;
    basemap?: BasemapMode;
    enabled?: boolean;
    locale?: Language;
  }) => void;
  captureRtiPrinted: (locale: Language) => void;
  captureClientFetchIssue: (
    resourceBucket: string,
    httpStatus: number,
    durationMs: number,
    failureKind: ClientFetchFailureKind,
  ) => void;
  captureJankSummary: (longTaskCount: number, maxLongTaskMs: number) => void;
  captureSearchHealth: (totalResultCount: number, durationMs: number) => void;
  captureDistrictExplored: (rawDistrict: string | null | undefined, rawEntityKind?: string) => void;
  recordDatasetFetch: (resourceBucket: string, durationMs: number, ok: boolean) => void;
  flushDatasetFetchSummary: () => void;
  flush: () => Promise<void>;
}

const CLOSED_RESOURCE_BUCKET_PATTERN =
  "(?:\\/data\\/[a-z0-9._-]{1,48}\\.(?:json|geojson)|\\/api\\/(?:health|geocode|reverse|telemetry|radar|kerala-weather|imd-radar|skycam|poi-photo|flights|flight-route|airport-flights|marine|pwd\\/dlp|pwd\\/mvt)|tile:(?:openfreemap|pwd-mvt|satellite|terrain|openseamap|radar))";
const SAFE_RESOURCE_BUCKET_RE = new RegExp(`^${CLOSED_RESOURCE_BUCKET_PATTERN}$`);
const CLOSED_KERALA_DISTRICT_PATTERN =
  "(?:thiruvananthapuram|kollam|pathanamthitta|alappuzha|kottayam|idukki|ernakulam|thrissur|palakkad|malappuram|kozhikode|wayanad|kannur|kasaragod)";
const SAFE_BREADCRUMB_RE = new RegExp(
  `^(?:map:ready:(?:vector|satellite)|layer:[a-z0-9-]{2,40}:(?:on|off)|preset:(?:all|none|default)|locale:(?:en|ml)|view:(?:daylight|tactical|vector|satellite|terrain|globe)|rti:print:(?:en|ml)|district:${CLOSED_KERALA_DISTRICT_PATTERN}|fetch_err:${CLOSED_RESOURCE_BUCKET_PATTERN}:\\d{1,3})$`,
);

const KERALA_DISTRICT_ALIASES: Readonly<Record<string, string>> = {
  thiruvananthapuram: "thiruvananthapuram",
  trivandrum: "thiruvananthapuram",
  "തിരുവനന്തപുരം": "thiruvananthapuram",
  kollam: "kollam",
  quilon: "kollam",
  "കൊല്ലം": "kollam",
  pathanamthitta: "pathanamthitta",
  "പത്തനംതിട്ട": "pathanamthitta",
  alappuzha: "alappuzha",
  alleppey: "alappuzha",
  "ആലപ്പുഴ": "alappuzha",
  kottayam: "kottayam",
  "കോട്ടയം": "kottayam",
  idukki: "idukki",
  "ഇടുക്കി": "idukki",
  ernakulam: "ernakulam",
  kochi: "ernakulam",
  cochin: "ernakulam",
  "എറണാകുളം": "ernakulam",
  thrissur: "thrissur",
  trichur: "thrissur",
  "തൃശ്ശൂർ": "thrissur",
  "തൃശൂർ": "thrissur",
  palakkad: "palakkad",
  palghat: "palakkad",
  "പാലക്കാട്": "palakkad",
  malappuram: "malappuram",
  "മലപ്പുറം": "malappuram",
  kozhikode: "kozhikode",
  calicut: "kozhikode",
  "കോഴിക്കോട്": "kozhikode",
  wayanad: "wayanad",
  "വയനാട്": "wayanad",
  kannur: "kannur",
  cannanore: "kannur",
  "കണ്ണൂർ": "kannur",
  kasaragod: "kasaragod",
  kasargod: "kasaragod",
  "കാസർഗോഡ്": "kasaragod",
  "കാസർകോട്": "kasaragod",
};

function normalizeKeralaDistrictSlug(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\bdistrict\b/g, "")
    .replace(/ജില്ല/g, "")
    .replace(/[.,()/-]/g, " ")
    .trim();
  if (!cleaned) return null;
  if (KERALA_DISTRICT_ALIASES[cleaned]) return KERALA_DISTRICT_ALIASES[cleaned]!;
  for (const token of cleaned.split(/\s+/)) {
    if (KERALA_DISTRICT_ALIASES[token]) return KERALA_DISTRICT_ALIASES[token]!;
  }
  return null;
}

function normalizeCoarseEntityKind(rawKind: string | undefined): string | undefined {
  if (!rawKind) return undefined;
  const k = rawKind.trim().toLowerCase();
  if (k === "kiifb-project" || k === "kiifb-corridor" || k === "kiifb") return "kiifb";
  if (k === "pwd-road" || k === "nhai-highway" || k === "road") return "road";
  if (k === "public-industry" || k === "industry") return "industry";
  if (k === "ai-camera" || k === "camera") return "camera";
  const direct = new Set([
    "ward",
    "lsgi",
    "taluk",
    "dam",
    "airport",
    "maritime",
    "ksrtc",
    "university",
    "ecology",
    "forest",
    "festival",
    "landslide",
    "weather",
    "aircraft",
    "train",
    "place",
    "district",
  ]);
  return direct.has(k) ? k : undefined;
}

function cleanFrameFilename(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "<anonymous>";
  let pathOnly = trimmed;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      pathOnly = new URL(trimmed).pathname || "/";
    } catch {
      pathOnly = trimmed.split(/[?#]/, 1)[0] || "<anonymous>";
    }
  } else {
    pathOnly = trimmed.split(/[?#]/, 1)[0] || "<anonymous>";
  }
  return scrubPiiText(pathOnly).slice(0, 120) || "<anonymous>";
}

function parseErrorStackFrames(stack: string | undefined): TelemetryStackFrame[] {
  if (!stack || typeof stack !== "string") return [];
  const frames: TelemetryStackFrame[] = [];
  const lines = stack.split("\n").slice(0, 20);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const v8Named = line.match(/^at\s+([^\s(]+)\s+\((.+):(\d+):(\d+)\)$/);
    if (v8Named) {
      frames.push({
        function: scrubPiiText(v8Named[1]!).slice(0, 80) || "<anonymous>",
        filename: cleanFrameFilename(v8Named[2]!),
        lineno: Number(v8Named[3]),
        colno: Number(v8Named[4]),
      });
      if (frames.length >= 12) break;
      continue;
    }

    const v8Anon = line.match(/^at\s+(.+):(\d+):(\d+)$/);
    if (v8Anon && !v8Anon[1]!.includes("(")) {
      frames.push({
        function: "<anonymous>",
        filename: cleanFrameFilename(v8Anon[1]!),
        lineno: Number(v8Anon[2]),
        colno: Number(v8Anon[3]),
      });
      if (frames.length >= 12) break;
      continue;
    }

    const gecko = line.match(/^([^@]*)@(.+):(\d+):(\d+)$/);
    if (gecko) {
      frames.push({
        function: scrubPiiText(gecko[1]!.trim() || "<anonymous>").slice(0, 80) || "<anonymous>",
        filename: cleanFrameFilename(gecko[2]!),
        lineno: Number(gecko[3]),
        colno: Number(gecko[4]),
      });
      if (frames.length >= 12) break;
    }
  }

  return frames;
}

function extractErrorDetails(error: unknown): { name: string; message: string; stack?: string } {
  if (error instanceof Error) {
    return {
      name: error.name || "UnhandledClientError",
      message: error.message || error.name || "Unhandled client exception",
      stack: error.stack,
    };
  }
  if (error && typeof error === "object") {
    const rec = error as { name?: unknown; message?: unknown; stack?: unknown };
    return {
      name: typeof rec.name === "string" && rec.name.trim() ? rec.name.trim() : "UnhandledClientError",
      message:
        typeof rec.message === "string" && rec.message.trim()
          ? rec.message.trim()
          : "Unhandled client exception",
      stack: typeof rec.stack === "string" ? rec.stack : undefined,
    };
  }
  if (typeof error === "string" && error.trim()) {
    return { name: "UnhandledClientError", message: error.trim() };
  }
  return { name: "UnhandledClientError", message: "Unhandled rejection or runtime exception" };
}

function rateWebVital(name: WebVitalMetricName, val: number): WebVitalRating {
  if (name === "LCP") return val <= 2500 ? "good" : val <= 4000 ? "needs-improvement" : "poor";
  if (name === "CLS") return val <= 0.1 ? "good" : val <= 0.25 ? "needs-improvement" : "poor";
  if (name === "INP") return val <= 200 ? "good" : val <= 500 ? "needs-improvement" : "poor";
  if (name === "FCP") return val <= 1800 ? "good" : val <= 3000 ? "needs-improvement" : "poor";
  return val <= 800 ? "good" : val <= 1800 ? "needs-improvement" : "poor";
}

function detectViewportClass(): ViewportClass {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth || 1280;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

function detectCoarseDeviceContext(): CoarseDeviceContext {
  if (typeof navigator === "undefined") return {};
  const nav = navigator as Navigator & {
    connection?: { effectiveType?: string };
    deviceMemory?: number;
  };
  const ctx: CoarseDeviceContext = {};
  const eff = nav.connection?.effectiveType;
  if (eff === "slow-2g" || eff === "2g" || eff === "3g" || eff === "4g") {
    ctx.net_type = eff;
  }
  if (typeof nav.deviceMemory === "number" && Number.isFinite(nav.deviceMemory)) {
    const dm = nav.deviceMemory;
    ctx.mem_gb_bucket = dm <= 1 ? 1 : dm <= 2 ? 2 : dm <= 4 ? 4 : 8;
  }
  if (typeof nav.hardwareConcurrency === "number" && Number.isFinite(nav.hardwareConcurrency)) {
    const hc = nav.hardwareConcurrency;
    ctx.cpu_bucket = hc <= 2 ? "1-2" : hc <= 4 ? "3-4" : hc <= 8 ? "5-8" : "9+";
  }
  return ctx;
}

export function readNavigationWaterfall(mapReadyDurationMs: number): BootWaterfallMetrics {
  const out: BootWaterfallMetrics = {
    map_load_ms: Math.max(0, Math.round(mapReadyDurationMs)),
  };
  if (typeof performance === "undefined" || typeof performance.getEntriesByType !== "function") {
    return out;
  }
  try {
    const nav = (performance.getEntriesByType("navigation") as PerformanceNavigationTiming[] | undefined)?.[0];
    if (!nav) return out;
    if (nav.domainLookupEnd >= nav.domainLookupStart) {
      out.dns_ms = Math.max(0, Math.round(nav.domainLookupEnd - nav.domainLookupStart));
    }
    if (nav.connectEnd >= nav.connectStart) {
      out.tcp_tls_ms = Math.max(0, Math.round(nav.connectEnd - nav.connectStart));
    }
    if (nav.responseStart > 0) {
      out.ttfb_ms = Math.max(0, Math.round(nav.responseStart));
    }
    if (nav.domInteractive >= nav.responseEnd && nav.responseEnd > 0) {
      out.dom_parse_ms = Math.max(0, Math.round(nav.domInteractive - nav.responseEnd));
    }
  } catch {
    // Ignore unsupported Navigation Timing environments
  }
  return out;
}

function classifyElementLandmark(node: unknown): VitalTargetLandmark {
  if (typeof Element === "undefined" || !(node instanceof Element)) return "document";
  let cur: Element | null = node;
  for (let depth = 0; cur && depth < 8; depth += 1) {
    const tag = cur.tagName.toLowerCase();
    const cls = typeof cur.className === "string" ? cur.className.toLowerCase() : "";
    const id = (cur.id || "").toLowerCase();
    if (tag === "canvas" || cls.includes("maplibregl") || id.includes("map")) return "map-canvas";
    if (tag === "input" || cls.includes("search") || id.includes("search")) return "search-bar";
    if (tag === "aside" || cls.includes("inspector") || id.includes("inspector")) return "inspector";
    if (tag === "nav" || cls.includes("rail") || id.includes("layer")) return "layer-rail";
    if (tag === "header" || cls.includes("header") || cls.includes("topbar")) return "top-nav";
    if (tag === "footer" || cls.includes("footer")) return "footer";
    cur = cur.parentElement;
  }
  return "document";
}

function safeCurrentPathname(_rawPath: string): string {
  return "/";
}

function defaultReleaseVersion(): string | undefined {
  return typeof __ASHAREERI_RELEASE__ === "string" && __ASHAREERI_RELEASE__.trim()
    ? __ASHAREERI_RELEASE__.trim()
    : undefined;
}

function isEnvTelemetryDisabled(): boolean {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
    const flag = String(metaEnv?.VITE_DISABLE_TELEMETRY ?? "").trim().toLowerCase();
    return flag === "true" || flag === "1";
  } catch {
    return false;
  }
}

async function defaultSendBatch(url: string, body: string): Promise<SendBatchOutcome | void> {
  const isHidden = typeof document !== "undefined" && document.visibilityState === "hidden";
  if (isHidden && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(url, blob)) {
        return;
      }
    } catch {
      // Fall back to keepalive fetch
    }
  }
  if (typeof fetch === "function") {
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
        credentials: "omit",
      });
      if (resp.status === 404 || resp.status === 405) {
        return { telemetryEnabled: false };
      }
      if (resp.ok) {
        const ct = (resp.headers.get("content-type") ?? "").toLowerCase();
        if (!ct.includes("application/json")) {
          // Static SPA fallback host returning 200 text/html /index.html -> mute beacons
          return { telemetryEnabled: false };
        }
        const data = (await resp.json().catch(() => null)) as { telemetry_enabled?: unknown } | null;
        if (!data || data.telemetry_enabled === false) {
          return { telemetryEnabled: false };
        }
      }
    } catch {
      // Never throw on background telemetry flush
    }
  }
}

/**
 * Ephemeral, zero-cookie, zero-localStorage browser diagnostics reporter.
 * Scrubs PII client-side (`scrubPiiText`) before serialization and posts strictly allowlisted
 * crash, Core Web Vitals, boot waterfall, fetch/tile failure, jank, and coarse layer/locale events
 * to same-origin `/api/telemetry-ingest`. Automatically silences itself on forks where
 * `POSTHOG_PROJECT_KEY` is unconfigured or `VITE_DISABLE_TELEMETRY=true`.
 */
export function createDiagnosticsReporter(opts?: DiagnosticsReporterOptions): DiagnosticsReporter {
  const endpoint = opts?.endpoint ?? "/api/telemetry-ingest";
  const distinctId =
    opts?.distinctId ??
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "00000000-0000-4000-8000-000000000000");
  const releaseVersion = opts?.releaseVersion ?? defaultReleaseVersion();
  const flushIntervalMs = opts?.flushIntervalMs ?? 2500;
  const maxBatchSize = opts?.maxBatchSize ?? 20;
  const maxExceptions = opts?.maxExceptionsPerSession ?? 15;
  const maxFetchIssues = opts?.maxFetchIssuesPerSession ?? 10;
  const getPathname =
    opts?.getPathname ?? (() => (typeof window !== "undefined" ? window.location.pathname : "/"));
  const getViewport = opts?.getViewportClass ?? detectViewportClass;
  const getDeviceContext = opts?.getDeviceContext ?? detectCoarseDeviceContext;
  const sendImpl = opts?.sendImpl ?? defaultSendBatch;

  let muted = Boolean(opts?.disabled ?? isEnvTelemetryDisabled());
  let queue: Array<Record<string, unknown>> = [];
  let breadcrumbs: Array<{ step: string; ts: string }> = [];
  const exploredDistricts = new Set<string>();
  let datasetsOk = 0;
  let datasetsFailed = 0;
  let totalDatasetFetchMs = 0;
  let maxDatasetFetchMs = 0;
  let slowestDatasetBucket = "";
  let datasetSummaryEmitted = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let exceptionCount = 0;
  let fetchIssueCount = 0;
  let searchHealthCount = 0;

  const pushBreadcrumb = (rawStep: string) => {
    if (muted) return;
    const candidate = rawStep.trim().toLowerCase().slice(0, 64);
    if (!SAFE_BREADCRUMB_RE.test(candidate)) return;
    breadcrumbs.push({ step: candidate, ts: new Date().toISOString() });
    if (breadcrumbs.length > 8) {
      breadcrumbs = breadcrumbs.slice(-8);
    }
  };

  const flush = async (): Promise<void> => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (muted) {
      queue = [];
      return;
    }
    while (queue.length > 0 && !muted) {
      const chunk = queue.slice(0, maxBatchSize);
      queue = queue.slice(maxBatchSize);
      try {
        const outcome = await sendImpl(endpoint, JSON.stringify({ events: chunk }));
        if (outcome && outcome.telemetryEnabled === false) {
          muted = true;
          queue = [];
          break;
        }
      } catch {
        // Never throw from background diagnostics flush
      }
    }
  };

  const scheduleFlush = () => {
    if (muted) return;
    if (queue.length >= maxBatchSize) {
      void flush();
      return;
    }
    if (timer === null) {
      timer = setTimeout(() => {
        timer = null;
        void flush();
      }, flushIntervalMs);
    }
  };

  const enqueue = (item: Record<string, unknown>) => {
    if (muted) return;
    const devCtx = getDeviceContext();
    queue.push({
      ...devCtx,
      ...(releaseVersion ? { release_version: releaseVersion } : {}),
      ...item,
      distinct_id: distinctId,
      pathname: safeCurrentPathname(getPathname()),
      viewport_class: getViewport(),
    });
    scheduleFlush();
  };

  return {
    captureException: (error, excOpts) => {
      if (exceptionCount >= maxExceptions) return;
      exceptionCount += 1;

      const details = extractErrorDetails(error);
      const excType = scrubPiiText(excOpts?.typeOverride ?? details.name).slice(0, 80) || "Error";
      const excVal = scrubPiiText(details.message).slice(0, 300) || "Unhandled client exception";
      const frames = parseErrorStackFrames(details.stack);

      enqueue({
        event: "$exception",
        exception_type: excType,
        exception_value: excVal,
        handled: Boolean(excOpts?.handled),
        frames,
        ...(breadcrumbs.length > 0 ? { steps: [...breadcrumbs] } : {}),
        ...(excOpts?.webglReason
          ? { webgl_reason: scrubPiiText(excOpts.webglReason).slice(0, 120) }
          : {}),
      });
    },
    captureWebVital: (metricName, value, vitalTarget) => {
      if (!Number.isFinite(value) || value < 0 || value > 600_000) return;
      enqueue({
        event: "$web_vitals",
        metric_name: metricName,
        metric_value: Math.round(value * 1000) / 1000,
        metric_rating: rateWebVital(metricName, value),
        ...(vitalTarget ? { vital_target: vitalTarget } : {}),
      });
    },
    captureMapReady: (durationMs, layerCount, basemap, theme, waterfall) => {
      if (!Number.isFinite(durationMs) || durationMs < 0) return;
      const wf = waterfall ?? readNavigationWaterfall(durationMs);
      pushBreadcrumb(`map:ready:${basemap}`);
      enqueue({
        event: "ashareeri_map_ready",
        duration_ms: Math.round(durationMs),
        layer_count: Math.max(0, Math.min(64, Math.round(layerCount))),
        basemap,
        theme,
        ...wf,
      });
    },
    captureLayerToggle: (layerId, enabled, locale) => {
      pushBreadcrumb(`layer:${layerId}:${enabled ? "on" : "off"}`);
      enqueue({
        event: "ashareeri_layer_toggled",
        layer_id: layerId,
        enabled,
        locale,
      });
    },
    captureLayerPreset: (presetMode, locale) => {
      pushBreadcrumb(`preset:${presetMode}`);
      enqueue({
        event: "ashareeri_layer_toggled",
        preset_mode: presetMode,
        locale,
      });
    },
    captureLocaleChange: (locale) => {
      pushBreadcrumb(`locale:${locale}`);
      enqueue({
        event: "ashareeri_locale_changed",
        locale,
      });
    },
    captureViewChange: (change) => {
      const bc =
        change.viewToggle === "theme" && change.theme
          ? `view:${change.theme}`
          : change.viewToggle === "basemap" && change.basemap
            ? `view:${change.basemap}`
            : `view:${change.viewToggle}`;
      pushBreadcrumb(bc);
      enqueue({
        event: "ashareeri_view_changed",
        view_toggle: change.viewToggle,
        ...(change.theme ? { theme: change.theme } : {}),
        ...(change.basemap ? { basemap: change.basemap } : {}),
        ...(typeof change.enabled === "boolean" ? { enabled: change.enabled } : {}),
        ...(change.locale ? { locale: change.locale } : {}),
      });
    },
    captureRtiPrinted: (locale) => {
      pushBreadcrumb(`rti:print:${locale}`);
      enqueue({
        event: "ashareeri_rti_printed",
        locale,
      });
    },
    captureClientFetchIssue: (resourceBucket, httpStatus, durationMs, failureKind) => {
      if (fetchIssueCount >= maxFetchIssues) return;
      const cleanBucket = resourceBucket.trim().toLowerCase();
      if (!SAFE_RESOURCE_BUCKET_RE.test(cleanBucket)) return;
      fetchIssueCount += 1;
      const cleanStatus = Math.max(0, Math.min(599, Math.round(httpStatus || 0)));
      pushBreadcrumb(`fetch_err:${cleanBucket}:${cleanStatus}`);
      enqueue({
        event: "ashareeri_client_fetch_issue",
        resource_bucket: cleanBucket,
        http_status: cleanStatus,
        duration_ms: Math.max(0, Math.round(durationMs || 0)),
        failure_kind: failureKind,
      });
    },
    captureJankSummary: (longTaskCount, maxLongTaskMs) => {
      if (!Number.isFinite(longTaskCount) || longTaskCount <= 0) return;
      enqueue({
        event: "ashareeri_jank_summary",
        long_task_count: Math.min(10_000, Math.round(longTaskCount)),
        max_long_task_ms: Math.max(0, Math.min(600_000, Math.round(maxLongTaskMs || 0))),
      });
    },
    captureSearchHealth: (totalResultCount, durationMs) => {
      if (searchHealthCount >= 15) return;
      searchHealthCount += 1;
      const bucket = totalResultCount <= 0 ? "0" : totalResultCount <= 3 ? "1-3" : "4+";
      enqueue({
        event: "ashareeri_search_health",
        result_bucket: bucket,
        duration_ms: Math.max(0, Math.round(durationMs || 0)),
      });
    },
    captureDistrictExplored: (rawDistrict, rawEntityKind) => {
      if (muted || exploredDistricts.size >= 14) return;
      const slug = normalizeKeralaDistrictSlug(rawDistrict);
      if (!slug || exploredDistricts.has(slug)) return;
      exploredDistricts.add(slug);
      pushBreadcrumb(`district:${slug}`);
      const kind = normalizeCoarseEntityKind(rawEntityKind);
      enqueue({
        event: "ashareeri_district_explored",
        kerala_district: slug,
        ...(kind ? { entity_kind: kind } : {}),
      });
    },
    recordDatasetFetch: (resourceBucket, durationMs, ok) => {
      if (muted) return;
      const cleanBucket = resourceBucket.trim().toLowerCase();
      if (!SAFE_RESOURCE_BUCKET_RE.test(cleanBucket)) return;
      const dur = Math.max(0, Math.round(durationMs || 0));
      if (ok) datasetsOk += 1;
      else datasetsFailed += 1;
      totalDatasetFetchMs += dur;
      if (dur >= maxDatasetFetchMs) {
        maxDatasetFetchMs = dur;
        slowestDatasetBucket = cleanBucket;
      }
    },
    flushDatasetFetchSummary: () => {
      if (muted || datasetSummaryEmitted || datasetsOk + datasetsFailed === 0) return;
      datasetSummaryEmitted = true;
      enqueue({
        event: "ashareeri_data_fetch_summary",
        datasets_ok: Math.min(64, datasetsOk),
        datasets_failed: Math.min(64, datasetsFailed),
        total_fetch_ms: Math.min(600_000, totalDatasetFetchMs),
        max_fetch_ms: Math.min(600_000, maxDatasetFetchMs),
        ...(slowestDatasetBucket ? { slowest_resource: slowestDatasetBucket } : {}),
      });
    },
    flush,
  };
}

export const diagnostics: DiagnosticsReporter = createDiagnosticsReporter();

let browserHooksInstalled = false;

/**
 * Installs one-time window crash listeners, Core Web Vitals observers (`TTFB`, `FCP`, `LCP`, `CLS`, `INP`)
 * with static UI landmark attribution (`vital_target`), and main-thread `longtask` jank observation.
 */
export function initBrowserTelemetry(): void {
  if (browserHooksInstalled || typeof window === "undefined") return;
  browserHooksInstalled = true;

  window.addEventListener("error", (ev) => {
    const err = ev.error ?? { name: "WindowScriptError", message: ev.message || "Window script error" };
    diagnostics.captureException(err, { handled: false });
  });

  window.addEventListener("unhandledrejection", (ev) => {
    diagnostics.captureException(ev.reason, {
      handled: false,
      typeOverride: ev.reason instanceof Error ? ev.reason.name : "UnhandledPromiseRejection",
    });
  });

  let fcpReported = false;
  let latestLcp = 0;
  let latestLcpTarget: VitalTargetLandmark = "document";
  let lcpReported = false;
  let clsTotal = 0;
  let worstClsShift = 0;
  let worstClsTarget: VitalTargetLandmark = "document";
  let clsReported = false;
  let worstInp = 0;
  let worstInpTarget: VitalTargetLandmark = "document";
  let inpReported = false;
  let longTaskCount = 0;
  let maxLongTaskMs = 0;
  let jankReported = false;

  let paintObs: PerformanceObserver | null = null;
  let lcpObs: PerformanceObserver | null = null;
  let clsObs: PerformanceObserver | null = null;
  let inpObs: PerformanceObserver | null = null;
  let longTaskObs: PerformanceObserver | null = null;

  if (typeof PerformanceObserver !== "undefined") {
    try {
      const navEntries = performance.getEntriesByType?.("navigation") as PerformanceNavigationTiming[] | undefined;
      if (navEntries && navEntries[0] && navEntries[0].responseStart > 0) {
        diagnostics.captureWebVital("TTFB", navEntries[0].responseStart, "document");
      }
    } catch {
      // Ignore unsupported Navigation Timing
    }

    try {
      paintObs = new PerformanceObserver((list) => {
        if (fcpReported) return;
        for (const entry of list.getEntries()) {
          if (entry.name === "first-contentful-paint" && entry.startTime > 0) {
            fcpReported = true;
            diagnostics.captureWebVital("FCP", entry.startTime, "document");
            paintObs?.disconnect();
            break;
          }
        }
      });
      paintObs.observe({ type: "paint", buffered: true });
    } catch {
      paintObs = null;
    }

    try {
      lcpObs = new PerformanceObserver((list) => {
        const entries = list.getEntries() as Array<PerformanceEntry & { element?: unknown }>;
        const last = entries[entries.length - 1];
        if (last) {
          latestLcp = last.startTime;
          latestLcpTarget = classifyElementLandmark(last.element);
        }
      });
      lcpObs.observe({ type: "largest-contentful-paint", buffered: true });
    } catch {
      lcpObs = null;
    }

    try {
      clsObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Array<
          PerformanceEntry & {
            hadRecentInput?: boolean;
            value?: number;
            sources?: Array<{ node?: unknown }>;
          }
        >) {
          if (!entry.hadRecentInput && typeof entry.value === "number") {
            clsTotal += entry.value;
            if (entry.value >= worstClsShift) {
              worstClsShift = entry.value;
              worstClsTarget = classifyElementLandmark(entry.sources?.[0]?.node);
            }
          }
        }
      });
      clsObs.observe({ type: "layout-shift", buffered: true });
    } catch {
      clsObs = null;
    }

    try {
      inpObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Array<
          PerformanceEntry & { interactionId?: number; target?: unknown }
        >) {
          if (entry.interactionId && entry.duration > worstInp) {
            worstInp = entry.duration;
            worstInpTarget = classifyElementLandmark(entry.target);
          }
        }
      });
      inpObs.observe({ type: "event", buffered: true, durationThreshold: 40 } as PerformanceObserverInit);
    } catch {
      inpObs = null;
    }

    try {
      longTaskObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration >= 50) {
            longTaskCount += 1;
            if (entry.duration > maxLongTaskMs) {
              maxLongTaskMs = entry.duration;
            }
          }
        }
      });
      longTaskObs.observe({ type: "longtask", buffered: true });
    } catch {
      longTaskObs = null;
    }
  }

  const finalizeAndFlush = () => {
    if (!lcpReported && latestLcp > 0) {
      lcpReported = true;
      diagnostics.captureWebVital("LCP", latestLcp, latestLcpTarget);
      lcpObs?.disconnect();
    }
    if (!clsReported) {
      clsReported = true;
      diagnostics.captureWebVital("CLS", clsTotal, worstClsTarget);
      clsObs?.disconnect();
    }
    if (!inpReported && worstInp > 0) {
      inpReported = true;
      diagnostics.captureWebVital("INP", worstInp, worstInpTarget);
      inpObs?.disconnect();
    }
    if (!jankReported && longTaskCount > 0) {
      jankReported = true;
      diagnostics.captureJankSummary(longTaskCount, maxLongTaskMs);
      longTaskObs?.disconnect();
    }
    diagnostics.flushDatasetFetchSummary();
    void diagnostics.flush();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      finalizeAndFlush();
    }
  });
  window.addEventListener("pagehide", finalizeAndFlush);
}
