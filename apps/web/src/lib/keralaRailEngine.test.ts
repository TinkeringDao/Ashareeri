import { describe, expect, it } from "vitest";
import {
  buildKeralaStationsGeoJson,
  computeActiveKeralaTrains,
  KERALA_RAIL_STATIONS,
  KERALA_TRAINS,
} from "./keralaRailEngine";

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
        }
      }
    }
  });
});
