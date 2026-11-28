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
const PINNED_IMD_RADAR_HOSTS = new Set(["mausam.imd.gov.in"]);
const PINNED_METAR_HOSTS = new Set(["aviationweather.gov"]);
const PINNED_FLIGHT_HOSTS = new Set(["api.adsb.lol", "opensky-network.org"]);
const PINNED_FLIGHT_ROUTE_HOSTS = new Set(["api.adsbdb.com"]);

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
    ? (hourly.precipitation_probability as number[])
    : [];
  const rains = Array.isArray(hourly.rain) ? (hourly.rain as number[]) : [];
  const soilTemps = Array.isArray(hourly.soil_temperature_0cm) ? (hourly.soil_temperature_0cm as number[]) : [];
  const soilMoist = Array.isArray(hourly.soil_moisture_0_to_1cm) ? (hourly.soil_moisture_0_to_1cm as number[]) : [];
  const istHour = Math.min(23, Math.max(0, new Date(Date.now() + 5.5 * 3600_000).getUTCHours()));
  const hourIdx = Math.min(istHour, Math.max(0, soilMoist.length - 1));
  const nextProbs = probs.slice(istHour, Math.min(probs.length, istHour + 12));
  const nextRains = rains.slice(istHour, Math.min(rains.length, istHour + 12));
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

async function handleKeralaWeather(): Promise<Response> {
  const pts = [
    { id: "01", name: "Thiruvananthapuram", lat: 8.5241, lon: 76.9366, metar: "VOTV" },
    { id: "02", name: "Kollam", lat: 8.8932, lon: 76.6141, metar: "VOTV" },
    { id: "03", name: "Pathanamthitta", lat: 9.2648, lon: 76.7870, metar: "VOTV" },
    { id: "04", name: "Alappuzha", lat: 9.4981, lon: 76.3388, metar: "VOCI" },
    { id: "05", name: "Kottayam", lat: 9.5916, lon: 76.5222, metar: "VOCI" },
    { id: "06", name: "Idukki", lat: 9.8494, lon: 76.9710, metar: "VOCI" },
    { id: "07", name: "Ernakulam", lat: 9.9816, lon: 76.2999, metar: "VOCI" },
    { id: "08", name: "Thrissur", lat: 10.5276, lon: 76.2144, metar: "VOCI" },
    { id: "09", name: "Palakkad", lat: 10.7867, lon: 76.6548, metar: "VOCI" },
    { id: "10", name: "Malappuram", lat: 11.0510, lon: 76.0711, metar: "VOCL" },
    { id: "11", name: "Kozhikode", lat: 11.2588, lon: 75.7804, metar: "VOCL" },
    { id: "12", name: "Wayanad", lat: 11.6854, lon: 76.1320, metar: "VOCL" },
    { id: "13", name: "Kannur", lat: 11.8745, lon: 75.3704, metar: "VOKN" },
    { id: "14", name: "Kasaragod", lat: 12.4996, lon: 74.9869, metar: "VOKN" },
  ];
  const lats = pts.map((p) => p.lat).join(",");
  const lons = pts.map((p) => p.lon).join(",");
  type OpenMeteoDistrictRow = {
    current?: Record<string, unknown>;
    hourly?: Record<string, number[]>;
    daily?: Record<string, number[]>;
  };

  const metarCloudPct = (raw: string): number | null => {
    if (!raw) return null;
    if (/\bOVC\d{3}/.test(raw)) return 95;
    if (/\bBKN\d{3}/.test(raw)) return 75;
    if (/\bSCT\d{3}/.test(raw)) return 45;
    if (/\bFEW\d{3}/.test(raw)) return 20;
    if (/\b(?:CAVOK|SKC|CLR|NSC)\b/.test(raw)) return 5;
    return null;
  };

  const [rawBest, rawGfs, rawIcon, metarRows] = await Promise.all([
    fetchJsonPinned<OpenMeteoDistrictRow[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,cloud_cover,precipitation,rain,showers,wind_speed_10m,wind_direction_10m,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&timezone=Asia%2FKolkata`,
      PINNED_OPEN_METEO_HOSTS,
      7000,
    ),
    fetchJsonPinned<OpenMeteoDistrictRow[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=cloud_cover,precipitation,rain,showers,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&models=gfs_seamless&timezone=Asia%2FKolkata`,
      PINNED_OPEN_METEO_HOSTS,
      7000,
    ),
    fetchJsonPinned<OpenMeteoDistrictRow[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=cloud_cover,precipitation,rain,showers,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&models=icon_seamless&timezone=Asia%2FKolkata`,
      PINNED_OPEN_METEO_HOSTS,
      7000,
    ),
    fetchJsonPinned<Array<{ icaoId?: string; rawOb?: string }>>(
      "https://aviationweather.gov/api/data/metar?ids=VOTV,VOCI,VOCL,VOKN&format=json",
      PINNED_METAR_HOSTS,
      5000,
    ),
  ]);

  if (!Array.isArray(rawBest) || rawBest.length === 0) {
    return jsonResponse({ available: false, districts: [] }, 200, 0);
  }

  const metarByIcao = new Map<string, string>();
  for (const m of Array.isArray(metarRows) ? metarRows : []) {
    if (m.icaoId && m.rawOb) metarByIcao.set(m.icaoId.toUpperCase(), m.rawOb);
  }
  const istHour = Math.min(23, Math.max(0, new Date(Date.now() + 5.5 * 3600_000).getUTCHours()));

  const curPrecip = (c: Record<string, unknown>): number =>
    Math.max(
      typeof c.precipitation === "number" ? c.precipitation : 0,
      typeof c.rain === "number" ? c.rain : 0,
      typeof c.showers === "number" ? c.showers : 0,
    );

  const districts = pts.map((p, idx) => {
    const bRow = rawBest[idx];
    const gRow = Array.isArray(rawGfs) ? rawGfs[idx] : undefined;
    const iRow = Array.isArray(rawIcon) ? rawIcon[idx] : undefined;
    const bCur = bRow?.current ?? {};
    const gCur = gRow?.current ?? {};
    const iCur = iRow?.current ?? {};
    const bHr = bRow?.hourly ?? {};
    const gHr = gRow?.hourly ?? {};
    const iHr = iRow?.hourly ?? {};
    const bDay = bRow?.daily ?? {};
    const gDay = gRow?.daily ?? {};
    const iDay = iRow?.daily ?? {};

    const hrPrecip = Math.max(
      bHr.precipitation?.[istHour] ?? 0,
      gHr.precipitation?.[istHour] ?? 0,
      iHr.precipitation?.[istHour] ?? 0,
    );
    const rainMm = Number(Math.max(curPrecip(bCur), curPrecip(gCur), curPrecip(iCur), hrPrecip).toFixed(1));

    const sumWindow = (arr?: number[]) =>
      (arr ?? []).slice(istHour, Math.min(24, istHour + 6)).reduce((a, b) => a + (b || 0), 0);
    const next6hRainMm = Number(
      Math.max(sumWindow(bHr.precipitation), sumWindow(gHr.precipitation), sumWindow(iHr.precipitation)).toFixed(1),
    );
    const todayRainMm = Number(
      Math.max(
        bDay.precipitation_sum?.[0] ?? 0,
        gDay.precipitation_sum?.[0] ?? 0,
        iDay.precipitation_sum?.[0] ?? 0,
      ).toFixed(1),
    );

    const maxWindow = (arr?: number[]) => {
      const sl = (arr ?? []).slice(istHour, Math.min(24, istHour + 6)).filter((v) => typeof v === "number");
      return sl.length > 0 ? Math.max(...sl) : 0;
    };
    const rainProbPct = Math.round(
      Math.max(
        maxWindow(bHr.precipitation_probability),
        maxWindow(gHr.precipitation_probability),
        maxWindow(iHr.precipitation_probability),
      ),
    );
    const todayRainProbPct = Math.round(
      Math.max(
        bDay.precipitation_probability_max?.[0] ?? 0,
        gDay.precipitation_probability_max?.[0] ?? 0,
        iDay.precipitation_probability_max?.[0] ?? 0,
        rainProbPct,
      ),
    );

    let peakHr = -1;
    let peakVal = 0;
    for (let h = istHour; h < 24; h++) {
      const v = Math.max(bHr.precipitation?.[h] ?? 0, gHr.precipitation?.[h] ?? 0);
      if (v > peakVal) {
        peakVal = v;
        peakHr = h;
      }
    }
    const peakRainHourIst = peakVal >= 0.2 && peakHr >= 0 ? `${String(peakHr).padStart(2, "0")}:00 IST` : null;

    const rawMetar = metarByIcao.get(p.metar) ?? "";
    const mCloud = metarCloudPct(rawMetar);
    const ecmwfCloud = typeof bCur.cloud_cover === "number" ? bCur.cloud_cover : null;
    let cloudPct: number | null = ecmwfCloud;
    if (ecmwfCloud !== null && mCloud !== null) {
      cloudPct = Math.round(ecmwfCloud * 0.6 + mCloud * 0.4);
    } else if (mCloud !== null) {
      cloudPct = mCloud;
    } else {
      const samples = [bCur.cloud_cover, gCur.cloud_cover, iCur.cloud_cover]
        .filter((v): v is number => typeof v === "number")
        .sort((a, b) => a - b);
      cloudPct = samples.length > 0 ? Math.round(samples[Math.floor(samples.length / 2)]!) : null;
    }

    const wmoCode = Math.max(
      typeof bCur.weather_code === "number" ? bCur.weather_code : 0,
      typeof gCur.weather_code === "number" ? gCur.weather_code : 0,
      typeof iCur.weather_code === "number" ? iCur.weather_code : 0,
    );
    const metarRain = /\b(?:\+|-|VC)?(?:RA|DZ|SHRA|TSRA|TS)\b/.test(rawMetar);
    const isRaining = rainMm > 0 || wmoCode >= 51 || metarRain;

    return {
      id: p.id,
      name: p.name,
      lat: p.lat,
      lon: p.lon,
      tempC: typeof bCur.temperature_2m === "number" ? Math.round(bCur.temperature_2m) : null,
      cloudPct,
      rainMm,
      next6hRainMm,
      todayRainMm,
      rainProbPct,
      todayRainProbPct,
      peakRainHourIst,
      metarStation: p.metar,
      metarRaw: rawMetar,
      isRaining,
      windKmh: typeof bCur.wind_speed_10m === "number" ? Math.round(bCur.wind_speed_10m) : null,
      windDirDeg: typeof bCur.wind_direction_10m === "number" ? Math.round(bCur.wind_direction_10m) : 250,
    };
  });

  return jsonResponse({ available: true, fetchedAt: new Date().toISOString(), districts }, 200, 300);
}

async function handleImdRadar(url: URL): Promise<Response> {
  const station = url.searchParams.get("station") === "koc" ? "koc" : "tvm";
  const product = url.searchParams.get("product") === "caz" ? "caz" : "sri";
  const upstream = `https://mausam.imd.gov.in/Radar/${product}_${station}.gif`;
  try {
    const res = await fetchPinnedUpstream(upstream, {
      allowedHosts: PINNED_IMD_RADAR_HOSTS,
      timeoutMs: 8000,
      forbidHtmlContentType: true,
    });
    if (!res.ok || res.bytes.byteLength === 0) {
      return new Response(null, { status: 502, headers: buildEdgeCacheHeaders(502, 0) });
    }
    const copy = new Uint8Array(res.bytes.byteLength);
    copy.set(res.bytes);
    return new Response(copy.buffer, {
      status: 200,
      headers: {
        "Content-Type": "image/gif",
        "X-Content-Type-Options": "nosniff",
        ...buildEdgeCacheHeaders(200, 300),
      },
    });
  } catch {
    return new Response(null, { status: 502, headers: buildEdgeCacheHeaders(502, 0) });
  }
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

  const fr = raw?.response?.flightroute;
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
  if (pathname === "/api/kerala-weather") return handleKeralaWeather();
  if (pathname === "/api/imd-radar") return handleImdRadar(url);
  if (pathname === "/api/flights") return handleFlights();
  if (pathname === "/api/flight-route") return handleFlightRoute(url);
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
