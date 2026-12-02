import { describe, expect, it } from "vitest";
import {
  compileSatelliteCatalog,
  computeSatelliteGroundTrack,
  formatSatelliteGroupLabel,
  propagateKeralaSatellites,
  type SatellitesOmmCatalog,
} from "./satelliteEngine";

describe("satelliteEngine SGP4 public seam", () => {
  const sampleCatalog: SatellitesOmmCatalog = {
    version: 1,
    fetchedAt: "2026-12-02T18:00:00Z",
    source: "CelesTrak NORAD GP (OMM JSON)",
    sats: [
      // Real ISS OMM
      [25544, "ISS (ZARYA)", "station", "2026-12-02T10:12:41.292", 15.49687, 0.0007396, 51.6311, 187.495, 87.8696, 272.314, 0.0001166],
      // 6-digit NORAD catalog ID (100042) synthetic Starlink passing over Kerala
      [100042, "STARLINK-99999", "starlink", "2026-12-02T14:38:39.000", 15.719641, 0.0002674, 53.1443, 327.26, 30.7467, 329.3708, 0.00116],
      // ISRO INSAT-3D GEO positioned near 82E (within Kerala corridor lon 68.5-83.5, lat ~0)
      [39216, "INSAT-3D", "isro", "2026-12-02T12:00:00.000", 1.0027, 0.0002, 0.05, 82.0, 0.0, 0.0, 0.0],
    ],
  };

  it("compiles 5-digit and 6-digit NORAD OMM records without errors and classifies orbits", () => {
    const compiled = compileSatelliteCatalog(sampleCatalog);
    expect(compiled).toHaveLength(3);
    expect(compiled[0]!.noradId).toBe(25544);
    expect(compiled[0]!.orbitClass).toBe("LEO");
    expect(compiled[1]!.noradId).toBe(100042);
    expect(compiled[1]!.orbitClass).toBe("LEO");
    expect(compiled[2]!.orbitClass).toBe("GEO");
  });

  it("generates continuous past & future ground-track coordinates for a compiled satellite", () => {
    const compiled = compileSatelliteCatalog(sampleCatalog);
    const track = computeSatelliteGroundTrack(compiled[0]!, new Date("2026-12-02T18:00:00Z"), 5, 10, 60);
    expect(track.past.length).toBeGreaterThanOrEqual(4);
    expect(track.future.length).toBeGreaterThanOrEqual(8);
    for (const [lon, lat] of [...track.past, ...track.future]) {
      expect(lon).toBeGreaterThanOrEqual(-180);
      expect(lon).toBeLessThanOrEqual(180);
      expect(lat).toBeGreaterThanOrEqual(-90);
      expect(lat).toBeLessThanOrEqual(90);
    }
  });

  it("propagates satellites over Kerala corridor and returns clean bilingual labels with zero legacy chillus", () => {
    const compiled = compileSatelliteCatalog(sampleCatalog);
    const live = propagateKeralaSatellites(compiled, new Date("2026-12-02T18:00:00Z"), sampleCatalog.fetchedAt);
    expect(Array.isArray(live)).toBe(true);
    for (const sat of live) {
      expect(sat.lat).toBeGreaterThanOrEqual(3.5);
      expect(sat.lat).toBeLessThanOrEqual(17.5);
      expect(sat.lon).toBeGreaterThanOrEqual(68.5);
      expect(sat.lon).toBeLessThanOrEqual(83.5);
      expect(sat.altitudeKm).toBeGreaterThan(120);
    }
    for (const grp of ["station", "isro", "starlink", "oneweb", "weather", "earth"] as const) {
      const ml = formatSatelliteGroupLabel(grp, "ml");
      expect(ml.length).toBeGreaterThan(0);
      expect(ml).not.toContain("\u0d4d\u200d");
    }
  });
});
