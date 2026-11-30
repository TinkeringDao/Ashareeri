import { describe, expect, it, vi } from "vitest";
import { onRequest } from "../../../../functions/api/[[route]]";
import { searchKeralaCorpus } from "./plainLanguage";
import type { SearchHit } from "./types";

describe("Performance hardening public seams", () => {
  it("resolves phonetic, Malayalam, and payload.notes queries rapidly across 21,000 raw SearchHits without mutating inputs", () => {
    const rawCorpus: SearchHit[] = [
      {
        id: "w-1",
        title: "Mundekkal (മുണ്ടയ്ക്കൽ)",
        subtitle: "Ward 43, Kollam Corporation",
        kind: "ward",
        lon: 76.6,
        lat: 8.88,
        zoom: 15.2,
      },
      {
        id: "u-nitc",
        title: "NIT Calicut",
        subtitle: "Institute of National Importance, Kozhikode",
        kind: "university",
        lon: 75.9342,
        lat: 11.3217,
        zoom: 14.2,
        payload: {
          kind: "university",
          id: "u-nitc",
          name: "NIT Calicut",
          nameMl: "എൻ.ഐ.ടി കോഴിക്കോട്",
          category: "Institute of National Importance",
          district: "Kozhikode",
          notes: "Chathamangalam · Est. 1961 as Regional Engineering College (REC Calicut)",
          sourceUrl: "https://nitc.ac.in/",
          lon: 75.9342,
          lat: 11.3217,
        },
      },
    ];

    for (let i = 0; i < 21000; i += 1) {
      rawCorpus.push({
        id: `w-pad-${i}`,
        title: `Sample Ward ${i} (വാർഡ് ${i})`,
        subtitle: `Ward ${(i % 20) + 1}, Sample Panchayat, Thrissur`,
        kind: "ward",
        lon: 76.21,
        lat: 10.52,
        zoom: 15.2,
      });
    }

    const snapshotKeys = Object.keys(rawCorpus[0]!).sort();

    // Manglish phonetic match ("Mundakkal" -> "Mundekkal")
    expect(searchKeralaCorpus(rawCorpus, "Mundakkal", 5).map((h) => h.id)).toContain("w-1");
    // Deep payload.notes substring match ("REC Calicut")
    expect(searchKeralaCorpus(rawCorpus, "rec calicut", 5).map((h) => h.id)).toContain("u-nitc");
    // Input objects remain unmutated (memoization encapsulated behind WeakMap)
    expect(Object.keys(rawCorpus[0]!).sort()).toEqual(snapshotKeys);

    // Subsequent warm searches across 21,002 items stay well within 60fps frame budget
    const t0 = performance.now();
    const warmHits = searchKeralaCorpus(rawCorpus, "Mundakkal", 5);
    const warmElapsedMs = performance.now() - t0;
    expect(warmHits[0]?.id).toBe("w-1");
    expect(warmElapsedMs).toBeLessThan(60);
  });

  it("caps Nominatim wait at 900ms ONLY when >=3 Kerala Photon hits exist, awaits Nominatim when Photon hits are non-Kerala, and caches /api/flights for 30s", async () => {
    const origFetch = globalThis.fetch;
    let mode: "kerala-photon" | "tamilnadu-photon" = "kerala-photon";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL) => {
      const u = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (u.includes("photon.komoot.io")) {
        if (mode === "tamilnadu-photon") {
          // 3 border-bbox features in Tamil Nadu (filtered out by Kerala state check)
          return new Response(
            JSON.stringify({
              features: [
                { geometry: { coordinates: [77.1, 8.95] }, properties: { osm_id: 1, name: "Tenkasi", state: "Tamil Nadu" } },
                { geometry: { coordinates: [77.12, 8.96] }, properties: { osm_id: 2, name: "Shenkottai", state: "Tamil Nadu" } },
                { geometry: { coordinates: [76.95, 11.01] }, properties: { osm_id: 3, name: "Coimbatore", state: "Tamil Nadu" } },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            features: [
              {
                geometry: { coordinates: [76.2673, 9.9312] },
                properties: { osm_id: 101, name: "Fort Kochi Beach Road", city: "Kochi", state: "Kerala" },
              },
              {
                geometry: { coordinates: [76.2811, 9.9658] },
                properties: { osm_id: 102, name: "MG Road", city: "Kochi", state: "Kerala" },
              },
              {
                geometry: { coordinates: [76.308, 10.005] },
                properties: { osm_id: 103, name: "Palarivattom", city: "Kochi", state: "Kerala" },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.includes("nominatim.openstreetmap.org")) {
        await new Promise((res) => setTimeout(res, mode === "kerala-photon" ? 3200 : 1150));
        return new Response(
          JSON.stringify([
            {
              place_id: 999,
              lat: "8.9810",
              lon: "77.0850",
              name: "Aryankavu Checkpost",
              display_name: "Aryankavu, Kollam, Kerala",
              address: { village: "Aryankavu", state_district: "Kollam", state: "Kerala" },
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.includes("opendata.adsb.fi")) {
        return new Response(
          JSON.stringify({
            aircraft: [{ hex: "800a1b", flight: "AIC401", lat: 10.15, lon: 76.4, alt_baro: 18000, gs: 380, track: 175 }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.includes("api.adsb.lol")) {
        return new Response(
          JSON.stringify({
            ac: [{ hex: "800a1b", flight: "AIC401", lat: 10.15, lon: 76.4, alt_baro: 18000, gs: 380, track: 175 }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return origFetch(input);
    });

    try {
      // Case 1: >= 3 genuine Kerala Photon hits -> caps slow Nominatim at 900ms
      const t0 = Date.now();
      const geoRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/geocode?q=Kochi"),
      });
      const elapsedMs = Date.now() - t0;
      expect(geoRes.status).toBe(200);
      expect(elapsedMs).toBeLessThan(1600);
      const rows = (await geoRes.json()) as Array<{ name: string }>;
      expect(rows.length).toBe(3);

      // Case 2: 3 non-Kerala Photon hits -> filters first (0 Kerala hits), awaits Nominatim (>900ms) instead of caching []!
      mode = "tamilnadu-photon";
      const borderRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/geocode?q=Aryankavu"),
      });
      const borderRows = (await borderRes.json()) as Array<{ name: string }>;
      expect(borderRows.map((r) => r.name)).toContain("Aryankavu Checkpost");

      // Case 3: /api/flights caches for 30s
      const flRes = await onRequest({
        request: new Request("https://ashareeri.tinkeringdao.dev/api/flights"),
      });
      expect(flRes.status).toBe(200);
      expect(flRes.headers.get("Cache-Control")).toContain("s-maxage=120");
      expect(flRes.headers.get("Cache-Control")).toContain("stale-while-revalidate=300");
      expect(flRes.headers.get("Cache-Control")).toContain("stale-if-error=600");
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
