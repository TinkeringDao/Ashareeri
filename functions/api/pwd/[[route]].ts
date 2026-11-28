import { handleKeralaPwdRequest } from "../../../packages/compliance/src/index";

interface PagesContext {
  request: Request;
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

/**
 * Production Cloudflare Pages Function handling `/api/pwd/mvt/:z/:x/:y.mvt`
 * and `/api/pwd/dlp/:sectionId` behind `@ashareeri/compliance` SSRF, HTML-masquerade,
 * 2 MiB streaming byte cap, DPDP PII scrubbing, and 2xx-only edge caching rules.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  if (context.request.method !== "GET") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  const url = new URL(context.request.url);
  const cache = getEdgeCache();
  const cacheKey = new Request(url.toString(), { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return withCacheHeader(hit, "HIT");
    } catch {
      // Fall through to upstream fetch on transient cache read error
    }
  }

  const res = await handleKeralaPwdRequest(url.pathname);
  if (!res) {
    return new Response("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (cache && isCacheablePublicResponse(res)) {
    const putPromise = cache.put(cacheKey, res.clone()).catch(() => {});
    if (context.waitUntil) context.waitUntil(putPromise);
    else await putPromise;
  }

  return withCacheHeader(res, "MISS");
}
