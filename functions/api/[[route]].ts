import {
  PINNED_POSTHOG_INGEST_HOSTS,
  buildEdgeApiIssueEvent,
  buildEdgeCacheHeaders,
  canonicalizePoiPhotoParams,
  computeDistrictWeatherConsensus,
  fetchPinnedUpstream,
  handleImdRadarRequest,
  handleKeralaPwdRequest,
  handlePoiPhotoRequest,
  handleSkycamRequest,
  normalizeImdRadarProduct,
  normalizeImdRadarStation,
  normalizeSkycamFeed,
  sanitizeClientTelemetryBatch,
  sanitizeCspViolationReport,
  scrubNullableField,
  type OpenMeteoModelSample,
  type SanitizedPostHogEvent,
} from "../../packages/compliance/src/index";

interface PagesAssetsBinding {
  fetch: (input: Request | string) => Promise<Response>;
}

export interface PagesContext {
  request: Request & {
    cf?: { colo?: string; country?: string; region?: string; regionCode?: string };
  };
  env?: {
    ASSETS?: PagesAssetsBinding;
    POSTHOG_PROJECT_KEY?: string;
    OPENSKY_CLIENT_ID?: string;
    OPENSKY_CLIENT_SECRET?: string;
    GFW_API_TOKEN?: string;
  };
  waitUntil?: (promise: Promise<unknown>) => void;
}

interface CfCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

function getEdgeCache(): CfCache | null {
  const g = globalThis as unknown as { caches?: { default?: CfCache } };
  return g.caches?.default ?? null;
}

function isCacheablePublicResponse(res: Response): boolean {
  if (res.status !== 200) return false;
  const cc = (res.headers.get("Cache-Control") ?? "").toLowerCase();
  if (!cc.includes("public") || cc.includes("no-store") || cc.includes("private")) return false;
  const m = cc.match(/s-maxage=(\d+)/);
  return Boolean(m && Number(m[1]) > 0);
}

function withCacheHeader(res: Response, status: "HIT" | "MISS"): Response {
  const headers = new Headers(res.headers);
  headers.set("X-Ashareeri-Cache", status);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

const KNOWN_API_ROUTES = new Set([
  "/api/health",
  "/api/telemetry-ingest",
  "/api/csp-report",
  "/api/geocode",
  "/api/reverse",
  "/api/telemetry",
  "/api/radar",
  "/api/kerala-weather",
  "/api/imd-radar",
  "/api/skycam",
  "/api/poi-photo",
  "/api/flights",
  "/api/flight-route",
  "/api/airport-flights",
  "/api/marine",
  "/api/maritime-activity",
  "/api/kerala-power-live",
]);

export function classifyApiRouteBucket(pathname: string): string {
  if (KNOWN_API_ROUTES.has(pathname)) return pathname;
  if (pathname.startsWith("/api/pwd/dlp/")) return "/api/pwd/dlp";
  if (pathname.startsWith("/api/pwd/mvt/")) return "/api/pwd/mvt";
  return "/api/not_found";
}

/**
 * Canonicalizes edge cache keys per `/api/*` route so arbitrary extraneous query parameters
 * cannot bypass or fragment `caches.default`.
 */
export function buildCanonicalCacheKey(rawUrl: URL): Request {
  const canon = new URL(rawUrl.pathname, rawUrl.origin);
  const { pathname, searchParams } = rawUrl;
  if (pathname === "/api/geocode") {
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();
    if (q) canon.searchParams.set("q", q.slice(0, 80));
  } else if (pathname === "/api/reverse") {
    const lat = Number(searchParams.get("lat"));
    const lon = Number(searchParams.get("lon"));
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      canon.searchParams.set("lat", lat.toFixed(5));
      canon.searchParams.set("lon", lon.toFixed(5));
    }
  } else if (pathname === "/api/telemetry" || pathname === "/api/marine") {
    const lat = Number(searchParams.get("lat"));
    const lon = Number(searchParams.get("lon"));
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      canon.searchParams.set("lat", lat.toFixed(3));
      canon.searchParams.set("lon", lon.toFixed(3));
    }
  } else if (pathname === "/api/imd-radar") {
    canon.searchParams.set("station", normalizeImdRadarStation(searchParams.get("station")));
    canon.searchParams.set("product", normalizeImdRadarProduct(searchParams.get("product")));
  } else if (pathname === "/api/skycam") {
    canon.searchParams.set("feed", normalizeSkycamFeed(searchParams.get("feed")));
  } else if (pathname === "/api/poi-photo") {
    canonicalizePoiPhotoParams(searchParams, canon.searchParams);
  } else if (pathname === "/api/flight-route") {
    const cs = (searchParams.get("callsign") ?? "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (cs) canon.searchParams.set("callsign", cs.slice(0, 10));
  } else if (pathname === "/api/airport-flights") {
    const icao = (searchParams.get("icao") ?? "").trim().toUpperCase();
    if (icao) canon.searchParams.set("icao", icao.slice(0, 4));
  } else if (pathname === "/api/maritime-activity") {
    const rawDays = Number(searchParams.get("days") ?? 14);
    const days = rawDays === 7 ? 7 : rawDays === 30 ? 30 : 14;
    canon.searchParams.set("days", String(days));
    canon.searchParams.set("v", "2");
  }
  return new Request(canon.toString(), { method: "GET" });
}

const PINNED_GEOCODE_HOSTS = new Set(["photon.komoot.io", "nominatim.openstreetmap.org"]);
const PINNED_OPEN_METEO_HOSTS = new Set([
  "api.open-meteo.com",
  "air-quality-api.open-meteo.com",
  "marine-api.open-meteo.com",
]);
const PINNED_RADAR_HOSTS = new Set(["api.rainviewer.com"]);
const PINNED_METAR_HOSTS = new Set(["aviationweather.gov"]);
const PINNED_FLIGHT_HOSTS = new Set([
  "opendata.adsb.fi",
  "api.adsb.lol",
  "opensky-network.org",
  "data-cloud.flightradar24.com",
]);
const PINNED_FLIGHT_ROUTE_HOSTS = new Set(["api.adsbdb.com"]);
const PINNED_VIDYUT_PRAVAH_HOSTS = new Set(["vidyutpravah.in"]);
const PINNED_GFW_HOSTS = new Set(["gateway.api.globalfishingwatch.org"]);

function isDegradedUpstreamPayload(payload: unknown, statusCode: number, maxAgeSec: number): boolean {
  if (statusCode !== 200 || maxAgeSec !== 0 || !payload || typeof payload !== "object") {
    return false;
  }
  if (Array.isArray(payload)) {
    return payload.length === 0;
  }
  const rec = payload as Record<string, unknown>;
  return rec.available === false || rec.host === "";
}

function jsonResponse(
  payload: unknown,
  statusCode: number,
  maxAgeSec: number,
  degradedOverride = false,
): Response {
  const degraded = degradedOverride || isDegradedUpstreamPayload(payload, statusCode, maxAgeSec);
  return Response.json(payload, {
    status: statusCode,
    headers: {
      "X-Content-Type-Options": "nosniff",
      ...(degraded ? { "X-Ashareeri-Upstream": "degraded" } : {}),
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

  const photonPromise = fetchJsonPinned<{
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: Record<string, unknown>;
    }>;
  }>(`https://photon.komoot.io/api/?${photonQs.toString()}`, PINNED_GEOCODE_HOSTS, 4500);
  const nomPromise = fetchJsonPinned<Array<Record<string, unknown>>>(
    `https://nominatim.openstreetmap.org/search?${nomQs.toString()}`,
    PINNED_GEOCODE_HOSTS,
    6000,
    { "Accept-Language": "en,ml" },
  );

  const photonData = await photonPromise;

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

  // Only cap slow Nominatim at 900ms once >=3 verified in-Kerala Photon matches are already in hand
  const nomData =
    photonHits.length >= 3
      ? await Promise.race([
          nomPromise,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 900)),
        ])
      : await nomPromise;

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

  if (!photonData && !nomData) {
    return jsonResponse([], 200, 0);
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
    ? (hourly.precipitation_probability as number[])
    : [];
  const rains = Array.isArray(hourly.rain) ? (hourly.rain as number[]) : [];
  const soilTemps = Array.isArray(hourly.soil_temperature_0cm) ? (hourly.soil_temperature_0cm as number[]) : [];
  const soilMoist = Array.isArray(hourly.soil_moisture_0_to_1cm) ? (hourly.soil_moisture_0_to_1cm as number[]) : [];
  const istHour = Math.min(23, Math.max(0, new Date(Date.now() + 5.5 * 3600_000).getUTCHours()));
  const hourIdx = Math.min(istHour, Math.max(0, soilMoist.length - 1));
  const nextProbs = probs.slice(istHour, Math.min(probs.length, istHour + 6));
  const nextRains = rains.slice(istHour, Math.min(rains.length, istHour + 6));
  const maxRainProb6h = nextProbs.length > 0 ? Math.max(...nextProbs) : null;
  const totalRain6h =
    nextRains.length > 0 ? Number(nextRains.reduce((a, b) => a + (b || 0), 0).toFixed(1)) : null;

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
  const frames = [...past, ...nowcast].map((f) => ({ time: Number(f.time), path: String(f.path) }));
  return jsonResponse(
    {
      host: raw.host === "https://tilecache.rainviewer.com" ? raw.host : "https://tilecache.rainviewer.com",
      frames,
      fetchedAt: new Date().toISOString(),
    },
    200,
    frames.length > 0 ? 300 : 0,
  );
}

const OPENSKY_TOKEN_URL =
  "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";
let openSkyTokenCache: { token: string; expiresAtMs: number; clientId: string } | null = null;

async function getOpenSkyAuthHeaders(env?: PagesContext["env"]): Promise<Record<string, string> | undefined> {
  const clientId = env?.OPENSKY_CLIENT_ID?.trim();
  const clientSecret = env?.OPENSKY_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return undefined;

  const now = Date.now();
  if (openSkyTokenCache && openSkyTokenCache.clientId === clientId && openSkyTokenCache.expiresAtMs > now) {
    return { Authorization: `Bearer ${openSkyTokenCache.token}` };
  }

  try {
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    });
    const res = await fetch(OPENSKY_TOKEN_URL, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
        "User-Agent": "Ashareeri-CivicLedger/1.0 (https://ashareeri.tinkeringdao.dev)",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(7500),
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data?.access_token) return undefined;
    const ttlSec = Math.max(60, Math.min(3600, Number(data.expires_in ?? 1800) - 120));
    openSkyTokenCache = {
      token: data.access_token,
      expiresAtMs: now + ttlSec * 1000,
      clientId,
    };
    return { Authorization: `Bearer ${data.access_token}` };
  } catch {
    return undefined;
  }
}

async function handleFlights(env?: PagesContext["env"]): Promise<Response> {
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
    source: "adsb.fi" | "adsb.lol" | "opensky" | "fr24";
  }
  const aircraft: LiveAircraft[] = [];
  let source: "adsb.fi" | "adsb.lol" | "opensky" | "fr24" | "offline" = "offline";

  const pushAdsbRows = (rows: Array<Record<string, unknown>>, src: "adsb.fi" | "adsb.lol") => {
    for (const a of rows) {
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
        source: src,
      });
    }
  };

  // Race all 3 free ADS-B upstreams in parallel: adsb.fi & adsb.lol are fast when not rate-limited on
  // shared Cloudflare egress IPs, while OpenSky is Cloudflare-independent and uses OAuth2 when configured.
  const openSkyHeaders = await getOpenSkyAuthHeaders(env);
  const openSkyAuthState = !env?.OPENSKY_CLIENT_ID
    ? "none"
    : openSkyHeaders
      ? "ok"
      : "token-fail";
  const [adsbFi, adsbLol, osky, fr24] = await Promise.all([
    fetchJsonPinned<{ aircraft?: Array<Record<string, unknown>> }>(
      "https://opendata.adsb.fi/api/v2/lat/10.35/lon/76.35/dist/250",
      PINNED_FLIGHT_HOSTS,
      3500,
    ),
    fetchJsonPinned<{ ac?: Array<Record<string, unknown>> }>(
      "https://api.adsb.lol/v2/point/10.35/76.35/250",
      PINNED_FLIGHT_HOSTS,
      3500,
    ),
    fetchJsonPinned<{ states?: Array<unknown[]> }>(
      "https://opensky-network.org/api/states/all?lamin=7.2&lomin=73.2&lamax=13.6&lomax=78.3",
      PINNED_FLIGHT_HOSTS,
      8500,
      openSkyHeaders,
    ),
    fetchJsonPinned<Record<string, unknown>>(
      "https://data-cloud.flightradar24.com/zones/fcgi/feed.js?bounds=13.6,7.2,73.2,78.3&faa=1&satellite=1&mlat=1&flarm=1&adsb=1&gnd=1&air=1&vehicles=0&estimated=0&gliders=0&stats=0",
      PINNED_FLIGHT_HOSTS,
      5500,
      { "User-Agent": "Mozilla/5.0 (compatible; Ashareeri/1.0)" },
    ),
  ]);
  const fr24Rows: unknown[][] = fr24
    ? Object.values(fr24).filter((v): v is unknown[] => Array.isArray(v) && v.length >= 15)
    : [];
  const flightsDiag = `os-auth=${openSkyAuthState};fi=${Array.isArray(adsbFi?.aircraft) ? adsbFi.aircraft.length : "err"};lol=${Array.isArray(adsbLol?.ac) ? adsbLol.ac.length : "err"};os=${Array.isArray(osky?.states) ? osky.states.length : "err"};fr24=${fr24 ? fr24Rows.length : "err"}`;

  if (Array.isArray(adsbFi?.aircraft)) {
    pushAdsbRows(adsbFi.aircraft, "adsb.fi");
    if (aircraft.length > 0) source = "adsb.fi";
  }
  if (aircraft.length === 0 && Array.isArray(adsbLol?.ac)) {
    pushAdsbRows(adsbLol.ac, "adsb.lol");
    if (aircraft.length > 0) source = "adsb.lol";
  }
  if (aircraft.length === 0 && fr24Rows.length > 0) {
    for (const row of fr24Rows) {
      const lat = Number(row[1]);
      const lon = Number(row[2]);
      if (Number.isNaN(lat) || Number.isNaN(lon) || lat < 7.2 || lat > 13.6 || lon < 73.2 || lon > 78.3) {
        continue;
      }
      const altVal = Number(row[4]);
      const spdVal = Number(row[5]);
      const hdgVal = Number(row[3]);
      const onGround = Number(row[14]) === 1;
      const callsign = String(row[16] ?? row[13] ?? row[9] ?? row[0] ?? "AIRCRAFT").trim() || "AIRCRAFT";
      aircraft.push({
        hex: String(row[0] ?? "").trim().toUpperCase(),
        callsign,
        registration: String(row[9] ?? "").trim(),
        aircraftType: String(row[8] ?? "").trim(),
        originCountry: "",
        lat,
        lon,
        altitudeFt: Number.isFinite(altVal) ? Math.round(altVal) : null,
        speedKts: Number.isFinite(spdVal) ? Math.round(spdVal) : null,
        heading: Number.isFinite(hdgVal) ? Math.round(hdgVal) : 0,
        squawk: String(row[6] ?? "").trim(),
        onGround,
        source: "fr24",
      });
    }
    if (aircraft.length > 0) source = "fr24";
  }
  if (aircraft.length === 0 && Array.isArray(osky?.states)) {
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
    if (aircraft.length > 0) source = "opensky";
  }

  const FLIGHTS_LAST_GOOD_KEY = "https://edge-cache.internal/flights/last-good";
  const offline = source === "offline";
  const payload = {
    available: !offline,
    source,
    count: aircraft.length,
    fetchedAt: new Date().toISOString(),
    aircraft,
  };

  const edgeCache = getEdgeCache();
  if (!offline && aircraft.length > 0 && edgeCache) {
    try {
      await edgeCache.put(
        new Request(FLIGHTS_LAST_GOOD_KEY),
        new Response(JSON.stringify(payload), {
          headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=600" },
        }),
      );
    } catch {
      // Best effort only
    }
  } else if (offline && edgeCache) {
    try {
      const hit = await edgeCache.match(new Request(FLIGHTS_LAST_GOOD_KEY));
      if (hit) {
        const lastGood = (await hit.json()) as Record<string, unknown>;
        if (lastGood?.available && Array.isArray(lastGood.aircraft) && lastGood.aircraft.length > 0) {
          return Response.json(
            { ...lastGood, stale: true },
            {
              status: 200,
              headers: {
                "X-Content-Type-Options": "nosniff",
                "X-Ashareeri-Upstream": "degraded",
                "Cache-Control": "public, no-cache, s-maxage=45",
              },
            },
          );
        }
      }
    } catch {
      // Fall through to offline response
    }
  }

  return Response.json(
    payload,
    {
      status: 200,
      headers: {
        "X-Content-Type-Options": "nosniff",
        "X-Flights-Diag": flightsDiag,
        ...(offline ? { "X-Ashareeri-Upstream": "degraded" } : {}),
        "Cache-Control": offline
          ? "public, no-cache, s-maxage=45"
          : "public, max-age=30, s-maxage=120, stale-while-revalidate=300, stale-if-error=600",
      },
    },
  );
}

async function handleAirportFlights(url: URL, env?: PagesContext["env"]): Promise<Response> {
  const icao = (url.searchParams.get("icao") ?? "").trim().toUpperCase();
  if (!/^(VOTV|VOCI|VOCL|VOKN)$/.test(icao)) {
    return jsonResponse({ available: false, icao, arrivals: [], departures: [] }, 400, 0);
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const beginSec = nowSec - 24 * 3600;
  const openSkyHeaders = await getOpenSkyAuthHeaders(env);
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
      openSkyHeaders,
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

export interface KeralaPowerLive {
  available: boolean;
  sourceUrl: string;
  fetchedAt: string;
  blockDate: string | null;
  timeBlock: string | null;
  demandMetMw: number | null;
  demandMetSameBlockYesterdayMw: number | null;
  exchangePurchaseMw: number | null;
  exchangePriceRsPerUnit: number | null;
  peakShortageYesterdayMw: number | null;
}

const VIDYUT_PRAVAH_KERALA_URL = "https://vidyutpravah.in/state-data/kerala";
const MONTHS: Record<string, string> = {
  JAN: "01", FEB: "02", MAR: "03", APR: "04", MAY: "05", JUN: "06",
  JUL: "07", AUG: "08", SEP: "09", OCT: "10", NOV: "11", DEC: "12",
};

/**
 * Parses the Ministry of Power Vidyut PRAVAH Kerala page. "Demand met" is the current
 * 15-minute block (from NLDC/RLDC); the "yesterday" figure is the same block on the previous
 * day, not yesterday's peak. Values the page shows as "-" stay null.
 */
export function parseVidyutPravahKerala(html: string, fetchedAt: string): KeralaPowerLive {
  const field = (cls: string): string | null => {
    const m = html.match(new RegExp(`class="value_${cls}_en[^"]*">([\\s\\S]*?)</span>\\s*</span>`));
    if (!m?.[1]) return null;
    return m[1].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  };
  const num = (cls: string): number | null => {
    const m = field(cls)?.replace(/,/g, "").match(/^-?\d+(?:\.\d+)?/);
    return m ? Number(m[0]) : null;
  };
  const block = html.match(/TIME BLOCK\s*<b>\s*(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})\s*<\/b>(?:&nbsp;|\s)*DATED\s+(\d{1,2})\s+([A-Z]{3})\s+(\d{4})/i);
  const blockDate = (b: RegExpMatchArray | null): string | null => {
    const month = b?.[4] ? MONTHS[b[4].toUpperCase()] : undefined;
    return b?.[3] && b[5] && month ? `${b[5]}-${month}-${b[3].padStart(2, "0")}` : null;
  };
  const demandMetMw = num("DemandMET");
  return {
    available: demandMetMw !== null,
    sourceUrl: VIDYUT_PRAVAH_KERALA_URL,
    fetchedAt,
    blockDate: blockDate(block),
    timeBlock: block?.[1] && block[2] ? `${block[1]}–${block[2]}` : null,
    demandMetMw,
    demandMetSameBlockYesterdayMw: num("PrevDemandMET"),
    exchangePurchaseMw: num("PowerPurchase"),
    exchangePriceRsPerUnit: num("ExchangePrice"),
    peakShortageYesterdayMw: num("PeakDemand"),
  };
}

// Vidyut PRAVAH often takes 4-14 s to answer and drops some connections, so the
// last good reading is kept in the edge cache and served (marked stale) on failure.
const KERALA_POWER_LIVE_LAST_GOOD_KEY = "https://edge-cache.internal/kerala-power-live/last-good";
const KERALA_POWER_LIVE_LAST_GOOD_TTL_SEC = 6 * 3600;

async function readKeralaPowerLastGood(): Promise<Record<string, unknown> | null> {
  const cache = getEdgeCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(new Request(KERALA_POWER_LIVE_LAST_GOOD_KEY));
    return hit ? ((await hit.json()) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function storeKeralaPowerLastGood(live: unknown): Promise<void> {
  const cache = getEdgeCache();
  if (!cache) return;
  try {
    await cache.put(
      new Request(KERALA_POWER_LIVE_LAST_GOOD_KEY),
      new Response(JSON.stringify(live), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": `public, max-age=${KERALA_POWER_LIVE_LAST_GOOD_TTL_SEC}`,
        },
      }),
    );
  } catch {
    // Best effort only
  }
}

async function keralaPowerLiveFallback(fetchedAt: string): Promise<Response> {
  const lastGood = await readKeralaPowerLastGood();
  if (lastGood?.available) return jsonResponse({ ...lastGood, stale: true }, 200, 60, true);
  return jsonResponse({ available: false, fetchedAt }, 200, 0);
}

async function handleKeralaPowerLive(): Promise<Response> {
  const fetchedAt = new Date().toISOString();
  try {
    const res = await fetchPinnedUpstream(VIDYUT_PRAVAH_KERALA_URL, {
      allowedHosts: PINNED_VIDYUT_PRAVAH_HOSTS,
      timeoutMs: 15000,
      maxBytes: 256 * 1024,
      headers: { Accept: "text/html" },
    });
    if (!res.ok) return keralaPowerLiveFallback(fetchedAt);
    const live = parseVidyutPravahKerala(new TextDecoder().decode(res.bytes), fetchedAt);
    if (!live.available) return keralaPowerLiveFallback(fetchedAt);
    await storeKeralaPowerLastGood(live);
    // Vidyut PRAVAH refreshes per 15-minute block; a 5-minute edge cache keeps it current.
    return jsonResponse(live, 200, 300);
  } catch {
    return keralaPowerLiveFallback(fetchedAt);
  }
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

async function handleKeralaWeather(): Promise<Response> {
  const pts = [
    { id: "01", name: "Thiruvananthapuram", lat: 8.5241, lon: 76.9366, metar: "VOTV", isAirport: true },
    { id: "02", name: "Kollam", lat: 8.8932, lon: 76.6141, metar: "VOTV", isAirport: false },
    { id: "03", name: "Pathanamthitta", lat: 9.2648, lon: 76.7870, metar: "VOTV", isAirport: false },
    { id: "04", name: "Alappuzha", lat: 9.4981, lon: 76.3388, metar: "VOCI", isAirport: false },
    { id: "05", name: "Kottayam", lat: 9.5916, lon: 76.5222, metar: "VOCI", isAirport: false },
    { id: "06", name: "Idukki", lat: 9.8494, lon: 76.9710, metar: "VOCI", isAirport: false },
    { id: "07", name: "Ernakulam", lat: 9.9816, lon: 76.2999, metar: "VOCI", isAirport: true },
    { id: "08", name: "Thrissur", lat: 10.5276, lon: 76.2144, metar: "VOCI", isAirport: false },
    { id: "09", name: "Palakkad", lat: 10.7867, lon: 76.6548, metar: "VOCI", isAirport: false },
    { id: "10", name: "Malappuram", lat: 11.0510, lon: 76.0711, metar: "VOCL", isAirport: false },
    { id: "11", name: "Kozhikode", lat: 11.2588, lon: 75.7804, metar: "VOCL", isAirport: true },
    { id: "12", name: "Wayanad", lat: 11.6854, lon: 76.1320, metar: "VOCL", isAirport: false },
    { id: "13", name: "Kannur", lat: 11.8745, lon: 75.3704, metar: "VOKN", isAirport: true },
    { id: "14", name: "Kasaragod", lat: 12.4996, lon: 74.9869, metar: "VOKN", isAirport: false },
  ];
  const lats = pts.map((p) => p.lat).join(",");
  const lons = pts.map((p) => p.lon).join(",");

  const [rawEcmwf, rawGfs, rawIcon, metarRows] = await Promise.all([
    fetchJsonPinned<OpenMeteoModelSample[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,cloud_cover,precipitation,rain,showers,wind_speed_10m,wind_direction_10m,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&models=ecmwf_ifs025&timezone=Asia%2FKolkata`,
      PINNED_OPEN_METEO_HOSTS,
      3800,
    ),
    fetchJsonPinned<OpenMeteoModelSample[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,cloud_cover,precipitation,rain,showers,wind_speed_10m,wind_direction_10m,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&models=gfs_seamless&timezone=Asia%2FKolkata`,
      PINNED_OPEN_METEO_HOSTS,
      3800,
    ),
    fetchJsonPinned<OpenMeteoModelSample[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=cloud_cover,precipitation,rain,showers,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&models=icon_seamless&timezone=Asia%2FKolkata`,
      PINNED_OPEN_METEO_HOSTS,
      3800,
    ),
    fetchJsonPinned<Array<{ icaoId?: string; rawOb?: string }>>(
      "https://aviationweather.gov/api/data/metar?ids=VOTV,VOCI,VOCL,VOKN&format=json",
      PINNED_METAR_HOSTS,
      2800,
    ),
  ]);

  if ((!Array.isArray(rawEcmwf) || rawEcmwf.length === 0) && (!Array.isArray(rawGfs) || rawGfs.length === 0)) {
    return jsonResponse({ available: false, districts: [] }, 200, 0);
  }

  const metarByIcao = new Map<string, string>();
  for (const m of Array.isArray(metarRows) ? metarRows : []) {
    if (m.icaoId && m.rawOb) metarByIcao.set(m.icaoId.toUpperCase(), m.rawOb);
  }
  const istHour = Math.min(23, Math.max(0, new Date(Date.now() + 5.5 * 3600_000).getUTCHours()));

  const districts = pts.map((p, idx) => {
    const rawMetar = metarByIcao.get(p.metar) ?? "";
    const consensus = computeDistrictWeatherConsensus({
      models: [
        Array.isArray(rawEcmwf) ? rawEcmwf[idx] : undefined,
        Array.isArray(rawGfs) ? rawGfs[idx] : undefined,
        Array.isArray(rawIcon) ? rawIcon[idx] : undefined,
      ],
      istHour,
      rawMetar,
      isAirportDistrict: p.isAirport,
    });

    return {
      id: p.id,
      name: p.name,
      lat: p.lat,
      lon: p.lon,
      ...consensus,
      metarStation: p.metar,
      metarRaw: rawMetar,
    };
  });

  return jsonResponse({ available: true, fetchedAt: new Date().toISOString(), districts }, 200, 900);
}

async function handleImdRadar(url: URL): Promise<Response> {
  return handleImdRadarRequest(url.searchParams);
}

async function handleSkycam(url: URL): Promise<Response> {
  return handleSkycamRequest(url.searchParams);
}

async function handleFlightRoute(url: URL): Promise<Response> {
  const cs = (url.searchParams.get("callsign") ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (cs.length < 3 || cs.length > 10) {
    return jsonResponse({ available: false }, 400, 0);
  }
  const raw = await fetchJsonPinned<{
    response?: {
      flightroute?: {
        callsign?: string;
        callsign_iata?: string;
        airline?: { name?: string; country?: string };
        origin?: {
          iata_code?: string;
          icao_code?: string;
          name?: string;
          municipality?: string;
          country_name?: string;
          latitude?: number;
          longitude?: number;
        };
        destination?: {
          iata_code?: string;
          icao_code?: string;
          name?: string;
          municipality?: string;
          country_name?: string;
          latitude?: number;
          longitude?: number;
        };
      };
    };
  }>(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`, PINNED_FLIGHT_ROUTE_HOSTS, 5000);

  if (!raw) {
    return jsonResponse({ available: false, callsign: cs }, 200, 0);
  }
  const fr = raw.response?.flightroute;
  if (!fr || (!fr.origin && !fr.destination)) {
    return jsonResponse({ available: false, callsign: cs }, 200, 600);
  }

  return jsonResponse(
    {
      available: true,
      callsign: fr.callsign ?? cs,
      flightIata: fr.callsign_iata ?? null,
      airlineName: fr.airline?.name ?? null,
      airlineCountry: fr.airline?.country ?? null,
      origin: fr.origin
        ? {
            iata: fr.origin.iata_code ?? "",
            icao: fr.origin.icao_code ?? "",
            name: fr.origin.name ?? "",
            city: fr.origin.municipality ?? "",
            country: fr.origin.country_name ?? "",
            lat: typeof fr.origin.latitude === "number" ? fr.origin.latitude : null,
            lon: typeof fr.origin.longitude === "number" ? fr.origin.longitude : null,
          }
        : null,
      destination: fr.destination
        ? {
            iata: fr.destination.iata_code ?? "",
            icao: fr.destination.icao_code ?? "",
            name: fr.destination.name ?? "",
            city: fr.destination.municipality ?? "",
            country: fr.destination.country_name ?? "",
            lat: typeof fr.destination.latitude === "number" ? fr.destination.latitude : null,
            lon: typeof fr.destination.longitude === "number" ? fr.destination.longitude : null,
          }
        : null,
    },
    200,
    3600,
  );
}

const KERALA_EEZ_POLYGON = {
  type: "Polygon",
  coordinates: [
    [
      [72.0, 7.2],
      [77.6, 7.2],
      [77.6, 13.0],
      [72.0, 13.0],
      [72.0, 7.2],
    ],
  ],
};

export interface MaritimeActivityEvent {
  id: string;
  eventType: "port_visit" | "ais_gap" | "loitering" | "encounter" | "fishing" | "sar_dark";
  lat: number;
  lon: number;
  start: string | null;
  end: string | null;
  durationHours: number | null;
  vesselName: string;
  flag: string | null;
  vesselType: string | null;
  ssvid: string | null;
  distanceFromShoreKm: number | null;
  detections: number | null;
  source: "gfw-events-v3" | "gfw-sar-v3";
}

function normalizeGfwEventType(rawType: string): MaritimeActivityEvent["eventType"] {
  const t = rawType.trim().toLowerCase();
  if (t.includes("port")) return "port_visit";
  if (t.includes("gap")) return "ais_gap";
  if (t.includes("encounter")) return "encounter";
  if (t.includes("loiter")) return "loitering";
  return "fishing";
}

async function postJsonPinned<T>(
  url: string,
  allowedHosts: ReadonlySet<string>,
  body: unknown,
  timeoutMs = 10_000,
  extraHeaders?: Record<string, string>,
): Promise<T | null> {
  try {
    const res = await fetchPinnedUpstream(url, {
      method: "POST",
      allowedHosts,
      timeoutMs,
      forbidHtmlContentType: true,
      body: JSON.stringify(body),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(extraHeaders ?? {}),
      },
    });
    if (!res.ok) return null;
    return JSON.parse(new TextDecoder().decode(res.bytes)) as T;
  } catch {
    return null;
  }
}

const MARITIME_ACTIVITY_FALLBACK_KEY = new Request(
  "https://ashareeri.internal/cache/maritime-activity-last-good",
  { method: "GET" },
);

async function handleMaritimeActivity(url: URL, env?: PagesContext["env"]): Promise<Response> {
  const rawDays = Number(url.searchParams.get("days") ?? 14);
  const windowDays = rawDays === 7 ? 7 : rawDays === 30 ? 30 : 14;
  const token = (env?.GFW_API_TOKEN ?? "").trim();

  if (!token) {
    return jsonResponse(
      {
        available: false,
        configured: false,
        provider: "global-fishing-watch-v3",
        windowDays,
        aoi: "Kerala Coast, Lakshadweep Sea & Arabian Sea EEZ",
        bbox: [72.0, 7.2, 77.6, 13.0],
        counts: { total: 0, aisGap: 0, loitering: 0, encounter: 0, fishing: 0, sarDark: 0 },
        events: [],
        setupHint:
          "Set GFW_API_TOKEN (free Global Fishing Watch API v3 token) in Cloudflare Pages secrets to activate live Kerala EEZ & outer-waters vessel telemetry.",
      },
      200,
      300,
    );
  }

  const endMs = Date.now() - 24 * 3_600_000;
  const startMs = endMs - windowDays * 24 * 3_600_000;
  const startDate = new Date(startMs).toISOString().slice(0, 10);
  const endDate = new Date(endMs).toISOString().slice(0, 10);
  const authHeaders = { Authorization: `Bearer ${token}` };

  const eventsUrl = "https://gateway.api.globalfishingwatch.org/v3/events?offset=0&limit=60";
  // Query port_visits and fishing as separate single-dataset calls: GFW v3 /v3/events
  // either times out or returns global multi-year loitering/gap rows outside Kerala EEZ
  // when all 5 datasets are combined in one request.
  const portVisitsBody = {
    datasets: ["public-global-port-visits-events:latest"],
    startDate,
    endDate,
    geometry: KERALA_EEZ_POLYGON,
  };
  const fishingBody = {
    datasets: ["public-global-fishing-events:latest"],
    startDate,
    endDate,
    geometry: KERALA_EEZ_POLYGON,
  };

  const sarUrl =
    `https://gateway.api.globalfishingwatch.org/v3/4wings/report` +
    `?datasets[0]=public-global-sar-presence:latest` +
    `&spatial-resolution=LOW&temporal-resolution=ENTIRE` +
    `&format=JSON` +
    `&filters[0]=${encodeURIComponent("matched='false'")}` +
    `&date-range=${encodeURIComponent(`${startDate},${endDate}`)}`;

  type GfwEventEntry = {
    id?: string;
    type?: string;
    start?: string;
    end?: string;
    position?: { lat?: number; lon?: number };
    vessel?: { id?: string; name?: string; flag?: string; ssvid?: string; type?: string };
    distances?: { startDistanceFromShoreKm?: number; endDistanceFromShoreKm?: number };
    gap?: { durationHours?: number };
    loitering?: { totalTimeHours?: number };
    encounter?: { vessel?: { name?: string; flag?: string } };
  };

  const [portVisitsRes, fishingRes, sarRes] = await Promise.all([
    postJsonPinned<{ entries?: GfwEventEntry[] }>(eventsUrl, PINNED_GFW_HOSTS, portVisitsBody, 16_000, authHeaders),
    postJsonPinned<{ entries?: GfwEventEntry[] }>(eventsUrl, PINNED_GFW_HOSTS, fishingBody, 16_000, authHeaders),
    postJsonPinned<{
      entries?: Array<Record<string, Array<{ lat?: number; lon?: number; detections?: number; vessels?: number; date?: string }>>>;
    }>(sarUrl, PINNED_GFW_HOSTS, { geojson: KERALA_EEZ_POLYGON }, 16_000, authHeaders),
  ]);

  const events: MaritimeActivityEvent[] = [];
  const seenEventIds = new Set<string>();
  const combinedEventEntries: GfwEventEntry[] = [
    ...(Array.isArray(portVisitsRes?.entries) ? portVisitsRes.entries : []),
    ...(Array.isArray(fishingRes?.entries) ? fishingRes.entries : []),
  ];

  for (const item of combinedEventEntries) {
    const lat = typeof item.position?.lat === "number" ? item.position.lat : null;
    const lon = typeof item.position?.lon === "number" ? item.position.lon : null;
    if (lat === null || lon === null || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (lat < 7.0 || lat > 13.2 || lon < 71.8 || lon > 77.8) continue;

    const eventType = normalizeGfwEventType(String(item.type ?? "fishing"));
    const id = String(item.id ?? `gfw-${eventType}-${lat.toFixed(3)}-${lon.toFixed(3)}`);
    if (seenEventIds.has(id)) continue;
    seenEventIds.add(id);

    const rawDur =
      typeof item.gap?.durationHours === "number"
        ? item.gap.durationHours
        : typeof item.loitering?.totalTimeHours === "number"
          ? item.loitering.totalTimeHours
          : item.start && item.end
            ? Math.max(0, (Date.parse(item.end) - Date.parse(item.start)) / 3_600_000)
            : null;
    const distKm =
      typeof item.distances?.startDistanceFromShoreKm === "number"
        ? Math.round(item.distances.startDistanceFromShoreKm * 10) / 10
        : typeof item.distances?.endDistanceFromShoreKm === "number"
          ? Math.round(item.distances.endDistanceFromShoreKm * 10) / 10
          : null;
    const vesselName = scrubNullableField(item.vessel?.name ?? "") || "Unidentified Vessel";

    events.push({
      id,
      eventType,
      lat: Number(lat.toFixed(4)),
      lon: Number(lon.toFixed(4)),
      start: typeof item.start === "string" ? item.start : null,
      end: typeof item.end === "string" ? item.end : null,
      durationHours: rawDur !== null && Number.isFinite(rawDur) ? Number(rawDur.toFixed(1)) : null,
      vesselName,
      flag: item.vessel?.flag ? String(item.vessel.flag).toUpperCase().slice(0, 3) : null,
      vesselType: item.vessel?.type ? scrubNullableField(String(item.vessel.type)) : null,
      ssvid: item.vessel?.ssvid ? String(item.vessel.ssvid).replace(/[^0-9]/g, "").slice(0, 12) || null : null,
      distanceFromShoreKm: distKm,
      detections: null,
      source: "gfw-events-v3",
    });
  }

  if (sarRes && Array.isArray(sarRes.entries)) {
    const sarCells: MaritimeActivityEvent[] = [];
    for (const bucket of sarRes.entries) {
      if (!bucket || typeof bucket !== "object") continue;
      for (const rows of Object.values(bucket)) {
        if (!Array.isArray(rows)) continue;
        for (const r of rows) {
          const lat = typeof r.lat === "number" ? r.lat : null;
          const lon = typeof r.lon === "number" ? r.lon : null;
          const detections = typeof r.detections === "number" ? r.detections : typeof r.vessels === "number" ? r.vessels : 1;
          if (lat === null || lon === null || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
          if (lat < 7.0 || lat > 13.2 || lon < 71.8 || lon > 77.8) continue;
          sarCells.push({
            id: `gfw-sar-${lat.toFixed(3)}-${lon.toFixed(3)}`,
            eventType: "sar_dark",
            lat: Number(lat.toFixed(4)),
            lon: Number(lon.toFixed(4)),
            start: startDate,
            end: endDate,
            durationHours: null,
            vesselName: "SAR Dark Vessel (AIS Off)",
            flag: null,
            vesselType: "Unmatched Radar Target (>15m)",
            ssvid: null,
            distanceFromShoreKm: null,
            detections: Math.max(1, Math.round(detections)),
            source: "gfw-sar-v3",
          });
        }
      }
    }
    sarCells.sort((a, b) => (b.detections ?? 0) - (a.detections ?? 0));
    events.push(...sarCells.slice(0, 40));
  }

  const cache = getEdgeCache();
  if (!portVisitsRes && !fishingRes && !sarRes) {
    if (cache) {
      try {
        const stale = await cache.match(MARITIME_ACTIVITY_FALLBACK_KEY);
        if (stale) {
          const prev = (await stale.json()) as Record<string, unknown>;
          return jsonResponse({ ...prev, staleFallback: true }, 200, 600);
        }
      } catch {
        // Fall through to offline response
      }
    }
    return jsonResponse(
      {
        available: false,
        configured: true,
        provider: "global-fishing-watch-v3",
        windowDays,
        aoi: "Kerala Coast, Lakshadweep Sea & Arabian Sea EEZ",
        bbox: [72.0, 7.2, 77.6, 13.0],
        counts: { total: 0, portVisit: 0, aisGap: 0, loitering: 0, encounter: 0, fishing: 0, sarDark: 0 },
        events: [],
      },
      200,
      300,
      true,
    );
  }

  const counts = {
    total: events.length,
    portVisit: events.filter((e) => e.eventType === "port_visit").length,
    aisGap: events.filter((e) => e.eventType === "ais_gap").length,
    loitering: events.filter((e) => e.eventType === "loitering").length,
    encounter: events.filter((e) => e.eventType === "encounter").length,
    fishing: events.filter((e) => e.eventType === "fishing").length,
    sarDark: events.filter((e) => e.eventType === "sar_dark").length,
  };

  const payload = {
    available: true,
    configured: true,
    provider: "global-fishing-watch-v3",
    windowDays,
    dateRange: { start: startDate, end: endDate },
    aoi: "Kerala Coast, Lakshadweep Sea & Arabian Sea EEZ",
    bbox: [72.0, 7.2, 77.6, 13.0],
    fetchedAt: new Date().toISOString(),
    counts,
    events,
  };

  if (cache && events.length > 0) {
    await cache
      .put(
        MARITIME_ACTIVITY_FALLBACK_KEY,
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=21600, s-maxage=21600",
          },
        }),
      )
      .catch(() => {});
  }

  // Never poison Cloudflare edge cache with an empty 0-event response
  if (events.length === 0) {
    return jsonResponse(payload, 200, 0, true);
  }

  return jsonResponse(payload, 200, 3600);
}

let lastStaleHealthAlertAtMs = 0;
const STALE_HEALTH_ALERT_COOLDOWN_MS = 15 * 60_000;

export function resetHealthAlertCooldownForTests(): void {
  lastStaleHealthAlertAtMs = 0;
}

async function handleHealth(context: PagesContext, url: URL): Promise<Response> {
  const t0 = performance.now();
  const summaryReq = new Request(new URL("/data/state-summary.json", url.origin).toString(), {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  let dataAsOf: string | null = null;
  let retrievedAt: string | null = null;
  let dataAgeHours: number | null = null;
  let counts: Record<string, number | null> | null = null;
  let pipelineStatus: Record<string, unknown> | null = null;
  const numOrNull = (val: unknown): number | null =>
    typeof val === "number" && Number.isFinite(val) ? val : null;

  try {
    const res = context.env?.ASSETS ? await context.env.ASSETS.fetch(summaryReq) : await fetch(summaryReq);
    if (res.ok) {
      const summary = (await res.json()) as {
        as_of_date?: string;
        retrieved_at?: string;
        counts?: Record<string, unknown>;
        pipeline_status?: Record<string, unknown>;
      };
      dataAsOf = typeof summary.as_of_date === "string" ? summary.as_of_date : null;
      retrievedAt = typeof summary.retrieved_at === "string" ? summary.retrieved_at : null;
      if (retrievedAt) {
        const parsedMs = Date.parse(retrievedAt);
        if (!Number.isNaN(parsedMs)) {
          dataAgeHours = Number(Math.max(0, (Date.now() - parsedMs) / 3_600_000).toFixed(2));
        }
      }
      if (summary.counts && typeof summary.counts === "object") {
        counts = {
          wards: numOrNull(summary.counts.wards_indexed ?? summary.counts.wards_2025),
          lsgi: numOrNull(summary.counts.lsgi_polygons ?? summary.counts.lsgi_total),
          pwd_roads: numOrNull(summary.counts.pwd_road_sections),
          kiifb_projects: numOrNull(summary.counts.kiifb_projects),
        };
      }
      if (summary.pipeline_status && typeof summary.pipeline_status === "object" && !Array.isArray(summary.pipeline_status)) {
        pipelineStatus = summary.pipeline_status;
      }
    }
  } catch {
    // Degrade gracefully without throwing
  }

  let syncPipeline: Record<string, unknown> | null = null;
  try {
    const syncReq = new Request(new URL("/data/sync-telemetry.json", url.origin).toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    const syncRes = context.env?.ASSETS ? await context.env.ASSETS.fetch(syncReq) : await fetch(syncReq);
    if (syncRes.ok) {
      const syncDoc = (await syncRes.json()) as {
        synced_at?: string;
        total_duration_ms?: number;
        upstream_requests?: number;
        upstream_failures?: number;
        degraded_feeds?: string[];
      };
      syncPipeline = {
        synced_at: typeof syncDoc.synced_at === "string" ? syncDoc.synced_at : null,
        total_duration_ms: numOrNull(syncDoc.total_duration_ms),
        upstream_requests: numOrNull(syncDoc.upstream_requests),
        upstream_failures: numOrNull(syncDoc.upstream_failures),
        degraded_feeds: Array.isArray(syncDoc.degraded_feeds)
          ? syncDoc.degraded_feeds.filter((x): x is string => typeof x === "string").slice(0, 25)
          : [],
      };
    }
  } catch {
    // Optional sync-telemetry.json may not exist prior to first sync
  }

  if (!syncPipeline && pipelineStatus) {
    const rawFeeds = Array.isArray(pipelineStatus.feeds)
      ? (pipelineStatus.feeds as Array<Record<string, unknown>>)
      : [];
    syncPipeline = {
      synced_at: typeof pipelineStatus.last_sync_utc === "string" ? pipelineStatus.last_sync_utc : null,
      total_duration_ms: numOrNull(pipelineStatus.total_duration_ms),
      upstream_requests: numOrNull(pipelineStatus.upstream_requests),
      upstream_failures: numOrNull(pipelineStatus.upstream_failures),
      degraded_feeds: rawFeeds
        .filter((f) => f && f.mode === "snapshot_fallback" && typeof f.id === "string")
        .map((f) => String(f.id)),
    };
  }

  const telemetryEnabled = Boolean((context.env?.POSTHOG_PROJECT_KEY ?? "").trim());
  const maxHealthyAgeHours = numOrNull(pipelineStatus?.max_healthy_age_hours) ?? 9;
  const stale = dataAgeHours === null || dataAgeHours > maxHealthyAgeHours;
  const nowMs = Date.now();

  if (stale && nowMs - lastStaleHealthAlertAtMs >= STALE_HEALTH_ALERT_COOLDOWN_MS) {
    lastStaleHealthAlertAtMs = nowMs;
    const durMs = Math.max(0, Math.round(performance.now() - t0));
    await enqueuePostHogBatch(context, [
      buildEdgeApiIssueEvent({
        publicOrigin: url.origin,
        routeBucket: "/api/health",
        httpStatus: 200,
        durationMs: durMs,
        cacheStatus: "BYPASS",
        failureKindOverride: "pipeline_stale",
        countryCode: context.request.cf?.country,
        regionCode: context.request.cf?.regionCode,
        regionName: context.request.cf?.region,
        edgeColo: context.request.cf?.colo,
      }),
    ]);
  }

  return Response.json(
    {
      status: stale ? "degraded" : "ok",
      service: "ashareeri-edge",
      colo: context.request.cf?.colo ?? "edge",
      checked_at: new Date().toISOString(),
      telemetry_enabled: telemetryEnabled,
      data_as_of: dataAsOf,
      data_retrieved_at: retrievedAt,
      data_age_hours: dataAgeHours,
      stale,
      counts,
      pipeline_status: pipelineStatus,
      ...(syncPipeline ? { sync_pipeline: syncPipeline } : {}),
      privacy: "zero-cookies,ip-stripped-same-origin-telemetry,zero-pii-logs",
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

function enqueuePostHogBatch(context: PagesContext, events: SanitizedPostHogEvent[]): Promise<void> {
  const phKey = (context.env?.POSTHOG_PROJECT_KEY ?? "").trim();
  if (!phKey || events.length === 0) return Promise.resolve();
  const forwardPromise = fetchPinnedUpstream("https://eu.i.posthog.com/batch/", {
    method: "POST",
    allowedHosts: PINNED_POSTHOG_INGEST_HOSTS,
    timeoutMs: 4000,
    forbidHtmlContentType: false,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "Ashareeri-EdgeProxy/1.0",
    },
    body: JSON.stringify({
      api_key: phKey,
      historical_migration: false,
      batch: events,
    }),
  })
    .then(() => undefined)
    .catch(() => undefined);

  if (context.waitUntil) {
    context.waitUntil(forwardPromise);
    return Promise.resolve();
  }
  return forwardPromise;
}

function isAllowedSameOriginPost(request: Request, url: URL, opts?: { allowMissingOrigin?: boolean }): boolean {
  const secFetchSite = request.headers.get("Sec-Fetch-Site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }
  const origin = request.headers.get("Origin");
  if (!origin) {
    return Boolean(opts?.allowMissingOrigin) || secFetchSite === "same-origin";
  }
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.origin === url.origin;
  } catch {
    return false;
  }
}

function methodNotAllowedResponse(): Response {
  return new Response("Method Not Allowed", {
    status: 405,
    headers: { "Cache-Control": "no-store" },
  });
}

function withServerTiming(res: Response, t0: number): { response: Response; durationMs: number } {
  const durationMs = Math.max(0, Math.round(performance.now() - t0));
  const headers = new Headers(res.headers);
  headers.set("Server-Timing", `edge;dur=${durationMs}`);
  return {
    response: new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers,
    }),
    durationMs,
  };
}

async function handleTelemetryIngest(context: PagesContext, url: URL): Promise<Response> {
  if (!isAllowedSameOriginPost(context.request, url)) {
    return jsonResponse({ accepted: false, reason: "cross_origin_rejected" }, 403, 0);
  }
  const contentLength = Number(context.request.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 32_768) {
    return jsonResponse({ accepted: false, reason: "payload_too_large" }, 413, 0);
  }

  let rawBody = "";
  try {
    rawBody = await context.request.text();
  } catch {
    return jsonResponse({ accepted: false, reason: "unreadable_body" }, 400, 0);
  }

  const cf = context.request.cf;
  const sanitized = sanitizeClientTelemetryBatch(rawBody, {
    publicOrigin: url.origin,
    countryCode: cf?.country,
    regionCode: cf?.regionCode,
    regionName: cf?.region,
    edgeColo: cf?.colo,
  });
  if (!sanitized.ok) {
    return jsonResponse({ accepted: false, reason: sanitized.reason }, 400, 0);
  }

  const phEnabled = Boolean((context.env?.POSTHOG_PROJECT_KEY ?? "").trim());
  if (phEnabled) {
    await enqueuePostHogBatch(context, sanitized.events);
  }
  return jsonResponse(
    {
      accepted: true,
      queued: phEnabled ? sanitized.summary.total : 0,
      telemetry_enabled: phEnabled,
    },
    202,
    0,
  );
}

async function handleCspReport(context: PagesContext, url: URL): Promise<Response> {
  if (!isAllowedSameOriginPost(context.request, url, { allowMissingOrigin: true })) {
    return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const contentLength = Number(context.request.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 16_384) {
    return new Response(null, { status: 413, headers: { "Cache-Control": "no-store" } });
  }
  let rawBody = "";
  try {
    rawBody = await context.request.text();
  } catch {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const cf = context.request.cf;
  const sanitized = sanitizeCspViolationReport(rawBody, {
    publicOrigin: url.origin,
    countryCode: cf?.country,
    regionCode: cf?.regionCode,
    regionName: cf?.region,
    edgeColo: cf?.colo,
  });
  if (sanitized.ok) {
    await enqueuePostHogBatch(context, [sanitized.event]);
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

async function dispatchApiRoute(context: PagesContext, url: URL): Promise<Response> {
  const { pathname } = url;

  if (pathname === "/api/health") return handleHealth(context, url);

  const cache = getEdgeCache();
  const cacheKey = buildCanonicalCacheKey(url);
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return withCacheHeader(hit, "HIT");
    } catch {
      // Fall through to upstream fetch on transient cache read error
    }
  }

  let response: Response;
  if (pathname === "/api/geocode") response = await handleGeocode(url);
  else if (pathname === "/api/reverse") response = await handleReverse(url);
  else if (pathname === "/api/telemetry") response = await handleTelemetry(url);
  else if (pathname === "/api/radar") response = await handleRadar();
  else if (pathname === "/api/kerala-weather") response = await handleKeralaWeather();
  else if (pathname === "/api/imd-radar") response = await handleImdRadar(url);
  else if (pathname === "/api/skycam") response = await handleSkycam(url);
  else if (pathname === "/api/poi-photo") response = await handlePoiPhotoRequest(url.searchParams);
  else if (pathname === "/api/flights") response = await handleFlights(context.env);
  else if (pathname === "/api/flight-route") response = await handleFlightRoute(url);
  else if (pathname === "/api/airport-flights") response = await handleAirportFlights(url, context.env);
  else if (pathname === "/api/marine") response = await handleMarine(url);
  else if (pathname === "/api/maritime-activity") response = await handleMaritimeActivity(url, context.env);
  else if (pathname === "/api/kerala-power-live") response = await handleKeralaPowerLive();
  else if (pathname.startsWith("/api/pwd/")) {
    const pwdRes = await handleKeralaPwdRequest(pathname);
    response =
      pwdRes ??
      new Response("Not Found", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
  } else {
    response = new Response("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (cache && isCacheablePublicResponse(response)) {
    const putPromise = cache.put(cacheKey, response.clone()).catch(() => {});
    if (context.waitUntil) context.waitUntil(putPromise);
    else await putPromise;
  }

  return withCacheHeader(response, "MISS");
}

/**
 * Production Cloudflare Pages Function handling all pinned, zero-API-key `/api/*` endpoints
 * with strict DPDP Act 2023 PII scrubbing, SSRF/redirect blocking, HTML-masquerade rejection,
 * 2xx-only edge caching, `Server-Timing` diagnostics, and zero-PII structured edge logs.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  const t0 = performance.now();
  const url = new URL(context.request.url);
  const method = context.request.method.toUpperCase();

  if (url.pathname === "/api/telemetry-ingest") {
    if (method !== "POST") return methodNotAllowedResponse();
    const ingestRes = await handleTelemetryIngest(context, url);
    return withServerTiming(ingestRes, t0).response;
  }

  if (url.pathname === "/api/csp-report") {
    if (method !== "POST") return methodNotAllowedResponse();
    const cspRes = await handleCspReport(context, url);
    return withServerTiming(cspRes, t0).response;
  }

  if (method !== "GET") return methodNotAllowedResponse();
  const routeBucket = classifyApiRouteBucket(url.pathname);
  const rawRes = await dispatchApiRoute(context, url);
  const { response: timedRes, durationMs } = withServerTiming(rawRes, t0);

  const cf = context.request.cf;
  const colo = cf?.colo ?? "edge";
  const cacheHeader = timedRes.headers.get("X-Ashareeri-Cache") ?? "BYPASS";
  const upstreamDegraded = timedRes.headers.get("X-Ashareeri-Upstream") === "degraded";

  if (timedRes.status >= 500 || durationMs >= 1500 || (upstreamDegraded && cacheHeader !== "HIT")) {
    await enqueuePostHogBatch(context, [
      buildEdgeApiIssueEvent({
        publicOrigin: url.origin,
        routeBucket,
        httpStatus: timedRes.status,
        durationMs,
        cacheStatus: cacheHeader,
        failureKindOverride:
          timedRes.status >= 500
            ? "upstream_5xx"
            : upstreamDegraded
              ? "upstream_degraded"
              : "slow_edge_response",
        countryCode: cf?.country,
        regionCode: cf?.regionCode,
        regionName: cf?.region,
        edgeColo: cf?.colo,
      }),
    ]);
  }

  const logLine = JSON.stringify({
    event: "ashareeri_api",
    route: routeBucket,
    status: timedRes.status,
    duration_ms: durationMs,
    colo,
  });
  if (timedRes.status >= 500) {
    console.error(logLine);
  } else {
    console.log(logLine);
  }

  return timedRes;
}
