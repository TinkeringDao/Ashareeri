import { describe, expect, it, vi } from "vitest";
import { buildCanonicalCacheKey, classifyApiRouteBucket, onRequest } from "../../../../functions/api/[[route]]";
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

  it("proxies POST /api/telemetry-ingest to PostHog EU with stripped client IP and records Analytics Engine metrics", async () => {
    const aePoints: Array<Record<string, unknown>> = [];
    const outboundCalls: Array<{ url: string; headers: Headers; body: string }> = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      outboundCalls.push({
        url,
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : "",
      });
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
        request: Object.assign(req, { cf: { colo: "COK", country: "IN" } }),
        env: {
          POSTHOG_PROJECT_KEY: "phc_test_eu_token",
          ASHAREERI_METRICS: {
            writeDataPoint: (pt) => aePoints.push(pt as unknown as Record<string, unknown>),
          },
        },
        waitUntil: (p) => pending.push(p),
      });
      await Promise.all(pending);

      expect(res.status).toBe(202);
      expect(aePoints.length).toBe(1);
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
      expect(forwarded.batch[0]!.properties.$process_person_profile).toBe(false);
      expect(outboundCalls[0]!.body).not.toContain("citizen@gmail.com");
      expect(outboundCalls[0]!.body).not.toContain("198.51.100.77");
      expect(outboundCalls[0]!.body).not.toContain("76.31");

      // Cross-origin POST must be rejected with 403
      const badOriginReq = new Request("https://ashareeri.tinkeringdao.dev/api/telemetry-ingest", {
        method: "POST",
        headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
        body: JSON.stringify({ events: [{ event: "ashareeri_locale_changed", locale: "ml" }] }),
      });
      const badRes = await onRequest({ request: badOriginReq, env: {} });
      expect(badRes.status).toBe(403);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
