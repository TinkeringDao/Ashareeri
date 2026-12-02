import { describe, expect, it, vi } from "vitest";
import {
  buildCanonicalCacheKey,
  classifyApiRouteBucket,
  onRequest,
  parseVidyutPravahKerala,
  resetHealthAlertCooldownForTests,
} from "../../../../functions/api/[[route]]";
import { onRequest as pwdOnRequest } from "../../../../functions/api/pwd/[[route]]";

describe("Cloudflare Pages edge observability & /api/health seam", () => {
  it("normalizes /api/* routes into low-cardinality buckets and canonicalizes edge cache keys", () => {
    expect(classifyApiRouteBucket("/api/health")).toBe("/api/health");
    expect(classifyApiRouteBucket("/api/geocode")).toBe("/api/geocode");
    expect(classifyApiRouteBucket("/api/pwd/dlp/98765")).toBe("/api/pwd/dlp");
    expect(classifyApiRouteBucket("/api/pwd/mvt/14/11642/7645.pbf")).toBe("/api/pwd/mvt");
    expect(classifyApiRouteBucket("/api/unknown-probe/123")).toBe("/api/not_found");
    expect(pwdOnRequest).toBe(onRequest);

    // Canonical cache keys ignore cache-busting junk params and quantize coordinates
    const k1 = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/kerala-weather?cb=12345&foo=bar"),
    );
    const k2 = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/kerala-weather?cb=99999"),
    );
    expect(k1.url).toBe("https://ashareeri.tinkeringdao.dev/api/kerala-weather");
    expect(k1.url).toBe(k2.url);

    const g1 = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/geocode?q=%20Cochin%20Medical%20&utm=xyz"),
    );
    expect(g1.url).toBe("https://ashareeri.tinkeringdao.dev/api/geocode?q=cochin+medical");

    expect(classifyApiRouteBucket("/api/skycam")).toBe("/api/skycam");
    expect(classifyApiRouteBucket("/api/poi-photo")).toBe("/api/poi-photo");
    const p1 = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/poi-photo?qid=q161360&title=%20Kochi%20&lat=9.931234&lon=76.267345&cb=99"),
    );
    expect(p1.url).toBe(
      "https://ashareeri.tinkeringdao.dev/api/poi-photo?qid=Q161360&title=kochi&lat=9.9312&lon=76.2673",
    );
    const r1 = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/imd-radar?station=KOC&product=ppi&cb=1"),
    );
    expect(r1.url).toBe("https://ashareeri.tinkeringdao.dev/api/imd-radar?station=koc&product=ppi");
    const rFallback = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/imd-radar?station=tvm&product=evil"),
    );
    expect(rFallback.url).toBe("https://ashareeri.tinkeringdao.dev/api/imd-radar?station=tvm&product=sri");

    const s1 = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/skycam?feed=eumetsat_convection&cb=99"),
    );
    expect(s1.url).toBe("https://ashareeri.tinkeringdao.dev/api/skycam?feed=eumetsat_convection");
    const sAlias = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/skycam?feed=ctbt"),
    );
    expect(sAlias.url).toBe("https://ashareeri.tinkeringdao.dev/api/skycam?feed=insat_ctbt");
    const sFallback = buildCanonicalCacheKey(
      new URL("https://ashareeri.tinkeringdao.dev/api/skycam?feed=constructor"),
    );
    expect(sFallback.url).toBe("https://ashareeri.tinkeringdao.dev/api/skycam?feed=eumetsat_eview");
  });

  it("proxies all 5 IMD Doppler products and pinned EUMETSAT/INSAT Skycam feeds while rejecting HTML masquerades", async () => {
    const requestedUrls: string[] = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      requestedUrls.push(url);
      if (url.includes("eu.i.posthog.com")) {
        return new Response(JSON.stringify({ status: 1 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("3Dasiasec_ir1.jpg")) {
        return new Response("<svg></svg>", {
          status: 200,
          headers: { "Content-Type": "image/svg+xml" },
        });
      }
      if (url.includes("3Dasiasec_vis.jpg")) {
        return new Response("<html>Soft Maintenance Error</html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      const ct = url.endsWith(".gif")
        ? "image/gif"
        : url.endsWith(".jpg")
          ? "image/jpeg"
          : "image/png";
      return new Response(new Uint8Array([137, 80, 78, 71]), {
        status: 200,
        headers: { "Content-Type": ct },
      });
    }) as typeof fetch;

    try {
      const radarRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/imd-radar?station=koc&product=vp2"),
        env: {},
      });
      expect(radarRes.status).toBe(200);
      expect(radarRes.headers.get("Content-Type")).toBe("image/gif");
      expect(radarRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(requestedUrls).toContain("https://mausam.imd.gov.in/Radar/vp2_koc.gif");

      const eumetsatRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/skycam?feed=eumetsat_eview"),
        env: {},
      });
      expect(eumetsatRes.status).toBe(200);
      expect(eumetsatRes.headers.get("Content-Type")).toBe("image/png");
      expect(eumetsatRes.headers.get("Cache-Control")).toContain("s-maxage=600");
      expect(eumetsatRes.headers.get("Cache-Control")).toContain("stale-if-error=7200");
      expect(requestedUrls.some((u) => u.startsWith("https://view.eumetsat.int/geoserver/ows?"))).toBe(true);

      const insatRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/skycam?feed=insat_ctbt"),
        env: {},
      });
      expect(insatRes.status).toBe(200);
      expect(insatRes.headers.get("Content-Type")).toBe("image/jpeg");
      expect(requestedUrls).toContain("https://mausam.imd.gov.in/Satellite/3Dasiasec_ctbt.jpg");

      const htmlMasqueradeRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/skycam?feed=insat_vis"),
        env: { POSTHOG_PROJECT_KEY: "phc_test_eu_token" },
      });
      expect(htmlMasqueradeRes.status).toBe(502);

      const svgMasqueradeRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/skycam?feed=ir1"),
        env: {},
      });
      expect(svgMasqueradeRes.status).toBe(502);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("resolves 30-day cached zero-storage /api/poi-photo metadata with CC license check and PII scrubbing", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith("https://panoramax.openstreetmap.fr/api/search")) {
        return new Response(JSON.stringify({ features: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.startsWith("https://www.wikidata.org/w/api.php")) {
        return new Response(
          JSON.stringify({
            entities: {
              Q161360: {
                claims: {
                  P18: [{ mainsnak: { datavalue: { value: "Kochi_Marine_Drive_2025.jpg" } } }],
                },
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.startsWith("https://commons.wikimedia.org/w/api.php")) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                "101": {
                  imageinfo: [
                    {
                      thumburl:
                        "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Kochi_Marine_Drive_2025.jpg/640px-Kochi_Marine_Drive_2025.jpg?utm_source=commons",
                      descriptionurl: "https://commons.wikimedia.org/wiki/File:Kochi_Marine_Drive_2025.jpg",
                      extmetadata: {
                        Artist: { value: '<a href="https://commons.wikimedia.org">Anil (+91 9847012345)</a>' },
                        LicenseShortName: { value: "CC BY-SA 4.0" },
                      },
                    },
                  ],
                },
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    try {
      const res = await onRequest({
        request: new Request(
          "https://ashareeri.tinkeringdao.dev/api/poi-photo?qid=Q161360&title=Kochi&lat=9.9816&lon=76.2999",
        ),
        env: {},
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toContain("s-maxage=2592000");
      const body = (await res.json()) as Record<string, unknown>;
      expect(body.available).toBe(true);
      expect(body.source).toBe("wikimedia");
      expect(body.license).toBe("CC BY-SA 4.0");
      expect(String(body.imageUrl)).toBe(
        "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Kochi_Marine_Drive_2025.jpg/640px-Kochi_Marine_Drive_2025.jpg",
      );
      expect(String(body.author)).not.toContain("9847012345");
      expect(String(body.author)).not.toContain("<a");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("serves /api/health with dataset freshness, no-store caching, Server-Timing, and zero-PII structured logs", async () => {
    const logs: string[] = [];
    const logSpy = vi.spyOn(console, "log").mockImplementation((msg: unknown) => {
      logs.push(String(msg));
    });

    const freshIso = new Date(Date.now() - 2 * 3600_000).toISOString();
    const fakeAssetsFetch = async () =>
      new Response(
        JSON.stringify({
          as_of_date: "2026-11-28",
          retrieved_at: freshIso,
          counts: {
            wards_indexed: 20999,
            lsgi_polygons: 1034,
            pwd_road_sections: 8921,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    try {
      const req = new Request(
        "https://ashareeri.tinkeringdao.dev/api/health?secret_token=should_never_log&lat=9.9312&lon=76.2673",
        {
          headers: {
            "CF-Connecting-IP": "203.0.113.42",
            "User-Agent": "Mozilla/5.0 SecretPhoneIdentifier",
          },
        },
      );

      const res = await onRequest({
        request: req,
        env: { ASSETS: { fetch: fakeAssetsFetch } },
      });

      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(res.headers.get("Server-Timing")).toMatch(/^edge;dur=\d+/);

      const body = (await res.json()) as Record<string, unknown>;
      expect(body.status).toBe("ok");
      expect(body.stale).toBe(false);
      expect(body.data_as_of).toBe("2026-11-28");
      expect(typeof body.data_age_hours).toBe("number");
      expect((body.data_age_hours as number) < 3).toBe(true);
      expect(body.counts).toEqual({
        wards: 20999,
        lsgi: 1034,
        pwd_roads: 8921,
        kiifb_projects: null,
      });

      // Structured log must contain route & status, and ZERO query params, IPs, coordinates, or user-agent
      expect(logs.length).toBe(1);
      const parsedLog = JSON.parse(logs[0]!) as Record<string, unknown>;
      expect(parsedLog.event).toBe("ashareeri_api");
      expect(parsedLog.route).toBe("/api/health");
      expect(parsedLog.status).toBe(200);
      expect(logs[0]).not.toContain("should_never_log");
      expect(logs[0]).not.toContain("203.0.113.42");
      expect(logs[0]).not.toContain("9.9312");
      expect(logs[0]).not.toContain("SecretPhoneIdentifier");
    } finally {
      logSpy.mockRestore();
    }
  });

  it("marks /api/health degraded when 6-hour autonomous pipeline exceeds 9h SLA and throttles PostHog EU alerts", async () => {
    const phCalls: string[] = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("eu.i.posthog.com")) {
        phCalls.push(typeof init?.body === "string" ? init.body : "");
      }
      return new Response(JSON.stringify({ status: 1 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    try {
      resetHealthAlertCooldownForTests();
      const tenHoursAgoIso = new Date(Date.now() - 10 * 3600_000).toISOString();
      const fakeStaleAssets = async (input: Request | string) => {
        const reqUrl = typeof input === "string" ? input : input.url;
        if (reqUrl.endsWith("/data/sync-telemetry.json")) {
          return new Response("Not Found", { status: 404 });
        }
        return new Response(
          JSON.stringify({
            as_of_date: "2026-11-28",
            retrieved_at: tenHoursAgoIso,
            counts: { wards_indexed: 20999, lsgi_polygons: 1034, pwd_road_sections: 8921 },
            pipeline_status: {
              schedule_cron: "15 */6 * * *",
              cadence_hours: 6,
              max_healthy_age_hours: 9,
              trigger: "schedule",
              total_duration_ms: 3400,
              upstream_requests: 16,
              upstream_failures: 1,
              live_count: 15,
              fallback_count: 1,
              feeds: [
                {
                  id: "kiifb",
                  label: "KIIFB GIS",
                  mode: "live",
                  records: 3966,
                  duration_ms: 810,
                  source_url: "https://gis.kiifb.org/",
                },
                {
                  id: "gsi-landslides",
                  label: "GSI Bhusanket",
                  mode: "snapshot_fallback",
                  records: 213,
                  duration_ms: 900,
                  source_url: "https://bhusanket.gsi.gov.in/",
                },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      };

      const pending: Promise<unknown>[] = [];
      const res = await onRequest({
        request: Object.assign(new Request("https://ashareeri.tinkeringdao.dev/api/health"), {
          cf: { colo: "FRA", country: "DE" },
        }),
        env: {
          ASSETS: { fetch: fakeStaleAssets },
          POSTHOG_PROJECT_KEY: "phc_test_eu_token",
        },
        waitUntil: (p) => pending.push(p),
      });
      await Promise.all(pending);

      expect(res.status).toBe(200);
      const body = (await res.json()) as Record<string, unknown>;
      expect(body.stale).toBe(true);
      expect(body.status).toBe("degraded");
      const pipe = body.pipeline_status as Record<string, unknown>;
      expect(pipe.schedule_cron).toBe("15 */6 * * *");
      expect(pipe.live_count).toBe(15);
      expect(pipe.fallback_count).toBe(1);
      const syncPipe = body.sync_pipeline as { degraded_feeds: string[] };
      expect(syncPipe.degraded_feeds).toEqual(["gsi-landslides"]);
      expect(phCalls.length).toBe(1);
      expect(phCalls[0]).toContain("ashareeri_edge_api_issue");
      expect(phCalls[0]).toContain('"/api/health"');
      expect(phCalls[0]).toContain('"pipeline_stale"');

      // Second consecutive stale /api/health poll within 15-min cooldown must be throttled
      await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/health"),
        env: { ASSETS: { fetch: fakeStaleAssets }, POSTHOG_PROJECT_KEY: "phc_test_eu_token" },
      });
      expect(phCalls.length).toBe(1);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("proxies POST /api/telemetry-ingest, POST /api/csp-report, and 5xx edge upstream errors to PostHog EU with zero IP leakage", async () => {
    const outboundCalls: Array<{ url: string; headers: Headers; body: string }> = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      outboundCalls.push({
        url,
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : "",
      });
      if (url.includes("pwdrmms.kerala.gov.in")) {
        return new Response("Bad Gateway", { status: 502 });
      }
      return new Response(JSON.stringify({ status: 1 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    try {
      const req = new Request("https://ashareeri.tinkeringdao.dev/api/telemetry-ingest", {
        method: "POST",
        headers: {
          Origin: "https://ashareeri.tinkeringdao.dev",
          "Content-Type": "application/json",
          "CF-Connecting-IP": "198.51.100.77",
          "X-Forwarded-For": "198.51.100.77",
          Cookie: "__cf_bm=should_not_forward",
        },
        body: JSON.stringify({
          events: [
            {
              event: "$exception",
              distinct_id: "550e8400-e29b-41d4-a716-446655440000",
              pathname: "/?lat=10.01&lon=76.31",
              exception_type: "TypeError",
              exception_value: "Failed map worker for citizen@gmail.com",
              handled: false,
            },
          ],
        }),
      });

      const pending: Promise<unknown>[] = [];
      const res = await onRequest({
        request: Object.assign(req, { cf: { colo: "CNN", country: "IN", regionCode: "KL", region: "Kerala" } }),
        env: {
          POSTHOG_PROJECT_KEY: "phc_test_eu_token",
        },
        waitUntil: (p) => pending.push(p),
      });
      await Promise.all(pending);

      expect(res.status).toBe(202);
      expect(outboundCalls.length).toBe(1);
      expect(outboundCalls[0]!.url).toBe("https://eu.i.posthog.com/batch/");
      expect(outboundCalls[0]!.headers.get("CF-Connecting-IP")).toBeNull();
      expect(outboundCalls[0]!.headers.get("X-Forwarded-For")).toBeNull();
      expect(outboundCalls[0]!.headers.get("Cookie")).toBeNull();

      const forwarded = JSON.parse(outboundCalls[0]!.body) as {
        api_key: string;
        batch: Array<{ event: string; properties: Record<string, unknown> }>;
      };
      expect(forwarded.api_key).toBe("phc_test_eu_token");
      expect(forwarded.batch[0]!.properties.$ip).toBeNull();
      expect(forwarded.batch[0]!.properties.$geoip_disable).toBe(true);
      expect(forwarded.batch[0]!.properties.country_code).toBe("IN");
      expect(forwarded.batch[0]!.properties.region_code).toBe("IN-KL");
      expect(forwarded.batch[0]!.properties.$geoip_subdivision_1_code).toBe("KL");
      expect(forwarded.batch[0]!.properties.$geoip_subdivision_1_name).toBe("Kerala");
      expect(forwarded.batch[0]!.properties.edge_colo).toBe("CNN");
      expect(forwarded.batch[0]!.properties.$process_person_profile).toBe(false);
      expect(outboundCalls[0]!.body).not.toContain("citizen@gmail.com");
      expect(outboundCalls[0]!.body).not.toContain("198.51.100.77");
      expect(outboundCalls[0]!.body).not.toContain("76.31");

      // Browser CSP report must return 204 and forward $csp_violation with hostname only
      outboundCalls.length = 0;
      pending.length = 0;
      const cspReq = new Request("https://ashareeri.tinkeringdao.dev/api/csp-report", {
        method: "POST",
        headers: {
          "Sec-Fetch-Site": "same-origin",
          "Content-Type": "application/csp-report",
          "CF-Connecting-IP": "198.51.100.77",
        },
        body: JSON.stringify({
          "csp-report": {
            "document-uri": "https://ashareeri.tinkeringdao.dev/?lat=10.01",
            "effective-directive": "connect-src",
            "blocked-uri": "https://tracker.bad-ext.example/beacon?uid=citizen@gmail.com",
            disposition: "enforce",
          },
        }),
      });
      const cspRes = await onRequest({
        request: Object.assign(cspReq, { cf: { colo: "FRA", country: "DE" } }),
        env: { POSTHOG_PROJECT_KEY: "phc_test_eu_token" },
        waitUntil: (p) => pending.push(p),
      });
      await Promise.all(pending);
      expect(cspRes.status).toBe(204);
      expect(outboundCalls.length).toBe(1);
      const cspBatch = JSON.parse(outboundCalls[0]!.body) as {
        batch: Array<{ event: string; properties: Record<string, unknown> }>;
      };
      expect(cspBatch.batch[0]!.event).toBe("$csp_violation");
      expect(cspBatch.batch[0]!.properties.blocked_host).toBe("tracker.bad-ext.example");
      expect(outboundCalls[0]!.body).not.toContain("citizen@gmail.com");

      // Upstream 502 on /api/pwd/mvt/* must emit server-side ashareeri_edge_api_issue
      outboundCalls.length = 0;
      pending.length = 0;
      const pwdFailReq = new Request("https://ashareeri.tinkeringdao.dev/api/pwd/mvt/10/720/480.mvt", {
        method: "GET",
      });
      const pwdRes = await onRequest({
        request: Object.assign(pwdFailReq, { cf: { colo: "MAA", country: "IN" } }),
        env: { POSTHOG_PROJECT_KEY: "phc_test_eu_token" },
        waitUntil: (p) => pending.push(p),
      });
      await Promise.all(pending);
      expect(pwdRes.status).toBe(502);
      const phEdgeCalls = outboundCalls.filter((c) => c.url === "https://eu.i.posthog.com/batch/");
      expect(phEdgeCalls.length).toBe(1);
      const edgeIssue = JSON.parse(phEdgeCalls[0]!.body) as {
        batch: Array<{ event: string; properties: Record<string, unknown> }>;
      };
      expect(edgeIssue.batch[0]!.event).toBe("ashareeri_edge_api_issue");
      expect(edgeIssue.batch[0]!.properties.route_bucket).toBe("/api/pwd/mvt");
      expect(edgeIssue.batch[0]!.properties.http_status).toBe(502);
      expect(edgeIssue.batch[0]!.properties.failure_kind).toBe("upstream_5xx");
      expect(edgeIssue.batch[0]!.properties.$ip).toBeNull();

      // Cross-origin POST must be rejected with 403
      const badOriginReq = new Request("https://ashareeri.tinkeringdao.dev/api/telemetry-ingest", {
        method: "POST",
        headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
        body: JSON.stringify({ events: [{ event: "ashareeri_locale_changed", locale: "ml" }] }),
      });
      const badRes = await onRequest({ request: badOriginReq, env: {} });
      expect(badRes.status).toBe(403);

      // Government / Sovereign Fork Mode (no POSTHOG_PROJECT_KEY): zero external calls & telemetry_enabled=false
      outboundCalls.length = 0;
      const forkIngestReq = new Request("https://civic.kerala.gov.example/api/telemetry-ingest", {
        method: "POST",
        headers: { Origin: "https://civic.kerala.gov.example", "Content-Type": "application/json" },
        body: JSON.stringify({ events: [{ event: "ashareeri_locale_changed", locale: "ml" }] }),
      });
      const forkRes = await onRequest({ request: forkIngestReq, env: {} });
      expect(forkRes.status).toBe(202);
      const forkJson = (await forkRes.json()) as { telemetry_enabled?: boolean; queued?: number };
      expect(forkJson.telemetry_enabled).toBe(false);
      expect(forkJson.queued).toBe(0);
      expect(outboundCalls.length).toBe(0);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("reports HTTP-200 degraded upstream data feeds (e.g. /api/radar outage) as ashareeri_edge_api_issue", async () => {
    const outboundCalls: Array<{ url: string; body: string }> = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      outboundCalls.push({ url, body: typeof init?.body === "string" ? init.body : "" });
      if (url.includes("api.rainviewer.com")) {
        return new Response("Service Unavailable", { status: 503 });
      }
      return new Response(JSON.stringify({ status: 1 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    try {
      const pending: Promise<unknown>[] = [];
      const radarReq = new Request("https://ashareeri.tinkeringdao.dev/api/radar", { method: "GET" });
      const radarRes = await onRequest({
        request: Object.assign(radarReq, { cf: { colo: "MAA", country: "IN", regionCode: "KL" } }),
        env: { POSTHOG_PROJECT_KEY: "phc_test_eu_token" },
        waitUntil: (p) => pending.push(p),
      });
      await Promise.all(pending);
      expect(radarRes.status).toBe(200);
      const phCalls = outboundCalls.filter((c) => c.url === "https://eu.i.posthog.com/batch/");
      expect(phCalls.length).toBe(1);
      const batch = JSON.parse(phCalls[0]!.body) as {
        batch: Array<{ event: string; properties: Record<string, unknown> }>;
      };
      expect(batch.batch[0]!.event).toBe("ashareeri_edge_api_issue");
      expect(batch.batch[0]!.properties.route_bucket).toBe("/api/radar");
      expect(batch.batch[0]!.properties.failure_kind).toBe("upstream_degraded");
      expect(batch.batch[0]!.properties.region_code).toBe("IN-KL");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("serves live Kerala aircraft from opendata.adsb.fi when api.adsb.lol and opensky-network.org fail", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("opendata.adsb.fi")) {
        return new Response(
          JSON.stringify({
            aircraft: [
              {
                hex: "800abc",
                flight: "AIC505 ",
                r: "VT-EXG",
                t: "A320",
                lat: 10.15,
                lon: 76.4,
                alt_baro: 18500,
                gs: 340,
                track: 145,
                squawk: "1234",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("api.adsb.lol")) {
        return new Response("Gateway Timeout", { status: 504 });
      }
      if (url.includes("opensky-network.org")) {
        return new Response("Too Many Requests", { status: 429 });
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    try {
      const res = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/flights", { method: "GET" }),
        env: {},
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("X-Ashareeri-Upstream")).toBeNull();
      expect(res.headers.get("Cache-Control")).toContain("s-maxage=120");
      const body = (await res.json()) as {
        available: boolean;
        source: string;
        count: number;
        aircraft: Array<{ callsign: string; source: string }>;
      };
      expect(body.available).toBe(true);
      expect(body.source).toBe("adsb.fi");
      expect(body.count).toBe(1);
      expect(body.aircraft[0]!.callsign).toBe("AIC505");
      expect(body.aircraft[0]!.source).toBe("adsb.fi");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("applies a 45s edge cooldown when all /api/flights upstreams fail so open tabs stop hammering rate-limited APIs", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response("Too Many Requests", { status: 429 })) as typeof fetch;
    try {
      const res = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/flights", { method: "GET" }),
        env: {},
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("X-Ashareeri-Upstream")).toBe("degraded");
      expect(res.headers.get("Cache-Control")).toContain("s-maxage=45");
      const body = (await res.json()) as { available: boolean; source: string };
      expect(body.available).toBe(false);
      expect(body.source).toBe("offline");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("parses the Vidyut PRAVAH Kerala 15-minute demand block and keeps '-' fields null", () => {
    const cell = (cls: string, inner: string) =>
      `<span class="value_${cls}_en value_StateDetails_en"><span style="display: inline-block;">${inner}</span></span>`;
    const html =
      `<td>PRICE FROM POWER EXCHANGE FOR TIME BLOCK <b>20:30 - 20:45</b>&nbsp;DATED  30 NOV 2026</td>` +
      cell("PrevDemandMET", "          4,399&nbsp;MW") +
      cell("DemandMET", "          4,719&nbsp;MW") +
      cell("PrevPowerPurchase", "-&nbsp;") +
      cell("PowerPurchase", "            450&nbsp;MW") +
      cell("ExchangePrice", "5.45&nbsp;<span class='map_numbers_Unit_en'>&nbsp;&#x20B9;/Unit</span>") +
      cell("PeakDemand", "0&nbsp;MW&nbsp;(0.00 %)");
    const live = parseVidyutPravahKerala(html, "2026-11-30T15:05:00.000Z");
    expect(live).toMatchObject({
      available: true,
      blockDate: "2026-11-30",
      timeBlock: "20:30–20:45",
      demandMetMw: 4719,
      demandMetSameBlockYesterdayMw: 4399,
      exchangePurchaseMw: 450,
      exchangePriceRsPerUnit: 5.45,
      peakShortageYesterdayMw: 0,
    });
    expect(parseVidyutPravahKerala("<html>maintenance</html>", "x")).toMatchObject({
      available: false,
      demandMetMw: null,
      timeBlock: null,
    });
    expect(classifyApiRouteBucket("/api/kerala-power-live")).toBe("/api/kerala-power-live");
  });

  it("exchanges OpenSky OAuth2 client credentials when configured and sends Bearer token on /api/flights", async () => {
    const origFetch = globalThis.fetch;
    let sawBearer = false;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const target = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (target.includes("auth.opensky-network.org")) {
        return new Response(JSON.stringify({ access_token: "test-opensky-token", expires_in: 1800 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (target.includes("opensky-network.org/api/states/all")) {
        const hdrs = new Headers(init?.headers);
        if (hdrs.get("Authorization") === "Bearer test-opensky-token") sawBearer = true;
        return new Response(
          JSON.stringify({
            time: 1796127000,
            states: [["8014b2", "IGO624  ", "India", 1796127000, 1796127000, 76.27, 9.98, 3500, false, 180, 145, 0, null, 3550, "3305", false, 0]],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Too Many Requests", { status: 429 });
    }) as typeof fetch;
    try {
      const res = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/flights", { method: "GET" }),
        env: { OPENSKY_CLIENT_ID: "cid-demo", OPENSKY_CLIENT_SECRET: "sec-demo" },
      });
      expect(res.status).toBe(200);
      expect(sawBearer).toBe(true);
      const body = (await res.json()) as { available: boolean; source: string; count: number };
      expect(body.available).toBe(true);
      expect(body.source).toBe("opensky");
      expect(body.count).toBe(1);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("handles /api/maritime-activity cleanly when GFW_API_TOKEN is absent and aggregates GFW v3 Events + SAR when configured", async () => {
    const unconf = await onRequest({
      request: new Request("https://ashareeri.tinkeringdao.dev/api/maritime-activity?days=14", { method: "GET" }),
      env: {},
    });
    expect(unconf.status).toBe(200);
    const unconfBody = (await unconf.json()) as { available: boolean; configured: boolean; provider: string };
    expect(unconfBody.available).toBe(false);
    expect(unconfBody.configured).toBe(false);
    expect(unconfBody.provider).toBe("global-fishing-watch-v3");

    const origFetch = globalThis.fetch;
    let sawAuth = false;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const target = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const hdrs = new Headers(init?.headers);
      if (hdrs.get("Authorization") === "Bearer gfw-secret-demo") sawAuth = true;
      if (target.includes("gateway.api.globalfishingwatch.org/v3/events")) {
        return new Response(
          JSON.stringify({
            entries: [
              {
                id: "gap-kochi-1",
                type: "gap",
                start: "2026-11-20T04:00:00Z",
                end: "2026-11-20T18:00:00Z",
                position: { lat: 9.85, lon: 75.42 },
                vessel: { name: "ARABIAN STAR", flag: "IND", ssvid: "419001234", type: "fishing" },
                distances: { startDistanceFromShoreKm: 88.4 },
                gap: { durationHours: 14 },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (target.includes("gateway.api.globalfishingwatch.org/v3/4wings/report")) {
        return new Response(
          JSON.stringify({
            entries: [
              {
                "public-global-sar-presence:latest": [
                  { lat: 10.42, lon: 74.18, detections: 3 },
                ],
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    try {
      const res = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/maritime-activity?days=14", { method: "GET" }),
        env: { GFW_API_TOKEN: "gfw-secret-demo" },
      });
      expect(res.status).toBe(200);
      expect(sawAuth).toBe(true);
      const body = (await res.json()) as {
        available: boolean;
        counts: { total: number; aisGap: number; sarDark: number };
        events: Array<{ eventType: string; vesselName: string }>;
      };
      expect(body.available).toBe(true);
      expect(body.counts.total).toBe(2);
      expect(body.counts.aisGap).toBe(1);
      expect(body.counts.sarDark).toBe(1);
      expect(body.events.some((e) => e.vesselName === "ARABIAN STAR")).toBe(true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("queries GFW port_visits and fishing in separate requests, preserves port_visit type, and never edge-caches empty maritime payloads", async () => {
    const origFetch = globalThis.fetch;
    const eventDatasetBatches: string[][] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const target = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (target.includes("gateway.api.globalfishingwatch.org/v3/events")) {
        const reqBody = JSON.parse(String(init?.body ?? "{}")) as { datasets?: string[] };
        const ds = reqBody.datasets ?? [];
        eventDatasetBatches.push(ds);
        if (ds.includes("public-global-port-visits-events:latest")) {
          return new Response(
            JSON.stringify({
              entries: [
                {
                  id: "pv-cochin-1",
                  type: "port_visit",
                  start: "2026-11-28T06:00:00Z",
                  end: "2026-11-29T12:00:00Z",
                  position: { lat: 9.966, lon: 76.261 },
                  vessel: { name: "NEHRU SHATABDI", flag: "IND", ssvid: "419000111", type: "cargo" },
                  distances: { startDistanceFromShoreKm: 0.4 },
                },
              ],
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        if (ds.includes("public-global-fishing-events:latest")) {
          return new Response(
            JSON.stringify({
              entries: [
                {
                  id: "fish-vizhinjam-1",
                  type: "fishing",
                  start: "2026-11-28T02:00:00Z",
                  end: "2026-11-28T10:00:00Z",
                  position: { lat: 8.077, lon: 77.097 },
                  vessel: { name: "ST MARIA", flag: "IND", ssvid: "419000222", type: "fishing" },
                  distances: { startDistanceFromShoreKm: 34.2 },
                },
              ],
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ entries: [] }), { status: 200 });
      }
      if (target.includes("gateway.api.globalfishingwatch.org/v3/4wings/report")) {
        return new Response(
          JSON.stringify({
            entries: [
              { "public-global-sar-presence:latest": [{ lat: 9.8, lon: 76.0, detections: 12 }] },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    try {
      const res = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/maritime-activity?days=14", { method: "GET" }),
        env: { GFW_API_TOKEN: "gfw-secret-demo" },
      });
      expect(res.status).toBe(200);
      expect(eventDatasetBatches.length).toBeGreaterThanOrEqual(2);
      expect(eventDatasetBatches.some((b) => b.length === 1 && b[0] === "public-global-port-visits-events:latest")).toBe(true);
      expect(eventDatasetBatches.some((b) => b.length === 1 && b[0] === "public-global-fishing-events:latest")).toBe(true);

      const body = (await res.json()) as {
        available: boolean;
        counts: { total: number; portVisit: number; fishing: number; sarDark: number };
        events: Array<{ eventType: string; vesselName: string }>;
      };
      expect(body.counts.portVisit).toBe(1);
      expect(body.counts.fishing).toBe(1);
      expect(body.counts.sarDark).toBe(1);
      expect(body.events.some((e) => e.eventType === "port_visit" && e.vesselName === "NEHRU SHATABDI")).toBe(true);
      expect(body.events.some((e) => e.eventType === "fishing" && e.vesselName === "ST MARIA")).toBe(true);
    } finally {
      globalThis.fetch = origFetch;
    }

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ entries: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;
    try {
      const emptyRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/maritime-activity?days=14", { method: "GET" }),
        env: { GFW_API_TOKEN: "gfw-secret-demo" },
      });
      expect(emptyRes.status).toBe(200);
      expect(emptyRes.headers.get("Cache-Control") ?? "").toContain("no-store");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("falls back to data-cloud.flightradar24.com when adsb.fi, adsb.lol, and opensky fail on Cloudflare egress", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const target = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (target.includes("data-cloud.flightradar24.com/zones/fcgi/feed.js")) {
        return new Response(
          JSON.stringify({
            full_count: 10000,
            version: 4,
            "42d08af9": [
              "89405D",
              10.702,
              76.295,
              125,
              34975,
              471,
              "2145",
              "F-BDWY1",
              "A320",
              "A9C-AF",
              1796222026,
              "BAH",
              "TRV",
              "GF62",
              0,
              -64,
              "GFA062",
              0,
              "GFA",
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Forbidden", { status: 403 });
    }) as typeof fetch;

    try {
      const res = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/flights", { method: "GET" }),
        env: {},
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        available: boolean;
        source: string;
        count: number;
        aircraft: Array<{
          hex: string;
          callsign: string;
          registration: string;
          aircraftType: string;
          lat: number;
          lon: number;
          altitudeFt: number | null;
          speedKts: number | null;
          heading: number;
          source: string;
        }>;
      };
      expect(body.available).toBe(true);
      expect(body.source).toBe("fr24");
      expect(body.count).toBe(1);
      expect(body.aircraft[0]?.callsign).toBe("GFA062");
      expect(body.aircraft[0]?.registration).toBe("A9C-AF");
      expect(body.aircraft[0]?.aircraftType).toBe("A320");
      expect(body.aircraft[0]?.altitudeFt).toBe(34975);
      expect(body.aircraft[0]?.speedKts).toBe(471);
      expect(body.aircraft[0]?.heading).toBe(125);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
