const CIVIC_JSON_CACHE = new Map<string, Promise<unknown>>();

/**
 * Shared in-memory JSON/GeoJSON fetch cache (decoupled from MapLibre GL JS so
 * initial shell code never pulls the 1 MB `maplibre` chunk synchronously).
 * Guarantees neither MapLibre style reloads nor the search corpus download
 * the same `/data/*` asset twice.
 */
export function hasCachedCivicJson(url: string): boolean {
  return CIVIC_JSON_CACHE.has(url);
}

export function fetchCivicJson<T>(url: string, fallback: T): Promise<T> {
  const existing = CIVIC_JSON_CACHE.get(url) as Promise<T> | undefined;
  if (existing) return existing;
  const pending = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<T>;
    })
    .catch(() => {
      CIVIC_JSON_CACHE.delete(url);
      return fallback;
    });
  CIVIC_JSON_CACHE.set(url, pending);
  return pending;
}
