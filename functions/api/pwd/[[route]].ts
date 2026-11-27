import { handleKeralaPwdRequest } from "../../../packages/compliance/src/index";

interface PagesContext {
  request: Request;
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
  const res = await handleKeralaPwdRequest(url.pathname);
  if (!res) {
    return new Response("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return res;
}
