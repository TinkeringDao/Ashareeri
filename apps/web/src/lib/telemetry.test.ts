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

  it("emits deep troubleshooting signals (vital_target, boot waterfall, fetch issues, jank summary, search bucket, and exception breadcrumbs) that pass @ashareeri/compliance", async () => {
    const sentPayloads: string[] = [];
    const reporter = createDiagnosticsReporter({
      distinctId: "550e8400-e29b-41d4-a716-446655440000",
      releaseVersion: "0.1.0-testsha",
      getViewportClass: () => "mobile",
      getDeviceContext: () => ({
        net_type: "3g",
        mem_gb_bucket: 2,
        cpu_bucket: "3-4",
      }),
      flushIntervalMs: 60_000,
      sendImpl: async (_url, body) => {
        sentPayloads.push(body);
      },
    });

    reporter.captureLayerToggle("pwd-roads", true, "ml");
    reporter.captureClientFetchIssue("tile:pwd-mvt", 502, 3410, "http_error");
    reporter.captureWebVital("CLS", 0.145, "layer-rail");
    reporter.captureWebVital("FCP", 1320, "map-canvas");
    reporter.captureMapReady(2740, 19, "vector", "tactical", {
      dns_ms: 35,
      tcp_tls_ms: 140,
      ttfb_ms: 1860,
      dom_parse_ms: 290,
      map_load_ms: 705,
    });
    reporter.captureJankSummary(4, 168);
    reporter.captureSearchHealth(0, 240);
    reporter.captureException(new Error("WebGL shader compile failed"), { handled: false });

    await reporter.flush();
    expect(sentPayloads.length).toBe(1);

    const edgeCheck = sanitizeClientTelemetryBatch(sentPayloads[0]!, {
      countryCode: "IN",
      edgeColo: "COK",
    });
    expect(edgeCheck.ok).toBe(true);
    if (!edgeCheck.ok) return;

    expect(edgeCheck.events).toHaveLength(8);
    const clsEv = edgeCheck.events.find((e) => e.event === "$web_vitals" && e.properties.metric_name === "CLS")!;
    expect(clsEv.properties.vital_target).toBe("layer-rail");
    expect(clsEv.properties.$web_vitals_CLS_value).toBe(0.145);
    expect(clsEv.properties.$device_type).toBe("Mobile");
    expect(clsEv.properties.net_type).toBe("3g");
    expect(clsEv.properties.mem_gb_bucket).toBe(2);

    const fcpEv = edgeCheck.events.find((e) => e.event === "$web_vitals" && e.properties.metric_name === "FCP")!;
    expect(fcpEv.properties.$web_vitals_FCP_value).toBe(1320);

    const bootEv = edgeCheck.events.find((e) => e.event === "ashareeri_map_ready")!;
    expect(bootEv.properties.ttfb_ms).toBe(1860);
    expect(bootEv.properties.map_load_ms).toBe(705);

    const fetchEv = edgeCheck.events.find((e) => e.event === "ashareeri_client_fetch_issue")!;
    expect(fetchEv.properties.resource_bucket).toBe("tile:pwd-mvt");
    expect(fetchEv.properties.http_status).toBe(502);

    const jankEv = edgeCheck.events.find((e) => e.event === "ashareeri_jank_summary")!;
    expect(jankEv.properties.long_task_count).toBe(4);
    expect(jankEv.properties.max_long_task_ms).toBe(168);

    const searchEv = edgeCheck.events.find((e) => e.event === "ashareeri_search_health")!;
    expect(searchEv.properties.result_bucket).toBe("0");

    const excEv = edgeCheck.events.find((e) => e.event === "$exception")!;
    expect(excEv.properties.$lib_version).toBe("0.1.0-testsha");
    const steps = excEv.properties.$exception_steps as Array<{ $message: string }>;
    expect(steps.map((s) => s.$message)).toContain("layer:pwd-roads:on");
    expect(steps.map((s) => s.$message)).toContain("fetch_err:tile:pwd-mvt:502");
  });

  it("tracks 14-district Kerala exploration, aggregates dataset fetch timings, and auto-silences in zero-PostHog fork mode", async () => {
    const sentPayloads: string[] = [];
    let serverTelemetryEnabled = true;
    const reporter = createDiagnosticsReporter({
      distinctId: "550e8400-e29b-41d4-a716-446655440000",
      flushIntervalMs: 60_000,
      sendImpl: async (_url, body) => {
        sentPayloads.push(body);
        return { telemetryEnabled: serverTelemetryEnabled };
      },
    });

    reporter.captureDistrictExplored("എറണാകുളം", "ward");
    reporter.captureDistrictExplored("Ernakulam District", "dam"); // deduplicated within session
    reporter.captureDistrictExplored("Kozhikode", "kiifb-project");
    reporter.recordDatasetFetch("/data/state-summary.json", 45, true);
    reporter.recordDatasetFetch("/data/kiifb-projects.geojson", 210, true);
    reporter.recordDatasetFetch("/data/dams.geojson", 120, false);
    reporter.flushDatasetFetchSummary();

    await reporter.flush();
    expect(sentPayloads.length).toBe(1);

    const check = sanitizeClientTelemetryBatch(sentPayloads[0]!, {
      countryCode: "IN",
      regionCode: "KL",
      regionName: "Kerala",
      edgeColo: "CNN",
    });
    expect(check.ok).toBe(true);
    if (!check.ok) return;

    const districts = check.events.filter((e) => e.event === "ashareeri_district_explored");
    expect(districts).toHaveLength(2);
    expect(districts[0]!.properties.kerala_district).toBe("ernakulam");
    expect(districts[0]!.properties.entity_kind).toBe("ward");
    expect(districts[1]!.properties.kerala_district).toBe("kozhikode");
    expect(districts[1]!.properties.entity_kind).toBe("kiifb");

    const fetchSum = check.events.find((e) => e.event === "ashareeri_data_fetch_summary")!;
    expect(fetchSum.properties.datasets_ok).toBe(2);
    expect(fetchSum.properties.datasets_failed).toBe(1);
    expect(fetchSum.properties.total_fetch_ms).toBe(375);
    expect(fetchSum.properties.max_fetch_ms).toBe(210);
    expect(fetchSum.properties.slowest_resource).toBe("/data/kiifb-projects.geojson");

    // Flip into fork mode (telemetryEnabled: false) -> subsequent events auto-silence
    serverTelemetryEnabled = false;
    reporter.captureLocaleChange("ml");
    await reporter.flush();
    expect(sentPayloads.length).toBe(2);

    reporter.captureLocaleChange("en");
    reporter.captureRtiPrinted("ml");
    await reporter.flush();
    expect(sentPayloads.length).toBe(2); // zero further beacons sent!
  });

  it("emits ashareeri_view_changed for dark mode, satellite, terrain, and globe switches", async () => {
    const sentPayloads: Array<{ events: Array<Record<string, unknown>> }> = [];
    const reporter = createDiagnosticsReporter({
      endpoint: "/api/telemetry-ingest",
      flushIntervalMs: 60_000,
      sendImpl: (_url, body) => {
        sentPayloads.push(JSON.parse(body));
      },
    });

    reporter.captureViewChange({ viewToggle: "theme", theme: "tactical", locale: "ml" });
    reporter.captureViewChange({ viewToggle: "basemap", basemap: "satellite", locale: "en" });
    reporter.captureViewChange({ viewToggle: "terrain", enabled: true, locale: "en" });
    reporter.captureViewChange({ viewToggle: "globe", enabled: false, locale: "en" });
    await reporter.flush();

    expect(sentPayloads.length).toBe(1);
    const evs = sentPayloads[0]!.events;
    expect(evs.length).toBe(4);
    expect(evs[0]!.event).toBe("ashareeri_view_changed");
    expect(evs[0]!.view_toggle).toBe("theme");
    expect(evs[0]!.theme).toBe("tactical");
    expect(evs[0]!.locale).toBe("ml");
    expect(evs[1]!.view_toggle).toBe("basemap");
    expect(evs[1]!.basemap).toBe("satellite");
    expect(evs[2]!.view_toggle).toBe("terrain");
    expect(evs[2]!.enabled).toBe(true);
    expect(evs[3]!.view_toggle).toBe("globe");
    expect(evs[3]!.enabled).toBe(false);
  });
});
