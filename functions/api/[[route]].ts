import {
  buildEdgeCacheHeaders,
  fetchPinnedUpstream,
  handleKeralaPwdRequest,
  scrubNullableField,
} from "../../packages/compliance/src/index";

interface PagesContext {
  request: Request;
}

const PINNED_GEOCODE_HOSTS = new Set(["photon.komoot.io", "nominatim.openstreetmap.org"]);
const PINNED_OPEN_METEO_HOSTS = new Set([
  "api.open-meteo.com",
  "air-quality-api.open-meteo.com",
  "marine-api.open-meteo.com",
]);
const PINNED_RADAR_HOSTS = new Set(["api.rainviewer.com"]);
const PINNED_FLIGHT_HOSTS = new Set(["api.adsb.lol", "opensky-network.org"]);

function jsonResponse(payload: unknown, statusCode: number, maxAgeSec: number): Response {
  return Response.json(payload, {
    status: statusCode,
    headers: {
      "X-Content-Type-Options": "nosniff",
      ...buildEdgeCacheHeaders(statusCode, maxAgeSec),
    },
  });
}

async function fetchJsonPinned<T>(
  url: string,
  allowedHosts: ReadonlySet<string>,
  timeoutMs = 6000,
  extraHeaders?: Record<string, string>,
): Promise<T | null> {
  try {
    const res = await fetchPinnedUpstream(url, {
      allowedHosts,
      timeoutMs,
      forbidHtmlContentType: true,
      headers: {
        Accept: "application/json",
        ...(extraHeaders ?? {}),
      },
    });
    if (!res.ok) return null;
    return JSON.parse(new TextDecoder().decode(res.bytes)) as T;
  } catch {
    return null;
  }
}

interface CleanGeo {
  id: string;
  name: string;
  displayName: string;
  category: string;
  street: string;
  houseNumber: string;
  postcode: string;
  district: string;
  localBody: string;
  lat: number;
  lon: number;
  source: "photon" | "nominatim";
}

async function handleGeocode(url: URL): Promise<Response> {
  const rawQ = (url.searchParams.get("q") ?? "").trim();
  if (rawQ.length < 2 || rawQ.length > 80) {
    return jsonResponse([], 200, 300);
  }

  const photonQs = new URLSearchParams({
    q: rawQ,
    bbox: "74.8,8.1,77.6,12.9",
    limit: "8",
  });
  const nomQs = new URLSearchParams({
    format: "jsonv2",
    countrycodes: "in",
    viewbox: "74.8,12.9,77.6,8.1",
    bounded: "1",
    addressdetails: "1",
    limit: "8",
    q: rawQ,
  });

  const [photonData, nomData] = await Promise.all([
    fetchJsonPinned<{
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: Record<string, unknown>;
      }>;
    }>(`https://photon.komoot.io/api/?${photonQs.toString()}`, PINNED_GEOCODE_HOSTS, 4500),
    fetchJsonPinned<Array<Record<string, unknown>>>(
      `https://nominatim.openstreetmap.org/search?${nomQs.toString()}`,
      PINNED_GEOCODE_HOSTS,
      6000,
      { "Accept-Language": "en,ml" },
    ),
  ]);

  const photonHits: CleanGeo[] = [];
  for (const f of photonData?.features ?? []) {
    const coords = f.geometry?.coordinates;
    const p = f.properties ?? {};
    if (!coords || coords.length < 2) continue;
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    if (Number.isNaN(lat) || Number.isNaN(lon) || lat < 8.0 || lat > 12.95 || lon < 74.7 || lon > 77.65) {
      continue;
    }
    const state = String(p.state ?? "").toLowerCase();
    if (state && !state.includes("kerala") && !state.includes("puducherry") && !state.includes("mahe")) {
      continue;
    }
    const houseNumber = scrubNullableField(p.housenumber) ?? "";
    const street = scrubNullableField(p.street) ?? "";
    const name = scrubNullableField(p.name) ?? ([houseNumber, street].filter(Boolean).join(" ") || rawQ);
    const localBody = scrubNullableField(p.locality ?? p.city ?? p.district) ?? "";
    const district = scrubNullableField(p.county ?? p.city ?? p.district) ?? "";
    const postcode = scrubNullableField(p.postcode) ?? "";
    const parts = [name, street && street !== name ? street : "", localBody, district, postcode, "Kerala"].filter(
      Boolean,
    );
    photonHits.push({
      id: `ph-${String(p.osm_id ?? `${lat.toFixed(5)}-${lon.toFixed(5)}`)}`,
      name,
      displayName: Array.from(new Set(parts)).join(", "),
      category: scrubNullableField(p.osm_value ?? p.type ?? "place") ?? "place",
      street,
      houseNumber,
      postcode,
      district,
      localBody,
      lat,
      lon,
      source: "photon",
    });
  }

  const nomHits: CleanGeo[] = [];
  for (const item of nomData ?? []) {
    const lat = Number(item.lat);
    const lon = Number(item.lon);
    if (Number.isNaN(lat) || Number.isNaN(lon) || lat < 8.0 || lat > 12.95 || lon < 74.7 || lon > 77.65) {
      continue;
    }
    const addr = (item.address ?? {}) as Record<string, unknown>;
    const state = String(addr.state ?? "").toLowerCase();
    if (state && !state.includes("kerala") && !state.includes("puducherry")) {
      continue;
    }
    const houseNumber = scrubNullableField(addr.house_number) ?? "";
    const street = scrubNullableField(addr.road ?? addr.pedestrian ?? addr.residential) ?? "";
    const district = scrubNullableField(addr.state_district ?? addr.county ?? addr.city ?? "") ?? "";
    const localBody =
      scrubNullableField(addr.suburb ?? addr.neighbourhood ?? addr.village ?? addr.town ?? addr.city ?? "") ?? "";
    const postcode = scrubNullableField(addr.postcode) ?? "";
    const name =
      scrubNullableField(item.name) ??
      ([houseNumber, street].filter(Boolean).join(" ") ||
        scrubNullableField(String(item.display_name ?? "").split(",")[0]) ||
        rawQ);
    nomHits.push({
      id: `osm-${String(item.place_id ?? `${lat.toFixed(5)}-${lon.toFixed(5)}`)}`,
      name,
      displayName: scrubNullableField(item.display_name) ?? rawQ,
      category: scrubNullableField(item.addresstype ?? item.type ?? "place") ?? "place",
      street,
      houseNumber,
      postcode,
      district,
      localBody,
      lat,
      lon,
      source: "nominatim",
    });
  }

  const merged: CleanGeo[] = [];
  for (const item of [...nomHits, ...photonHits]) {
    const dup = merged.some(
      (m) =>
        m.name.toLowerCase() === item.name.toLowerCase() &&
        Math.abs(m.lat - item.lat) < 0.0015 &&
        Math.abs(m.lon - item.lon) < 0.0015,
    );
    if (!dup) merged.push(item);
    if (merged.length >= 10) break;
  }

  return jsonResponse(merged, 200, 3600);
}

async function handleReverse(url: URL): Promise<Response> {
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));
  if (Number.isNaN(lat) || Number.isNaN(lon) || lat < 7.2 || lat > 13.4 || lon < 73.2 || lon > 78.2) {
    return jsonResponse({ available: false }, 400, 0);
  }
  const rQs = new URLSearchParams({
    format: "jsonv2",
    lat: lat.toFixed(6),
    lon: lon.toFixed(6),
    zoom: "18",
    addressdetails: "1",
  });
  const item = await fetchJsonPinned<Record<string, unknown>>(
    `https://nominatim.openstreetmap.org/reverse?${rQs.toString()}`,
    PINNED_GEOCODE_HOSTS,
    5000,
    { "Accept-Language": "en,ml" },
  );
  if (!item) {
    return jsonResponse({ available: false }, 200, 0);
  }
  const addr = (item.address ?? {}) as Record<string, unknown>;
  return jsonResponse(
    {
      available: true,
      displayName: scrubNullableField(item.display_name) ?? "",
      street: scrubNullableField(addr.road ?? addr.pedestrian ?? addr.residential) ?? "",
      houseNumber: scrubNullableField(addr.house_number) ?? "",
      locality: scrubNullableField(addr.suburb ?? addr.neighbourhood ?? addr.village ?? addr.town ?? "") ?? "",
      postcode: scrubNullableField(addr.postcode) ?? "",
      district: scrubNullableField(addr.state_district ?? addr.county ?? "") ?? "",
    },
    200,
    3600,
  );
}

async function handleTelemetry(url: URL): Promise<Response> {
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));
  if (Number.isNaN(lat) || Number.isNaN(lon) || lat < 7.2 || lat > 13.4 || lon < 73.2 || lon > 78.2) {
    return jsonResponse({ available: false }, 400, 0);
  }
  const wxUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m` +
    `&hourly=precipitation_probability,rain,soil_temperature_0cm,soil_moisture_0_to_1cm` +
    `&forecast_days=1&timezone=Asia%2FKolkata`;
  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=european_aqi,us_aqi,pm10,pm2_5,nitrogen_dioxide,ozone,uv_index&timezone=Asia%2FKolkata`;

  const [wx, aq] = await Promise.all([
    fetchJsonPinned<Record<string, unknown>>(wxUrl, PINNED_OPEN_METEO_HOSTS, 6000),
    fetchJsonPinned<Record<string, unknown>>(aqUrl, PINNED_OPEN_METEO_HOSTS, 6000),
  ]);
  if (!wx && !aq) {
    return jsonResponse({ available: false }, 200, 0);
  }
  const cur = (wx?.current ?? {}) as Record<string, unknown>;
  const hourly = (wx?.hourly ?? {}) as Record<string, unknown>;
  const aqCur = (aq?.current ?? {}) as Record<string, unknown>;
  const probs = Array.isArray(hourly.precipitation_probability)
    ? (hourly.precipitation_probability as number[]).slice(0, 12)
    : [];
  const rains = Array.isArray(hourly.rain) ? (hourly.rain as number[]).slice(0, 12) : [];
  const soilTemps = Array.isArray(hourly.soil_temperature_0cm) ? (hourly.soil_temperature_0cm as number[]) : [];
  const soilMoist = Array.isArray(hourly.soil_moisture_0_to_1cm) ? (hourly.soil_moisture_0_to_1cm as number[]) : [];
  const istHour = (new Date().getUTCHours() + 5) % 24;
  const hourIdx = Math.min(istHour, Math.max(0, soilMoist.length - 1));
  const maxRainProb6h = probs.length > 0 ? Math.max(...probs.slice(0, 6)) : null;
  const totalRain6h =
    rains.length > 0 ? Number(rains.slice(0, 6).reduce((a, b) => a + (b || 0), 0).toFixed(1)) : null;

  return jsonResponse(
    {
      available: true,
      fetchedAt: new Date().toISOString(),
      weather: {
        tempC: typeof cur.temperature_2m === "number" ? cur.temperature_2m : null,
        feelsLikeC: typeof cur.apparent_temperature === "number" ? cur.apparent_temperature : null,
        humidityPct: typeof cur.relative_humidity_2m === "number" ? cur.relative_humidity_2m : null,
        rainMm: typeof cur.rain === "number" ? cur.rain : null,
        windKmh: typeof cur.wind_speed_10m === "number" ? cur.wind_speed_10m : null,
        weatherCode: typeof cur.weather_code === "number" ? cur.weather_code : null,
        maxRainProb6h,
        totalRain6hMm: totalRain6h,
      },
      airQuality: {
        usAqi: typeof aqCur.us_aqi === "number" ? aqCur.us_aqi : null,
        euAqi: typeof aqCur.european_aqi === "number" ? aqCur.european_aqi : null,
        pm25: typeof aqCur.pm2_5 === "number" ? aqCur.pm2_5 : null,
        pm10: typeof aqCur.pm10 === "number" ? aqCur.pm10 : null,
        no2: typeof aqCur.nitrogen_dioxide === "number" ? aqCur.nitrogen_dioxide : null,
        uvIndex: typeof aqCur.uv_index === "number" ? aqCur.uv_index : null,
      },
      soil: {
        tempC: typeof soilTemps[hourIdx] === "number" ? soilTemps[hourIdx] : null,
        moistureM3: typeof soilMoist[hourIdx] === "number" ? soilMoist[hourIdx] : null,
      },
    },
    200,
    900,
  );
}

async function handleRadar(): Promise<Response> {
  const raw = await fetchJsonPinned<{
    host?: string;
    radar?: { past?: Array<{ time: number; path: string }>; nowcast?: Array<{ time: number; path: string }> };
  }>("https://api.rainviewer.com/public/weather-maps.json", PINNED_RADAR_HOSTS, 6000);
  if (!raw) {
    return jsonResponse({ host: "", frames: [] }, 200, 0);
  }
  const past = (raw.radar?.past ?? []).slice(-4);
  const nowcast = (raw.radar?.nowcast ?? []).slice(0, 3);
  return jsonResponse(
    {
      host: raw.host === "https://tilecache.rainviewer.com" ? raw.host : "https://tilecache.rainviewer.com",
      frames: [...past, ...nowcast].map((f) => ({ time: Number(f.time), path: String(f.path) })),
      fetchedAt: new Date().toISOString(),
    },
    200,
    300,
  );
}

async function handleFlights(): Promise<Response> {
  interface LiveAircraft {
    hex: string;
    callsign: string;
    registration: string;
    aircraftType: string;
    originCountry: string;
    lat: number;
    lon: number;
    altitudeFt: number | null;
    speedKts: number | null;
    heading: number;
    squawk: string;
    onGround: boolean;
    source: "adsb.lol" | "opensky";
  }
  const aircraft: LiveAircraft[] = [];
  let source: "adsb.lol" | "opensky" | "offline" = "offline";

  const adsb = await fetchJsonPinned<{ ac?: Array<Record<string, unknown>> }>(
    "https://api.adsb.lol/v2/point/10.35/76.35/250",
    PINNED_FLIGHT_HOSTS,
    6500,
  );
  if (adsb?.ac) {
    for (const a of adsb.ac) {
      const lat = Number(a.lat);
      const lon = Number(a.lon);
      if (Number.isNaN(lat) || Number.isNaN(lon) || lat < 7.2 || lat > 13.6 || lon < 73.2 || lon > 78.3) {
        continue;
      }
      const altRaw = a.alt_baro;
      const onGround = altRaw === "ground";
      const altFt = typeof altRaw === "number" ? Math.round(altRaw) : null;
      aircraft.push({
        hex: String(a.hex ?? "").trim().toUpperCase(),
        callsign: String(a.flight ?? a.r ?? a.hex ?? "AIRCRAFT").trim(),
        registration: String(a.r ?? "").trim(),
        aircraftType: String(a.t ?? "").trim(),
        originCountry: "",
        lat,
        lon,
        altitudeFt: altFt,
        speedKts: typeof a.gs === "number" ? Math.round(a.gs) : null,
        heading: typeof a.track === "number" ? Math.round(a.track) : 0,
        squawk: String(a.squawk ?? "").trim(),
        onGround,
        source: "adsb.lol",
      });
    }
    source = "adsb.lol";
  }

  if (aircraft.length === 0) {
    const osky = await fetchJsonPinned<{ states?: Array<unknown[]> }>(
      "https://opensky-network.org/api/states/all?lamin=7.2&lomin=73.2&lamax=13.6&lomax=78.3",
      PINNED_FLIGHT_HOSTS,
      6500,
    );
    if (osky?.states) {
      for (const st of osky.states) {
        const lon = Number(st[5]);
        const lat = Number(st[6]);
        if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
        const altM = typeof st[7] === "number" ? st[7] : null;
        const velMs = typeof st[9] === "number" ? st[9] : null;
        aircraft.push({
          hex: String(st[0] ?? "").toUpperCase(),
          callsign: String(st[1] ?? st[0] ?? "AIRCRAFT").trim(),
          registration: "",
          aircraftType: "",
          originCountry: String(st[2] ?? ""),
          lat,
          lon,
          altitudeFt: altM !== null ? Math.round(altM * 3.28084) : null,
          speedKts: velMs !== null ? Math.round(velMs * 1.94384) : null,
          heading: typeof st[10] === "number" ? Math.round(st[10]) : 0,
          squawk: String(st[14] ?? ""),
          onGround: Boolean(st[8]),
          source: "opensky",
        });
      }
      source = "opensky";
    }
  }

  return jsonResponse(
    {
      available: source !== "offline",
      source,
      count: aircraft.length,
      fetchedAt: new Date().toISOString(),
      aircraft,
    },
    200,
    source !== "offline" ? 15 : 0,
  );
}

async function handleAirportFlights(url: URL): Promise<Response> {
  const icao = (url.searchParams.get("icao") ?? "").trim().toUpperCase();
  if (!/^(VOTV|VOCI|VOCL|VOKN)$/.test(icao)) {
    return jsonResponse({ available: false, icao, arrivals: [], departures: [] }, 400, 0);
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const beginSec = nowSec - 24 * 3600;
  interface AirportFlightRow {
    callsign: string;
    icao24: string;
    fromIcao: string | null;
    toIcao: string | null;
    seenAt: number;
  }
  const fetchBoard = async (kind: "arrival" | "departure"): Promise<AirportFlightRow[]> => {
    const raw = await fetchJsonPinned<Array<Record<string, unknown>>>(
      `https://opensky-network.org/api/flights/${kind}?airport=${icao}&begin=${beginSec}&end=${nowSec}`,
      PINNED_FLIGHT_HOSTS,
      7000,
    );
    if (!raw) return [];
    return raw
      .map((r) => ({
        callsign: String(r.callsign ?? r.icao24 ?? "FLIGHT").trim(),
        icao24: String(r.icao24 ?? "").toUpperCase(),
        fromIcao: typeof r.estDepartureAirport === "string" ? r.estDepartureAirport : null,
        toIcao: typeof r.estArrivalAirport === "string" ? r.estArrivalAirport : null,
        seenAt: Number(kind === "arrival" ? (r.lastSeen ?? r.firstSeen ?? 0) : (r.firstSeen ?? r.lastSeen ?? 0)),
      }))
      .sort((a, b) => b.seenAt - a.seenAt)
      .slice(0, 14);
  };
  const [arrivals, departures] = await Promise.all([fetchBoard("arrival"), fetchBoard("departure")]);
  const available = arrivals.length > 0 || departures.length > 0;
  return jsonResponse(
    {
      available,
      icao,
      arrivals,
      departures,
      fetchedAt: new Date().toISOString(),
    },
    200,
    available ? 300 : 0,
  );
}

async function handleMarine(url: URL): Promise<Response> {
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));
  if (Number.isNaN(lat) || Number.isNaN(lon) || lat < 7.2 || lat > 13.4 || lon < 73.0 || lon > 77.8) {
    return jsonResponse({ available: false }, 400, 0);
  }
  const mUrl =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height,sea_surface_temperature,ocean_current_velocity,ocean_current_direction`;
  const raw = await fetchJsonPinned<{ current?: Record<string, unknown> }>(mUrl, PINNED_OPEN_METEO_HOSTS, 6000);
  if (!raw?.current) {
    return jsonResponse({ available: false }, 200, 0);
  }
  const cur = raw.current;
  const hasAny = typeof cur.wave_height === "number" || typeof cur.sea_surface_temperature === "number";
  return jsonResponse(
    {
      available: hasAny,
      fetchedAt: new Date().toISOString(),
      waveHeightM: typeof cur.wave_height === "number" ? cur.wave_height : null,
      waveDirectionDeg: typeof cur.wave_direction === "number" ? Math.round(cur.wave_direction) : null,
      wavePeriodS: typeof cur.wave_period === "number" ? cur.wave_period : null,
      swellHeightM: typeof cur.swell_wave_height === "number" ? cur.swell_wave_height : null,
      seaSurfaceTempC: typeof cur.sea_surface_temperature === "number" ? cur.sea_surface_temperature : null,
      currentVelocityKmh: typeof cur.ocean_current_velocity === "number" ? cur.ocean_current_velocity : null,
      currentDirectionDeg:
        typeof cur.ocean_current_direction === "number" ? Math.round(cur.ocean_current_direction) : null,
    },
    200,
    hasAny ? 900 : 0,
  );
}

/**
 * Production Cloudflare Pages Function handling all pinned, zero-API-key `/api/*` endpoints
 * with strict DPDP Act 2023 PII scrubbing, SSRF/redirect blocking, HTML-masquerade rejection,
 * and 2xx-only edge caching.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  if (context.request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const url = new URL(context.request.url);
  const { pathname } = url;

  if (pathname === "/api/geocode") return handleGeocode(url);
  if (pathname === "/api/reverse") return handleReverse(url);
  if (pathname === "/api/telemetry") return handleTelemetry(url);
  if (pathname === "/api/radar") return handleRadar();
  if (pathname === "/api/flights") return handleFlights();
  if (pathname === "/api/airport-flights") return handleAirportFlights(url);
  if (pathname === "/api/marine") return handleMarine(url);

  if (pathname.startsWith("/api/pwd/")) {
    const pwdRes = await handleKeralaPwdRequest(pathname);
    if (pwdRes) return pwdRes;
  }

  return new Response("Not Found", {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });
}
