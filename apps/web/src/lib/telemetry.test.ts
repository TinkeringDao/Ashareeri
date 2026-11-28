import { describe, expect, it } from "vitest";
import { sanitizeClientTelemetryBatch } from "../../../../packages/compliance/src/index";
import { createDiagnosticsReporter } from "./telemetry";

describe("Zero-cookie browser diagnostics reporter public seam", () => {
  it("scrubs PII client-side, parses both V8 and Safari/WebWorker stacks, and emits compliance-valid batches", async () => {
    const sentPayloads: string[] = [];
    const reporter = createDiagnosticsReporter({
      distinctId: "550e8400-e29b-41d4-a716-446655440000",
      getPathname: () => "/?lat=9.9312&lon=76.2673#ward=14",
      getViewportClass: () => "mobile",
      flushIntervalMs: 60_000,
      sendImpl: async (_url, body) => {
        sentPayloads.push(body);
      },
    });

    const v8Err = new Error("WebGL buffer failed for citizen@gmail.com +91 98470 12345");
    v8Err.name = "WebGLOutOfMemoryError";
    v8Err.stack = [
      "WebGLOutOfMemoryError: WebGL buffer failed",
      "    at syncMapLayers (https://ashareeri.tinkeringdao.dev/assets/mapEngine-9f2a1b.js?v=1#top:418:23)",
      "    at https://ashareeri.tinkeringdao.dev/assets/index-88b1c0.js:92:11",
    ].join("\n");

    const workerErr = {
      name: "WorkerGeoJsonError",
      message: "Parse failed near 0471-2324567",
      stack: "renderAtlas@https://ashareeri.tinkeringdao.dev/assets/App-12ab.js?foo=bar:104:7",
    };

    reporter.captureException(v8Err, { handled: false, webglReason: "OUT_OF_MEMORY" });
    reporter.captureException(workerErr, { handled: true });
    reporter.captureWebVital("LCP", 1850.4);
    reporter.captureMapReady(1240, 19, "vector", "tactical");
    reporter.captureLayerToggle("kiifb-projects", true, "ml");
    reporter.captureLayerPreset("default", "ml");
    reporter.captureLocaleChange("ml");
    reporter.captureRtiPrinted("ml");

    await reporter.flush();

    expect(sentPayloads.length).toBe(1);
    const rawWire = sentPayloads[0]!;
    // Client-side PII scrubbing must redact emails/phones BEFORE leaving the browser
    expect(rawWire).not.toContain("citizen@gmail.com");
    expect(rawWire).not.toContain("98470 12345");
    expect(rawWire).not.toContain("0471-2324567");
    expect(rawWire).not.toContain("9.9312");
    expect(rawWire).not.toContain("ward=14");

    const edgeCheck = sanitizeClientTelemetryBatch(rawWire);
    expect(edgeCheck.ok).toBe(true);
    if (!edgeCheck.ok) return;

    expect(edgeCheck.summary).toEqual({
      total: 8,
      exceptions: 2,
      vitals: 2,
      interactions: 4,
    });

    const exc0 = edgeCheck.events[0]!.properties.$exception_list as Array<{
      stacktrace: { frames: Array<Record<string, unknown>> };
    }>;
    expect(exc0[0]!.stacktrace.frames[0]).toMatchObject({
      filename: "/assets/mapEngine-9f2a1b.js",
      function: "syncMapLayers",
      lineno: 418,
      colno: 23,
    });

    const exc1 = edgeCheck.events[1]!.properties.$exception_list as Array<{
      type: string;
      stacktrace: { frames: Array<Record<string, unknown>> };
    }>;
    expect(exc1[0]!.type).toBe("WorkerGeoJsonError");
    expect(exc1[0]!.stacktrace.frames[0]).toMatchObject({
      filename: "/assets/App-12ab.js",
      function: "renderAtlas",
      lineno: 104,
      colno: 7,
    });
  });

  it("caps per-session exception storms so render loops cannot flood the edge proxy", async () => {
    const sentPayloads: string[] = [];
    const reporter = createDiagnosticsReporter({
      distinctId: "550e8400-e29b-41d4-a716-446655440000",
      flushIntervalMs: 60_000,
      maxExceptionsPerSession: 3,
      sendImpl: async (_url, body) => {
        sentPayloads.push(body);
      },
    });

    for (let i = 0; i < 10; i++) {
      reporter.captureException(new Error(`Frame failure ${i}`), { handled: false });
    }
    await reporter.flush();

    const totalSent = sentPayloads.reduce((acc, raw) => {
      const parsed = JSON.parse(raw) as { events: unknown[] };
      return acc + parsed.events.length;
    }, 0);
    expect(totalSent).toBe(3);
  });
});
