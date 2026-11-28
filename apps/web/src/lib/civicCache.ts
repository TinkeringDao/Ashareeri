import { diagnostics } from "./telemetry";

const CIVIC_JSON_CACHE = new Map<string, Promise<unknown>>();

const ALLOWED_CIVIC_API_BUCKETS = new Set([
  "/api/health",
  "/api/geocode",
  "/api/reverse",
  "/api/telemetry",
  "/api/radar",
  "/api/kerala-weather",
  "/api/imd-radar",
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
  const existing = CIVIC_JSON_CACHE.get(url) as Promise<T> | undefined;
  if (existing) return existing;
  const t0 = typeof performance !== "undefined" ? performance.now() : 0;
  const bucket = normalizeCivicResourceBucket(url);
  const pending = fetch(url)
    .then(async (r) => {
      const durMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - t0);
      if (!r.ok) {
        if (bucket) diagnostics.captureClientFetchIssue(bucket, r.status, durMs, "http_error");
        throw new Error(`HTTP ${r.status}`);
      }
      const data = (await r.json()) as T;
      if (bucket && durMs >= 2000) {
        diagnostics.captureClientFetchIssue(bucket, r.status, durMs, "slow_response");
      }
      return data;
    })
    .catch((err) => {
      const durMs = Math.max(0, (typeof performance !== "undefined" ? performance.now() : 0) - t0);
      if (bucket && !(err instanceof Error && err.message.startsWith("HTTP "))) {
        diagnostics.captureClientFetchIssue(bucket, 0, durMs, "timeout_or_network");
      }
      CIVIC_JSON_CACHE.delete(url);
      return fallback;
    });
  CIVIC_JSON_CACHE.set(url, pending);
  return pending;
}
