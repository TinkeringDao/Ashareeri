import { describe, expect, it } from "vitest";
import {
  buildKeralaStationsGeoJson,
  computeActiveKeralaTrains,
  getKeralaRailSecurityInfo,
  KERALA_RAIL_STATIONS,
  KERALA_TRAINS,
} from "./keralaRailEngine";
import { KERALA_RAIL_LEG_PATHS } from "./keralaRailPaths";

describe("Kerala Rail Tracks & IST Scheduled Train Interpolation seam", () => {
  it("exposes 34 verified Kerala corridor stations with valid GeoJSON coordinates", () => {
    expect(KERALA_RAIL_STATIONS.length).toBeGreaterThanOrEqual(30);
    const fc = buildKeralaStationsGeoJson();
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features).toHaveLength(KERALA_RAIL_STATIONS.length);
    for (const f of fc.features) {
      const [lon, lat] = f.geometry.coordinates;
      expect(lat).toBeGreaterThan(8.2);
      expect(lat).toBeLessThan(13.0);
      expect(lon).toBeGreaterThan(74.7);
      expect(lon).toBeLessThan(77.3);
    }
  });

  it("animates active Kerala trains across daytime, evening, and overnight IST hours", () => {
    // 10:30 IST = 05:00 UTC
    const morningTrains = computeActiveKeralaTrains(Date.UTC(2026, 11, 1, 5, 0, 0));
    expect(morningTrains.length).toBeGreaterThanOrEqual(4);
    expect(morningTrains.some((t) => t.number === "20631")).toBe(true);

    // 20:00 IST = 14:30 UTC
    const eveningTrains = computeActiveKeralaTrains(Date.UTC(2026, 11, 1, 14, 30, 0));
    expect(eveningTrains.length).toBeGreaterThanOrEqual(5);

    // 02:30 IST = 21:00 UTC (overnight trains wrapped past 24:00)
    const nightTrains = computeActiveKeralaTrains(Date.UTC(2026, 11, 1, 21, 0, 0));
    expect(nightTrains.length).toBeGreaterThanOrEqual(3);
    for (const tr of [...morningTrains, ...eveningTrains, ...nightTrains]) {
      expect(tr.heading).toBeGreaterThanOrEqual(0);
      expect(tr.heading).toBeLessThan(360);
      expect(tr.segmentPct).toBeGreaterThanOrEqual(0);
      expect(tr.segmentPct).toBeLessThanOrEqual(100);
      expect(tr.stops.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("ensures every scheduled train stop maps to a known station with monotonic times", () => {
    const codes = new Set(KERALA_RAIL_STATIONS.map((s) => s.code));
    for (const train of KERALA_TRAINS) {
      for (let i = 0; i < train.stops.length; i++) {
        expect(codes.has(train.stops[i]!.station)).toBe(true);
        if (i > 0) {
          expect(train.stops[i]!.min).toBeGreaterThan(train.stops[i - 1]!.min);
          const a = train.stops[i - 1]!.station;
          const b = train.stops[i]!.station;
          const key = a < b ? `${a}-${b}` : `${b}-${a}`;
          expect(KERALA_RAIL_LEG_PATHS[key]?.length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it("keeps every rail leg path anchored within 50 m of its snapped station coordinates", () => {
    const byCode = new Map(KERALA_RAIL_STATIONS.map((s) => [s.code, s]));
    const haversineMeters = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
    };
    for (const [key, pts] of Object.entries(KERALA_RAIL_LEG_PATHS)) {
      const [c1, c2] = key.split("-");
      const s1 = byCode.get(c1!);
      const s2 = byCode.get(c2!);
      expect(s1).toBeDefined();
      expect(s2).toBeDefined();
      const [lonStart, latStart] = pts[0]!;
      const [lonEnd, latEnd] = pts[pts.length - 1]!;
      expect(haversineMeters(s1!.lat, s1!.lon, latStart, lonStart)).toBeLessThanOrEqual(50);
      expect(haversineMeters(s2!.lat, s2!.lon, latEnd, lonEnd)).toBeLessThanOrEqual(50);
    }
  });

  it("maps active Kerala stations to official institutional GRP Railway PS & RPF Divisional Control landlines", () => {
    const ktym = getKeralaRailSecurityInfo("KTYM");
    expect(ktym.grpLandline).toBe("0481-2562628");
    expect(ktym.rpfControlLandline).toBe("0471-2330502");
    const clt = getKeralaRailSecurityInfo("CLT");
    expect(clt.grpLandline).toBe("0495-2703499");
    expect(clt.rpfControlLandline).toBe("0491-2553636");
  });
});
