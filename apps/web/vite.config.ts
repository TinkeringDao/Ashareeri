import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const PII_PHONE_RE = /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/g;
const PII_EMAIL_RE = /[A-Za-z0-9._%+-]+@(?:gmail|yahoo|hotmail|outlook|rediffmail)\.[A-Za-z]{2,}/gi;

function scrubPersonalContact(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value)
    .replace(PII_PHONE_RE, "[REDACTED]")
    .replace(PII_EMAIL_RE, "[REDACTED]")
    .trim();
  return text.length > 0 ? text : null;
}

/**
 * Hardened passive public proxy for Kerala PWD iROADS vector tiles and per-road
 * Defect Liability Period (DLP) accountability details.
 *
 * Security invariants:
 * - Strictly pinned upstream origins (ZERO arbitrary ?url= SSRF parameters).
 * - Strict numeric regex validation on z/x/y tile coords and section IDs.
 * - Mandatory DPDP Act 2023 allowlist scrubbing of personal phone/email fields.
 */
function keralaPwdProxyPlugin(): Plugin {
  const geocodeCache = new Map<string, { expires: number; body: string }>();

  return {
    name: "ashareeri-kerala-pwd-proxy",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? "";

        // 0. Pinned Kerala-bounded Dual Street & Address Geocoder (Photon by Komoot + OSM Nominatim)
        // Gives instant autocomplete for every street, lane, building, junction, pincode, and locality in Kerala.
        if (url.startsWith("/api/geocode")) {
          const parsed = new URL(url, "http://127.0.0.1");
          const rawQ = (parsed.searchParams.get("q") ?? "").trim();
          if (rawQ.length < 2 || rawQ.length > 80) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end("[]");
            return;
          }
          const cacheKey = rawQ.toLowerCase();
          const hit = geocodeCache.get(cacheKey);
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=3600");
            res.end(hit.body);
            return;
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

          const fetchPhoton = async (): Promise<CleanGeo[]> => {
            try {
              const resp = await fetch(`https://photon.komoot.io/api/?${photonQs.toString()}`, {
                headers: {
                  "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0; Kerala open civic map)",
                  Accept: "application/json",
                },
                signal: AbortSignal.timeout(4500),
              });
              if (!resp.ok) return [];
              const data = (await resp.json()) as {
                features?: Array<{
                  geometry?: { coordinates?: [number, number] };
                  properties?: Record<string, unknown>;
                }>;
              };
              const out: CleanGeo[] = [];
              for (const f of data.features ?? []) {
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
                const houseNumber = scrubPersonalContact(p.housenumber) ?? "";
                const street = scrubPersonalContact(p.street) ?? "";
                const name =
                  scrubPersonalContact(p.name) ??
                  ([houseNumber, street].filter(Boolean).join(" ") || rawQ);
                const localBody = scrubPersonalContact(p.locality ?? p.city ?? p.district) ?? "";
                const district = scrubPersonalContact(p.county ?? p.city ?? p.district) ?? "";
                const postcode = scrubPersonalContact(p.postcode) ?? "";
                const parts = [name, street && street !== name ? street : "", localBody, district, postcode, "Kerala"]
                  .filter(Boolean);
                const dedupParts = Array.from(new Set(parts));
                out.push({
                  id: `ph-${String(p.osm_id ?? `${lat.toFixed(5)}-${lon.toFixed(5)}`)}`,
                  name,
                  displayName: dedupParts.join(", "),
                  category: scrubPersonalContact(p.osm_value ?? p.type ?? "place") ?? "place",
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
              return out;
            } catch {
              return [];
            }
          };

          const fetchNominatim = async (): Promise<CleanGeo[]> => {
            try {
              const resp = await fetch(`https://nominatim.openstreetmap.org/search?${nomQs.toString()}`, {
                headers: {
                  "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0; Kerala open civic map)",
                  "Accept-Language": "en,ml",
                  Accept: "application/json",
                },
                signal: AbortSignal.timeout(6000),
              });
              if (!resp.ok) return [];
              const raw = (await resp.json()) as Array<Record<string, unknown>>;
              const out: CleanGeo[] = [];
              for (const item of raw) {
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
                const houseNumber = scrubPersonalContact(addr.house_number) ?? "";
                const street = scrubPersonalContact(addr.road ?? addr.pedestrian ?? addr.residential) ?? "";
                const district = scrubPersonalContact(addr.state_district ?? addr.county ?? addr.city ?? "") ?? "";
                const localBody =
                  scrubPersonalContact(addr.suburb ?? addr.neighbourhood ?? addr.village ?? addr.town ?? addr.city ?? "") ?? "";
                const postcode = scrubPersonalContact(addr.postcode) ?? "";
                const name =
                  scrubPersonalContact(item.name) ??
                  ([houseNumber, street].filter(Boolean).join(" ") ||
                    scrubPersonalContact(String(item.display_name ?? "").split(",")[0]) ||
                    rawQ);
                out.push({
                  id: `osm-${String(item.place_id ?? `${lat.toFixed(5)}-${lon.toFixed(5)}`)}`,
                  name,
                  displayName: scrubPersonalContact(item.display_name) ?? rawQ,
                  category: scrubPersonalContact(item.addresstype ?? item.type ?? "place") ?? "place",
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
              return out;
            } catch {
              return [];
            }
          };

          const [photonHits, nomHits] = await Promise.all([fetchPhoton(), fetchNominatim()]);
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
          const body = JSON.stringify(merged);
          if (geocodeCache.size > 400) geocodeCache.clear();
          geocodeCache.set(cacheKey, { expires: Date.now() + 3600_000, body });
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "public, max-age=3600");
          res.end(body);
          return;
        }

        // 0b. Pinned Kerala-bounded Reverse Geocoder (street/address lookup on map click)
        if (url.startsWith("/api/reverse")) {
          const parsed = new URL(url, "http://127.0.0.1");
          const lat = Number(parsed.searchParams.get("lat"));
          const lon = Number(parsed.searchParams.get("lon"));
          if (
            Number.isNaN(lat) ||
            Number.isNaN(lon) ||
            lat < 7.2 ||
            lat > 13.4 ||
            lon < 73.2 ||
            lon > 78.2
          ) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false }));
            return;
          }
          const rKey = `rev:${lat.toFixed(4)},${lon.toFixed(4)}`;
          const hit = geocodeCache.get(rKey);
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(hit.body);
            return;
          }
          try {
            const rQs = new URLSearchParams({
              format: "jsonv2",
              lat: lat.toFixed(6),
              lon: lon.toFixed(6),
              zoom: "18",
              addressdetails: "1",
            });
            const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?${rQs.toString()}`, {
              headers: {
                "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0; Kerala open civic map)",
                "Accept-Language": "en,ml",
                Accept: "application/json",
              },
              signal: AbortSignal.timeout(5000),
            });
            if (!resp.ok) {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ available: false }));
              return;
            }
            const item = (await resp.json()) as Record<string, unknown>;
            const addr = (item.address ?? {}) as Record<string, unknown>;
            const payload = JSON.stringify({
              available: true,
              displayName: scrubPersonalContact(item.display_name) ?? "",
              street: scrubPersonalContact(addr.road ?? addr.pedestrian ?? addr.residential) ?? "",
              houseNumber: scrubPersonalContact(addr.house_number) ?? "",
              locality: scrubPersonalContact(addr.suburb ?? addr.neighbourhood ?? addr.village ?? addr.town ?? "") ?? "",
              postcode: scrubPersonalContact(addr.postcode) ?? "",
              district: scrubPersonalContact(addr.state_district ?? addr.county ?? "") ?? "",
            });
            if (geocodeCache.size > 400) geocodeCache.clear();
            geocodeCache.set(rKey, { expires: Date.now() + 3600_000, body: payload });
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(payload);
            return;
          } catch {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false }));
            return;
          }
        }

        // 0c. Pinned Kerala-bounded Live Weather, Rain Forecast, Air Quality (AQI/PM2.5/PM10) & Soil Telemetry (Open-Meteo, zero API key)
        if (url.startsWith("/api/telemetry")) {
          const parsed = new URL(url, "http://127.0.0.1");
          const lat = Number(parsed.searchParams.get("lat"));
          const lon = Number(parsed.searchParams.get("lon"));
          if (
            Number.isNaN(lat) ||
            Number.isNaN(lon) ||
            lat < 7.2 ||
            lat > 13.4 ||
            lon < 73.2 ||
            lon > 78.2
          ) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false }));
            return;
          }
          const tKey = `tel:${lat.toFixed(2)},${lon.toFixed(2)}`;
          const hit = geocodeCache.get(tKey);
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=900");
            res.end(hit.body);
            return;
          }
          const wxUrl =
            `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m` +
            `&hourly=precipitation_probability,rain,soil_temperature_0cm,soil_moisture_0_to_1cm` +
            `&forecast_days=1&timezone=Asia%2FKolkata`;
          const aqUrl =
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
            `&current=european_aqi,us_aqi,pm10,pm2_5,nitrogen_dioxide,ozone,uv_index&timezone=Asia%2FKolkata`;
          try {
            const [wxResp, aqResp] = await Promise.all([
              fetch(wxUrl, {
                headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)" },
                redirect: "error",
                signal: AbortSignal.timeout(6000),
              }),
              fetch(aqUrl, {
                headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)" },
                redirect: "error",
                signal: AbortSignal.timeout(6000),
              }),
            ]);
            const wx = wxResp.ok ? ((await wxResp.json()) as Record<string, unknown>) : null;
            const aq = aqResp.ok ? ((await aqResp.json()) as Record<string, unknown>) : null;
            const cur = (wx?.current ?? {}) as Record<string, unknown>;
            const hourly = (wx?.hourly ?? {}) as Record<string, unknown>;
            const aqCur = (aq?.current ?? {}) as Record<string, unknown>;
            const probs = Array.isArray(hourly.precipitation_probability)
              ? (hourly.precipitation_probability as number[])
              : [];
            const rains = Array.isArray(hourly.rain) ? (hourly.rain as number[]) : [];
            const soilTemps = Array.isArray(hourly.soil_temperature_0cm)
              ? (hourly.soil_temperature_0cm as number[])
              : [];
            const soilMoist = Array.isArray(hourly.soil_moisture_0_to_1cm)
              ? (hourly.soil_moisture_0_to_1cm as number[])
              : [];
            const istHour = Math.min(23, Math.max(0, new Date(Date.now() + 5.5 * 3600_000).getUTCHours()));
            const hourIdx = Math.min(istHour, Math.max(0, soilMoist.length - 1));
            const nextProbs = probs.slice(istHour, Math.min(probs.length, istHour + 12));
            const nextRains = rains.slice(istHour, Math.min(rains.length, istHour + 12));
            const maxRainProb6h = nextProbs.length > 0 ? Math.max(...nextProbs) : null;
            const totalRain6h = nextRains.length > 0 ? Number(nextRains.reduce((a, b) => a + (b || 0), 0).toFixed(1)) : null;

            const payload = JSON.stringify({
              available: Boolean(wx || aq),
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
            });
            if (geocodeCache.size > 400) geocodeCache.clear();
            geocodeCache.set(tKey, { expires: Date.now() + 900_000, body: payload });
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=900");
            res.end(payload);
            return;
          } catch {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false }));
            return;
          }
        }

        // 0d. Pinned RainViewer Public Radar Metadata (live animated precipitation frames over Kerala)
        if (url === "/api/radar") {
          const hit = geocodeCache.get("rainviewer-meta");
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=300");
            res.end(hit.body);
            return;
          }
          try {
            const resp = await fetch("https://api.rainviewer.com/public/weather-maps.json", {
              headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)" },
              redirect: "error",
              signal: AbortSignal.timeout(6000),
            });
            if (!resp.ok) {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ host: "", frames: [] }));
              return;
            }
            const raw = (await resp.json()) as {
              host?: string;
              radar?: { past?: Array<{ time: number; path: string }>; nowcast?: Array<{ time: number; path: string }> };
            };
            const past = (raw.radar?.past ?? []).slice(-4);
            const nowcast = (raw.radar?.nowcast ?? []).slice(0, 3);
            const body = JSON.stringify({
              host: raw.host ?? "https://tilecache.rainviewer.com",
              frames: [...past, ...nowcast].map((f) => ({ time: f.time, path: f.path })),
              fetchedAt: new Date().toISOString(),
            });
            geocodeCache.set("rainviewer-meta", { expires: Date.now() + 300_000, body });
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=300");
            res.end(body);
            return;
          } catch {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ host: "", frames: [] }));
            return;
          }
        }

        // 0d-2. Live 14-District Kerala Weather, Multi-Model Rain Forecast & Ground METAR Consensus (zero API key)
        if (url === "/api/kerala-weather") {
          const hit = geocodeCache.get("kerala-weather-14-v2");
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=300");
            res.end(hit.body);
            return;
          }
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
          const headers = { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)" };
          const metarCloudPct = (raw: string): number | null => {
            if (!raw) return null;
            if (/\bOVC\d{3}/.test(raw)) return 95;
            if (/\bBKN\d{3}/.test(raw)) return 75;
            if (/\bSCT\d{3}/.test(raw)) return 45;
            if (/\bFEW\d{3}/.test(raw)) return 20;
            if (/\b(?:CAVOK|SKC|CLR|NSC)\b/.test(raw)) return 5;
            return null;
          };
          try {
            const [bestResp, gfsResp, iconResp, metarResp] = await Promise.all([
              fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,cloud_cover,precipitation,rain,showers,wind_speed_10m,wind_direction_10m,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&timezone=Asia%2FKolkata`,
                { headers, redirect: "error", signal: AbortSignal.timeout(7000) },
              ),
              fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=cloud_cover,precipitation,rain,showers,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&models=gfs_seamless&timezone=Asia%2FKolkata`,
                { headers, redirect: "error", signal: AbortSignal.timeout(7000) },
              ).catch(() => null),
              fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=cloud_cover,precipitation,rain,showers,weather_code&hourly=precipitation,precipitation_probability&daily=precipitation_sum,precipitation_probability_max&forecast_days=1&models=icon_seamless&timezone=Asia%2FKolkata`,
                { headers, redirect: "error", signal: AbortSignal.timeout(7000) },
              ).catch(() => null),
              fetch("https://aviationweather.gov/api/data/metar?ids=VOTV,VOCI,VOCL,VOKN&format=json", {
                headers,
                redirect: "error",
                signal: AbortSignal.timeout(5000),
              }).catch(() => null),
            ]);
            if (!bestResp.ok) {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ available: false, districts: [] }));
              return;
            }
            type OmRow = { current?: Record<string, unknown>; hourly?: Record<string, number[]>; daily?: Record<string, number[]> };
            const rawBest = (await bestResp.json()) as OmRow[];
            const rawGfs = gfsResp && gfsResp.ok ? ((await gfsResp.json()) as OmRow[]) : [];
            const rawIcon = iconResp && iconResp.ok ? ((await iconResp.json()) as OmRow[]) : [];
            const metarRows = metarResp && metarResp.ok ? ((await metarResp.json()) as Array<{ icaoId?: string; rawOb?: string }>) : [];
            const metarByIcao = new Map<string, string>();
            for (const m of Array.isArray(metarRows) ? metarRows : []) {
              if (m.icaoId && m.rawOb) metarByIcao.set(m.icaoId.toUpperCase(), m.rawOb);
            }
            const istHour = Math.min(23, Math.max(0, new Date(Date.now() + 5.5 * 3600_000).getUTCHours()));

            const districts = pts.map((p, idx) => {
              const bRow = Array.isArray(rawBest) ? rawBest[idx] : undefined;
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

              const curPrecip = (c: Record<string, unknown>) =>
                Math.max(
                  typeof c.precipitation === "number" ? c.precipitation : 0,
                  typeof c.rain === "number" ? c.rain : 0,
                  typeof c.showers === "number" ? c.showers : 0,
                );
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
            const body = JSON.stringify({ available: true, fetchedAt: new Date().toISOString(), districts });
            geocodeCache.set("kerala-weather-14-v2", { expires: Date.now() + 300_000, body });
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=300");
            res.end(body);
            return;
          } catch {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false, districts: [] }));
            return;
          }
        }

        // 0d-3. Pinned Live IMD Kerala Doppler Weather Radar Image Proxy (Kochi & Thiruvananthapuram DWR)
        if (url.startsWith("/api/imd-radar")) {
          const parsed = new URL(url, "http://127.0.0.1");
          const station = parsed.searchParams.get("station") === "koc" ? "koc" : "tvm";
          const product = parsed.searchParams.get("product") === "caz" ? "caz" : "sri";
          const upstream = `https://mausam.imd.gov.in/Radar/${product}_${station}.gif`;
          try {
            const resp = await fetch(upstream, {
              headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)" },
              redirect: "error",
              signal: AbortSignal.timeout(8000),
            });
            if (!resp.ok) {
              res.statusCode = 502;
              res.end();
              return;
            }
            const buf = Buffer.from(await resp.arrayBuffer());
            if (buf.byteLength > 2 * 1024 * 1024) {
              res.statusCode = 502;
              res.end();
              return;
            }
            res.statusCode = 200;
            res.setHeader("Content-Type", "image/gif");
            res.setHeader("Cache-Control", "public, max-age=300");
            res.end(buf);
            return;
          } catch {
            res.statusCode = 504;
            res.end();
            return;
          }
        }

        // 0e. WorldView / God's Eye Live Kerala & Arabian Sea ADS-B Aircraft Feed (adsb.lol primary + OpenSky fallback, zero API key)
        if (url === "/api/flights") {
          const hit = geocodeCache.get("live-flights");
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=10");
            res.end(hit.body);
            return;
          }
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
          let aircraft: LiveAircraft[] = [];
          let source: "adsb.lol" | "opensky" | "offline" = "offline";
          try {
            const resp = await fetch("https://api.adsb.lol/v2/point/10.35/76.35/250", {
              headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)", Accept: "application/json" },
              redirect: "error",
              signal: AbortSignal.timeout(6500),
            });
            if (resp.ok) {
              const raw = (await resp.json()) as { ac?: Array<Record<string, unknown>> };
              for (const a of raw.ac ?? []) {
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
          } catch {
            // Fall through to OpenSky backup
          }

          if (aircraft.length === 0) {
            try {
              const resp = await fetch(
                "https://opensky-network.org/api/states/all?lamin=7.2&lomin=73.2&lamax=13.6&lomax=78.3",
                {
                  headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)", Accept: "application/json" },
                  redirect: "error",
                  signal: AbortSignal.timeout(6500),
                },
              );
              if (resp.ok) {
                const raw = (await resp.json()) as { states?: Array<unknown[]> };
                for (const st of raw.states ?? []) {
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
            } catch {
              // Both feeds unreachable
            }
          }

          const body = JSON.stringify({
            available: source !== "offline",
            source,
            count: aircraft.length,
            fetchedAt: new Date().toISOString(),
            aircraft,
          });
          geocodeCache.set("live-flights", { expires: Date.now() + 10_000, body });
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "public, max-age=10");
          res.end(body);
          return;
        }

        // 0e-1b. Pinned Live Aircraft Flight Route Lookup (origin, destination, airline, IATA flight no. via api.adsbdb.com)
        if (url.startsWith("/api/flight-route")) {
          const cs = (new URL(url, "http://127.0.0.1").searchParams.get("callsign") ?? "")
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "");
          if (cs.length < 3 || cs.length > 10) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false }));
            return;
          }
          const cacheKey = `flroute:${cs}`;
          const hit = geocodeCache.get(cacheKey);
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=3600");
            res.end(hit.body);
            return;
          }
          try {
            const resp = await fetch(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`, {
              headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)" },
              redirect: "error",
              signal: AbortSignal.timeout(5000),
            });
            if (!resp.ok) {
              const empty = JSON.stringify({ available: false, callsign: cs });
              geocodeCache.set(cacheKey, { expires: Date.now() + 600_000, body: empty });
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(empty);
              return;
            }
            const raw = (await resp.json()) as {
              response?: {
                flightroute?: {
                  callsign?: string;
                  callsign_iata?: string;
                  airline?: { name?: string; iata?: string; icao?: string; country?: string };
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
            };
            const fr = raw.response?.flightroute;
            if (!fr || (!fr.origin && !fr.destination)) {
              const empty = JSON.stringify({ available: false, callsign: cs });
              geocodeCache.set(cacheKey, { expires: Date.now() + 600_000, body: empty });
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(empty);
              return;
            }
            const body = JSON.stringify({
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
            });
            geocodeCache.set(cacheKey, { expires: Date.now() + 3_600_000, body });
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=3600");
            res.end(body);
            return;
          } catch {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false, callsign: cs }));
            return;
          }
        }

        // 0e-2. Live Airport Inbound Arrivals & Outbound Departures (OpenSky 24h feed for Kerala 4 Intl Airports: VOTV, VOCI, VOCL, VOKN)
        if (url.startsWith("/api/airport-flights")) {
          const parsed = new URL(url, "http://127.0.0.1");
          const icao = (parsed.searchParams.get("icao") ?? "").trim().toUpperCase();
          if (!/^(VOTV|VOCI|VOCL|VOKN)$/.test(icao)) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false, icao, arrivals: [], departures: [] }));
            return;
          }
          const aKey = `apt-fl:${icao}`;
          const hit = geocodeCache.get(aKey);
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=300");
            res.end(hit.body);
            return;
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
            try {
              const resp = await fetch(
                `https://opensky-network.org/api/flights/${kind}?airport=${icao}&begin=${beginSec}&end=${nowSec}`,
                {
                  headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)", Accept: "application/json" },
                  redirect: "error",
                  signal: AbortSignal.timeout(7000),
                },
              );
              if (!resp.ok) return [];
              const raw = (await resp.json()) as Array<Record<string, unknown>>;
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
            } catch {
              return [];
            }
          };
          const [arrivals, departures] = await Promise.all([fetchBoard("arrival"), fetchBoard("departure")]);
          const body = JSON.stringify({
            available: arrivals.length > 0 || departures.length > 0,
            icao,
            arrivals,
            departures,
            fetchedAt: new Date().toISOString(),
          });
          geocodeCache.set(aKey, { expires: Date.now() + 300_000, body });
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "public, max-age=300");
          res.end(body);
          return;
        }

        // 0f. Live Arabian Sea & Kerala Coastal Marine State (Open-Meteo Marine, zero API key)
        if (url.startsWith("/api/marine")) {
          const parsed = new URL(url, "http://127.0.0.1");
          const lat = Number(parsed.searchParams.get("lat"));
          const lon = Number(parsed.searchParams.get("lon"));
          if (
            Number.isNaN(lat) ||
            Number.isNaN(lon) ||
            lat < 7.2 ||
            lat > 13.4 ||
            lon < 73.0 ||
            lon > 77.8
          ) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false }));
            return;
          }
          const mKey = `mar:${lat.toFixed(2)},${lon.toFixed(2)}`;
          const hit = geocodeCache.get(mKey);
          if (hit && hit.expires > Date.now()) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=900");
            res.end(hit.body);
            return;
          }
          try {
            const mUrl =
              `https://marine-api.open-meteo.com/v1/marine?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
              `&current=wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height,sea_surface_temperature,ocean_current_velocity,ocean_current_direction`;
            const resp = await fetch(mUrl, {
              headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)" },
              redirect: "error",
              signal: AbortSignal.timeout(6000),
            });
            if (!resp.ok) {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ available: false }));
              return;
            }
            const raw = (await resp.json()) as { current?: Record<string, unknown> };
            const cur = raw.current ?? {};
            const hasAny = typeof cur.wave_height === "number" || typeof cur.sea_surface_temperature === "number";
            const body = JSON.stringify({
              available: hasAny,
              fetchedAt: new Date().toISOString(),
              waveHeightM: typeof cur.wave_height === "number" ? cur.wave_height : null,
              waveDirectionDeg: typeof cur.wave_direction === "number" ? Math.round(cur.wave_direction) : null,
              wavePeriodS: typeof cur.wave_period === "number" ? cur.wave_period : null,
              swellHeightM: typeof cur.swell_wave_height === "number" ? cur.swell_wave_height : null,
              seaSurfaceTempC: typeof cur.sea_surface_temperature === "number" ? cur.sea_surface_temperature : null,
              currentVelocityKmh: typeof cur.ocean_current_velocity === "number" ? cur.ocean_current_velocity : null,
              currentDirectionDeg: typeof cur.ocean_current_direction === "number" ? Math.round(cur.ocean_current_direction) : null,
            });
            if (geocodeCache.size > 400) geocodeCache.clear();
            geocodeCache.set(mKey, { expires: Date.now() + 900_000, body });
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=900");
            res.end(body);
            return;
          } catch {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false }));
            return;
          }
        }

        // 1. Pinned Kerala PWD iROADS Mapbox Vector Tiles (8,921 road sections / 31,296 km)
        const mvtMatch = url.match(/^\/api\/pwd\/mvt\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.mvt(?:\?.*)?$/);
        if (mvtMatch) {
          const [, z, x, y] = mvtMatch;
          const upstream = `https://pwdrmms.kerala.gov.in/citizen/kstp-network-sections/${z}/${x}/${y}.mvt`;
          try {
            const resp = await fetch(upstream, {
              headers: { "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)" },
              redirect: "error",
              signal: AbortSignal.timeout(8000),
            });
            if (resp.status === 204 || resp.status === 404) {
              res.statusCode = 204;
              res.end();
              return;
            }
            if (!resp.ok) {
              res.statusCode = 502;
              res.end();
              return;
            }
            const buf = Buffer.from(await resp.arrayBuffer());
            if (buf.byteLength > 2 * 1024 * 1024) {
              res.statusCode = 502;
              res.end();
              return;
            }
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/vnd.mapbox-vector-tile");
            res.setHeader("Cache-Control", "public, max-age=86400");
            res.end(buf);
            return;
          } catch {
            res.statusCode = 504;
            res.end();
            return;
          }
        }

        // 2. Pinned Kerala PWD Per-Road DLP Accountability Lookup (strictly numeric section ID)
        const dlpMatch = url.match(/^\/api\/pwd\/dlp\/(\d{1,10})(?:\?.*)?$/);
        if (dlpMatch) {
          const sectionId = dlpMatch[1];
          const upstream = `https://apipwdrmms.kerala.gov.in/identity/api/v1/shared-data/network-sections/${sectionId}/defect-liability-period-details?unit=KM`;
          try {
            const resp = await fetch(upstream, {
              headers: {
                "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)",
                "shared-public-key": "kstp-citizen-portal",
                TenantId: "kstp",
                Accept: "application/json",
              },
              redirect: "error",
              signal: AbortSignal.timeout(8000),
            });
            if (!resp.ok) {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ available: false, sectionId, sourceUrl: "https://pwdrmms.kerala.gov.in/citizen/" }));
              return;
            }
            const raw = (await resp.json()) as Record<string, unknown>;
            const data = (raw.data ?? raw) as Record<string, unknown>;
            // Strict DPDP Act 2023 allowlist — strip personal mobile numbers & personal emails
            const clean = {
              available: true,
              sectionId,
              roadName: scrubPersonalContact(data.roadName ?? data.sectionName),
              division: scrubPersonalContact(data.divisionName ?? data.division),
              subDivision: scrubPersonalContact(data.subDivisionName ?? data.subDivision),
              sectionOffice: scrubPersonalContact(data.sectionOfficeName ?? data.section),
              contractor: scrubPersonalContact(data.contractorName ?? data.nameOfContractor),
              workDescription: scrubPersonalContact(data.workName ?? data.nameOfWork ?? data.description),
              dlpStartDate: scrubPersonalContact(data.dlpStartDate ?? data.workCompletionDate),
              dlpEndDate: scrubPersonalContact(data.dlpEndDate ?? data.dlpExpiryDate),
              officeEmail:
                typeof data.officeEmail === "string" && data.officeEmail.endsWith(".gov.in")
                  ? data.officeEmail
                  : null,
              sourceUrl: "https://pwdrmms.kerala.gov.in/citizen/",
              retrievedAt: new Date().toISOString(),
            };
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "public, max-age=3600");
            res.end(JSON.stringify(clean));
            return;
          } catch {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ available: false, sectionId, sourceUrl: "https://pwdrmms.kerala.gov.in/citizen/" }));
            return;
          }
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), keralaPwdProxyPlugin()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
});
