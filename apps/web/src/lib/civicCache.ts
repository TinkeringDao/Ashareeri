import { diagnostics } from "./telemetry";

declare const __ASHAREERI_RELEASE__: string | undefined;

const CIVIC_JSON_CACHE = new Map<string, Promise<unknown>>();

const CIVIC_RELEASE_TAG =
  typeof __ASHAREERI_RELEASE__ === "string" && __ASHAREERI_RELEASE__.trim().length > 0
    ? __ASHAREERI_RELEASE__.trim()
    : "";

/**
 * Appends the immutable build release tag to `/data/*` static GeoJSON/JSON URLs so
 * newly deployed datasets immediately bypass stale CDN (`s-maxage=1800, stale-while-revalidate=86400`)
 * and browser disk caches while sharing 100% HTTP cache hits between WebWorkers and search within a release.
 */
export function withCivicDataRelease(url: string, releaseTag = CIVIC_RELEASE_TAG): string {
  if (!releaseTag || !url.startsWith("/data/") || url.includes("?")) return url;
  return `${url}?v=${encodeURIComponent(releaseTag)}`;
}

/**
 * Seeds the shared in-memory JSON cache (e.g. from the single-request `civic-fast-bundle.json`)
 * so subsequent search-corpus or layer consumers resolve in 0 ms with zero duplicate network fetches.
 */
export function seedCivicJsonCache(url: string, data: unknown): void {
  const fetchUrl = withCivicDataRelease(url);
  if (!CIVIC_JSON_CACHE.has(fetchUrl)) {
    CIVIC_JSON_CACHE.set(fetchUrl, Promise.resolve(data));
  }
}

const ALLOWED_CIVIC_API_BUCKETS = new Set([
  "/api/health",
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
]);

function normalizeCivicResourceBucket(rawUrl: string): string {
  const clean = (rawUrl.split(/[?#]/, 1)[0] ?? "").trim().toLowerCase();
  if (/^\/data\/[a-z0-9._-]{1,48}\.(?:json|geojson)$/.test(clean)) return clean;
  if (ALLOWED_CIVIC_API_BUCKETS.has(clean)) return clean;
  if (clean.startsWith("/api/pwd/dlp/")) return "/api/pwd/dlp";
  if (clean.startsWith("/api/pwd/mvt/")) return "/api/pwd/mvt";
  return "";
}

/**
 * Shared in-memory JSON/GeoJSON fetch cache (decoupled from MapLibre GL JS so
 * initial shell code never pulls the 1 MB `maplibre` chunk synchronously).
 * Guarantees neither MapLibre style reloads nor the search corpus download
 * the same `/data/*` asset twice.
 */
export function fetchCivicJson<T>(url: string, fallback: T): Promise<T> {
  const fetchUrl = withCivicDataRelease(url);
  const existing = CIVIC_JSON_CACHE.get(fetchUrl) as Promise<T> | undefined;
  if (existing) return existing;
  const t0 = typeof performance !== "undefined" ? performance.now() : 0;
  const bucket = normalizeCivicResourceBucket(url);
  const pending = fetch(fetchUrl)
    .then(async (r) => {
      if (!r.ok) {
        const failDurMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - t0);
        if (bucket) {
          diagnostics.recordDatasetFetch(bucket, failDurMs, false);
          diagnostics.captureClientFetchIssue(bucket, r.status, failDurMs, "http_error");
        }
        throw new Error(`HTTP ${r.status}`);
      }
      const data = (await r.json()) as T;
      const totalDurMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - t0);
      if (bucket) {
        diagnostics.recordDatasetFetch(bucket, totalDurMs, true);
        if (totalDurMs >= 2000) {
          diagnostics.captureClientFetchIssue(bucket, r.status, totalDurMs, "slow_response");
        }
      }
      return data;
    })
    .catch((err) => {
      const durMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - t0);
      if (bucket && !(err instanceof Error && err.message.startsWith("HTTP "))) {
        diagnostics.recordDatasetFetch(bucket, durMs, false);
        diagnostics.captureClientFetchIssue(bucket, 0, durMs, "timeout_or_network");
      }
      CIVIC_JSON_CACHE.delete(fetchUrl);
      return fallback;
    });
  CIVIC_JSON_CACHE.set(fetchUrl, pending);
  return pending;
}
