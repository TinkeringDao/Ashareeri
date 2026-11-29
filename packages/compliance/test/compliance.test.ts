import { describe, expect, it } from "vitest";
import {
  assertFactualCopy,
  assertSafeUpstreamUrl,
  buildEdgeCacheHeaders,
  checkAntiWhitewashConflict,
  computeDistrictWeatherConsensus,
  evaluateFieldCheck,
  evaluatePublicReportIntake,
  fetchPinnedUpstream,
  handleKeralaPwdRequest,
  isAllowedOfficialEmail,
  isAuthoritativeSourceUrl,
  normalizeKiifbCrores,
  sanitizeClientTelemetryBatch,
  sanitizeCspViolationReport,
  scrubPiiText,
  selectSortitionVerifiers,
  validateFieldChecksLedger,
  validateOfficialUpdatesLedger,
  verifyPanoramaxStacProof,
  type FieldCheckEvaluationContext,
  type FieldCheckSubmission,
  type OfficialUpdateEntry,
  type VerifiersManifest,
} from "../src/index";

describe("@ashareeri/compliance public seam", () => {
  describe("DPDP Act 2023 & GDPR PII Scrubber", () => {
    it("redacts spaced, hyphenated, zero-prefixed mobile numbers and Kerala STD landlines", () => {
      const raw =
        "Surveyor: +91 98470 12345, alt 09847-012-345, landlines 0471-2324567, 0468-2223344, 04994-255123, PWD code PW05010102036310";
      const clean = scrubPiiText(raw);
      expect(clean).not.toContain("98470 12345");
      expect(clean).not.toContain("09847-012-345");
      expect(clean).not.toContain("0471-2324567");
      expect(clean).not.toContain("0468-2223344");
      expect(clean).not.toContain("04994-255123");
      expect(clean).toContain("PW05010102036310");
    });

    it("redacts 12-digit Aadhaar numbers and individual PANs (upper & lower) while keeping corporate PANs intact", () => {
      const raw = "Aadhaar 4589 1234 9087, Indiv PAN ABCPK1234F and abcpk9999z, Company PAN AAACK9876L";
      const clean = scrubPiiText(raw);
      expect(clean).not.toContain("4589 1234 9087");
      expect(clean).not.toContain("ABCPK1234F");
      expect(clean).not.toContain("abcpk9999z");
      expect(clean).toContain("AAACK9876L");
    });

    it("redacts ALL non-gov.in / non-nic.in emails (allowlist over 5-domain denylist)", () => {
      const raw =
        "Personal: user@proton.me, a@icloud.com, c@contractor.co.in; Official: ee-ekm.pwd@kerala.gov.in, support@nic.in";
      const clean = scrubPiiText(raw);
      expect(clean).not.toContain("user@proton.me");
      expect(clean).not.toContain("a@icloud.com");
      expect(clean).not.toContain("c@contractor.co.in");
      expect(clean).toContain("ee-ekm.pwd@kerala.gov.in");
      expect(clean).toContain("support@nic.in");

      expect(isAllowedOfficialEmail("ee-ekm.pwd@kerala.gov.in")).toBe(true);
      expect(isAllowedOfficialEmail("spoof@kerala.gov.in.evil.com")).toBe(false);
      expect(isAllowedOfficialEmail("contractor@gmail.com")).toBe(false);
    });
  });

  describe("BNS Sec. 356 Bilingual Factual-Copy Guard", () => {
    it("allows neutral empirical English and Malayalam status descriptions and genuine Kerala ward toponyms", () => {
      expect(assertFactualCopy("Final Bill +18.4% vs Agreed PAC · DLP Active until 2028-03-31")).toBe(true);
      expect(assertFactualCopy("ഔദ്യോഗിക സർക്കാർ രേഖ പ്രകാരം പ്രവൃത്തി പൂർത്തിയായി")).toBe(true);
      expect(assertFactualCopy("Kerala Police Thuna & Cyber Fraud Helpline 1930 (സൈബർ തട്ടിപ്പ് പരാതി)")).toBe(true);
      // Real Kerala ward & village names must never trigger false-positive BNS Sec. 356 quarantine
      for (const wardName of ["കള്ളൻതോട്", "കൊള്ളിക്കൽ", "കൊള്ളിപ്പറമ്പ്", "കൊള്ളന്നൂർ", "കൊള്ളാട്"]) {
        expect(assertFactualCopy(`വാർഡ് 12, ${wardName}`)).toBe(true);
      }
    });

    it("rejects both English and Malayalam defamatory/accusatory terms", () => {
      expect(assertFactualCopy("This contractor is a corrupt cartel scam")).toBe(false);
      expect(assertFactualCopy("Contractor committed financial fraud on tender")).toBe(false);
      expect(assertFactualCopy("ഇത് വലിയ അഴിമതിയും തട്ടിപ്പും ആണ്")).toBe(false);
      expect(assertFactualCopy("കൈക്കൂലി വാങ്ങി റോഡ് കൊള്ള നടത്തി")).toBe(false);
      expect(assertFactualCopy("പൊതുമുതൽ കൊള്ളയടിച്ചു കള്ളൻ")).toBe(false);
    });
  });

  describe("SSRF, Redirect & Denylist Upstream URL Guard", () => {
    it("accepts clean HTTPS public upstream URLs (including fc* domains) and rejects SSRF/CAPTCHA/denylisted targets", () => {
      expect(assertSafeUpstreamUrl("https://gis.kiifb.org/").ok).toBe(true);
      expect(assertSafeUpstreamUrl("https://fci.gov.in/").ok).toBe(true);
      expect(assertSafeUpstreamUrl("http://gis.kiifb.org/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://user:pass@gis.kiifb.org/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://169.254.169.254/latest/meta-data/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://[::ffff:127.0.0.1]/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://[::ffff:169.254.169.254]/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://10.255.0.1/internal").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://172.16.0.1/internal").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://localhost:5173/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://openbudgetsindia.org/dataset").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://kiifb.kerala.gov.in/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://localbodydata.com/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://saankhya.lsgkerala.gov.in/").ok).toBe(false);
      expect(assertSafeUpstreamUrl("https://eoffice.kerala.gov.in/").ok).toBe(false);
      expect(normalizeKiifbCrores("12,45,00,000", "markers_rupees")).toBe(12.45);
      expect(normalizeKiifbCrores(12.45, "transport_crores")).toBe(12.45);
    });

    it("caches strictly on 2xx responses with maxAgeSec > 0 and emits no-store on 0s outage fallbacks or 4xx/5xx", () => {
      expect(buildEdgeCacheHeaders(200, 3600)["Cache-Control"]).toContain("s-maxage=3600");
      expect(buildEdgeCacheHeaders(200, 0)["Cache-Control"]).toBe("no-store");
      expect(buildEdgeCacheHeaders(502, 3600)["Cache-Control"]).toBe("no-store");
      expect(buildEdgeCacheHeaders(404, 3600)["Cache-Control"]).toBe("no-store");
    });
  });

  describe("Verified Field Check & Anti-Sybil 2-Verifier Quorum", () => {
    const baseCtx: FieldCheckEvaluationContext = {
      assetLat: 9.9816,
      assetLon: 76.2999,
      nowIso: "2026-11-27T12:00:00Z",
      officialCompletionDate: "2026-02-10",
      activeVerifierIds: new Set(["verifier-ekm-1", "verifier-ekm-2", "verifier-tvm-1"]),
      electionSilenceConstituencies: new Set(["LAC-083"]),
    };

    const validSub: FieldCheckSubmission = {
      targetAssetId: "KPWD-EKM-101",
      constituencyCode: "LAC-082",
      submitterId: "citizen-reporter-9",
      tag: "SURFACE_DAMAGED",
      lat: 9.9818,
      lon: 76.3001,
      capturedAt: "2026-11-20T09:30:00Z",
      panoramaxUuid: "550e8400-e29b-41d4-a716-446655440000",
      panoramaxHost: "api.panoramax.xyz",
      blurVerified: true,
      exifStripped: true,
      officialTicketRef: "PWD4U-2026-88412",
      approvals: [
        { verifierId: "verifier-ekm-1", signedCommit: true, approvedAt: "2026-11-21T10:00:00Z" },
        { verifierId: "verifier-ekm-2", signedCommit: true, approvedAt: "2026-11-21T14:00:00Z" },
      ],
    };

    it("accepts a valid 2-verifier Panoramax-blurred field check within 50m (point or road LineString)", () => {
      const res = evaluateFieldCheck(validSub, baseCtx);
      expect(res.accepted).toBe(true);
      if (res.accepted) {
        expect(res.badgeState).toBe("verified_active");
        expect(res.distanceMeters).toBeLessThanOrEqual(50);
        expect(res.panoramaxUrl).toBe(
          "https://api.panoramax.xyz/api/pictures/550e8400-e29b-41d4-a716-446655440000/hd.jpg",
        );
      }

      // Linear road corridor where centroid is >2 km away but polyline passes 10m from photo
      const lineRes = evaluateFieldCheck(
        { ...validSub, lat: 10.0101, lon: 76.3001 },
        {
          ...baseCtx,
          assetLat: 9.9816,
          assetLon: 76.2999,
          assetLineCoords: [
            [76.3, 9.98],
            [76.3, 10.02],
          ],
        },
      );
      expect(lineRes.accepted).toBe(true);
    });

    it("rejects Sybil self-approval, duplicate verifiers, unsigned commits, or unlisted verifiers", () => {
      const selfApprove = evaluateFieldCheck(
        { ...validSub, submitterId: "verifier-ekm-1" },
        baseCtx,
      );
      expect(selfApprove.accepted).toBe(false);

      const duplicateVerifier = evaluateFieldCheck(
        {
          ...validSub,
          approvals: [
            { verifierId: "verifier-ekm-1", signedCommit: true, approvedAt: "2026-11-21T10:00:00Z" },
            { verifierId: "verifier-ekm-1", signedCommit: true, approvedAt: "2026-11-21T11:00:00Z" },
          ],
        },
        baseCtx,
      );
      expect(duplicateVerifier.accepted).toBe(false);

      const unsigned = evaluateFieldCheck(
        {
          ...validSub,
          approvals: [
            { verifierId: "verifier-ekm-1", signedCommit: false, approvedAt: "2026-11-21T10:00:00Z" },
            { verifierId: "verifier-ekm-2", signedCommit: true, approvedAt: "2026-11-21T14:00:00Z" },
          ],
        },
        baseCtx,
      );
      expect(unsigned.accepted).toBe(false);
    });

    it("rejects non-Panoramax hosts, unblurred photos, GPS > 50m away, or free-text extra fields", () => {
      expect(
        evaluateFieldCheck({ ...validSub, panoramaxHost: "i.imgur.com" }, baseCtx).accepted,
      ).toBe(false);
      expect(evaluateFieldCheck({ ...validSub, blurVerified: false }, baseCtx).accepted).toBe(false);
      expect(evaluateFieldCheck({ ...validSub, lat: 10.05 }, baseCtx).accepted).toBe(false);
      expect(
        evaluateFieldCheck(
          { ...validSub, extraFields: { comment: "Corrupt road work" } },
          baseCtx,
        ).accepted,
      ).toBe(false);
    });

    it("decays checks older than 90 days or older than a newer official completion date to historical_reverify_needed", () => {
      const oldPhoto = evaluateFieldCheck(
        { ...validSub, capturedAt: "2026-06-01T08:00:00Z" },
        baseCtx,
      );
      expect(oldPhoto.accepted).toBe(true);
      if (oldPhoto.accepted) {
        expect(oldPhoto.badgeState).toBe("historical_reverify_needed");
      }

      const supersededByRepair = evaluateFieldCheck(validSub, {
        ...baseCtx,
        officialCompletionDate: "2026-11-25",
      });
      expect(supersededByRepair.accepted).toBe(true);
      if (supersededByRepair.accepted) {
        expect(supersededByRepair.badgeState).toBe("historical_reverify_needed");
      }
    });

    it("blocks publishing new field checks in constituencies inside RPA 1951 Sec. 126 48-hour election silence", () => {
      const frozen = evaluateFieldCheck(
        { ...validSub, constituencyCode: "LAC-083" },
        baseCtx,
      );
      expect(frozen.accepted).toBe(false);
    });
  });

  describe("Pinned Streaming Upstream Fetch & Edge Kerala PWD Proxy", () => {
    it("rejects unlisted hosts, blocks redirects (Cloudflare Workers compatible manual + 3xx reject), and aborts oversize streams", async () => {
      await expect(
        fetchPinnedUpstream("https://evil.example.com/data", {
          allowedHosts: new Set(["pwdrmms.kerala.gov.in"]),
        }),
      ).rejects.toThrow(/host_not_pinned/);

      let capturedRedirectMode: RequestRedirect | undefined;
      const redirectSpyFetch: typeof fetch = async (_input, init) => {
        capturedRedirectMode = init?.redirect;
        return new Response(null, {
          status: 302,
          headers: { Location: "https://evil.example.com/ssrf" },
        });
      };
      await expect(
        fetchPinnedUpstream("https://pwdrmms.kerala.gov.in/citizen/kstp-network-sections/10/720/480.mvt", {
          allowedHosts: new Set(["pwdrmms.kerala.gov.in"]),
          fetchImpl: redirectSpyFetch,
        }),
      ).rejects.toThrow(/unexpected_redirect:302/);
      expect(capturedRedirectMode).toBe("manual");

      // Stream 4096 bytes without Content-Length when maxBytes is 1024
      const oversizeStream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(600));
          controller.enqueue(new Uint8Array(600));
          controller.close();
        },
      });
      const oversizeFetch: typeof fetch = async () =>
        new Response(oversizeStream, { status: 200 });

      await expect(
        fetchPinnedUpstream("https://pwdrmms.kerala.gov.in/citizen/kstp-network-sections/10/720/480.mvt", {
          allowedHosts: new Set(["pwdrmms.kerala.gov.in"]),
          maxBytes: 1024,
          fetchImpl: oversizeFetch,
        }),
      ).rejects.toThrow(/response_exceeds_max_bytes/);
    });

    it("handles /api/pwd/dlp/:id with allowlist PII scrubbing, blocks path traversal, and sets no-store on upstream failure", async () => {
      expect(await handleKeralaPwdRequest("/api/pwd/dlp/101/../admin")).toBeNull();

      const mockPwdFetch: typeof fetch = async () =>
        new Response(
          JSON.stringify({
            data: {
              roadName: "Aluva - Perumbavoor Road",
              divisionName: "PWD Roads Ernakulam",
              contractorName: "ABC Infra (+91 98470 12345, personal@proton.me)",
              officeEmail: "ee-ekm.pwd@kerala.gov.in",
              dlpStartDate: "2025-05-01",
              dlpEndDate: "2028-05-01",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );

      const okRes = await handleKeralaPwdRequest("/api/pwd/dlp/101", mockPwdFetch);
      expect(okRes).not.toBeNull();
      expect(okRes!.status).toBe(200);
      expect(okRes!.headers.get("Cache-Control")).toContain("s-maxage=3600");
      const body = (await okRes!.json()) as Record<string, unknown>;
      expect(String(body.contractor)).not.toContain("98470 12345");
      expect(String(body.contractor)).not.toContain("proton.me");
      expect(body.officeEmail).toBe("ee-ekm.pwd@kerala.gov.in");

      const failFetch: typeof fetch = async () => new Response("Bad Gateway", { status: 502 });
      const failTile = await handleKeralaPwdRequest("/api/pwd/mvt/10/720/480.mvt", failFetch);
      expect(failTile!.status).toBe(502);
      expect(failTile!.headers.get("Cache-Control")).toBe("no-store");

      // HTTP-200 HTML maintenance page masquerading as MVT must be rejected with 502 + no-store
      const htmlMasqueradeFetch: typeof fetch = async () =>
        new Response("<html><body>Maintenance</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      const htmlTile = await handleKeralaPwdRequest("/api/pwd/mvt/10/720/480.mvt", htmlMasqueradeFetch);
      expect(htmlTile!.status).toBe(502);
      expect(htmlTile!.headers.get("Cache-Control")).toBe("no-store");
    });
  });

  describe("Verifiers Manifest & Ledger Batch Validator", () => {
    const manifest: VerifiersManifest = {
      schemaVersion: 1,
      quorum: 2,
      maxDistanceMeters: 50,
      stalenessDays: 90,
      allowedPanoramaxHosts: ["api.panoramax.xyz", "panoramax.openstreetmap.fr"],
      electionSilenceConstituencies: [],
      verifiers: [
        { id: "v-1", district: "Ernakulam", addedAt: "2026-11-27" },
        { id: "v-2", district: "Ernakulam", addedAt: "2026-11-27" },
      ],
    };

    it("validates clean manifests and rejects weakened quorum or invalid ledger entries", () => {
      expect(validateFieldChecksLedger(manifest, [], "2026-11-27T12:00:00Z").valid).toBe(true);
      expect(
        validateFieldChecksLedger({ ...manifest, quorum: 1 }, [], "2026-11-27T12:00:00Z").valid,
      ).toBe(false);
      expect(
        validateFieldChecksLedger(
          manifest,
          [
            {
              id: "fc-1",
              targetAssetId: "KPWD-101",
              assetLat: 9.9816,
              assetLon: 76.2999,
              submitterId: "v-1", // self-verify violation!
              tag: "SURFACE_DAMAGED",
              lat: 9.9817,
              lon: 76.3,
              capturedAt: "2026-11-26T10:00:00Z",
              panoramaxUuid: "550e8400-e29b-41d4-a716-446655440000",
              panoramaxHost: "api.panoramax.xyz",
              blurVerified: true,
              exifStripped: true,
              approvals: [
                { verifierId: "v-1", signedCommit: true, approvedAt: "2026-11-26T11:00:00Z" },
                { verifierId: "v-2", signedCommit: true, approvedAt: "2026-11-26T12:00:00Z" },
              ],
            },
          ],
          "2026-11-27T12:00:00Z",
        ).valid,
      ).toBe(false);

      // Top-level unknown free-text JSON property must be rejected at schema level
      const sneakyRaw = {
        id: "fc-2",
        targetAssetId: "KPWD-101",
        district: "Ernakulam",
        assetLat: 9.9816,
        assetLon: 76.2999,
        submitterId: "citizen-9",
        tag: "SURFACE_DAMAGED",
        lat: 9.9817,
        lon: 76.3,
        capturedAt: "2026-11-26T10:00:00Z",
        panoramaxUuid: "550e8400-e29b-41d4-a716-446655440000",
        panoramaxHost: "api.panoramax.xyz",
        blurVerified: true,
        exifStripped: true,
        approvals: [
          { verifierId: "v-1", signedCommit: true, approvedAt: "2026-11-26T11:00:00Z" },
          { verifierId: "v-2", signedCommit: true, approvedAt: "2026-11-26T12:00:00Z" },
        ],
        comment: "Sneaky top-level free-text prose",
      };
      expect(
        validateFieldChecksLedger(manifest, [sneakyRaw as never], "2026-11-27T12:00:00Z").valid,
      ).toBe(false);

      // Manifest quorum=3 must require 3 distinct verifiers (not hardcoded 2), and district mismatch must fail
      const manifestQ3: VerifiersManifest = { ...manifest, quorum: 3 };
      const cleanEntry = { ...sneakyRaw };
      delete (cleanEntry as Record<string, unknown>).comment;
      expect(
        validateFieldChecksLedger(manifestQ3, [cleanEntry as never], "2026-11-27T12:00:00Z").valid,
      ).toBe(false);

      const wrongDistrictEntry = { ...cleanEntry, district: "Kozhikode" };
      expect(
        validateFieldChecksLedger(
          manifest,
          [wrongDistrictEntry as never],
          "2026-11-27T12:00:00Z",
        ).valid,
      ).toBe(false);
    });
  });

  describe("Anti-Fraud Layer 1-3: Intake Quarantine, Machine Proof, Cross-Cohort Sortition & Anti-Whitewash", () => {
    it("enforces authoritative primary source URLs and rejects lookalike spoof domains", () => {
      expect(isAuthoritativeSourceUrl("https://gad.kerala.gov.in/orders/go-123.pdf")).toBe(true);
      expect(isAuthoritativeSourceUrl("https://kollam.nic.in/whos-who/")).toBe(true);
      expect(isAuthoritativeSourceUrl("https://nitc.ac.in/")).toBe(true);
      expect(isAuthoritativeSourceUrl("https://ktu.edu.in/")).toBe(true);
      expect(isAuthoritativeSourceUrl("https://www.cial.aero/")).toBe(true);
      expect(isAuthoritativeSourceUrl("https://gis.kiifb.org/")).toBe(true);
      expect(isAuthoritativeSourceUrl("https://niyamasabha.org/codes/16kla/")).toBe(true);
      expect(isAuthoritativeSourceUrl("https://www.openstreetmap.org/relation/2018151")).toBe(true);

      // Spoof / non-primary / hijacked domains MUST fail
      expect(isAuthoritativeSourceUrl("https://gad-kerala.org/fake.pdf")).toBe(false);
      expect(isAuthoritativeSourceUrl("https://kerala.gov.in.evil.com/order")).toBe(false);
      expect(isAuthoritativeSourceUrl("https://kiifb.kerala.gov.in/old")).toBe(false);
      expect(isAuthoritativeSourceUrl("https://random-political-blog.in/post")).toBe(false);
      expect(isAuthoritativeSourceUrl("http://gad.kerala.gov.in/insecure")).toBe(false);
    });

    it("quarantines PII, blocks BNS Sec. 356 defamation, enforces rate limits, and escalates new accounts at intake", () => {
      const piiReport = evaluatePublicReportIntake({
        kind: "officer-change",
        title: "[Officer Change]: Kollam Collector",
        body: "Call collector personal mobile +91 98470 12345 at https://gad.kerala.gov.in/order.pdf",
        officialUrl: "https://gad.kerala.gov.in/order.pdf",
        accountAgeDays: 200,
        openReportsLast24h: 0,
      });
      expect(piiReport.decision).toBe("quarantine_pii_lock");
      expect(piiReport.scrubbedBody).not.toContain("98470 12345");

      const defamReport = evaluatePublicReportIntake({
        kind: "data-correction",
        title: "[Data]: Road corrupt mafia scam",
        body: "This contractor mafia did huge അഴിമതി",
        officialUrl: "https://pwdrmms.kerala.gov.in/citizen/",
        accountAgeDays: 200,
        openReportsLast24h: 0,
      });
      expect(defamReport.decision).toBe("quarantine_non_factual");

      const spoofReport = evaluatePublicReportIntake({
        kind: "officer-change",
        title: "[Officer Change]: Collector update",
        body: "New transfer order published",
        officialUrl: "https://fake-kerala-orders.com/go.pdf",
        accountAgeDays: 120,
        openReportsLast24h: 0,
      });
      expect(spoofReport.decision).toBe("reject_untrusted_source");

      const floodReport = evaluatePublicReportIntake({
        kind: "field-check",
        title: "[Field Check]: KPWD-101",
        body: "SURFACE_DAMAGED",
        accountAgeDays: 180,
        openReportsLast24h: 3,
      });
      expect(floodReport.decision).toBe("rate_limited");

      const freshAccount = evaluatePublicReportIntake({
        kind: "data-correction",
        title: "[Data]: Ward 43 spelling update",
        body: "Official delimitation lists Mundekkal per SEC notification.",
        officialUrl: "https://sec.kerala.gov.in/delimitation",
        accountAgeDays: 5,
        openReportsLast24h: 0,
      });
      expect(freshAccount.decision).toBe("pass_to_machine_proof");
      expect(freshAccount.requiredQuorum).toBe(3);
      expect(freshAccount.flags).toContain("new_account_strict_quorum");

      // Broken-link data-correction reports without replacement URL pass with 3-verifier manual check
      const brokenLink = evaluatePublicReportIntake({
        kind: "data-correction",
        title: "[Data]: Broken link on Cochin Medical College",
        body: "The official portal returns a 404 broken link error.",
        accountAgeDays: 180,
        openReportsLast24h: 0,
      });
      expect(brokenLink.decision).toBe("pass_to_machine_proof");
      expect(brokenLink.requiredQuorum).toBe(3);
      expect(brokenLink.flags).toContain("broken_link_manual_source_check");
    });

    it("verifies live Panoramax STAC server-side GPS/blur/freshness, flags edited/synthetic tags, and strips Exif.Image.Artist", () => {
      const cleanStac = {
        id: "4e7cfae6-016d-4f01-b541-4f4e11e6506d",
        geometry: { type: "Point", coordinates: [76.3001, 9.9818] as [number, number] },
        properties: {
          "geovisio:status": "ready",
          "geovisio:visibility": "anyone",
          datetime: "2026-11-24T08:00:00Z",
          created: "2026-11-25T09:00:00Z",
          "quality:horizontal_accuracy": 5.0,
          "pers:interior_orientation": { camera_manufacturer: "samsung", camera_model: "SM-E625F", focal_length: 5.23 },
          exif: { "Exif.Image.Artist": "PrivateCitizenName", "Exif.Image.Make": "samsung" },
        },
      };
      const ok = verifyPanoramaxStacProof(cleanStac, {
        panoramaxHost: "api.panoramax.xyz",
        assetLat: 9.9816,
        assetLon: 76.2999,
        nowIso: "2026-11-27T12:00:00Z",
      });
      expect(ok.ok).toBe(true);
      if (ok.ok) {
        expect(ok.distanceMeters).toBeLessThanOrEqual(50);
        expect(JSON.stringify(ok)).not.toContain("PrivateCitizenName");
      }

      // Rejects EXIF-backdated / re-uploaded old photo (> 7 days between capture and server upload)
      const backdated = verifyPanoramaxStacProof(
        {
          ...cleanStac,
          properties: { ...cleanStac.properties, datetime: "2025-01-10T08:00:00Z", created: "2026-11-25T09:00:00Z" },
        },
        { panoramaxHost: "api.panoramax.xyz", assetLat: 9.9816, assetLon: 76.2999, nowIso: "2026-11-27T12:00:00Z" },
      );
      expect(backdated.ok).toBe(false);
      if (!backdated.ok) expect(backdated.reasons).toContain("exif_upload_drift_exceeds_limit");

      // Flags image-editor / AI-generator software signatures
      const photoshopped = verifyPanoramaxStacProof(
        {
          ...cleanStac,
          properties: {
            ...cleanStac.properties,
            exif: { "Exif.Image.Software": "Adobe Photoshop 25.0", DigitalSourceType: "trainedAlgorithmicMedia" },
          },
        },
        { panoramaxHost: "api.panoramax.xyz", assetLat: 9.9816, assetLon: 76.2999, nowIso: "2026-11-27T12:00:00Z" },
      );
      expect(photoshopped.ok).toBe(false);
      if (!photoshopped.ok) expect(photoshopped.reasons).toContain("suspected_edited_or_synthetic_media");
    });

    it("enforces cross-cohort anti-collusion, deterministic sortition, suspended verifier rejection, and anti-whitewash escalation", () => {
      const pool = [
        { id: "v-ekm-a", githubUserId: 101, district: "Ernakulam", cohort: "cohort-odk", status: "active" as const, addedAt: "2026-11-01" },
        { id: "v-ekm-b", githubUserId: 102, district: "Ernakulam", cohort: "cohort-odk", status: "active" as const, addedAt: "2026-11-01" },
        { id: "v-kzd-c", githubUserId: 103, district: "Kozhikode", cohort: "cohort-osm", status: "active" as const, addedAt: "2026-11-01" },
        { id: "v-tvm-d", githubUserId: 104, district: "Thiruvananthapuram", cohort: "cohort-campus", status: "active" as const, addedAt: "2026-11-01" },
        { id: "v-susp-e", githubUserId: 105, district: "Kollam", cohort: "cohort-indep", status: "suspended" as const, addedAt: "2026-11-01" },
      ];

      // Deterministic sortition excludes suspended verifiers, picks across >=2 cohorts, includes out-of-district
      const assigned1 = selectSortitionVerifiers("issue-42:2026-11-27", "Ernakulam", pool, 3);
      const assigned2 = selectSortitionVerifiers("issue-42:2026-11-27", "Ernakulam", pool, 3);
      expect(assigned1.map((v) => v.id)).toEqual(assigned2.map((v) => v.id));
      expect(assigned1.some((v) => v.id === "v-susp-e")).toBe(false);
      expect(new Set(assigned1.map((v) => v.cohort)).size).toBeGreaterThanOrEqual(2);
      expect(assigned1.some((v) => v.district !== "Ernakulam")).toBe(true);

      // Layer 2 Official Updates ledger rejects same-cohort collusion and accepts cross-cohort verified SHA-256 orders
      const strictManifest: VerifiersManifest = {
        schemaVersion: 1,
        quorum: 2,
        maxDistanceMeters: 50,
        stalenessDays: 90,
        requireCrossCohort: true,
        allowedPanoramaxHosts: ["api.panoramax.xyz"],
        electionSilenceConstituencies: [],
        verifiers: pool,
      };
      const baseUpdate: OfficialUpdateEntry = {
        id: "upd-go-2026-01",
        kind: "officer-change",
        targetRecordId: "district-collector-kollam",
        district: "Kollam",
        submitterId: "citizen-55",
        summary: "GAD transfer order G.O.(Rt) No. 4120/2026/GAD appointing new District Collector.",
        sourceUrl: "https://gad.kerala.gov.in/orders/go-4120-2026.pdf",
        sourceSha256: "a".repeat(64),
        verifiedAt: "2026-11-27T10:00:00Z",
        approvals: [
          { verifierId: "v-ekm-a", signedCommit: true, approvedAt: "2026-11-27T11:00:00Z" },
          { verifierId: "v-ekm-b", signedCommit: true, approvedAt: "2026-11-27T11:30:00Z" }, // SAME cohort collusion!
        ],
      };
      expect(validateOfficialUpdatesLedger(strictManifest, [baseUpdate]).valid).toBe(false);

      const crossCohortUpdate: OfficialUpdateEntry = {
        ...baseUpdate,
        approvals: [
          { verifierId: "v-ekm-a", signedCommit: true, approvedAt: "2026-11-27T11:00:00Z" },
          { verifierId: "v-kzd-c", signedCommit: true, approvedAt: "2026-11-27T11:30:00Z" }, // Different cohort!
        ],
      };
      expect(validateOfficialUpdatesLedger(strictManifest, [crossCohortUpdate]).valid).toBe(true);

      // Anti-Whitewash conflict detection: VERIFIED_INTACT within 30d of SURFACE_DAMAGED requires 3 verifiers
      const conflict = checkAntiWhitewashConflict(
        { targetAssetId: "KPWD-EKM-101", tag: "VERIFIED_INTACT", capturedAt: "2026-11-27T10:00:00Z" },
        [{ id: "fc-old", targetAssetId: "KPWD-EKM-101", tag: "SURFACE_DAMAGED", capturedAt: "2026-11-15T10:00:00Z" }],
        30,
      );
      expect(conflict.conflict).toBe(true);
      expect(conflict.requiredQuorum).toBe(3);
    });
  });

  describe("Multi-Model + METAR Kerala Rainfall Consensus", () => {
    it("rejects single-model tropical drizzle bias and distant evening rain probabilities during sunny afternoons", () => {
      const hrProbsDryNow = Array.from({ length: 24 }, (_, h) => (h >= 19 ? 90 : 2));
      const hrPrecipDryNow = Array.from({ length: 24 }, (_, h) => (h === 19 ? 2.4 : 0));

      const res = computeDistrictWeatherConsensus({
        models: [
          {
            current: { temperature_2m: 32, cloud_cover: 42, precipitation: 0.2, rain: 0.2, weather_code: 53, wind_speed_10m: 9, wind_direction_10m: 260 },
            hourly: { precipitation: hrPrecipDryNow, precipitation_probability: hrProbsDryNow },
            daily: { precipitation_sum: [3.2], precipitation_probability_max: [92] },
          },
          {
            current: { cloud_cover: 48, precipitation: 0, rain: 0, weather_code: 1 },
            hourly: { precipitation: hrPrecipDryNow, precipitation_probability: hrProbsDryNow },
            daily: { precipitation_sum: [4.1], precipitation_probability_max: [95] },
          },
          {
            current: { cloud_cover: 60, precipitation: 0, rain: 0, weather_code: 2 },
            hourly: { precipitation: hrPrecipDryNow, precipitation_probability: hrProbsDryNow },
            daily: { precipitation_sum: [2.8], precipitation_probability_max: [75] },
          },
        ],
        istHour: 13,
        rawMetar: "METAR VOCI 280730Z VRB02KT 6000 FEW015 SCT020 33/23 Q1013 NOSIG",
        isAirportDistrict: true,
      });

      expect(res.isRaining).toBe(false);
      expect(res.rainMm).toBe(0);
      expect(res.rainProbPct).toBeLessThanOrEqual(5);
      expect(res.todayRainMm).toBe(3.2);
      expect(res.peakRainHourIst).toBe("19:00 IST");
    });

    it("detects genuine 2-of-3 model rain consensus and live METAR ground-station precipitation", () => {
      const rainy = computeDistrictWeatherConsensus({
        models: [
          { current: { temperature_2m: 26, cloud_cover: 92, precipitation: 2.1, rain: 2.1, weather_code: 61 } },
          { current: { cloud_cover: 95, precipitation: 1.8, rain: 1.8, weather_code: 61 } },
          { current: { cloud_cover: 88, precipitation: 0.0, rain: 0.0, weather_code: 3 } },
        ],
        istHour: 16,
        rawMetar: "METAR VOCL 281030Z 25008KT 4000 BKN012 OVC020 26/24 Q1011",
        isAirportDistrict: true,
      });
      expect(rainy.isRaining).toBe(true);
      expect(rainy.rainMm).toBe(1.8);

      const metarOverride = computeDistrictWeatherConsensus({
        models: [
          { current: { temperature_2m: 27, cloud_cover: 65, precipitation: 0, rain: 0, weather_code: 2 } },
          { current: { cloud_cover: 60, precipitation: 0, rain: 0, weather_code: 2 } },
        ],
        istHour: 16,
        rawMetar: "METAR VOCI 281030Z 27012KT 3000 -SHRA BKN012 FEW025CB 27/25 Q1011",
        isAirportDistrict: true,
      });
      expect(metarOverride.isRaining).toBe(true);
      expect(metarOverride.rainMm).toBeGreaterThanOrEqual(0.2);

      // Dry-sky METAR veto overrides trace <1.5mm model drizzle on both airport and non-airport districts
      const drySkyVeto = computeDistrictWeatherConsensus({
        models: [
          { current: { temperature_2m: 33, cloud_cover: 40, precipitation: 0.3, rain: 0.3, weather_code: 51 } },
          { current: { cloud_cover: 45, precipitation: 0.2, rain: 0.2, weather_code: 51 } },
          { current: { cloud_cover: 35, precipitation: 0.0, rain: 0.0, weather_code: 1 } },
        ],
        istHour: 13,
        rawMetar: "METAR VOKN 280730Z 25004KT 6000 FEW012 32/23 Q1013 NOSIG",
        isAirportDistrict: true,
      });
      expect(drySkyVeto.isRaining).toBe(false);
      expect(drySkyVeto.rainMm).toBe(0);

      // Non-airport district (Alappuzha/Kottayam) with 0.2mm NWP trace drizzle + VOCI dry TS/SCT METAR stays dry
      const alappuzhaTrace = computeDistrictWeatherConsensus({
        models: [
          { current: { temperature_2m: 25, cloud_cover: 67, precipitation: 0.2, rain: 0.2, weather_code: 51 } },
          { current: { cloud_cover: 72, precipitation: 0.2, rain: 0.2, weather_code: 53 } },
          { current: { cloud_cover: 64, precipitation: 0.1, rain: 0.1, weather_code: 3 } },
        ],
        istHour: 21,
        rawMetar: "METAR VOCI 281530Z 00000KT 5000 TS FEW012 FEW025CB SCT080 27/25 Q1015 NOSIG",
        isAirportDistrict: false,
      });
      expect(alappuzhaTrace.isRaining).toBe(false);
      expect(alappuzhaTrace.rainMm).toBe(0);
    });
  });

  describe("Zero-Cookie PostHog EU Telemetry Allowlist & PII Sanitizer", () => {
    it("sanitizes $exception, $web_vitals, and coarse layer events with $ip: null, personless flag, and PII scrubbing", () => {
      const batchJson = JSON.stringify({
        events: [
          {
            event: "$exception",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            pathname: "/?q=9847012345&lat=9.9312&lon=76.2673#ward=12",
            exception_type: "WebGLContextLostError",
            exception_value: "Context lost for user@gmail.com phone +91 98470 12345 Aadhaar 4589 1234 9087",
            handled: false,
            frames: [
              {
                filename: "https://ashareeri.tinkeringdao.dev/assets/mapEngine-abc123.js?token=secret#L1",
                function: "renderDeckOverlay",
                lineno: 412,
                colno: 18,
              },
            ],
            viewport_class: "mobile",
            lat: 9.9312,
            lon: 76.2673,
            wardCode: "G07012",
            q: "house search",
          },
          {
            event: "$web_vitals",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            pathname: "/",
            metric_name: "LCP",
            metric_value: 1420.5,
            metric_rating: "good",
            viewport_class: "mobile",
          },
          {
            event: "ashareeri_layer_toggled",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            layer_id: "kiifb-projects",
            enabled: true,
            locale: "ml",
          },
        ],
      });

      const res = sanitizeClientTelemetryBatch(batchJson);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.summary).toEqual({
        total: 3,
        exceptions: 1,
        vitals: 1,
        interactions: 1,
      });

      const exc = res.events[0]!;
      expect(exc.event).toBe("$exception");
      expect(exc.properties.$ip).toBeNull();
      expect(exc.properties.$process_person_profile).toBe(false);
      expect(exc.properties.$pathname).toBe("/");
      expect(exc.properties.$current_url).toBe("https://ashareeri.tinkeringdao.dev/");
      expect("lat" in exc.properties).toBe(false);
      expect("lon" in exc.properties).toBe(false);
      expect("wardCode" in exc.properties).toBe(false);
      expect("q" in exc.properties).toBe(false);

      const excList = exc.properties.$exception_list as Array<Record<string, unknown>>;
      expect(Array.isArray(excList)).toBe(true);
      expect(excList[0]?.type).toBe("WebGLContextLostError");
      expect(String(excList[0]?.value)).not.toContain("user@gmail.com");
      expect(String(excList[0]?.value)).not.toContain("98470 12345");
      expect(String(excList[0]?.value)).not.toContain("4589 1234 9087");
      const stack = excList[0]?.stacktrace as { frames: Array<Record<string, unknown>> };
      expect(stack.frames[0]?.filename).toBe("/assets/mapEngine-abc123.js");
    });

    it("rejects unallowlisted event names, empty batches, and oversized payloads", () => {
      expect(
        sanitizeClientTelemetryBatch(
          JSON.stringify({ events: [{ event: "$autocapture", distinct_id: "550e8400-e29b-41d4-a716-446655440000" }] }),
        ).ok,
      ).toBe(false);
      expect(sanitizeClientTelemetryBatch(JSON.stringify({ events: [] })).ok).toBe(false);
      expect(sanitizeClientTelemetryBatch("x".repeat(40_000)).ok).toBe(false);
    });

    it("enriches deep diagnostic events with native PostHog Web Vitals keys, waterfall timings, breadcrumbs, and GeoIP-disabled country/colo while stripping PII", () => {
      const deepBatch = JSON.stringify({
        events: [
          {
            event: "$web_vitals",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            pathname: "/",
            metric_name: "CLS",
            metric_value: 0.1224,
            metric_rating: "needs-improvement",
            vital_target: "layer-rail",
            viewport_class: "mobile",
            net_type: "4g",
            mem_gb_bucket: 4,
            cpu_bucket: "5-8",
          },
          {
            event: "ashareeri_map_ready",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            duration_ms: 2738,
            dns_ms: 42,
            tcp_tls_ms: 195,
            ttfb_ms: 1864,
            dom_parse_ms: 310,
            map_load_ms: 564,
            layer_count: 19,
            basemap: "vector",
            theme: "tactical",
            viewport_class: "mobile",
            net_type: "4g",
          },
          {
            event: "ashareeri_client_fetch_issue",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            resource_bucket: "tile:pwd-mvt",
            http_status: 502,
            duration_ms: 4120,
            failure_kind: "http_error",
            url: "https://ashareeri.tinkeringdao.dev/api/pwd/mvt/14/11640/7621.mvt?secret=1",
          },
          {
            event: "ashareeri_jank_summary",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            long_task_count: 3,
            max_long_task_ms: 142,
            viewport_class: "mobile",
          },
          {
            event: "ashareeri_search_health",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            result_bucket: "4+",
            duration_ms: 185,
            q: "citizen private address",
          },
          {
            event: "$exception",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            exception_type: "MapLibreRuntimeError",
            exception_value: "Source tile decode error",
            handled: true,
            release_version: "0.1.0-abc1234",
            steps: [
              { step: "layer:pwd-roads:on" },
              { step: "fetch_err:tile:pwd-mvt:502" },
              { step: "unsafe free text with spaces and user@gmail.com" },
            ],
          },
        ],
      });

      const res = sanitizeClientTelemetryBatch(deepBatch, {
        publicOrigin: "https://ashareeri.tinkeringdao.dev",
        countryCode: "IN",
        edgeColo: "COK",
      });
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      const vital = res.events[0]!;
      expect(vital.properties.$geoip_disable).toBe(true);
      expect(vital.properties.$ip).toBeNull();
      expect(vital.properties.$host).toBe("ashareeri.tinkeringdao.dev");
      expect(vital.properties.country_code).toBe("IN");
      expect(vital.properties.$geoip_country_code).toBe("IN");
      expect(vital.properties.edge_colo).toBe("COK");
      expect(vital.properties.$device_type).toBe("Mobile");
      expect(vital.properties.$web_vitals_CLS_value).toBe(0.122);
      expect(vital.properties.vital_target).toBe("layer-rail");
      expect(vital.properties.net_type).toBe("4g");
      expect(vital.properties.mem_gb_bucket).toBe(4);
      expect(vital.properties.cpu_bucket).toBe("5-8");

      const boot = res.events[1]!;
      expect(boot.properties.ttfb_ms).toBe(1864);
      expect(boot.properties.map_load_ms).toBe(564);
      expect(boot.properties.dns_ms).toBe(42);
      expect(boot.properties.tcp_tls_ms).toBe(195);
      expect(boot.properties.dom_parse_ms).toBe(310);

      const fetchIssue = res.events[2]!;
      expect(fetchIssue.properties.resource_bucket).toBe("tile:pwd-mvt");
      expect(fetchIssue.properties.http_status).toBe(502);
      expect(fetchIssue.properties.failure_kind).toBe("http_error");
      expect("url" in fetchIssue.properties).toBe(false);

      const jank = res.events[3]!;
      expect(jank.properties.long_task_count).toBe(3);
      expect(jank.properties.max_long_task_ms).toBe(142);

      const searchEv = res.events[4]!;
      expect(searchEv.properties.result_bucket).toBe("4+");
      expect("q" in searchEv.properties).toBe(false);

      const exc = res.events[5]!;
      expect(exc.properties.$app_version).toBe("0.1.0-abc1234");
      expect(exc.properties.$lib_version).toBe("0.1.0-abc1234");
      const steps = exc.properties.$exception_steps as Array<{ $message: string; $timestamp: string }>;
      expect(steps).toHaveLength(2);
      expect(steps[0]?.$message).toBe("layer:pwd-roads:on");
      expect(typeof steps[0]?.$timestamp).toBe("string");
      expect(steps[1]?.$message).toBe("fetch_err:tile:pwd-mvt:502");

      // Uncollapsed dynamic entity IDs or forged coordinate breadcrumbs must be stripped
      const spoofBatch = sanitizeClientTelemetryBatch(
        JSON.stringify({
          events: [
            {
              event: "ashareeri_client_fetch_issue",
              distinct_id: "550e8400-e29b-41d4-a716-446655440000",
              pathname: "/ward/G07012",
              resource_bucket: "/api/pwd/dlp/98765",
              http_status: 502,
            },
            {
              event: "$exception",
              distinct_id: "550e8400-e29b-41d4-a716-446655440000",
              exception_type: "Error",
              exception_value: "Test",
              steps: [{ step: "ward:g07012:9.9312:76.2673" }],
            },
          ],
        }),
      );
      expect(spoofBatch.ok).toBe(true);
      if (spoofBatch.ok) {
        expect(spoofBatch.events[0]!.properties.$pathname).toBe("/");
        expect("resource_bucket" in spoofBatch.events[0]!.properties).toBe(false);
        expect("$exception_steps" in spoofBatch.events[1]!.properties).toBe(false);
      }
    });

    it("sanitizes browser CSP violation reports into IP-stripped, hostname-only $csp_violation events and collapses extension UUIDs", () => {
      const cspBody = JSON.stringify({
        "csp-report": {
          "document-uri": "https://ashareeri.tinkeringdao.dev/?lat=9.9312&lon=76.2673",
          "violated-directive": "script-src-elem",
          "effective-directive": "script-src-elem",
          "blocked-uri": "https://cdn.suspicious-ext.example/inject.js?user=citizen@gmail.com",
          disposition: "enforce",
          "status-code": 200,
        },
      });

      const res = sanitizeCspViolationReport(cspBody, {
        publicOrigin: "https://ashareeri.tinkeringdao.dev",
        countryCode: "DE",
        edgeColo: "FRA",
      });
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.event.event).toBe("$csp_violation");
      expect(res.event.properties.$ip).toBeNull();
      expect(res.event.properties.$geoip_disable).toBe(true);
      expect(res.event.properties.$process_person_profile).toBe(false);
      expect(res.event.properties.effective_directive).toBe("script-src-elem");
      expect(res.event.properties.$csp_effective_directive).toBe("script-src-elem");
      expect(res.event.properties.blocked_host).toBe("cdn.suspicious-ext.example");
      expect(res.event.properties.$csp_blocked_url).toBe("https://cdn.suspicious-ext.example/");
      expect(res.event.properties.disposition).toBe("enforce");
      expect(JSON.stringify(res.event)).not.toContain("9.9312");
      expect(JSON.stringify(res.event)).not.toContain("citizen@gmail.com");
      expect(JSON.stringify(res.event)).not.toContain("inject.js");

      // Per-profile Firefox/Safari extension UUIDs must collapse to "browser-extension"
      const extRes = sanitizeCspViolationReport(
        JSON.stringify({
          "csp-report": {
            "effective-directive": "script-src-elem",
            "blocked-uri": "moz-extension://7f8a9b0c-1234-4567-89ab-cdef01234567/content.js",
          },
        }),
      );
      expect(extRes.ok).toBe(true);
      if (extRes.ok) {
        expect(extRes.event.properties.blocked_host).toBe("browser-extension");
        expect(JSON.stringify(extRes.event)).not.toContain("7f8a9b0c");
      }
    });

    it("enriches state subdivision (IN-KL), validates closed 14-district Kerala exploration & dataset hydration summaries, and flags upstream_degraded edge APIs", () => {
      const batch = JSON.stringify({
        events: [
          {
            event: "ashareeri_district_explored",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            kerala_district: "kozhikode",
            entity_kind: "ward",
            wardId: "G11042",
            lat: 11.2588,
          },
          {
            event: "ashareeri_data_fetch_summary",
            distinct_id: "550e8400-e29b-41d4-a716-446655440000",
            datasets_ok: 14,
            datasets_failed: 1,
            total_fetch_ms: 680,
            max_fetch_ms: 210,
            slowest_resource: "/data/kiifb-projects.geojson",
          },
        ],
      });

      const res = sanitizeClientTelemetryBatch(batch, {
        publicOrigin: "https://ashareeri.tinkeringdao.dev",
        countryCode: "IN",
        regionCode: "KL",
        regionName: "Kerala",
        edgeColo: "CNN",
      });
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      const distEv = res.events[0]!;
      expect(distEv.properties.country_code).toBe("IN");
      expect(distEv.properties.region_code).toBe("IN-KL");
      expect(distEv.properties.$geoip_subdivision_1_code).toBe("KL");
      expect(distEv.properties.$geoip_subdivision_1_name).toBe("Kerala");
      expect(distEv.properties.edge_colo).toBe("CNN");
      expect(distEv.properties.kerala_district).toBe("kozhikode");
      expect(distEv.properties.entity_kind).toBe("ward");
      expect("wardId" in distEv.properties).toBe(false);
      expect("lat" in distEv.properties).toBe(false);

      const dfEv = res.events[1]!;
      expect(dfEv.properties.datasets_ok).toBe(14);
      expect(dfEv.properties.datasets_failed).toBe(1);
      expect(dfEv.properties.total_fetch_ms).toBe(680);
      expect(dfEv.properties.max_fetch_ms).toBe(210);
      expect(dfEv.properties.slowest_resource).toBe("/data/kiifb-projects.geojson");
    });

    it("sanitizes ashareeri_view_changed for dark mode, satellite, and 3D toggles while stripping unknown keys", () => {
      const res = sanitizeClientTelemetryBatch(
        JSON.stringify({
          events: [
            {
              event: "ashareeri_view_changed",
              view_toggle: "theme",
              theme: "tactical",
              locale: "ml",
              userEmail: "leak@example.com",
            },
            {
              event: "ashareeri_view_changed",
              view_toggle: "basemap",
              basemap: "satellite",
              locale: "en",
            },
            {
              event: "ashareeri_view_changed",
              view_toggle: "terrain",
              enabled: true,
              locale: "en",
            },
          ],
        }),
        { countryCode: "IN", regionCode: "KL", edgeColo: "MAA" },
      );

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.events.length).toBe(3);
      expect(res.summary.interactions).toBe(3);

      expect(res.events[0]!.properties.view_toggle).toBe("theme");
      expect(res.events[0]!.properties.theme).toBe("tactical");
      expect(res.events[0]!.properties.locale).toBe("ml");
      expect("userEmail" in res.events[0]!.properties).toBe(false);

      expect(res.events[1]!.properties.view_toggle).toBe("basemap");
      expect(res.events[1]!.properties.basemap).toBe("satellite");

      expect(res.events[2]!.properties.view_toggle).toBe("terrain");
      expect(res.events[2]!.properties.enabled).toBe(true);
    });
  });
});
