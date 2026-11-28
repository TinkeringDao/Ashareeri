import { scrubPiiText } from "./formatters";
import type { BasemapMode, Language, LayerId, ThemeMode } from "./types";

interface TelemetryStackFrame {
  filename: string;
  function: string;
  lineno?: number;
  colno?: number;
}

export type WebVitalMetricName = "LCP" | "CLS" | "INP" | "FCP" | "TTFB";
export type WebVitalRating = "good" | "needs-improvement" | "poor";
export type ViewportClass = "mobile" | "tablet" | "desktop";

export interface DiagnosticsReporterOptions {
  endpoint?: string;
  distinctId?: string;
  flushIntervalMs?: number;
  maxBatchSize?: number;
  maxExceptionsPerSession?: number;
  getPathname?: () => string;
  getViewportClass?: () => ViewportClass;
  sendImpl?: (url: string, body: string) => Promise<void> | void;
}

export interface DiagnosticsReporter {
  captureException: (
    error: unknown,
    opts?: { handled?: boolean; typeOverride?: string; webglReason?: string },
  ) => void;
  captureWebVital: (metricName: WebVitalMetricName, value: number) => void;
  captureMapReady: (
    durationMs: number,
    layerCount: number,
    basemap: BasemapMode,
    theme: ThemeMode,
  ) => void;
  captureLayerToggle: (layerId: LayerId, enabled: boolean, locale: Language) => void;
  captureLayerPreset: (presetMode: "all" | "none" | "default", locale: Language) => void;
  captureLocaleChange: (locale: Language) => void;
  captureRtiPrinted: (locale: Language) => void;
  flush: () => Promise<void>;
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

function safeCurrentPathname(rawPath: string): string {
  const noQuery = rawPath.split(/[?#]/, 1)[0] ?? "/";
  return (noQuery.startsWith("/") ? noQuery : `/${noQuery}`).slice(0, 64) || "/";
}

function defaultSendBatch(url: string, body: string): Promise<void> {
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(url, blob)) {
        return Promise.resolve();
      }
    } catch {
      // Fall back to keepalive fetch
    }
  }
  if (typeof fetch === "function") {
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      credentials: "omit",
    })
      .then(() => undefined)
      .catch(() => undefined);
  }
  return Promise.resolve();
}

/**
 * Ephemeral, zero-cookie, zero-localStorage browser diagnostics reporter.
 * Scrubs PII client-side (`scrubPiiText`) before serialization and posts strictly allowlisted
 * crash, Core Web Vitals, and coarse layer/locale events to same-origin `/api/telemetry-ingest`.
 */
export function createDiagnosticsReporter(opts?: DiagnosticsReporterOptions): DiagnosticsReporter {
  const endpoint = opts?.endpoint ?? "/api/telemetry-ingest";
  const distinctId =
    opts?.distinctId ??
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "00000000-0000-4000-8000-000000000000");
  const flushIntervalMs = opts?.flushIntervalMs ?? 2500;
  const maxBatchSize = opts?.maxBatchSize ?? 20;
  const maxExceptions = opts?.maxExceptionsPerSession ?? 15;
  const getPathname =
    opts?.getPathname ?? (() => (typeof window !== "undefined" ? window.location.pathname : "/"));
  const getViewport = opts?.getViewportClass ?? detectViewportClass;
  const sendImpl = opts?.sendImpl ?? defaultSendBatch;

  let queue: Array<Record<string, unknown>> = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let exceptionCount = 0;

  const flush = async (): Promise<void> => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    while (queue.length > 0) {
      const chunk = queue.slice(0, maxBatchSize);
      queue = queue.slice(maxBatchSize);
      try {
        await sendImpl(endpoint, JSON.stringify({ events: chunk }));
      } catch {
        // Never throw from background diagnostics flush
      }
    }
  };

  const scheduleFlush = () => {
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
    queue.push({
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
        ...(excOpts?.webglReason
          ? { webgl_reason: scrubPiiText(excOpts.webglReason).slice(0, 120) }
          : {}),
      });
    },
    captureWebVital: (metricName, value) => {
      if (!Number.isFinite(value) || value < 0 || value > 600_000) return;
      enqueue({
        event: "$web_vitals",
        metric_name: metricName,
        metric_value: Math.round(value * 1000) / 1000,
        metric_rating: rateWebVital(metricName, value),
      });
    },
    captureMapReady: (durationMs, layerCount, basemap, theme) => {
      if (!Number.isFinite(durationMs) || durationMs < 0) return;
      enqueue({
        event: "ashareeri_map_ready",
        duration_ms: Math.round(durationMs),
        layer_count: Math.max(0, Math.min(64, Math.round(layerCount))),
        basemap,
        theme,
      });
    },
    captureLayerToggle: (layerId, enabled, locale) => {
      enqueue({
        event: "ashareeri_layer_toggled",
        layer_id: layerId,
        enabled,
        locale,
      });
    },
    captureLayerPreset: (presetMode, locale) => {
      enqueue({
        event: "ashareeri_layer_toggled",
        preset_mode: presetMode,
        locale,
      });
    },
    captureLocaleChange: (locale) => {
      enqueue({
        event: "ashareeri_locale_changed",
        locale,
      });
    },
    captureRtiPrinted: (locale) => {
      enqueue({
        event: "ashareeri_rti_printed",
        locale,
      });
    },
    flush,
  };
}

export const diagnostics: DiagnosticsReporter = createDiagnosticsReporter();

let browserHooksInstalled = false;

/**
 * Installs one-time window crash listeners and Core Web Vitals observers (`TTFB`, `LCP`, `CLS`, `INP`),
 * guaranteeing pending vitals are enqueued prior to flushing on tab hide / unload.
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

  let latestLcp = 0;
  let lcpReported = false;
  let clsTotal = 0;
  let clsReported = false;
  let worstInp = 0;
  let inpReported = false;
  let lcpObs: PerformanceObserver | null = null;
  let clsObs: PerformanceObserver | null = null;
  let inpObs: PerformanceObserver | null = null;

  if (typeof PerformanceObserver !== "undefined") {
    try {
      const navEntries = performance.getEntriesByType?.("navigation") as PerformanceNavigationTiming[] | undefined;
      if (navEntries && navEntries[0] && navEntries[0].responseStart > 0) {
        diagnostics.captureWebVital("TTFB", navEntries[0].responseStart);
      }
    } catch {
      // Ignore unsupported Navigation Timing
    }

    try {
      lcpObs = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) latestLcp = last.startTime;
      });
      lcpObs.observe({ type: "largest-contentful-paint", buffered: true });
    } catch {
      lcpObs = null;
    }

    try {
      clsObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Array<
          PerformanceEntry & { hadRecentInput?: boolean; value?: number }
        >) {
          if (!entry.hadRecentInput && typeof entry.value === "number") {
            clsTotal += entry.value;
          }
        }
      });
      clsObs.observe({ type: "layout-shift", buffered: true });
    } catch {
      clsObs = null;
    }

    try {
      inpObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Array<PerformanceEntry & { interactionId?: number }>) {
          if (entry.interactionId && entry.duration > worstInp) {
            worstInp = entry.duration;
          }
        }
      });
      inpObs.observe({ type: "event", buffered: true, durationThreshold: 40 } as PerformanceObserverInit);
    } catch {
      inpObs = null;
    }
  }

  const finalizeAndFlush = () => {
    if (!lcpReported && latestLcp > 0) {
      lcpReported = true;
      diagnostics.captureWebVital("LCP", latestLcp);
      lcpObs?.disconnect();
    }
    if (!clsReported) {
      clsReported = true;
      diagnostics.captureWebVital("CLS", clsTotal);
      clsObs?.disconnect();
    }
    if (!inpReported && worstInp > 0) {
      inpReported = true;
      diagnostics.captureWebVital("INP", worstInp);
      inpObs?.disconnect();
    }
    void diagnostics.flush();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      finalizeAndFlush();
    }
  });
  window.addEventListener("pagehide", finalizeAndFlush);
}
