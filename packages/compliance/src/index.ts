export type FieldCheckTag =
  | "SURFACE_DAMAGED"
  | "UNPAVED"
  | "WORK_NOT_VISIBLE_AT_GPS"
  | "STREETLIGHT_OUT"
  | "WATERLOGGING"
  | "IN_PROGRESS"
  | "VERIFIED_INTACT";

export const ALLOWED_FIELD_CHECK_TAGS: ReadonlySet<FieldCheckTag> = new Set<FieldCheckTag>([
  "SURFACE_DAMAGED",
  "UNPAVED",
  "WORK_NOT_VISIBLE_AT_GPS",
  "STREETLIGHT_OUT",
  "WATERLOGGING",
  "IN_PROGRESS",
  "VERIFIED_INTACT",
]);

export const ALLOWED_PANORAMAX_HOSTS: ReadonlySet<string> = new Set([
  "api.panoramax.xyz",
  "panoramax.openstreetmap.fr",
]);

export const HIJACKED_OR_DENYLISTED_HOSTS: ReadonlySet<string> = new Set([
  "openbudgetsindia.org",
  "indiabullsmf.com",
  "localbodydata.com",
  "kiifb.kerala.gov.in",
  "go.kerala.gov.in",
  "egazette.kerala.gov.in",
  "progressreport.kerala.gov.in",
  "keralamfirst.kerala.gov.in",
  "sankhya.lsgkerala.gov.in",
  "saankhya.lsgkerala.gov.in",
  "xvfcgrant.in",
  "audit.kerala.gov.in",
  "localfund.kerala.gov.in",
  "ild.lsgkerala.gov.in",
  "sevana.lsgkerala.gov.in",
  "hckerala.nic.in",
  "keralasic.gov.in",
  "gis.smartcitytvm.in",
  "csml.co.in",
  "missionantyodaya.nic.in",
  "ombudsmanlsgd.kerala.gov.in",
]);

export const CAPTCHA_OR_AUTH_GATED_HOSTS: ReadonlySet<string> = new Set([
  "eoffice.kerala.gov.in",
  "bhoomirashi.gov.in",
  "judgments.ecourts.gov.in",
  "status.kiifb.org",
  "bims.treasury.kerala.gov.in",
  "amrut.mohua.gov.in",
]);

export const MAX_UPSTREAM_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MiB

export interface VerifierApproval {
  verifierId: string;
  signedCommit: boolean;
  approvedAt: string;
}

export interface FieldCheckSubmission {
  targetAssetId: string;
  district?: string;
  constituencyCode?: string;
  submitterId: string;
  tag: string;
  lat: number;
  lon: number;
  capturedAt: string;
  panoramaxUuid: string;
  panoramaxHost: string;
  blurVerified: boolean;
  exifStripped: boolean;
  officialTicketRef?: string;
  approvals: VerifierApproval[];
  extraFields?: Record<string, unknown>;
}

export interface FieldCheckEvaluationContext {
  assetLat: number;
  assetLon: number;
  /** Optional polyline vertices `[lon, lat][]` for linear assets such as roads/corridors. */
  assetLineCoords?: ReadonlyArray< readonly [number, number] >;
  nowIso: string;
  officialCompletionDate?: string;
  activeVerifierIds: ReadonlySet<string>;
  verifierDistricts?: ReadonlyMap<string, string>;
  allowedPanoramaxHosts?: ReadonlySet<string>;
  minQuorum?: number;
  electionSilenceConstituencies?: ReadonlySet<string>;
  maxDistanceMeters?: number;
  stalenessDays?: number;
}

export type FieldCheckBadgeState = "verified_active" | "historical_reverify_needed";

export type FieldCheckEvaluationResult =
  | {
      accepted: true;
      badgeState: FieldCheckBadgeState;
      distanceMeters: number;
      panoramaxUrl: string;
    }
  | {
      accepted: false;
      reasons: string[];
    };

// Indian mobile (+91 / 0 / spaced / hyphenated 10-digit starting 6-9) & Kerala STD landlines (0460..04994)
const INDIAN_MOBILE_RE =
  /(?<![A-Za-z0-9])(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)|(?<![A-Za-z0-9])(?:\+91[\s-]?|0)?[6-9]\d{3}[\s-]\d{3}[\s-]\d{3}(?!\d)/g;
const KERALA_LANDLINE_RE = /(?<![A-Za-z0-9])04[6-9]\d{1,2}[\s-]?\d{5,7}(?!\d)/g;
// 12-digit Aadhaar (starts 2-9, grouped 4-4-4 or contiguous, not preceded by alpha asset prefix like PW...)
const AADHAAR_RE = /(?<![A-Za-z0-9])[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}(?![A-Za-z0-9])/g;
// Individual Income Tax PAN (4th char === 'P'/'p' denotes an Individual; 'C'/'F'/'G' denote Corporate/Firm/Gov)
const INDIVIDUAL_PAN_RE = /\b[A-Za-z]{3}[Pp][A-Za-z]\d{4}[A-Za-z]\b/g;
// Match any email and keep ONLY official *.gov.in / *.nic.in institutional addresses
const ANY_EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const OFFICIAL_GOV_EMAIL_DOMAIN_RE = /^(?:[a-z0-9-]+\.)*(?:gov\.in|nic\.in)$/i;

// BNS Sec. 356 bilingual factual-copy denylist (English + Malayalam accusatory vocabulary)
const DISALLOWED_ACCUSATORY_EN_RE =
  /\b(scam|scams|corrupt|corruption|fraud|fraudulent|loot|looting|bribe|bribery|kickback|kickbacks|mafia|thief|thieves|cartel|dubious|shady|crook)\b/i;
const DISALLOWED_ACCUSATORY_ML_TERMS = [
  "അഴിമതി",
  "തട്ടിപ്പ്",
  "കൊള്ള",
  "കൈക്കൂലി",
  "കള്ളൻ",
  "മാഫിയ",
];

const UUID_V4_OR_GENERIC_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_TICKET_REF_RE = /^[A-Za-z0-9/_-]{3,40}$/;
const SAFE_ID_TOKEN_RE = /^[A-Za-z0-9._:/-]{2,80}$/;

const ALLOWED_SUBMISSION_KEYS: ReadonlySet<string> = new Set([
  "id",
  "targetAssetId",
  "district",
  "constituencyCode",
  "assetLat",
  "assetLon",
  "assetLineCoords",
  "officialCompletionDate",
  "submitterId",
  "tag",
  "lat",
  "lon",
  "capturedAt",
  "panoramaxUuid",
  "panoramaxHost",
  "blurVerified",
  "exifStripped",
  "officialTicketRef",
  "approvals",
  "extraFields",
]);

const ALLOWED_APPROVAL_KEYS: ReadonlySet<string> = new Set([
  "verifierId",
  "signedCommit",
  "approvedAt",
]);

export function isAllowedOfficialEmail(email: string): boolean {
  const trimmed = email.trim();
  const atIdx = trimmed.lastIndexOf("@");
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return false;
  const domain = trimmed.slice(atIdx + 1).toLowerCase();
  return OFFICIAL_GOV_EMAIL_DOMAIN_RE.test(domain);
}

/**
 * Deterministic DPDP Act 2023 & GDPR allowlist-first PII scrubber.
 * Redacts formatted/unformatted Indian mobile numbers, Kerala STD landlines (046x-049x),
 * 12-digit Aadhaar numbers, individual PANs (4th char 'P'/'p'), and ALL non-gov.in/nic.in emails.
 */
export function scrubPiiText(input: string): string {
  return input
    .replace(ANY_EMAIL_RE, (match) => (isAllowedOfficialEmail(match) ? match : "[REDACTED]"))
    .replace(AADHAAR_RE, "[REDACTED]")
    .replace(INDIVIDUAL_PAN_RE, "[REDACTED]")
    .replace(INDIAN_MOBILE_RE, "[REDACTED]")
    .replace(KERALA_LANDLINE_RE, "[REDACTED]");
}

/**
 * BNS Sec. 356 bilingual factual-copy neutrality guard (English + Malayalam).
 */
export function assertFactualCopy(copy: string): boolean {
  if (DISALLOWED_ACCUSATORY_EN_RE.test(copy)) return false;
  for (const term of DISALLOWED_ACCUSATORY_ML_TERMS) {
    if (copy.includes(term)) return false;
  }
  return true;
}

/**
 * Normalizes KIIFB monetary values to Crores, correcting the upstream `gis.kiifb.org`
 * `MARKERS["Estimated Amount (Cr)"]` Rupees-stored-as-Crores unit bug while preserving
 * already-normalized `TRANSPORT_GEOJSON` `AS_Amount` values.
 */
export function normalizeKiifbCrores(
  rawValue: number | string | null | undefined,
  sourceKind: "markers_rupees" | "transport_crores" = "markers_rupees",
): number | null {
  if (rawValue === null || rawValue === undefined || rawValue === "") return null;
  const cleaned = typeof rawValue === "number" ? rawValue : Number(String(rawValue).replace(/,/g, "").trim());
  if (!Number.isFinite(cleaned) || cleaned < 0) return null;
  if (sourceKind === "markers_rupees" && cleaned > 10000) {
    return Math.round((cleaned / 1e7) * 100) / 100;
  }
  return Math.round(cleaned * 100) / 100;
}

function isPrivateOrReservedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  // Reject all IPv6 literals (including ::1, fe80::, fc00::/7, and IPv4-mapped ::ffff:7f00:1 / ::ffff:a9fe:a9fe)
  if (h.includes(":")) {
    return true;
  }
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    !h.includes(".")
  ) {
    return true;
  }
  // Reject all bare IPv4 / numeric-TLD literals (all legitimate civic/tile portals use DNS domains)
  if (/^\d+$/.test(h.split(".").pop() ?? "")) {
    return true;
  }
  return false;
}

/**
 * Anti-SSRF, CAPTCHA-boundary, & denylist validator for automated upstream connectors and proxies.
 */
export function assertSafeUpstreamUrl(
  rawUrl: string,
  opts?: { forbidCaptchaGated?: boolean },
): { ok: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "invalid_url" };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "https_required" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "credentials_forbidden" };
  }
  if (parsed.port && parsed.port !== "443") {
    return { ok: false, reason: "non_standard_port_forbidden" };
  }
  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrReservedHost(host)) {
    return { ok: false, reason: "private_or_loopback_host" };
  }
  for (const bad of HIJACKED_OR_DENYLISTED_HOSTS) {
    if (host === bad || host.endsWith(`.${bad}`)) {
      return { ok: false, reason: "denylisted_or_hijacked_domain" };
    }
  }
  if (opts?.forbidCaptchaGated !== false) {
    for (const gated of CAPTCHA_OR_AUTH_GATED_HOSTS) {
      if (host === gated || host.endsWith(`.${gated}`)) {
        return { ok: false, reason: "captcha_or_auth_gated_link_out_only" };
      }
    }
  }
  return { ok: true };
}

/**
 * Builds CDN cache headers that cache strictly on 2xx responses and emit no-store on >=300,
 * preventing upstream 403/502 errors from being pinned at Cloudflare's edge.
 */
export function buildEdgeCacheHeaders(statusCode: number, maxAgeSec: number): Record<string, string> {
  if (statusCode >= 200 && statusCode < 300) {
    const swr = Math.min(maxAgeSec * 2, 86400);
    return {
      "Cache-Control": `public, max-age=${maxAgeSec}, s-maxage=${maxAgeSec}, stale-while-revalidate=${swr}`,
    };
  }
  return {
    "Cache-Control": "no-store",
  };
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function pointToSegmentDistanceMeters(
  pLat: number,
  pLon: number,
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number,
): number {
  const cosLat = Math.cos(((pLat + aLat + bLat) / 3) * (Math.PI / 180));
  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * cosLat;
  const px = (pLon - aLon) * mPerDegLon;
  const py = (pLat - aLat) * mPerDegLat;
  const bx = (bLon - aLon) * mPerDegLon;
  const by = (bLat - aLat) * mPerDegLat;
  const segLenSq = bx * bx + by * by;
  const t = segLenSq === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / segLenSq));
  const projLon = aLon + (bLon - aLon) * t;
  const projLat = aLat + (bLat - aLat) * t;
  return haversineMeters(pLat, pLon, projLat, projLon);
}

function minDistanceToAssetMeters(
  lat: number,
  lon: number,
  ctx: FieldCheckEvaluationContext,
): number {
  const coords = ctx.assetLineCoords;
  if (coords && coords.length >= 2) {
    let best = Infinity;
    for (let i = 0; i < coords.length - 1; i++) {
      const [lonA, latA] = coords[i]!;
      const [lonB, latB] = coords[i + 1]!;
      const d = pointToSegmentDistanceMeters(lat, lon, latA, lonA, latB, lonB);
      if (d < best) best = d;
    }
    return best;
  }
  return haversineMeters(lat, lon, ctx.assetLat, ctx.assetLon);
}

export function evaluateFieldCheck(
  submission: FieldCheckSubmission,
  ctx: FieldCheckEvaluationContext,
): FieldCheckEvaluationResult {
  const reasons: string[] = [];

  for (const key of Object.keys(submission as unknown as Record<string, unknown>)) {
    if (!ALLOWED_SUBMISSION_KEYS.has(key)) {
      reasons.push(`unexpected_top_level_key:${key}`);
    }
  }

  if (submission.extraFields && Object.keys(submission.extraFields).length > 0) {
    reasons.push("free_text_or_extra_fields_forbidden");
  }

  if (!SAFE_ID_TOKEN_RE.test(submission.targetAssetId) || !SAFE_ID_TOKEN_RE.test(submission.submitterId)) {
    reasons.push("invalid_identifier_token");
  }

  if (!ALLOWED_FIELD_CHECK_TAGS.has(submission.tag as FieldCheckTag)) {
    reasons.push("invalid_factual_enum_tag");
  }

  if (
    submission.officialTicketRef !== undefined &&
    (!SAFE_TICKET_REF_RE.test(submission.officialTicketRef) || !assertFactualCopy(submission.officialTicketRef))
  ) {
    reasons.push("invalid_official_ticket_ref");
  }

  const allowedHosts = ctx.allowedPanoramaxHosts ?? ALLOWED_PANORAMAX_HOSTS;
  if (!allowedHosts.has(submission.panoramaxHost.toLowerCase())) {
    reasons.push("untrusted_photo_host");
  }

  if (!UUID_V4_OR_GENERIC_RE.test(submission.panoramaxUuid)) {
    reasons.push("invalid_panoramax_uuid");
  }

  if (!submission.blurVerified || !submission.exifStripped) {
    reasons.push("face_plate_blur_and_exif_strip_required");
  }

  if (
    submission.constituencyCode &&
    ctx.electionSilenceConstituencies?.has(submission.constituencyCode)
  ) {
    reasons.push("rpa_sec_126_election_silence_freeze");
  }

  if (!(submission.lat >= 8.0 && submission.lat <= 13.0 && submission.lon >= 74.7 && submission.lon <= 77.7)) {
    reasons.push("outside_kerala_bounds");
  }

  const maxDist = ctx.maxDistanceMeters ?? 50;
  const distanceMeters = Math.round(minDistanceToAssetMeters(submission.lat, submission.lon, ctx) * 10) / 10;
  if (distanceMeters > maxDist) {
    reasons.push("exceeds_max_asset_distance");
  }

  const nowMs = Date.parse(ctx.nowIso);
  const capturedMs = Date.parse(submission.capturedAt);
  if (Number.isNaN(nowMs) || Number.isNaN(capturedMs) || capturedMs > nowMs + 5 * 60 * 1000) {
    reasons.push("invalid_or_future_capture_timestamp");
  }

  // Anti-Sybil District Verifier Quorum
  const minQuorum = Math.max(2, ctx.minQuorum ?? 2);
  const validVerifierSet = new Set<string>();
  for (const app of submission.approvals) {
    for (const aKey of Object.keys(app as unknown as Record<string, unknown>)) {
      if (!ALLOWED_APPROVAL_KEYS.has(aKey)) {
        reasons.push(`unexpected_approval_key:${aKey}`);
      }
    }
    if (!SAFE_ID_TOKEN_RE.test(app.verifierId)) {
      reasons.push("invalid_verifier_id");
      continue;
    }
    if (!app.signedCommit) {
      reasons.push("unsigned_verifier_commit");
      continue;
    }
    if (app.verifierId === submission.submitterId) {
      reasons.push("submitter_cannot_self_verify");
      continue;
    }
    if (!ctx.activeVerifierIds.has(app.verifierId)) {
      reasons.push("unregistered_verifier");
      continue;
    }
    if (submission.district && ctx.verifierDistricts) {
      const allowedDist = ctx.verifierDistricts.get(app.verifierId);
      if (
        allowedDist &&
        allowedDist !== "*" &&
        allowedDist.toLowerCase() !== submission.district.toLowerCase()
      ) {
        reasons.push("verifier_district_mismatch");
        continue;
      }
    }
    validVerifierSet.add(app.verifierId);
  }
  if (validVerifierSet.size < minQuorum) {
    reasons.push("insufficient_distinct_verifier_quorum");
  }

  if (reasons.length > 0) {
    return { accepted: false, reasons };
  }

  const stalenessDays = ctx.stalenessDays ?? 90;
  const ageDays = (nowMs - capturedMs) / (1000 * 60 * 60 * 24);
  // Compare dates cleanly: if officialCompletionDate is YYYY-MM-DD, treat end-of-day UTC for superseding repair check
  let officialCompMs = NaN;
  if (ctx.officialCompletionDate) {
    officialCompMs = /^\d{4}-\d{2}-\d{2}$/.test(ctx.officialCompletionDate)
      ? Date.parse(`${ctx.officialCompletionDate}T23:59:59Z`)
      : Date.parse(ctx.officialCompletionDate);
  }
  const supersededByOfficialCompletion =
    !Number.isNaN(officialCompMs) && officialCompMs > capturedMs;

  const badgeState: FieldCheckBadgeState =
    ageDays > stalenessDays || supersededByOfficialCompletion
      ? "historical_reverify_needed"
      : "verified_active";

  const host = submission.panoramaxHost.toLowerCase();
  return {
    accepted: true,
    badgeState,
    distanceMeters,
    panoramaxUrl: `https://${host}/api/pictures/${submission.panoramaxUuid.toLowerCase()}/hd.jpg`,
  };
}

export interface PinnedFetchOptions {
  allowedHosts: ReadonlySet<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxBytes?: number;
  forbidHtmlContentType?: boolean;
  fetchImpl?: typeof fetch;
}

export interface PinnedFetchResult {
  status: number;
  ok: boolean;
  bytes: Uint8Array;
  contentType: string | null;
}

export const KERALA_PWD_ALLOWED_HOSTS: ReadonlySet<string> = new Set([
  "pwdrmms.kerala.gov.in",
  "apipwdrmms.kerala.gov.in",
]);

/**
 * Hardened upstream fetch enforcing:
 * - HTTPS + anti-SSRF + CAPTCHA-gate + hijacked-domain denylist (`assertSafeUpstreamUrl`)
 * - Strict pinned hostname allowlist
 * - `redirect: "error"` (never follows 30x redirects)
 * - Optional HTML error-page rejection (`forbidHtmlContentType`) catching silent HTTP-200 HTML pages
 * - Streaming byte cap (`MAX_UPSTREAM_RESPONSE_BYTES` default 2 MiB)
 */
export async function fetchPinnedUpstream(
  url: string,
  opts: PinnedFetchOptions,
): Promise<PinnedFetchResult> {
  const safe = assertSafeUpstreamUrl(url);
  if (!safe.ok) {
    throw new Error(`unsafe_upstream_url:${safe.reason ?? "invalid"}`);
  }
  const parsed = new URL(url);
  const host = parsed.hostname.toLowerCase();
  if (!opts.allowedHosts.has(host)) {
    throw new Error(`host_not_pinned:${host}`);
  }

  const maxBytes = opts.maxBytes ?? MAX_UPSTREAM_RESPONSE_BYTES;
  const timeoutMs = opts.timeoutMs ?? 8000;
  const doFetch = opts.fetchImpl ?? fetch;

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(new Error("upstream_timeout")), timeoutMs);

  try {
    const resp = await doFetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "Ashareeri-CivicLedger/0.1 (Apache-2.0)",
        ...(opts.headers ?? {}),
      },
      redirect: "error",
      signal: ac.signal,
    });

    const contentType = resp.headers.get("content-type");
    if (opts.forbidHtmlContentType && resp.ok && contentType?.toLowerCase().includes("text/html")) {
      await resp.body?.cancel();
      throw new Error("unexpected_html_content_type");
    }

    const contentLengthHeader = resp.headers.get("content-length");
    if (contentLengthHeader && Number(contentLengthHeader) > maxBytes) {
      await resp.body?.cancel();
      throw new Error("response_exceeds_max_bytes");
    }

    if (!resp.body) {
      return {
        status: resp.status,
        ok: resp.ok,
        bytes: new Uint8Array(0),
        contentType,
      };
    }

    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new Error("response_exceeds_max_bytes");
        }
        chunks.push(value);
      }
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return {
      status: resp.status,
      ok: resp.ok,
      bytes: merged,
      contentType,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function scrubNullableField(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const cleaned = scrubPiiText(String(val)).trim();
  return cleaned.length > 0 ? cleaned : null;
}

function unavailableDlpResponse(sectionId: string, upstreamStatus: number): Response {
  return Response.json(
    {
      available: false,
      sectionId,
      provenanceClass: "statutory_record",
      sourceUrl: "https://pwdrmms.kerala.gov.in/citizen/",
    },
    { status: 200, headers: buildEdgeCacheHeaders(upstreamStatus, 0) },
  );
}

/**
 * Runtime-agnostic Web Standard handler for `/api/pwd/mvt/:z/:x/:y.mvt` and `/api/pwd/dlp/:sectionId`.
 * Rejects HTML error masquerading (`forbidHtmlContentType: true`) and enforces provenance metadata.
 */
export async function handleKeralaPwdRequest(
  pathname: string,
  fetchImpl?: typeof fetch,
): Promise<Response | null> {
  const mvtMatch = pathname.match(/^\/api\/pwd\/mvt\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.mvt$/);
  if (mvtMatch) {
    const [, z, x, y] = mvtMatch;
    const upstream = `https://pwdrmms.kerala.gov.in/citizen/kstp-network-sections/${z}/${x}/${y}.mvt`;
    try {
      const res = await fetchPinnedUpstream(upstream, {
        allowedHosts: KERALA_PWD_ALLOWED_HOSTS,
        forbidHtmlContentType: true,
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      if (res.status === 204 || res.status === 404) {
        return new Response(null, {
          status: 204,
          headers: buildEdgeCacheHeaders(204, 3600),
        });
      }
      if (!res.ok) {
        return new Response(null, {
          status: 502,
          headers: buildEdgeCacheHeaders(502, 0),
        });
      }
      const copy = new Uint8Array(res.bytes.byteLength);
      copy.set(res.bytes);
      return new Response(copy.buffer, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.mapbox-vector-tile",
          "X-Content-Type-Options": "nosniff",
          ...buildEdgeCacheHeaders(200, 86400),
        },
      });
    } catch {
      return new Response(null, {
        status: 502,
        headers: buildEdgeCacheHeaders(502, 0),
      });
    }
  }

  const dlpMatch = pathname.match(/^\/api\/pwd\/dlp\/(\d{1,10})$/);
  if (dlpMatch) {
    const sectionId = dlpMatch[1]!;
    const upstream = `https://apipwdrmms.kerala.gov.in/identity/api/v1/shared-data/network-sections/${sectionId}/defect-liability-period-details?unit=KM`;
    try {
      const res = await fetchPinnedUpstream(upstream, {
        allowedHosts: KERALA_PWD_ALLOWED_HOSTS,
        forbidHtmlContentType: true,
        headers: {
          "shared-public-key": "kstp-citizen-portal",
          TenantId: "kstp",
          Accept: "application/json",
        },
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      if (!res.ok) {
        return unavailableDlpResponse(sectionId, 502);
      }
      const text = new TextDecoder().decode(res.bytes);
      const raw = JSON.parse(text) as Record<string, unknown>;
      const data = ((raw.data as Record<string, unknown> | undefined) ?? raw) as Record<string, unknown>;
      const rawEmail = typeof data.officeEmail === "string" ? data.officeEmail.trim() : "";
      const nowIso = new Date().toISOString();
      const clean = {
        available: true,
        sectionId,
        roadName: scrubNullableField(data.roadName ?? data.sectionName),
        division: scrubNullableField(data.divisionName ?? data.division),
        subDivision: scrubNullableField(data.subDivisionName ?? data.subDivision),
        sectionOffice: scrubNullableField(data.sectionOfficeName ?? data.section),
        contractor: scrubNullableField(data.contractorName ?? data.nameOfContractor),
        workDescription: scrubNullableField(data.workName ?? data.nameOfWork ?? data.description),
        dlpStartDate: scrubNullableField(data.dlpStartDate ?? data.workCompletionDate),
        dlpEndDate: scrubNullableField(data.dlpEndDate ?? data.dlpExpiryDate),
        officeEmail: isAllowedOfficialEmail(rawEmail) ? rawEmail : null,
        provenanceClass: "statutory_record",
        asOfDate: nowIso.slice(0, 10),
        sourceUrl: "https://pwdrmms.kerala.gov.in/citizen/",
        retrievedAt: nowIso,
      };
      return Response.json(clean, {
        status: 200,
        headers: {
          "X-Content-Type-Options": "nosniff",
          ...buildEdgeCacheHeaders(200, 3600),
        },
      });
    } catch {
      return unavailableDlpResponse(sectionId, 504);
    }
  }

  return null;
}

export interface VerifiersManifest {
  schemaVersion: number;
  quorum: number;
  maxDistanceMeters: number;
  stalenessDays: number;
  allowedPanoramaxHosts: string[];
  electionSilenceConstituencies: string[];
  verifiers: Array<{ id: string; district?: string; addedAt: string }>;
}

export interface LedgerFieldCheckEntry extends FieldCheckSubmission {
  id: string;
  assetLat: number;
  assetLon: number;
  assetLineCoords?: ReadonlyArray< readonly [number, number] >;
  officialCompletionDate?: string;
}

export function validateFieldChecksLedger(
  manifest: VerifiersManifest,
  entries: LedgerFieldCheckEntry[],
  nowIso: string,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (manifest.schemaVersion !== 1) errors.push("manifest:invalid_schema_version");
  if (manifest.quorum < 2) errors.push("manifest:quorum_below_minimum_2");
  if (manifest.maxDistanceMeters <= 0 || manifest.maxDistanceMeters > 50) {
    errors.push("manifest:max_distance_exceeds_50m");
  }
  if (manifest.stalenessDays <= 0 || manifest.stalenessDays > 180) {
    errors.push("manifest:invalid_staleness_days");
  }

  const manifestAllowedHosts = new Set<string>();
  for (const h of manifest.allowedPanoramaxHosts) {
    const lower = h.toLowerCase();
    if (!ALLOWED_PANORAMAX_HOSTS.has(lower)) {
      errors.push(`manifest:untrusted_panoramax_host:${h}`);
    } else {
      manifestAllowedHosts.add(lower);
    }
  }
  if (manifestAllowedHosts.size === 0) {
    errors.push("manifest:empty_panoramax_hosts");
  }

  const activeVerifierIds = new Set<string>();
  const verifierDistricts = new Map<string, string>();
  for (const v of manifest.verifiers) {
    if (!v.id || activeVerifierIds.has(v.id)) {
      errors.push(`manifest:duplicate_or_empty_verifier:${v.id}`);
    }
    activeVerifierIds.add(v.id);
    if (v.district) {
      verifierDistricts.set(v.id, v.district);
    }
  }

  const silenceSet = new Set(manifest.electionSilenceConstituencies);
  const seenEntryIds = new Set<string>();

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") {
      errors.push("entry:non_object");
      continue;
    }
    if (!entry.id || !SAFE_ID_TOKEN_RE.test(entry.id) || seenEntryIds.has(entry.id)) {
      errors.push(`entry:${entry.id || "unknown"}:duplicate_or_invalid_id`);
    }
    seenEntryIds.add(entry.id);

    const serialized = JSON.stringify(entry);
    if (scrubPiiText(serialized) !== serialized) {
      errors.push(`entry:${entry.id}:contains_unredacted_pii`);
    }
    if (!assertFactualCopy(serialized)) {
      errors.push(`entry:${entry.id}:violates_bns356_factual_copy`);
    }

    const res = evaluateFieldCheck(entry, {
      assetLat: entry.assetLat,
      assetLon: entry.assetLon,
      ...(entry.assetLineCoords !== undefined ? { assetLineCoords: entry.assetLineCoords } : {}),
      nowIso,
      ...(entry.officialCompletionDate !== undefined
        ? { officialCompletionDate: entry.officialCompletionDate }
        : {}),
      activeVerifierIds,
      verifierDistricts,
      allowedPanoramaxHosts: manifestAllowedHosts,
      minQuorum: manifest.quorum,
      electionSilenceConstituencies: silenceSet,
      maxDistanceMeters: manifest.maxDistanceMeters,
      stalenessDays: manifest.stalenessDays,
    });
    if (!res.accepted) {
      errors.push(`entry:${entry.id}:${res.reasons.join(",")}`);
    }
  }

  return { valid: errors.length === 0, errors };
}
