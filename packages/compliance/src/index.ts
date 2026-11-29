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
const OFFICIAL_AUTHORITATIVE_DOMAIN_RE = /^(?:[a-z0-9-]+\.)*(?:gov\.in|nic\.in|ac\.in|edu\.in|res\.in)$/i;

// BNS Sec. 356 bilingual factual-copy denylist (English + Malayalam accusatory vocabulary;
// permits official statutory portal names like "Cyber Fraud" / "സൈബർ തട്ടിപ്പ്" and real Kerala
// ward/place toponyms like "കള്ളൻതോട്", "കൊള്ളിക്കൽ", "കൊള്ളിപ്പറമ്പ്", "കൊള്ളന്നൂർ", "കൊള്ളാട്")
const DISALLOWED_ACCUSATORY_EN_RE =
  /\b(scam|scams|corrupt|corruption|fraudulent|loot|looting|bribe|bribery|kickback|kickbacks|mafia|thief|thieves|cartel|dubious|shady|crook)\b|(?<!cyber\s)\bfraud\b/i;
const DISALLOWED_ACCUSATORY_ML_RE =
  /അഴിമതി|(?<!സൈബർ\s)തട്ടിപ്പ്|കൊള്ള(?![\u0D3E-\u0D4D\u0D02\u0D03\u0D28\u0D15\u0D2A\u0D2E])|കൈക്കൂലി|കള്ളൻ(?!\s*തോട്)|മാഫിയ/;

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
  if (DISALLOWED_ACCUSATORY_ML_RE.test(copy)) return false;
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
  if (statusCode >= 200 && statusCode < 300 && maxAgeSec > 0) {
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
  method?: "GET" | "POST";
  body?: string;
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
 * - `redirect: "manual"` + explicit 3xx/opaqueredirect rejection (Cloudflare Workers `workerd`
 *   throws TypeError on `redirect: "error"`, so `manual` + status guard enforces zero-redirect
 *   SSRF protection identically across Node.js, Bun, and Cloudflare Pages Functions)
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
      method: opts.method ?? "GET",
      ...(opts.body !== undefined ? { body: opts.body } : {}),
      headers: {
        "User-Agent": "Ashareeri-CivicLedger/0.1 (https://ashareeri.tinkeringdao.dev; Apache-2.0)",
        ...(opts.headers ?? {}),
      },
      redirect: "manual",
      signal: ac.signal,
    });

    if (resp.type === "opaqueredirect" || (resp.status >= 300 && resp.status < 400)) {
      await resp.body?.cancel();
      throw new Error(`unexpected_redirect:${resp.status}`);
    }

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

export interface VerifierManifestEntry {
  id: string;
  githubUserId?: number;
  handle?: string;
  district?: string;
  cohort?: string;
  publicKeyFingerprint?: string;
  status?: "active" | "suspended";
  addedAt: string;
}

export interface VerifiersManifest {
  schemaVersion: number;
  quorum: number;
  maxDistanceMeters: number;
  maxHorizontalAccuracyMeters?: number;
  maxExifDriftDays?: number;
  stalenessDays: number;
  antiWhitewashWindowDays?: number;
  coolingOffHours?: number;
  requireCrossCohort?: boolean;
  allowedPanoramaxHosts: string[];
  electionSilenceConstituencies: string[];
  verifiers: VerifierManifestEntry[];
}

export interface LedgerFieldCheckEntry extends FieldCheckSubmission {
  id: string;
  assetLat: number;
  assetLon: number;
  assetLineCoords?: ReadonlyArray< readonly [number, number] >;
  officialCompletionDate?: string;
}

export type PublicReportKind = "data-correction" | "officer-change" | "field-check" | "dispute-correction";

export interface PublicReportIntakeInput {
  kind: PublicReportKind;
  title: string;
  body: string;
  officialUrl?: string;
  accountAgeDays: number;
  openReportsLast24h: number;
  maxReportsPer24h?: number;
}

export interface PublicReportIntakeResult {
  decision:
    | "pass_to_machine_proof"
    | "quarantine_pii_lock"
    | "quarantine_non_factual"
    | "reject_untrusted_source"
    | "rate_limited";
  requiredQuorum: number;
  reasons: string[];
  flags: string[];
  scrubbedBody: string;
}

export interface PanoramaxStacFeature {
  id?: string;
  geometry?: { type?: string; coordinates?: [number, number] };
  properties?: Record<string, unknown>;
}

export interface PanoramaxStacCheckContext {
  panoramaxHost: string;
  assetLat: number;
  assetLon: number;
  assetLineCoords?: ReadonlyArray< readonly [number, number] >;
  nowIso: string;
  maxDistanceMeters?: number;
  maxHorizontalAccuracyMeters?: number;
  maxExifDriftDays?: number;
}

export type PanoramaxStacProofResult =
  | {
      ok: true;
      panoramaxUuid: string;
      panoramaxHost: string;
      lat: number;
      lon: number;
      distanceMeters: number;
      capturedAt: string;
      uploadedAt: string;
      horizontalAccuracyMeters: number | null;
      inSequence: boolean;
      panoramaxUrl: string;
    }
  | {
      ok: false;
      reasons: string[];
    };

export interface OfficialUpdateEntry {
  id: string;
  kind: "data-correction" | "officer-change" | "rti-finding";
  targetRecordId: string;
  district?: string;
  submitterId: string;
  summary: string;
  sourceUrl: string;
  sourceSha256: string;
  waybackUrl?: string;
  verifiedAt: string;
  approvals: VerifierApproval[];
}

const AUTHORITATIVE_NON_GOV_HOSTS: ReadonlySet<string> = new Set([
  "kiifb.org",
  "www.kiifb.org",
  "gis.kiifb.org",
  "niyamasabha.org",
  "www.niyamasabha.org",
  "klaproceedings.niyamasabha.org",
  "sansad.in",
  "www.sansad.in",
  "keralarail.com",
  "www.keralarail.com",
  "kochimetro.org",
  "corporate.kochimetro.org",
  "watermetro.co.in",
  "www.watermetro.co.in",
  "vizhinjamport.in",
  "www.vizhinjamport.in",
  "prsindia.org",
  "www.prsindia.org",
  "openstreetmap.org",
  "www.openstreetmap.org",
  "krfb.org",
  "www.krfb.org",
  "web.rbdck.com",
  "supplycokerala.com",
  "www.supplycokerala.com",
  "vfpck.org",
  "www.vfpck.org",
  "keralapcb.glensserver.com",
  "aai.aero",
  "www.aai.aero",
  "cial.aero",
  "www.cial.aero",
  "kannurairport.aero",
  "www.kannurairport.aero",
  "keralamaritimeboard.org",
  "www.keralamaritimeboard.org",
  "suchitwamission.org",
  "www.suchitwamission.org",
  "onlineksrtcswift.com",
  "www.onlineksrtcswift.com",
  "keralartc.com",
  "www.keralartc.com",
  "cmccochin.org",
  "www.cmccochin.org",
]);

const BROKEN_LINK_REPORT_RE =
  /\b(?:broken\s+link|dead\s+link|404|link\s+not\s+working|site\s+down|url\s+broken)\b|ലിങ്ക്\s+പ്രവർത്തിക്കുന്നില്ല/i;

const SUSPECTED_MEDIA_TAMPER_RE =
  /\b(photoshop|gimp|lightroom|snapseed|picsart|canva|photopea|midjourney|stable[\s_-]*diffusion|dall[\s_-]?e|firefly|comfyui|trainedalgorithmicmedia|compositewithtrainedalgorithmicmedia|faceapp|c2pa)\b/i;

const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;

const DEFECT_FIELD_CHECK_TAGS: ReadonlySet<string> = new Set([
  "SURFACE_DAMAGED",
  "UNPAVED",
  "WORK_NOT_VISIBLE_AT_GPS",
  "STREETLIGHT_OUT",
  "WATERLOGGING",
]);

const ALLOWED_OFFICIAL_UPDATE_KEYS: ReadonlySet<string> = new Set([
  "id",
  "kind",
  "targetRecordId",
  "district",
  "submitterId",
  "summary",
  "sourceUrl",
  "sourceSha256",
  "waybackUrl",
  "verifiedAt",
  "approvals",
]);

/**
 * Verifies a URL is a safe HTTPS primary authoritative civic source (*.gov.in, *.nic.in,
 * or explicitly allowlisted statutory Kerala/Union/OSM portals), rejecting lookalike spoofs,
 * hijacked domains, news blogs, and social media links.
 */
export function isAuthoritativeSourceUrl(rawUrl: string): boolean {
  const safe = assertSafeUpstreamUrl(rawUrl, { forbidCaptchaGated: false });
  if (!safe.ok) return false;
  let host: string;
  try {
    host = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (OFFICIAL_AUTHORITATIVE_DOMAIN_RE.test(host)) return true;
  return AUTHORITATIVE_NON_GOV_HOSTS.has(host);
}

/**
 * Layer 2 Zero-Trust Intake Gate for public GitHub Issue submissions.
 * Enforces immediate DPDP PII quarantine, BNS Sec. 356 bilingual neutrality,
 * authoritative source domain checks, rate limiting, and new-account quorum escalation.
 */
export function evaluatePublicReportIntake(
  input: PublicReportIntakeInput,
): PublicReportIntakeResult {
  const combined = `${input.title}\n${input.body}`;
  const scrubbedBody = scrubPiiText(input.body);
  const scrubbedCombined = scrubPiiText(combined);
  const flags: string[] = [];
  let requiredQuorum = input.accountAgeDays < 30 ? 3 : 2;
  if (input.accountAgeDays < 30) {
    flags.push("new_account_strict_quorum");
  }

  if (scrubbedCombined !== combined) {
    return {
      decision: "quarantine_pii_lock",
      requiredQuorum,
      reasons: ["dpdp_pii_detected"],
      flags,
      scrubbedBody,
    };
  }

  if (!assertFactualCopy(combined)) {
    return {
      decision: "quarantine_non_factual",
      requiredQuorum,
      reasons: ["bns356_non_factual_copy"],
      flags,
      scrubbedBody,
    };
  }

  const maxPer24h = input.maxReportsPer24h ?? 3;
  if (input.openReportsLast24h >= maxPer24h) {
    return {
      decision: "rate_limited",
      requiredQuorum,
      reasons: ["rate_limit_exceeded"],
      flags,
      scrubbedBody,
    };
  }

  if (input.kind === "officer-change") {
    if (!input.officialUrl || !isAuthoritativeSourceUrl(input.officialUrl)) {
      return {
        decision: "reject_untrusted_source",
        requiredQuorum,
        reasons: ["untrusted_or_missing_primary_source_url"],
        flags,
        scrubbedBody,
      };
    }
  } else if (input.kind === "data-correction") {
    if (input.officialUrl) {
      if (!isAuthoritativeSourceUrl(input.officialUrl)) {
        return {
          decision: "reject_untrusted_source",
          requiredQuorum,
          reasons: ["untrusted_or_missing_primary_source_url"],
          flags,
          scrubbedBody,
        };
      }
    } else if (BROKEN_LINK_REPORT_RE.test(combined)) {
      flags.push("broken_link_manual_source_check");
      requiredQuorum = 3;
    } else {
      return {
        decision: "reject_untrusted_source",
        requiredQuorum,
        reasons: ["untrusted_or_missing_primary_source_url"],
        flags,
        scrubbedBody,
      };
    }
  }

  return {
    decision: "pass_to_machine_proof",
    requiredQuorum,
    reasons: [],
    flags,
    scrubbedBody,
  };
}

/**
 * Layer 3 Machine-Verified Panoramax STAC Proof.
 * Never trusts user-typed coordinates, timestamps, or JSON blur booleans; inspects live
 * server-side STAC metadata, flags EXIF backdating & edited/synthetic signatures, and
 * strips properties.exif (preventing Exif.Image.Artist reporter identity leaks).
 */
export function verifyPanoramaxStacProof(
  feature: PanoramaxStacFeature,
  ctx: PanoramaxStacCheckContext,
): PanoramaxStacProofResult {
  const reasons: string[] = [];
  const host = ctx.panoramaxHost.toLowerCase();
  if (!ALLOWED_PANORAMAX_HOSTS.has(host)) {
    reasons.push("untrusted_photo_host");
  }

  const uuid = String(feature.id ?? "");
  if (!UUID_V4_OR_GENERIC_RE.test(uuid)) {
    reasons.push("invalid_panoramax_uuid");
  }

  const props = feature.properties ?? {};
  if (props["geovisio:status"] !== "ready") {
    reasons.push("panoramax_blur_not_ready");
  }
  const vis = props["geovisio:visibility"];
  if (vis !== undefined && vis !== "anyone") {
    reasons.push("panoramax_picture_not_public");
  }

  const coords = feature.geometry?.coordinates;
  const lon = Array.isArray(coords) ? Number(coords[0]) : NaN;
  const lat = Array.isArray(coords) ? Number(coords[1]) : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !(lat >= 8.0 && lat <= 13.0 && lon >= 74.7 && lon <= 77.7)) {
    reasons.push("outside_kerala_bounds");
  }

  const evalCtx: FieldCheckEvaluationContext = {
    assetLat: ctx.assetLat,
    assetLon: ctx.assetLon,
    ...(ctx.assetLineCoords !== undefined ? { assetLineCoords: ctx.assetLineCoords } : {}),
    nowIso: ctx.nowIso,
    activeVerifierIds: new Set<string>(),
  };
  const maxDist = ctx.maxDistanceMeters ?? 50;
  const distanceMeters =
    Number.isFinite(lat) && Number.isFinite(lon)
      ? Math.round(minDistanceToAssetMeters(lat, lon, evalCtx) * 10) / 10
      : Infinity;
  if (distanceMeters > maxDist) {
    reasons.push("exceeds_max_asset_distance");
  }

  const rawAcc = props["quality:horizontal_accuracy"];
  const horizontalAccuracyMeters =
    typeof rawAcc === "number" && Number.isFinite(rawAcc) ? rawAcc : null;
  const maxAcc = ctx.maxHorizontalAccuracyMeters ?? 25;
  if (horizontalAccuracyMeters !== null && horizontalAccuracyMeters > maxAcc) {
    reasons.push("gps_horizontal_accuracy_too_coarse");
  }

  const capturedAt = typeof props.datetime === "string" ? props.datetime : "";
  const uploadedAt = typeof props.created === "string" ? props.created : "";
  const nowMs = Date.parse(ctx.nowIso);
  const capturedMs = Date.parse(capturedAt);
  const uploadedMs = Date.parse(uploadedAt);
  if (Number.isNaN(nowMs) || Number.isNaN(capturedMs) || capturedMs > nowMs + 5 * 60 * 1000) {
    reasons.push("invalid_or_future_capture_timestamp");
  }
  const maxDriftDays = ctx.maxExifDriftDays ?? 7;
  if (
    !Number.isNaN(capturedMs) &&
    !Number.isNaN(uploadedMs) &&
    Math.abs(uploadedMs - capturedMs) > maxDriftDays * 24 * 60 * 60 * 1000
  ) {
    reasons.push("exif_upload_drift_exceeds_limit");
  }

  const exifBlob = JSON.stringify({
    exif: props.exif ?? null,
    orientation: props["pers:interior_orientation"] ?? null,
    semantics: props.semantics ?? null,
  });
  if (SUSPECTED_MEDIA_TAMPER_RE.test(exifBlob)) {
    reasons.push("suspected_edited_or_synthetic_media");
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const rank = props["geovisio:rank_in_collection"];
  const inSequence = typeof rank === "number" && rank >= 1;

  return {
    ok: true,
    panoramaxUuid: uuid.toLowerCase(),
    panoramaxHost: host,
    lat,
    lon,
    distanceMeters,
    capturedAt,
    uploadedAt,
    horizontalAccuracyMeters,
    inSequence,
    panoramaxUrl: `https://${host}/api/pictures/${uuid.toLowerCase()}/hd.jpg`,
  };
}

function deterministicHash32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Deterministic randomized reviewer assignment (Sortition) enforcing cross-cohort and
 * out-of-district independence to prevent local collusion rings and buddy rubber-stamping.
 */
export function selectSortitionVerifiers(
  seed: string,
  targetDistrict: string | undefined,
  verifiers: ReadonlyArray<VerifierManifestEntry>,
  count = 3,
): VerifierManifestEntry[] {
  const active = verifiers.filter((v) => v.status !== "suspended");
  if (active.length === 0 || count <= 0) return [];

  const ranked = [...active].sort((a, b) => {
    const ha = deterministicHash32(`${seed}::${a.id}`);
    const hb = deterministicHash32(`${seed}::${b.id}`);
    return ha - hb || a.id.localeCompare(b.id);
  });

  const normDist = (targetDistrict ?? "").trim().toLowerCase();
  const selected: VerifierManifestEntry[] = [];
  const usedIds = new Set<string>();
  const usedCohorts = new Set<string>();

  const pickNext = (predicate: (v: VerifierManifestEntry) => boolean): boolean => {
    const found = ranked.find((v) => !usedIds.has(v.id) && predicate(v));
    if (!found) return false;
    selected.push(found);
    usedIds.add(found.id);
    if (found.cohort) usedCohorts.add(found.cohort.toLowerCase());
    return true;
  };

  // 1. Prioritize at least one out-of-district verifier first (blocks local capture/intimidation)
  if (normDist) {
    pickNext((v) => Boolean(v.district) && v.district!.toLowerCase() !== normDist);
    // 2. Pair with a local verifier from a DIFFERENT cohort when available
    if (selected.length < count) {
      pickNext(
        (v) =>
          Boolean(v.district) &&
          v.district!.toLowerCase() === normDist &&
          (!v.cohort || !usedCohorts.has(v.cohort.toLowerCase())),
      );
    }
  }

  // 3. Fill remaining slots prioritizing distinct cohorts first
  while (selected.length < count) {
    const pickedNewCohort = pickNext(
      (v) => !v.cohort || !usedCohorts.has(v.cohort.toLowerCase()),
    );
    if (!pickedNewCohort) {
      if (!pickNext(() => true)) break;
    }
  }

  return selected;
}

/**
 * Anti-Whitewash Conflict Detector: blocks contractors or coordinated squads from silently
 * clearing an active defect report via VERIFIED_INTACT within windowDays without 3-verifier review.
 */
export function checkAntiWhitewashConflict(
  candidate: { targetAssetId: string; tag: string; capturedAt: string },
  existingEntries: ReadonlyArray<{ id: string; targetAssetId: string; tag: string; capturedAt: string }>,
  windowDays = 30,
): { conflict: boolean; requiredQuorum: number; priorEntryId?: string; reason?: string } {
  if (candidate.tag !== "VERIFIED_INTACT") {
    return { conflict: false, requiredQuorum: 2 };
  }
  const candMs = Date.parse(candidate.capturedAt);
  if (Number.isNaN(candMs)) {
    return { conflict: false, requiredQuorum: 2 };
  }
  const windowMs = windowDays * 24 * 60 * 60 * 1000;
  for (const prev of existingEntries) {
    if (prev.targetAssetId !== candidate.targetAssetId) continue;
    if (!DEFECT_FIELD_CHECK_TAGS.has(prev.tag)) continue;
    const prevMs = Date.parse(prev.capturedAt);
    if (Number.isNaN(prevMs)) continue;
    if (candMs >= prevMs && candMs - prevMs <= windowMs) {
      return {
        conflict: true,
        requiredQuorum: 3,
        priorEntryId: prev.id,
        reason: "anti_whitewash_3_verifier_comparison_required",
      };
    }
  }
  return { conflict: false, requiredQuorum: 2 };
}

/**
 * Layer 2 Official Updates Ledger Validator (data/official-updates/*.json).
 * Enforces authoritative primary source URLs, cryptographic SHA-256 hashes, zero PII,
 * BNS Sec. 356 neutrality, and cross-cohort anti-collusion verifier quorum.
 */
export function validateOfficialUpdatesLedger(
  manifest: VerifiersManifest,
  entries: OfficialUpdateEntry[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (manifest.schemaVersion !== 1) errors.push("manifest:invalid_schema_version");
  if (manifest.quorum < 2) errors.push("manifest:quorum_below_minimum_2");

  const activeVerifiers = new Map<string, VerifierManifestEntry>();
  for (const v of manifest.verifiers) {
    if (!v.id) {
      errors.push("manifest:empty_verifier_id");
      continue;
    }
    if (v.status === "suspended") continue;
    activeVerifiers.set(v.id, v);
  }

  const seenIds = new Set<string>();
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") {
      errors.push("official_update:non_object");
      continue;
    }
    for (const key of Object.keys(entry as unknown as Record<string, unknown>)) {
      if (!ALLOWED_OFFICIAL_UPDATE_KEYS.has(key)) {
        errors.push(`official_update:${entry.id || "unknown"}:unexpected_key:${key}`);
      }
    }
    if (!entry.id || !SAFE_ID_TOKEN_RE.test(entry.id) || seenIds.has(entry.id)) {
      errors.push(`official_update:${entry.id || "unknown"}:duplicate_or_invalid_id`);
    }
    seenIds.add(entry.id);

    if (!isAuthoritativeSourceUrl(entry.sourceUrl)) {
      errors.push(`official_update:${entry.id}:untrusted_source_url`);
    }
    if (!SHA256_HEX_RE.test(entry.sourceSha256)) {
      errors.push(`official_update:${entry.id}:invalid_source_sha256`);
    }
    if (entry.waybackUrl && !entry.waybackUrl.startsWith("https://web.archive.org/web/")) {
      errors.push(`official_update:${entry.id}:invalid_wayback_url`);
    }
    const serialized = JSON.stringify(entry);
    if (scrubPiiText(serialized) !== serialized) {
      errors.push(`official_update:${entry.id}:contains_unredacted_pii`);
    }
    if (!assertFactualCopy(entry.summary)) {
      errors.push(`official_update:${entry.id}:violates_bns356_factual_copy`);
    }

    const validIds = new Set<string>();
    const validCohorts = new Set<string>();
    for (const app of entry.approvals ?? []) {
      const v = activeVerifiers.get(app.verifierId);
      if (!v) {
        errors.push(`official_update:${entry.id}:unregistered_or_suspended_verifier:${app.verifierId}`);
        continue;
      }
      if (!app.signedCommit) {
        errors.push(`official_update:${entry.id}:unsigned_verifier_commit:${app.verifierId}`);
        continue;
      }
      if (app.verifierId === entry.submitterId) {
        errors.push(`official_update:${entry.id}:submitter_cannot_self_verify`);
        continue;
      }
      validIds.add(app.verifierId);
      if (v.cohort) validCohorts.add(v.cohort.toLowerCase());
    }
    if (validIds.size < manifest.quorum) {
      errors.push(`official_update:${entry.id}:insufficient_distinct_verifier_quorum`);
    }
    if (manifest.requireCrossCohort && validCohorts.size < 2) {
      errors.push(`official_update:${entry.id}:same_cohort_collusion_blocked`);
    }
  }

  return { valid: errors.length === 0, errors };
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
  const verifierCohorts = new Map<string, string>();
  const seenManifestIds = new Set<string>();
  for (const v of manifest.verifiers) {
    if (!v.id || seenManifestIds.has(v.id)) {
      errors.push(`manifest:duplicate_or_empty_verifier:${v.id}`);
      continue;
    }
    seenManifestIds.add(v.id);
    if (v.status === "suspended") continue;
    activeVerifierIds.add(v.id);
    if (v.district) {
      verifierDistricts.set(v.id, v.district);
    }
    if (v.cohort) {
      verifierCohorts.set(v.id, v.cohort.toLowerCase());
    }
  }

  const silenceSet = new Set(manifest.electionSilenceConstituencies);
  const seenEntryIds = new Set<string>();
  const antiWhitewashDays = manifest.antiWhitewashWindowDays ?? 30;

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

    const whitewash = checkAntiWhitewashConflict(
      entry,
      entries.filter((other) => other.id !== entry.id),
      antiWhitewashDays,
    );
    const effectiveQuorum = Math.max(manifest.quorum, whitewash.requiredQuorum);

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
      minQuorum: effectiveQuorum,
      electionSilenceConstituencies: silenceSet,
      maxDistanceMeters: manifest.maxDistanceMeters,
      stalenessDays: manifest.stalenessDays,
    });
    if (!res.accepted) {
      errors.push(`entry:${entry.id}:${res.reasons.join(",")}`);
    }

    if (manifest.requireCrossCohort) {
      const cohorts = new Set<string>();
      for (const app of entry.approvals ?? []) {
        const c = verifierCohorts.get(app.verifierId);
        if (c) cohorts.add(c);
      }
      if (cohorts.size < 2) {
        errors.push(`entry:${entry.id}:same_cohort_collusion_blocked`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export interface OpenMeteoModelSample {
  current?: Record<string, unknown>;
  hourly?: Record<string, number[]>;
  daily?: Record<string, number[]>;
}

export interface DistrictWeatherConsensusInput {
  models: Array<OpenMeteoModelSample | undefined>;
  istHour: number;
  rawMetar: string;
  isAirportDistrict?: boolean;
}

export interface DistrictWeatherConsensusResult {
  tempC: number | null;
  cloudPct: number | null;
  rainMm: number;
  next6hRainMm: number;
  todayRainMm: number;
  rainProbPct: number;
  todayRainProbPct: number;
  peakRainHourIst: string | null;
  isRaining: boolean;
  windKmh: number | null;
  windDirDeg: number;
}

function medianOf(values: number[]): number {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (clean.length === 0) return 0;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 1 ? clean[mid]! : (clean[mid - 1]! + clean[mid]!) / 2;
}

export function metarCloudPct(raw: string): number | null {
  if (!raw) return null;
  if (/\bOVC\d{3}/.test(raw)) return 95;
  if (/\bBKN\d{3}/.test(raw)) return 75;
  if (/\bSCT\d{3}/.test(raw)) return 45;
  if (/\bFEW\d{3}/.test(raw)) return 20;
  if (/\b(?:CAVOK|SKC|CLR|NSC)\b/.test(raw)) return 5;
  return null;
}

/**
 * Multi-model (ECMWF + GFS + ICON) median consensus calibrated against live airport METAR ground
 * observations. Rejects single-model tropical drizzle noise and distant evening probabilities so
 * sunny Kerala afternoons never display false-positive active rain across all 14 districts.
 */
export function computeDistrictWeatherConsensus(
  input: DistrictWeatherConsensusInput,
): DistrictWeatherConsensusResult {
  const activeModels = input.models.filter((m): m is OpenMeteoModelSample => Boolean(m));
  const primaryCur = activeModels[0]?.current ?? {};
  const istHour = Math.min(23, Math.max(0, Math.floor(input.istHour)));
  const rawMetar = input.rawMetar ?? "";

  const curPrecip = (c: Record<string, unknown> | undefined): number =>
    Math.max(
      typeof c?.precipitation === "number" ? c.precipitation : 0,
      typeof c?.rain === "number" ? c.rain : 0,
      typeof c?.showers === "number" ? c.showers : 0,
    );

  const modelCurRains = activeModels.map((m) => curPrecip(m.current));
  const medianCurRain = medianOf(modelCurRains);
  const modelsRainingCount = modelCurRains.filter((v) => v >= 0.8).length;
  const modelsWmoRainCount = activeModels.filter(
    (m) => typeof m.current?.weather_code === "number" && m.current.weather_code >= 61,
  ).length;

  // Exclude "VC" (in the vicinity, 8-16 km away) and dry "TS" without precipitation
  const metarRain = /(?:\s|^)(?:\+|-)?(?:RA|DZ|SHRA|TSRA|GR|GS)\b/.test(rawMetar);
  const metarDryClearSky =
    Boolean(rawMetar) &&
    !metarRain &&
    /\b(?:CAVOK|SKC|CLR|NSC|FEW\d{3}|SCT\d{3})\b/.test(rawMetar) &&
    !/\b(?:OVC|BKN)\d{3}/.test(rawMetar);

  let isRaining = false;
  let rainMm = 0;
  if (metarRain) {
    isRaining = true;
    rainMm = Number(Math.max(0.5, medianCurRain, ...modelCurRains).toFixed(1));
  } else if (metarDryClearSky && medianCurRain < 1.5) {
    isRaining = false;
    rainMm = 0;
  } else if (
    (modelsRainingCount >= 2 && medianCurRain >= 0.8) ||
    medianCurRain >= 1.5 ||
    (modelsWmoRainCount >= 2 && medianCurRain >= 0.8)
  ) {
    isRaining = true;
    rainMm = Number(medianCurRain.toFixed(1));
  }

  const next3hProbs: number[] = [];
  const next6hTotals: number[] = [];
  const dailyTotals: number[] = [];
  const dailyProbs: number[] = [];
  for (const m of activeModels) {
    const hrProbs = (m.hourly?.precipitation_probability ?? [])
      .slice(istHour, Math.min(24, istHour + 3))
      .filter((v): v is number => typeof v === "number");
    if (hrProbs.length > 0) next3hProbs.push(Math.max(...hrProbs));

    const hrPrecip = (m.hourly?.precipitation ?? []).slice(istHour, Math.min(24, istHour + 6));
    if (hrPrecip.length > 0) {
      next6hTotals.push(hrPrecip.reduce((acc, v) => acc + (typeof v === "number" ? v : 0), 0));
    }
    const daySum = m.daily?.precipitation_sum?.[0];
    if (typeof daySum === "number") dailyTotals.push(daySum);
    const dayProb = m.daily?.precipitation_probability_max?.[0];
    if (typeof dayProb === "number") dailyProbs.push(dayProb);
  }

  const rainProbPct = Math.round(medianOf(next3hProbs));
  const next6hRainMm = Number(medianOf(next6hTotals).toFixed(1));
  const todayRainMm = Number(medianOf(dailyTotals).toFixed(1));
  const todayRainProbPct = Math.round(Math.max(rainProbPct, medianOf(dailyProbs)));

  let peakHr = -1;
  let peakVal = 0;
  for (let h = istHour; h < 24; h++) {
    const samples = activeModels
      .map((m) => m.hourly?.precipitation?.[h])
      .filter((v): v is number => typeof v === "number");
    const med = medianOf(samples);
    if (med > peakVal) {
      peakVal = med;
      peakHr = h;
    }
  }
  const peakRainHourIst = peakVal >= 0.5 && peakHr >= 0 ? `${String(peakHr).padStart(2, "0")}:00 IST` : null;

  const modelClouds = activeModels
    .map((m) => m.current?.cloud_cover)
    .filter((v): v is number => typeof v === "number");
  const mCloud = metarCloudPct(rawMetar);
  let cloudPct: number | null = modelClouds.length > 0 ? Math.round(medianOf(modelClouds)) : null;
  if (cloudPct !== null && mCloud !== null) {
    const metarWeight = input.isAirportDistrict ? 0.65 : 0.45;
    cloudPct = Math.round(cloudPct * (1 - metarWeight) + mCloud * metarWeight);
  } else if (mCloud !== null) {
    cloudPct = mCloud;
  }

  return {
    tempC: typeof primaryCur.temperature_2m === "number" ? Math.round(primaryCur.temperature_2m) : null,
    cloudPct,
    rainMm,
    next6hRainMm,
    todayRainMm,
    rainProbPct,
    todayRainProbPct,
    peakRainHourIst,
    isRaining,
    windKmh: typeof primaryCur.wind_speed_10m === "number" ? Math.round(primaryCur.wind_speed_10m) : null,
    windDirDeg: typeof primaryCur.wind_direction_10m === "number" ? Math.round(primaryCur.wind_direction_10m) : 250,
  };
}

export const PINNED_POSTHOG_INGEST_HOSTS: ReadonlySet<string> = new Set(["eu.i.posthog.com"]);

export type AllowedClientTelemetryEvent =
  | "$exception"
  | "$web_vitals"
  | "ashareeri_map_ready"
  | "ashareeri_layer_toggled"
  | "ashareeri_locale_changed"
  | "ashareeri_rti_printed"
  | "ashareeri_client_fetch_issue"
  | "ashareeri_jank_summary"
  | "ashareeri_search_health"
  | "ashareeri_district_explored"
  | "ashareeri_data_fetch_summary"
  | "ashareeri_view_changed";

export const ALLOWED_CLIENT_TELEMETRY_EVENTS: ReadonlySet<AllowedClientTelemetryEvent> = new Set([
  "$exception",
  "$web_vitals",
  "ashareeri_map_ready",
  "ashareeri_layer_toggled",
  "ashareeri_locale_changed",
  "ashareeri_rti_printed",
  "ashareeri_client_fetch_issue",
  "ashareeri_jank_summary",
  "ashareeri_search_health",
  "ashareeri_district_explored",
  "ashareeri_data_fetch_summary",
  "ashareeri_view_changed",
]);

export interface SanitizedPostHogEvent {
  event: AllowedClientTelemetryEvent | "$csp_violation" | "ashareeri_edge_api_issue";
  distinct_id: string;
  timestamp: string;
  properties: Record<string, unknown>;
}

export interface ClientTelemetryBatchSummary {
  total: number;
  exceptions: number;
  vitals: number;
  interactions: number;
}

export type SanitizeClientTelemetryResult =
  | {
      ok: true;
      events: SanitizedPostHogEvent[];
      summary: ClientTelemetryBatchSummary;
    }
  | {
      ok: false;
      reason: string;
    };

export type SanitizeCspReportResult =
  | {
      ok: true;
      event: SanitizedPostHogEvent;
    }
  | {
      ok: false;
      reason: string;
    };

const SAFE_LAYER_ID_RE = /^[a-z0-9-]{2,40}$/;
const SAFE_COUNTRY_CODE_RE = /^[A-Z]{2}$/;
const SAFE_REGION_CODE_RE = /^[A-Z0-9]{1,3}$/;
const SAFE_REGION_NAME_RE = /^[A-Za-z -]{2,48}$/;
const SAFE_EDGE_COLO_RE = /^[A-Z]{3,4}$/;
const SAFE_RELEASE_VERSION_RE = /^[A-Za-z0-9._-]{1,40}$/;
const CLOSED_RESOURCE_BUCKET_PATTERN =
  "(?:\\/data\\/[a-z0-9._-]{1,48}\\.(?:json|geojson)|\\/api\\/(?:health|geocode|reverse|telemetry|radar|kerala-weather|imd-radar|skycam|poi-photo|flights|flight-route|airport-flights|marine|pwd\\/dlp|pwd\\/mvt)|tile:(?:openfreemap|pwd-mvt|satellite|terrain|openseamap|radar))";
const SAFE_RESOURCE_BUCKET_RE = new RegExp(`^${CLOSED_RESOURCE_BUCKET_PATTERN}$`);
const CLOSED_KERALA_DISTRICT_PATTERN =
  "(?:thiruvananthapuram|kollam|pathanamthitta|alappuzha|kottayam|idukki|ernakulam|thrissur|palakkad|malappuram|kozhikode|wayanad|kannur|kasaragod)";
const SAFE_BREADCRUMB_STEP_RE = new RegExp(
  `^(?:map:ready:(?:vector|satellite)|layer:[a-z0-9-]{2,40}:(?:on|off)|preset:(?:all|none|default)|locale:(?:en|ml)|view:(?:daylight|tactical|vector|satellite|terrain|globe)|rti:print:(?:en|ml)|district:${CLOSED_KERALA_DISTRICT_PATTERN}|fetch_err:${CLOSED_RESOURCE_BUCKET_PATTERN}:\\d{1,3})$`,
);
const SAFE_ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;
const SAFE_CSP_DIRECTIVE_RE = /^[a-z-]{3,40}$/;
const ALLOWED_KERALA_DISTRICTS = new Set([
  "thiruvananthapuram",
  "kollam",
  "pathanamthitta",
  "alappuzha",
  "kottayam",
  "idukki",
  "ernakulam",
  "thrissur",
  "palakkad",
  "malappuram",
  "kozhikode",
  "wayanad",
  "kannur",
  "kasaragod",
]);
const ALLOWED_ENTITY_KINDS = new Set([
  "ward",
  "lsgi",
  "taluk",
  "road",
  "kiifb",
  "dam",
  "airport",
  "maritime",
  "ksrtc",
  "industry",
  "university",
  "ecology",
  "forest",
  "festival",
  "landslide",
  "camera",
  "weather",
  "aircraft",
  "place",
  "district",
]);
const ALLOWED_EDGE_API_BUCKETS = new Set([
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
  "/api/pwd/dlp",
  "/api/pwd/mvt",
  "/api/not_found",
]);
const ALLOWED_VITAL_TARGETS = new Set([
  "map-canvas",
  "layer-rail",
  "inspector",
  "top-nav",
  "search-bar",
  "footer",
  "document",
]);
const ALLOWED_NET_TYPES = new Set(["slow-2g", "2g", "3g", "4g", "unknown"]);
const ALLOWED_CPU_BUCKETS = new Set(["1-2", "3-4", "5-8", "9+"]);
const ALLOWED_FAILURE_KINDS = new Set(["http_error", "timeout_or_network", "slow_response"]);
const ALLOWED_RESULT_BUCKETS = new Set(["0", "1-3", "4+"]);

function extractOriginHostname(publicOrigin: string): string {
  try {
    return new URL(publicOrigin).hostname || "ashareeri.tinkeringdao.dev";
  } catch {
    return "ashareeri.tinkeringdao.dev";
  }
}

function attachEdgeGeoProps(
  props: Record<string, unknown>,
  countryCode?: string,
  edgeColo?: string,
  regionCode?: string,
  regionName?: string,
): void {
  const cc = typeof countryCode === "string" ? countryCode.trim().toUpperCase() : "";
  if (SAFE_COUNTRY_CODE_RE.test(cc) && cc !== "XX" && cc !== "T1") {
    props.country_code = cc;
    props.$geoip_country_code = cc;
    const rc = typeof regionCode === "string" ? regionCode.trim().toUpperCase() : "";
    if (SAFE_REGION_CODE_RE.test(rc)) {
      props.region_code = `${cc}-${rc}`;
      props.$geoip_subdivision_1_code = rc;
    }
    const rn = typeof regionName === "string" ? regionName.trim() : "";
    if (SAFE_REGION_NAME_RE.test(rn)) {
      props.$geoip_subdivision_1_name = rn;
    }
  }
  const colo = typeof edgeColo === "string" ? edgeColo.trim().toUpperCase() : "";
  if (SAFE_EDGE_COLO_RE.test(colo)) {
    props.edge_colo = colo;
  }
}

function sanitizeBoundedMs(val: unknown): number | undefined {
  if (typeof val === "number" && Number.isFinite(val) && val >= 0 && val <= 600_000) {
    return Math.round(val);
  }
  return undefined;
}

function sanitizeTelemetryPathname(_rawPathname: unknown): string {
  // Ashareeri is a single-route SPA (`/`). Clamping client & CSP document pathnames strictly
  // to `"/"` guarantees no forged `/ward/G07012` or `/9.9312/76.2673` path ever enters PostHog.
  return "/";
}

function sanitizeEdgeRouteBucket(rawRoute: unknown): string {
  if (typeof rawRoute !== "string") return "/api/not_found";
  const trimmed = rawRoute.trim().split(/[?#]/, 1)[0] ?? "";
  if (ALLOWED_EDGE_API_BUCKETS.has(trimmed)) return trimmed;
  if (trimmed.startsWith("/api/pwd/dlp/")) return "/api/pwd/dlp";
  if (trimmed.startsWith("/api/pwd/mvt/")) return "/api/pwd/mvt";
  return "/api/not_found";
}

function sanitizeStackFrameFilename(rawFilename: unknown): string {
  if (typeof rawFilename !== "string" || !rawFilename.trim()) return "<anonymous>";
  const trimmed = rawFilename.trim();
  let pathOnly = trimmed;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      pathOnly = new URL(trimmed).pathname;
    } catch {
      pathOnly = trimmed.split(/[?#]/, 1)[0] ?? "<anonymous>";
    }
  } else {
    pathOnly = trimmed.split(/[?#]/, 1)[0] ?? "<anonymous>";
  }
  return scrubPiiText(pathOnly).slice(0, 120) || "<anonymous>";
}

/**
 * Deterministic GDPR / § 25 TDDDG / DPDP Act 2023 allowlist sanitizer for same-origin
 * client crash, Web Vitals, and coarse layer telemetry prior to PostHog EU ingestion.
 * Enforces `$ip: null`, `$process_person_profile: false`, zero coordinates/queries/ward IDs,
 * and `scrubPiiText` across all exception strings and stack frames.
 */
export function sanitizeClientTelemetryBatch(
  rawBodyText: string,
  opts?: {
    maxBytes?: number;
    maxEvents?: number;
    publicOrigin?: string;
    countryCode?: string;
    regionCode?: string;
    regionName?: string;
    edgeColo?: string;
  },
): SanitizeClientTelemetryResult {
  const maxBytes = opts?.maxBytes ?? 32_768;
  const maxEvents = opts?.maxEvents ?? 20;
  const publicOrigin = (opts?.publicOrigin ?? "https://ashareeri.tinkeringdao.dev").replace(/\/+$/, "");
  const publicHost = extractOriginHostname(publicOrigin);

  if (typeof rawBodyText !== "string" || rawBodyText.length === 0) {
    return { ok: false, reason: "empty_body" };
  }
  if (new TextEncoder().encode(rawBodyText).byteLength > maxBytes) {
    return { ok: false, reason: "payload_too_large" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBodyText);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: "invalid_batch_object" };
  }
  const rawEvents = (parsed as { events?: unknown }).events;
  if (!Array.isArray(rawEvents) || rawEvents.length === 0 || rawEvents.length > maxEvents) {
    return { ok: false, reason: "invalid_events_array" };
  }

  const nowIso = new Date().toISOString();
  const sanitizedEvents: SanitizedPostHogEvent[] = [];
  const summary: ClientTelemetryBatchSummary = {
    total: 0,
    exceptions: 0,
    vitals: 0,
    interactions: 0,
  };

  for (const rawEv of rawEvents) {
    if (!rawEv || typeof rawEv !== "object" || Array.isArray(rawEv)) {
      return { ok: false, reason: "invalid_event_item" };
    }
    const ev = rawEv as Record<string, unknown>;
    const eventName = typeof ev.event === "string" ? ev.event : "";
    if (!ALLOWED_CLIENT_TELEMETRY_EVENTS.has(eventName as AllowedClientTelemetryEvent)) {
      return { ok: false, reason: "disallowed_event_name" };
    }
    const typedName = eventName as AllowedClientTelemetryEvent;

    const rawDistinct = typeof ev.distinct_id === "string" ? ev.distinct_id.trim() : "";
    const distinctId = UUID_V4_OR_GENERIC_RE.test(rawDistinct)
      ? rawDistinct.toLowerCase()
      : (globalThis.crypto?.randomUUID?.() ?? "00000000-0000-4000-8000-000000000000");

    const cleanPath = sanitizeTelemetryPathname(ev.pathname);
    const props: Record<string, unknown> = {
      distinct_id: distinctId,
      $process_person_profile: false,
      $ip: null,
      $geoip_disable: true,
      $lib: "ashareeri-edge-telemetry",
      $host: publicHost,
      $pathname: cleanPath,
      $current_url: `${publicOrigin}${cleanPath}`,
    };
    attachEdgeGeoProps(props, opts?.countryCode, opts?.edgeColo, opts?.regionCode, opts?.regionName);

    if (typeof ev.release_version === "string" && SAFE_RELEASE_VERSION_RE.test(ev.release_version.trim())) {
      const ver = ev.release_version.trim();
      props.$app_version = ver;
      props.$lib_version = ver;
    }
    if (typeof ev.layer_id === "string" && SAFE_LAYER_ID_RE.test(ev.layer_id)) {
      props.layer_id = ev.layer_id;
    }
    if (typeof ev.enabled === "boolean") {
      props.enabled = ev.enabled;
    }
    if (ev.preset_mode === "all" || ev.preset_mode === "none" || ev.preset_mode === "default") {
      props.preset_mode = ev.preset_mode;
    }
    if (ev.locale === "en" || ev.locale === "ml") {
      props.locale = ev.locale;
    }
    if (ev.theme === "daylight" || ev.theme === "light" || ev.theme === "dark" || ev.theme === "tactical") {
      props.theme = ev.theme;
    }
    if (ev.basemap === "vector" || ev.basemap === "satellite") {
      props.basemap = ev.basemap;
    }
    if (
      ev.view_toggle === "theme" ||
      ev.view_toggle === "basemap" ||
      ev.view_toggle === "terrain" ||
      ev.view_toggle === "globe"
    ) {
      props.view_toggle = ev.view_toggle;
    }
    if (
      ev.metric_name === "LCP" ||
      ev.metric_name === "CLS" ||
      ev.metric_name === "INP" ||
      ev.metric_name === "FCP" ||
      ev.metric_name === "TTFB"
    ) {
      props.metric_name = ev.metric_name;
      if (
        typeof ev.metric_value === "number" &&
        Number.isFinite(ev.metric_value) &&
        ev.metric_value >= 0 &&
        ev.metric_value <= 600_000
      ) {
        props.metric_value = Math.round(ev.metric_value * 1000) / 1000;
        props[`$web_vitals_${ev.metric_name}_value`] = props.metric_value;
      }
    }
    if (ev.metric_rating === "good" || ev.metric_rating === "needs-improvement" || ev.metric_rating === "poor") {
      props.metric_rating = ev.metric_rating;
    }
    if (typeof ev.vital_target === "string" && ALLOWED_VITAL_TARGETS.has(ev.vital_target)) {
      props.vital_target = ev.vital_target;
    }
    if (typeof ev.net_type === "string" && ALLOWED_NET_TYPES.has(ev.net_type)) {
      props.net_type = ev.net_type;
    }
    if (ev.mem_gb_bucket === 1 || ev.mem_gb_bucket === 2 || ev.mem_gb_bucket === 4 || ev.mem_gb_bucket === 8) {
      props.mem_gb_bucket = ev.mem_gb_bucket;
    }
    if (typeof ev.cpu_bucket === "string" && ALLOWED_CPU_BUCKETS.has(ev.cpu_bucket)) {
      props.cpu_bucket = ev.cpu_bucket;
    }

    const durMs = sanitizeBoundedMs(ev.duration_ms);
    if (durMs !== undefined) props.duration_ms = durMs;
    const dnsMs = sanitizeBoundedMs(ev.dns_ms);
    if (dnsMs !== undefined) props.dns_ms = dnsMs;
    const tcpTlsMs = sanitizeBoundedMs(ev.tcp_tls_ms);
    if (tcpTlsMs !== undefined) props.tcp_tls_ms = tcpTlsMs;
    const ttfbMs = sanitizeBoundedMs(ev.ttfb_ms);
    if (ttfbMs !== undefined) props.ttfb_ms = ttfbMs;
    const domParseMs = sanitizeBoundedMs(ev.dom_parse_ms);
    if (domParseMs !== undefined) props.dom_parse_ms = domParseMs;
    const mapLoadMs = sanitizeBoundedMs(ev.map_load_ms);
    if (mapLoadMs !== undefined) props.map_load_ms = mapLoadMs;

    if (typeof ev.layer_count === "number" && Number.isInteger(ev.layer_count) && ev.layer_count >= 0 && ev.layer_count <= 64) {
      props.layer_count = ev.layer_count;
    }
    if (ev.viewport_class === "mobile" || ev.viewport_class === "tablet" || ev.viewport_class === "desktop") {
      props.viewport_class = ev.viewport_class;
      props.$device_type =
        ev.viewport_class === "mobile" ? "Mobile" : ev.viewport_class === "tablet" ? "Tablet" : "Desktop";
    }
    if (typeof ev.webgl_reason === "string" && ev.webgl_reason.trim()) {
      props.webgl_reason = scrubPiiText(ev.webgl_reason.trim()).slice(0, 120);
    }

    if (typedName === "ashareeri_client_fetch_issue") {
      if (typeof ev.resource_bucket === "string" && SAFE_RESOURCE_BUCKET_RE.test(ev.resource_bucket)) {
        props.resource_bucket = ev.resource_bucket;
      }
      if (typeof ev.http_status === "number" && Number.isInteger(ev.http_status) && ev.http_status >= 0 && ev.http_status <= 599) {
        props.http_status = ev.http_status;
      }
      if (typeof ev.failure_kind === "string" && ALLOWED_FAILURE_KINDS.has(ev.failure_kind)) {
        props.failure_kind = ev.failure_kind;
      }
    }

    if (typedName === "ashareeri_jank_summary") {
      if (typeof ev.long_task_count === "number" && Number.isInteger(ev.long_task_count) && ev.long_task_count >= 0 && ev.long_task_count <= 10_000) {
        props.long_task_count = ev.long_task_count;
      }
      const maxLongMs = sanitizeBoundedMs(ev.max_long_task_ms);
      if (maxLongMs !== undefined) props.max_long_task_ms = maxLongMs;
    }

    if (typedName === "ashareeri_search_health") {
      if (typeof ev.result_bucket === "string" && ALLOWED_RESULT_BUCKETS.has(ev.result_bucket)) {
        props.result_bucket = ev.result_bucket;
      }
    }

    if (typedName === "ashareeri_district_explored") {
      const dist = typeof ev.kerala_district === "string" ? ev.kerala_district.trim().toLowerCase() : "";
      if (!ALLOWED_KERALA_DISTRICTS.has(dist)) {
        return { ok: false, reason: "invalid_kerala_district" };
      }
      props.kerala_district = dist;
      const ek = typeof ev.entity_kind === "string" ? ev.entity_kind.trim().toLowerCase() : "";
      if (ALLOWED_ENTITY_KINDS.has(ek)) {
        props.entity_kind = ek;
      }
    }

    if (typedName === "ashareeri_data_fetch_summary") {
      if (typeof ev.datasets_ok === "number" && Number.isInteger(ev.datasets_ok) && ev.datasets_ok >= 0 && ev.datasets_ok <= 64) {
        props.datasets_ok = ev.datasets_ok;
      }
      if (typeof ev.datasets_failed === "number" && Number.isInteger(ev.datasets_failed) && ev.datasets_failed >= 0 && ev.datasets_failed <= 64) {
        props.datasets_failed = ev.datasets_failed;
      }
      const totFetchMs = sanitizeBoundedMs(ev.total_fetch_ms);
      if (totFetchMs !== undefined) props.total_fetch_ms = totFetchMs;
      const maxFetchMs = sanitizeBoundedMs(ev.max_fetch_ms);
      if (maxFetchMs !== undefined) props.max_fetch_ms = maxFetchMs;
      if (typeof ev.slowest_resource === "string" && SAFE_RESOURCE_BUCKET_RE.test(ev.slowest_resource)) {
        props.slowest_resource = ev.slowest_resource;
      }
    }

    if (typedName === "$exception") {
      const cleanType =
        scrubPiiText(typeof ev.exception_type === "string" ? ev.exception_type.trim() : "Error").slice(0, 80) ||
        "Error";
      const cleanValue =
        scrubPiiText(
          typeof ev.exception_value === "string" ? ev.exception_value.trim() : "Unhandled client exception",
        ).slice(0, 300) || "Unhandled client exception";
      const handled = Boolean(ev.handled);
      const rawFrames = Array.isArray(ev.frames) ? ev.frames.slice(0, 15) : [];
      const cleanFrames = rawFrames
        .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === "object" && !Array.isArray(f)))
        .map((f) => {
          const frame: Record<string, unknown> = {
            platform: "custom",
            lang: "javascript",
            filename: sanitizeStackFrameFilename(f.filename),
            function:
              scrubPiiText(typeof f.function === "string" ? f.function.trim() : "<anonymous>").slice(0, 80) ||
              "<anonymous>",
          };
          if (typeof f.lineno === "number" && Number.isInteger(f.lineno) && f.lineno > 0 && f.lineno <= 1_000_000) {
            frame.lineno = f.lineno;
          }
          if (typeof f.colno === "number" && Number.isInteger(f.colno) && f.colno > 0 && f.colno <= 1_000_000) {
            frame.colno = f.colno;
          }
          return frame;
        });

      const rawSteps = Array.isArray(ev.steps) ? ev.steps.slice(-10) : [];
      const cleanSteps = rawSteps
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object" && !Array.isArray(s)))
        .map((s) => {
          const stepStr = typeof s.step === "string" ? s.step.trim() : "";
          const rawTs = typeof s.ts === "string" ? s.ts.trim() : "";
          const stepTs = SAFE_ISO_TIMESTAMP_RE.test(rawTs) ? rawTs : nowIso;
          return { stepStr, stepTs };
        })
        .filter((item) => SAFE_BREADCRUMB_STEP_RE.test(item.stepStr))
        .map((item) => ({ $message: item.stepStr, $timestamp: item.stepTs, $level: "info" }));

      props.$exception_type = cleanType;
      props.$exception_message = cleanValue;
      props.$exception_level = handled ? "warning" : "error";
      if (cleanSteps.length > 0) {
        props.$exception_steps = cleanSteps;
      }
      props.$exception_list = [
        {
          type: cleanType,
          value: cleanValue,
          mechanism: { handled, synthetic: false },
          stacktrace: { type: "raw", frames: cleanFrames },
        },
      ];
    }

    sanitizedEvents.push({
      event: typedName,
      distinct_id: distinctId,
      timestamp: nowIso,
      properties: props,
    });

    summary.total += 1;
    if (typedName === "$exception") summary.exceptions += 1;
    else if (
      typedName === "$web_vitals" ||
      typedName === "ashareeri_map_ready" ||
      typedName === "ashareeri_jank_summary" ||
      typedName === "ashareeri_data_fetch_summary"
    ) {
      summary.vitals += 1;
    } else {
      summary.interactions += 1;
    }
  }

  return {
    ok: true,
    events: sanitizedEvents,
    summary,
  };
}

function sanitizeCspBlockedHost(rawBlockedUri: unknown): string {
  if (typeof rawBlockedUri !== "string" || !rawBlockedUri.trim()) return "unknown";
  const trimmed = rawBlockedUri.trim().toLowerCase();
  if (
    trimmed === "inline" ||
    trimmed === "eval" ||
    trimmed === "wasm-eval" ||
    trimmed === "data" ||
    trimmed === "blob" ||
    trimmed === "self" ||
    trimmed === "about"
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("data:")) return "data";
  if (trimmed.startsWith("blob:")) return "blob";
  if (trimmed.startsWith("about:")) return "about";
  if (trimmed.startsWith("javascript:")) return "inline";
  if (
    trimmed.startsWith("chrome-extension:") ||
    trimmed.startsWith("moz-extension:") ||
    trimmed.startsWith("safari-extension:") ||
    trimmed.startsWith("safari-web-extension:")
  ) {
    return "browser-extension";
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== "https:" &&
      parsed.protocol !== "http:" &&
      parsed.protocol !== "wss:" &&
      parsed.protocol !== "ws:"
    ) {
      return "unknown";
    }
    const rawHost = parsed.hostname.toLowerCase();
    if (!rawHost || isPrivateOrReservedHost(rawHost)) {
      return "unknown";
    }
    const host = rawHost.replace(/[^a-z0-9.-]/g, "").slice(0, 80);
    return host || "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Sanitizes browser `Content-Security-Policy` violation payloads (`report-uri /api/csp-report`)
 * into IP-stripped, hostname-only PostHog `$csp_violation` events (`LEGAL.md` § 7).
 */
export function sanitizeCspViolationReport(
  rawBodyText: string,
  opts?: {
    maxBytes?: number;
    publicOrigin?: string;
    countryCode?: string;
    regionCode?: string;
    regionName?: string;
    edgeColo?: string;
  },
): SanitizeCspReportResult {
  const maxBytes = opts?.maxBytes ?? 16_384;
  const publicOrigin = (opts?.publicOrigin ?? "https://ashareeri.tinkeringdao.dev").replace(/\/+$/, "");
  const publicHost = extractOriginHostname(publicOrigin);

  if (typeof rawBodyText !== "string" || rawBodyText.length === 0) {
    return { ok: false, reason: "empty_body" };
  }
  if (new TextEncoder().encode(rawBodyText).byteLength > maxBytes) {
    return { ok: false, reason: "payload_too_large" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBodyText);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }

  let reportObj: Record<string, unknown> | null = null;
  if (Array.isArray(parsed) && parsed.length > 0) {
    const first = parsed[0] as Record<string, unknown> | undefined;
    if (first && typeof first.body === "object" && first.body && !Array.isArray(first.body)) {
      reportObj = first.body as Record<string, unknown>;
    }
  } else if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const root = parsed as Record<string, unknown>;
    if (root["csp-report"] && typeof root["csp-report"] === "object" && !Array.isArray(root["csp-report"])) {
      reportObj = root["csp-report"] as Record<string, unknown>;
    } else {
      reportObj = root;
    }
  }

  if (!reportObj) {
    return { ok: false, reason: "invalid_csp_report" };
  }

  const rawEff =
    reportObj["effective-directive"] ??
    reportObj.effectiveDirective ??
    reportObj["violated-directive"] ??
    reportObj.violatedDirective ??
    "";
  const rawViol = reportObj["violated-directive"] ?? reportObj.violatedDirective ?? rawEff;
  const effToken = String(rawEff).trim().toLowerCase().split(/\s+/, 1)[0] ?? "";
  const violToken = String(rawViol).trim().toLowerCase().split(/\s+/, 1)[0] ?? "";
  if (!SAFE_CSP_DIRECTIVE_RE.test(effToken)) {
    return { ok: false, reason: "invalid_directive" };
  }

  const blockedHost = sanitizeCspBlockedHost(reportObj["blocked-uri"] ?? reportObj.blockedURL);
  const rawDisp = String(reportObj.disposition ?? "enforce").trim().toLowerCase();
  const disposition = rawDisp === "report" ? "report" : "enforce";
  const cleanDocPath = sanitizeTelemetryPathname(reportObj["document-uri"] ?? reportObj.documentURL ?? "/");
  const rawStatus = reportObj["status-code"] ?? reportObj.statusCode;

  const distinctId = globalThis.crypto?.randomUUID?.() ?? "00000000-0000-4000-8000-000000000000";
  const safeViolated = SAFE_CSP_DIRECTIVE_RE.test(violToken) ? violToken : effToken;
  const docUrl = `${publicOrigin}${cleanDocPath}`;
  const blockedOrigin = blockedHost.includes(".") ? `https://${blockedHost}/` : blockedHost;

  const props: Record<string, unknown> = {
    distinct_id: distinctId,
    $process_person_profile: false,
    $ip: null,
    $geoip_disable: true,
    $lib: "ashareeri-edge-csp",
    $host: publicHost,
    $pathname: cleanDocPath,
    $current_url: docUrl,
    effective_directive: effToken,
    violated_directive: safeViolated,
    blocked_host: blockedHost,
    disposition,
    $csp_effective_directive: effToken,
    $csp_violated_directive: safeViolated,
    $csp_disposition: disposition,
    $csp_document_url: docUrl,
    $csp_blocked_url: blockedOrigin,
  };
  if (typeof rawStatus === "number" && Number.isInteger(rawStatus) && rawStatus >= 0 && rawStatus <= 599) {
    props.http_status = rawStatus;
  }
  attachEdgeGeoProps(props, opts?.countryCode, opts?.edgeColo, opts?.regionCode, opts?.regionName);

  return {
    ok: true,
    event: {
      event: "$csp_violation",
      distinct_id: distinctId,
      timestamp: new Date().toISOString(),
      properties: props,
    },
  };
}

/**
 * Builds an IP-stripped, GeoIP-disabled `ashareeri_edge_api_issue` event for server-side
 * upstream `5xx`, slow edge API, or degraded upstream responses, centralizing all PostHog invariants.
 */
export function buildEdgeApiIssueEvent(opts: {
  publicOrigin: string;
  routeBucket: string;
  httpStatus: number;
  durationMs: number;
  cacheStatus: string;
  failureKindOverride?: "upstream_5xx" | "slow_edge_response" | "upstream_degraded" | "pipeline_stale";
  countryCode?: string;
  regionCode?: string;
  regionName?: string;
  edgeColo?: string;
}): SanitizedPostHogEvent {
  const publicOrigin = (opts.publicOrigin || "https://ashareeri.tinkeringdao.dev").replace(/\/+$/, "");
  const publicHost = extractOriginHostname(publicOrigin);
  const cleanRoute = sanitizeEdgeRouteBucket(opts.routeBucket);
  const cleanStatus = Math.max(0, Math.min(599, Math.round(opts.httpStatus || 0)));
  const cleanDur = sanitizeBoundedMs(opts.durationMs) ?? 0;
  const cacheStatus =
    opts.cacheStatus === "HIT" || opts.cacheStatus === "MISS" ? opts.cacheStatus : "BYPASS";
  const distinctId = globalThis.crypto?.randomUUID?.() ?? "00000000-0000-4000-8000-000000000000";
  const failureKind =
    opts.failureKindOverride ?? (cleanStatus >= 500 ? "upstream_5xx" : "slow_edge_response");

  const props: Record<string, unknown> = {
    distinct_id: distinctId,
    $process_person_profile: false,
    $ip: null,
    $geoip_disable: true,
    $lib: "ashareeri-edge-worker",
    $host: publicHost,
    $pathname: cleanRoute,
    route_bucket: cleanRoute,
    http_status: cleanStatus,
    duration_ms: cleanDur,
    cache_status: cacheStatus,
    failure_kind: failureKind,
  };
  attachEdgeGeoProps(props, opts.countryCode, opts.edgeColo, opts.regionCode, opts.regionName);

  return {
    event: "ashareeri_edge_api_issue",
    distinct_id: distinctId,
    timestamp: new Date().toISOString(),
    properties: props,
  };
}

export type ImdRadarStationId = "tvm" | "koc";
export type ImdRadarProductId = "sri" | "caz" | "ppi" | "pac" | "vp2";
export type SkycamFeedKey =
  | "eumetsat_eview"
  | "eumetsat_convection"
  | "insat_ctbt"
  | "insat_ir1"
  | "insat_vis";

const PINNED_ATMOS_HOSTS: ReadonlySet<string> = new Set([
  "mausam.imd.gov.in",
  "view.eumetsat.int",
]);

const ALLOWED_IMD_RADAR_PRODUCTS: ReadonlySet<ImdRadarProductId> = new Set([
  "sri",
  "caz",
  "ppi",
  "pac",
  "vp2",
]);

export const SKYCAM_FEED_SPECS: Readonly<
  Record<SkycamFeedKey, { readonly url: string; readonly contentType: string }>
> = {
  eumetsat_eview: {
    url: "https://view.eumetsat.int/geoserver/ows?service=WMS&version=1.3.0&request=GetMap&layers=msg_iodc%3Argb_eview&styles=&crs=EPSG%3A4326&bbox=7.5,73.0,13.5,78.5&width=560&height=560&format=image%2Fpng",
    contentType: "image/png",
  },
  eumetsat_convection: {
    url: "https://view.eumetsat.int/geoserver/ows?service=WMS&version=1.3.0&request=GetMap&layers=msg_iodc%3Argb_convection&styles=&crs=EPSG%3A4326&bbox=7.5,73.0,13.5,78.5&width=560&height=560&format=image%2Fpng",
    contentType: "image/png",
  },
  insat_ctbt: {
    url: "https://mausam.imd.gov.in/Satellite/3Dasiasec_ctbt.jpg",
    contentType: "image/jpeg",
  },
  insat_ir1: {
    url: "https://mausam.imd.gov.in/Satellite/3Dasiasec_ir1.jpg",
    contentType: "image/jpeg",
  },
  insat_vis: {
    url: "https://mausam.imd.gov.in/Satellite/3Dasiasec_vis.jpg",
    contentType: "image/jpeg",
  },
};

const SKYCAM_FEED_ALIASES: Readonly<Record<string, SkycamFeedKey>> = {
  ctbt: "insat_ctbt",
  ir1: "insat_ir1",
  vis: "insat_vis",
  eview: "eumetsat_eview",
  convection: "eumetsat_convection",
};

const SAFE_RASTER_CONTENT_TYPES: ReadonlySet<string> = new Set([
  "image/gif",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export function normalizeImdRadarStation(raw: string | null | undefined): ImdRadarStationId {
  return (raw ?? "").trim().toLowerCase() === "koc" ? "koc" : "tvm";
}

export function normalizeImdRadarProduct(raw: string | null | undefined): ImdRadarProductId {
  const clean = (raw ?? "").trim().toLowerCase() as ImdRadarProductId;
  return ALLOWED_IMD_RADAR_PRODUCTS.has(clean) ? clean : "sri";
}

export function normalizeSkycamFeed(raw: string | null | undefined): SkycamFeedKey {
  const clean = (raw ?? "").trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(SKYCAM_FEED_SPECS, clean)) {
    return clean as SkycamFeedKey;
  }
  if (Object.prototype.hasOwnProperty.call(SKYCAM_FEED_ALIASES, clean)) {
    return SKYCAM_FEED_ALIASES[clean]!;
  }
  return "eumetsat_eview";
}

async function proxyPinnedBinaryImage(
  upstreamUrl: string,
  expectedContentType: string,
  timeoutMs: number,
  maxAgeSec = 300,
): Promise<Response> {
  try {
    const res = await fetchPinnedUpstream(upstreamUrl, {
      allowedHosts: PINNED_ATMOS_HOSTS,
      timeoutMs,
      forbidHtmlContentType: true,
    });
    const ctBase = (res.contentType ?? "").split(";", 1)[0]?.trim().toLowerCase() ?? "";
    if (!res.ok || res.bytes.byteLength === 0 || !SAFE_RASTER_CONTENT_TYPES.has(ctBase)) {
      return new Response(null, { status: 502, headers: buildEdgeCacheHeaders(502, 0) });
    }
    const copy = new Uint8Array(res.bytes.byteLength);
    copy.set(res.bytes);
    return new Response(copy.buffer, {
      status: 200,
      headers: {
        "Content-Type": expectedContentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": `public, max-age=${maxAgeSec}, s-maxage=${maxAgeSec}, stale-while-revalidate=1800, stale-if-error=7200`,
      },
    });
  } catch {
    return new Response(null, { status: 502, headers: buildEdgeCacheHeaders(502, 0) });
  }
}

export async function handleImdRadarRequest(searchParams: URLSearchParams): Promise<Response> {
  const station = normalizeImdRadarStation(searchParams.get("station"));
  const product = normalizeImdRadarProduct(searchParams.get("product"));
  return proxyPinnedBinaryImage(
    `https://mausam.imd.gov.in/Radar/${product}_${station}.gif`,
    "image/gif",
    8000,
    300,
  );
}

export async function handleSkycamRequest(searchParams: URLSearchParams): Promise<Response> {
  const feed = normalizeSkycamFeed(searchParams.get("feed"));
  const spec = SKYCAM_FEED_SPECS[feed];
  return proxyPinnedBinaryImage(spec.url, spec.contentType, 8500, 600);
}

const PINNED_POI_PHOTO_HOSTS: ReadonlySet<string> = new Set([
  "panoramax.openstreetmap.fr",
  "www.wikidata.org",
  "en.wikipedia.org",
  "commons.wikimedia.org",
]);

const DISALLOWED_PHOTO_FILENAME_RE =
  /\.(?:svg(?:\.png)?|tif|tiff|pdf|djvu|ogv|webm|ogg|mp3|wav)$/i;
const DISALLOWED_PHOTO_SUBJECT_RE =
  /(?:^|[\s_.-])(?:emblem|logo|seal|coat[\s_-]*of[\s_-]*arms|locator|map|flag|icon|signature|autograph|blank|placeholder|diagram|chart|symbol)(?:$|[\s_.-])/i;
const ALLOWED_OPEN_PHOTO_LICENSE_RE =
  /\b(?:cc0|cc[- ]by(?:-sa)?(?!-n[cd])\b|public\s+domain|pd\b|godl)/i;

export function isUsableCommonsPhotoFilename(rawFilename: string): boolean {
  const clean = rawFilename.replace(/^File:/i, "").trim();
  if (clean.length < 5 || clean.length > 240) return false;
  if (DISALLOWED_PHOTO_FILENAME_RE.test(clean)) return false;
  if (DISALLOWED_PHOTO_SUBJECT_RE.test(clean)) return false;
  return /\.(?:jpe?g|png|webp)$/i.test(clean);
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const GENERIC_KERALA_PLACE_TOKENS = new Set([
  "kerala",
  "india",
  "state",
  "public",
  "government",
  "govt",
  "district",
  "department",
  "board",
  "authority",
  "corporation",
  "municipality",
  "panchayat",
  "thiruvananthapuram",
  "trivandrum",
  "kollam",
  "pathanamthitta",
  "alappuzha",
  "kottayam",
  "idukki",
  "ernakulam",
  "kochi",
  "cochin",
  "thrissur",
  "palakkad",
  "malappuram",
  "kozhikode",
  "calicut",
  "wayanad",
  "kannur",
  "kasaragod",
]);

function extractDistinctiveTitleTokens(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 4 && !GENERIC_KERALA_PLACE_TOKENS.has(tok));
}

function titlesShareSubjectToken(queryTitle: string, candidatePageTitle: string): boolean {
  const qTokens = extractDistinctiveTitleTokens(queryTitle);
  if (qTokens.length === 0) return true;
  const cSet = new Set(
    candidatePageTitle
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3),
  );
  return qTokens.some((qt) => cSet.has(qt));
}

export function canonicalizePoiPhotoParams(searchParams: URLSearchParams, target: URLSearchParams): void {
  const rawQid = (searchParams.get("qid") ?? "").trim().toUpperCase();
  if (/^Q\d{1,12}$/.test(rawQid)) {
    target.set("qid", rawQid);
  }
  const rawTitle = (searchParams.get("title") ?? "").trim().toLowerCase();
  if (rawTitle) {
    target.set("title", rawTitle.slice(0, 100));
  }
  const rawLat = searchParams.get("lat");
  const rawLon = searchParams.get("lon");
  if (rawLat !== null && rawLat.trim() !== "" && rawLon !== null && rawLon.trim() !== "") {
    const lat = Number(rawLat);
    const lon = Number(rawLon);
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= 7.2 && lat <= 13.5 && lon >= 73.2 && lon <= 78.2) {
      target.set("lat", lat.toFixed(4));
      target.set("lon", lon.toFixed(4));
    }
  }
}

async function fetchPoiJson<T>(url: string, timeoutMs = 4500): Promise<{ ok: boolean; data: T | null }> {
  try {
    const res = await fetchPinnedUpstream(url, {
      allowedHosts: PINNED_POI_PHOTO_HOSTS,
      timeoutMs,
      forbidHtmlContentType: true,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return { ok: false, data: null };
    return { ok: true, data: JSON.parse(new TextDecoder().decode(res.bytes)) as T };
  } catch {
    return { ok: false, data: null };
  }
}

function parseCommonsImageInfoPage(page: Record<string, unknown>): {
  imageUrl: string;
  pageUrl: string;
  author: string;
  license: string;
} | null {
  const infos = Array.isArray(page.imageinfo) ? (page.imageinfo as Array<Record<string, unknown>>) : [];
  const info = infos[0];
  if (!info) return null;
  const rawThumb = String(info.thumburl ?? info.url ?? "").split("?", 1)[0]?.trim() ?? "";
  if (
    !rawThumb.startsWith("https://upload.wikimedia.org/wikipedia/commons/") &&
    !rawThumb.startsWith("https://thumb.wikimedia.org/wikipedia/commons/")
  ) {
    return null;
  }
  const rawTitle = String(page.title ?? rawThumb.split("/").pop() ?? "");
  if (rawTitle && !isUsableCommonsPhotoFilename(rawTitle)) {
    return null;
  }
  const ext = (info.extmetadata ?? {}) as Record<string, { value?: unknown }>;
  const rawLicense = stripHtmlTags(String(ext.LicenseShortName?.value ?? ""));
  if (!ALLOWED_OPEN_PHOTO_LICENSE_RE.test(rawLicense)) {
    return null;
  }
  const rawArtist = stripHtmlTags(String(ext.Artist?.value ?? "Wikimedia Commons"));
  const cleanAuthor = (scrubPiiText(rawArtist) || "Wikimedia Commons").slice(0, 80);
  const rawPageUrl = String(info.descriptionurl ?? "").trim();
  const pageUrl = rawPageUrl.startsWith("https://commons.wikimedia.org/")
    ? rawPageUrl
    : "https://commons.wikimedia.org/";
  return {
    imageUrl: rawThumb,
    pageUrl,
    author: cleanAuthor,
    license: rawLicense.slice(0, 40),
  };
}

export async function handlePoiPhotoRequest(searchParams: URLSearchParams): Promise<Response> {
  const qidRaw = (searchParams.get("qid") ?? "").trim().toUpperCase();
  const qid = /^Q\d{1,12}$/.test(qidRaw) ? qidRaw : "";
  const titleRaw = (searchParams.get("title") ?? "").trim().slice(0, 100);
  const lat = Number(searchParams.get("lat"));
  const lon = Number(searchParams.get("lon"));
  const hasValidCoords =
    Number.isFinite(lat) && Number.isFinite(lon) && lat >= 7.2 && lat <= 13.5 && lon >= 73.2 && lon <= 78.2;

  if (!qid && !titleRaw && !hasValidCoords) {
    return Response.json(
      { available: false },
      { status: 400, headers: { "X-Content-Type-Options": "nosniff", ...buildEdgeCacheHeaders(400, 0) } },
    );
  }

  const THIRTY_DAYS_SEC = 2_592_000;
  const ONE_DAY_SEC = 86_400;
  let anyUpstreamSucceeded = false;

  // 1. Prefer blurred street-level ground frame on Panoramax OSM-FR within 180 m when coordinates exist
  if (hasValidCoords) {
    const pxRes = await fetchPoiJson<{
      features?: Array<{ id?: string }>;
    }>(
      `https://panoramax.openstreetmap.fr/api/search?place_position=${lon.toFixed(5)},${lat.toFixed(5)}&place_distance=0-180&limit=1`,
      3200,
    );
    if (pxRes.ok) {
      anyUpstreamSucceeded = true;
      const picId = String(pxRes.data?.features?.[0]?.id ?? "").trim();
      if (UUID_V4_OR_GENERIC_RE.test(picId)) {
        return Response.json(
          {
            available: true,
            source: "panoramax",
            imageUrl: `https://panoramax.openstreetmap.fr/api/pictures/${picId.toLowerCase()}/sd.jpg`,
            pageUrl: `https://panoramax.openstreetmap.fr/#focus=pic&pic=${picId.toLowerCase()}`,
            author: "Panoramax / OSM Contributor",
            license: "CC BY-SA 4.0",
          },
          {
            status: 200,
            headers: { "X-Content-Type-Options": "nosniff", ...buildEdgeCacheHeaders(200, THIRTY_DAYS_SEC) },
          },
        );
      }
    }
  }

  let candidateFile = "";
  let wikiTitle = titleRaw;

  // 2. Resolve Wikidata P18 image claim or sitelink title
  if (qid) {
    const wdQs = new URLSearchParams({
      action: "wbgetentities",
      ids: qid,
      props: "claims|sitelinks",
      format: "json",
    });
    const wdRes = await fetchPoiJson<{
      entities?: Record<
        string,
        {
          claims?: { P18?: Array<{ mainsnak?: { datavalue?: { value?: unknown } } }> };
          sitelinks?: { enwiki?: { title?: string } };
        }
      >;
    }>(`https://www.wikidata.org/w/api.php?${wdQs.toString()}`, 4500);
    if (wdRes.ok) {
      anyUpstreamSucceeded = true;
      const ent = wdRes.data?.entities?.[qid];
      const p18List = ent?.claims?.P18 ?? [];
      for (const claim of p18List) {
        const val = String(claim?.mainsnak?.datavalue?.value ?? "").trim();
        if (val && isUsableCommonsPhotoFilename(val)) {
          candidateFile = val;
          break;
        }
      }
      if (!wikiTitle && ent?.sitelinks?.enwiki?.title) {
        wikiTitle = ent.sitelinks.enwiki.title;
      }
    }
  }

  // 3. Resolve English Wikipedia pageimages / article images when P18 was absent or an emblem
  if (!candidateFile && wikiTitle) {
    const wpQs = new URLSearchParams({
      action: "query",
      format: "json",
      titles: wikiTitle,
      prop: "pageimages|images",
      piprop: "name",
      imlimit: "10",
      redirects: "1",
    });
    const wpRes = await fetchPoiJson<{
      query?: { pages?: Record<string, { title?: string; pageimage?: string; images?: Array<{ title?: string }> }> };
    }>(`https://en.wikipedia.org/w/api.php?${wpQs.toString()}`, 4500);
    if (wpRes.ok) {
      anyUpstreamSucceeded = true;
      for (const p of Object.values(wpRes.data?.query?.pages ?? {})) {
        if (p.pageimage && isUsableCommonsPhotoFilename(p.pageimage)) {
          candidateFile = p.pageimage;
          break;
        }
        for (const im of p.images ?? []) {
          const imName = String(im.title ?? "").replace(/^File:/i, "");
          if (isUsableCommonsPhotoFilename(imName)) {
            candidateFile = imName;
            break;
          }
        }
        if (candidateFile) break;
      }
    }

    if (!candidateFile) {
      const srQs = new URLSearchParams({
        action: "query",
        format: "json",
        generator: "search",
        gsrsearch: `${wikiTitle} Kerala`,
        gsrlimit: "3",
        prop: "pageimages",
        piprop: "name",
      });
      const srRes = await fetchPoiJson<{
        query?: { pages?: Record<string, { title?: string; pageimage?: string }> };
      }>(`https://en.wikipedia.org/w/api.php?${srQs.toString()}`, 4500);
      if (srRes.ok) {
        anyUpstreamSucceeded = true;
        for (const p of Object.values(srRes.data?.query?.pages ?? {})) {
          if (
            p.pageimage &&
            p.title &&
            titlesShareSubjectToken(wikiTitle, p.title) &&
            isUsableCommonsPhotoFilename(p.pageimage)
          ) {
            candidateFile = p.pageimage;
            break;
          }
        }
      }
    }
  }

  // 4. Fetch Commons imageinfo + extmetadata for candidateFile
  if (candidateFile) {
    const cmQs = new URLSearchParams({
      action: "query",
      format: "json",
      titles: `File:${candidateFile.replace(/^File:/i, "")}`,
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiurlwidth: "640",
    });
    const cmRes = await fetchPoiJson<{
      query?: { pages?: Record<string, Record<string, unknown>> };
    }>(`https://commons.wikimedia.org/w/api.php?${cmQs.toString()}`, 4500);
    if (cmRes.ok) {
      anyUpstreamSucceeded = true;
      for (const page of Object.values(cmRes.data?.query?.pages ?? {})) {
        const parsed = parseCommonsImageInfoPage(page);
        if (parsed) {
          return Response.json(
            { available: true, source: "wikimedia", ...parsed },
            {
              status: 200,
              headers: { "X-Content-Type-Options": "nosniff", ...buildEdgeCacheHeaders(200, THIRTY_DAYS_SEC) },
            },
          );
        }
      }
    }
  }

  // 5. Coordinate-based Wikimedia Commons geosearch fallback within 1 km
  if (hasValidCoords) {
    const geoQs = new URLSearchParams({
      action: "query",
      format: "json",
      generator: "geosearch",
      ggsnamespace: "6",
      ggscoord: `${lat.toFixed(5)}|${lon.toFixed(5)}`,
      ggsradius: "1000",
      ggslimit: "5",
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiurlwidth: "640",
    });
    const geoRes = await fetchPoiJson<{
      query?: { pages?: Record<string, Record<string, unknown>> };
    }>(`https://commons.wikimedia.org/w/api.php?${geoQs.toString()}`, 4500);
    if (geoRes.ok) {
      anyUpstreamSucceeded = true;
      for (const page of Object.values(geoRes.data?.query?.pages ?? {})) {
        const parsed = parseCommonsImageInfoPage(page);
        if (parsed) {
          return Response.json(
            { available: true, source: "wikimedia", ...parsed },
            {
              status: 200,
              headers: { "X-Content-Type-Options": "nosniff", ...buildEdgeCacheHeaders(200, THIRTY_DAYS_SEC) },
            },
          );
        }
      }
    }
  }

  return Response.json(
    { available: false },
    {
      status: 200,
      headers: {
        "X-Content-Type-Options": "nosniff",
        ...(anyUpstreamSucceeded ? {} : { "X-Ashareeri-Upstream": "degraded" }),
        ...buildEdgeCacheHeaders(200, anyUpstreamSucceeded ? ONE_DAY_SEC : 0),
      },
    },
  );
}
