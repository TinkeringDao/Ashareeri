import {
  degreesLat,
  degreesLong,
  degreesToRadians,
  ecfToLookAngles,
  eciToEcf,
  eciToGeodetic,
  gstime,
  json2satrec,
  propagate,
  radiansToDegrees,
  type OMMJsonObject,
  type SatRec,
} from "satellite.js";
import type { Language } from "./types";

export type SatelliteGroup = "station" | "isro" | "starlink" | "oneweb" | "weather" | "earth";
export type OrbitClass = "LEO" | "MEO" | "GEO" | "HEO";

export type CompactOmmTuple = [
  number, // 0: NORAD_CAT_ID (supports 6-digit 100000+)
  string, // 1: OBJECT_NAME
  SatelliteGroup, // 2: grp
  string, // 3: EPOCH
  number, // 4: MEAN_MOTION (rev/day)
  number, // 5: ECCENTRICITY
  number, // 6: INCLINATION (deg)
  number, // 7: RA_OF_ASC_NODE (deg)
  number, // 8: ARG_OF_PERICENTER (deg)
  number, // 9: MEAN_ANOMALY (deg)
  number, // 10: BSTAR
];

export interface SatellitesOmmCatalog {
  version: number;
  fetchedAt: string;
  source: string;
  counts?: Partial<Record<SatelliteGroup, number>>;
  sats: CompactOmmTuple[];
}

export interface CompiledSatellite {
  noradId: number;
  name: string;
  group: SatelliteGroup;
  orbitClass: OrbitClass;
  inclinationDeg: number;
  meanMotion: number;
  satrec: SatRec;
}

export interface LiveSatellite {
  noradId: number;
  name: string;
  group: SatelliteGroup;
  orbitClass: OrbitClass;
  lat: number;
  lon: number;
  altitudeKm: number;
  speedKmS: number;
  headingDeg: number;
  elevationDeg: number;
  inclinationDeg: number;
  footprintRadiusKm: number;
  epochFetchedAt: string;
}

export interface SatelliteGroundTrack {
  past: [number, number][];
  future: [number, number][];
}

// Kerala geographic reference observer (Thrissur / central Kerala)
const KERALA_OBS = {
  latitude: degreesToRadians(10.45),
  longitude: degreesToRadians(76.2711),
  height: 0.05, // km
};

// Overhead & approaching corridor around Kerala (~550 km buffer)
const KERALA_SAT_BOUNDS = {
  minLat: 3.5,
  maxLat: 17.5,
  minLon: 68.5,
  maxLon: 83.5,
};

const EARTH_RADIUS_KM = 6371.0;

function classifyOrbit(meanMotion: number, eccentricity: number): OrbitClass {
  if (eccentricity >= 0.25) return "HEO";
  if (meanMotion >= 11.25) return "LEO";
  if (meanMotion <= 1.2 && meanMotion >= 0.85) return "GEO";
  return "MEO";
}

function estimateFootprintRadiusKm(altitudeKm: number): number {
  const h = Math.max(150, altitudeKm);
  // Central angle from Earth center to 10-deg horizon mask (clamped for visual clarity)
  const cosAngle = EARTH_RADIUS_KM / (EARTH_RADIUS_KM + h);
  const angleRad = Math.acos(Math.min(1, Math.max(-1, cosAngle)));
  return Math.round(EARTH_RADIUS_KM * angleRad);
}

function computeBearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = degreesToRadians(lat1);
  const phi2 = degreesToRadians(lat2);
  const dLon = degreesToRadians(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return Math.round((radiansToDegrees(Math.atan2(y, x)) + 360) % 360);
}

export function compileSatelliteCatalog(catalog: SatellitesOmmCatalog): CompiledSatellite[] {
  const out: CompiledSatellite[] = [];
  for (const row of catalog.sats ?? []) {
    if (!Array.isArray(row) || row.length < 11) continue;
    const [noradId, name, group, epoch, meanMotion, eccentricity, inclination, raan, argp, meanAnomaly, bstar] = row;
    const omm: OMMJsonObject = {
      OBJECT_NAME: name,
      OBJECT_ID: "",
      EPOCH: epoch,
      MEAN_MOTION: meanMotion,
      ECCENTRICITY: eccentricity,
      INCLINATION: inclination,
      RA_OF_ASC_NODE: raan,
      ARG_OF_PERICENTER: argp,
      MEAN_ANOMALY: meanAnomaly,
      EPHEMERIS_TYPE: 0,
      CLASSIFICATION_TYPE: "U",
      NORAD_CAT_ID: noradId,
      ELEMENT_SET_NO: 999,
      REV_AT_EPOCH: 0,
      BSTAR: bstar,
      MEAN_MOTION_DOT: 0,
      MEAN_MOTION_DDOT: 0,
    };
    try {
      const satrec = json2satrec(omm);
      if (satrec.error) continue;
      out.push({
        noradId,
        name,
        group,
        orbitClass: classifyOrbit(meanMotion, eccentricity),
        inclinationDeg: inclination,
        meanMotion,
        satrec,
      });
    } catch {
      // Skip malformed OMM record
    }
  }
  return out;
}

export function propagateKeralaSatellites(
  compiled: CompiledSatellite[],
  now: Date,
  epochFetchedAt: string,
  filterGroups?: ReadonlySet<SatelliteGroup>,
): LiveSatellite[] {
  const gmst = gstime(now);
  const nextTime = new Date(now.getTime() + 10_000);
  const nextGmst = gstime(nextTime);
  const results: LiveSatellite[] = [];

  for (const sat of compiled) {
    if (filterGroups && filterGroups.size > 0 && !filterGroups.has(sat.group)) continue;
    const pv = propagate(sat.satrec, now);
    if (!pv || typeof pv.position === "boolean" || !pv.position) continue;

    const geo = eciToGeodetic(pv.position, gmst);
    const lat = degreesLat(geo.latitude);
    const lon = degreesLong(geo.longitude);
    const altitudeKm = Math.round(geo.height);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(altitudeKm) || altitudeKm < 120) {
      continue;
    }

    const inCorridor =
      lat >= KERALA_SAT_BOUNDS.minLat &&
      lat <= KERALA_SAT_BOUNDS.maxLat &&
      lon >= KERALA_SAT_BOUNDS.minLon &&
      lon <= KERALA_SAT_BOUNDS.maxLon;

    if (!inCorridor) continue;

    const ecf = eciToEcf(pv.position, gmst);
    const look = ecfToLookAngles(KERALA_OBS, ecf);
    const elevationDeg = Math.round(radiansToDegrees(look.elevation));

    let speedKmS = 7.5;
    if (pv.velocity && typeof pv.velocity !== "boolean") {
      const { x, y, z } = pv.velocity;
      const mag = Math.sqrt(x * x + y * y + z * z);
      if (Number.isFinite(mag)) speedKmS = Math.round(mag * 100) / 100;
    }

    let headingDeg = 0;
    const pvNext = propagate(sat.satrec, nextTime);
    if (pvNext && typeof pvNext.position !== "boolean" && pvNext.position) {
      const geoNext = eciToGeodetic(pvNext.position, nextGmst);
      const lat2 = degreesLat(geoNext.latitude);
      const lon2 = degreesLong(geoNext.longitude);
      if (Number.isFinite(lat2) && Number.isFinite(lon2)) {
        headingDeg = computeBearingDeg(lat, lon, lat2, lon2);
      }
    }

    results.push({
      noradId: sat.noradId,
      name: sat.name,
      group: sat.group,
      orbitClass: sat.orbitClass,
      lat: Math.round(lat * 1000) / 1000,
      lon: Math.round(lon * 1000) / 1000,
      altitudeKm,
      speedKmS,
      headingDeg,
      elevationDeg,
      inclinationDeg: sat.inclinationDeg,
      footprintRadiusKm: estimateFootprintRadiusKm(altitudeKm),
      epochFetchedAt,
    });
  }

  return results;
}

export function computeSatelliteGroundTrack(
  sat: CompiledSatellite,
  now: Date,
  pastMinutes = 5,
  futureMinutes = 10,
  stepSeconds = 30,
): SatelliteGroundTrack {
  const sample = (startSec: number, endSec: number): [number, number][] => {
    const pts: [number, number][] = [];
    for (let s = startSec; s <= endSec; s += stepSeconds) {
      const t = new Date(now.getTime() + s * 1000);
      const pv = propagate(sat.satrec, t);
      if (!pv || typeof pv.position === "boolean" || !pv.position) continue;
      const geo = eciToGeodetic(pv.position, gstime(t));
      const lat = degreesLat(geo.latitude);
      const lon = degreesLong(geo.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      // Stop if antimeridian jump occurs so MapLibre never draws a wrap-around streak
      if (pts.length > 0 && Math.abs(lon - pts[pts.length - 1]![0]) > 180) break;
      pts.push([Math.round(lon * 1000) / 1000, Math.round(lat * 1000) / 1000]);
    }
    return pts;
  };

  return {
    past: sample(-pastMinutes * 60, 0),
    future: sample(0, futureMinutes * 60),
  };
}

export function formatSatelliteGroupLabel(group: SatelliteGroup, lang: Language): string {
  switch (group) {
    case "station":
      return lang === "ml" ? "ബഹിരാകാശ നിലയം" : "Space Station";
    case "isro":
      return lang === "ml" ? "ISRO / ഇന്ത്യൻ ഉപഗ്രഹം" : "ISRO / India";
    case "starlink":
      return lang === "ml" ? "സ്റ്റാർലിങ്ക് (Starlink)" : "Starlink";
    case "oneweb":
      return lang === "ml" ? "വൺവെബ് (OneWeb)" : "OneWeb";
    case "weather":
      return lang === "ml" ? "കാലാവസ്ഥാ ഉപഗ്രഹം" : "Weather Satellite";
    case "earth":
      return lang === "ml" ? "ഭൗമനിരീക്ഷണ ഉപഗ്രഹം" : "Earth Observation";
  }
}
