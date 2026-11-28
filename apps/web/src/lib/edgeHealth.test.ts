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
});
