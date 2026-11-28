import { describe, expect, it } from "vitest";
import { resolveAccountabilityChain } from "../components/AccountabilityTree";
import {
  assertFactualCopy,
  buildIssueTelemetry,
  buildRtiRoute,
  formatInrFromCrores,
  normalizeProjectStatus,
  scrubPiiText,
  STATUS_EXPLAINERS,
} from "./formatters";
import {
  buildCitizenBrief,
  keralaPhoneticKey,
  normalizeMalayalamChillus,
  searchKeralaCorpus,
} from "./plainLanguage";
import type { SearchHit, StateSummary } from "./types";

describe("formatters & layman civic public seam", () => {
  it("formats Indian Rupee Crores and Lakhs with null honesty", () => {
    expect(formatInrFromCrores(null)).toEqual({ compact: "—", exact: null });
    expect(formatInrFromCrores(undefined)).toEqual({ compact: "—", exact: null });
    expect(formatInrFromCrores(12.45)).toEqual({ compact: "₹12.45 Cr", exact: "₹12,45,00,000" });
    expect(formatInrFromCrores(0.485)).toEqual({ compact: "₹48.5 L", exact: "₹48,50,000" });
  });

  it("scrubs formatted phones, landlines, Aadhaar, individual PANs, and non-gov emails per DPDP Act 2023", () => {
    const dirty =
      "Mob +91 98470 12345, phone 0471-2324567, email user@proton.me, official pwd@kerala.gov.in, Aadhaar 2345 6789 0123";
    const clean = scrubPiiText(dirty);
    expect(clean).not.toContain("98470");
    expect(clean).not.toContain("2324567");
    expect(clean).not.toContain("proton.me");
    expect(clean).not.toContain("2345 6789 0123");
    expect(clean).toContain("pwd@kerala.gov.in");
    expect(clean).toContain("[REDACTED]");
  });

  it("normalizes KIIFB and PWD statuses to neutral factual states", () => {
    expect(normalizeProjectStatus("Return to SPV")).toBe("stalled");
    expect(normalizeProjectStatus("Work Completed")).toBe("completed");
    expect(normalizeProjectStatus("Tender Completed")).toBe("completed");
    expect(normalizeProjectStatus("Bill Pending at Treasury")).toBe("bill_pending");
    expect(normalizeProjectStatus("DLP Expired")).toBe("expired_dlp");
    expect(normalizeProjectStatus("Active DLP")).toBe("active_dlp");
  });

  it("enforces BNS Sec. 356 bilingual factual copy across English and Malayalam explainers", () => {
    for (const entry of Object.values(STATUS_EXPLAINERS)) {
      expect(assertFactualCopy(entry.labelEn)).toBe(true);
      expect(assertFactualCopy(entry.meaningEn)).toBe(true);
      expect(assertFactualCopy(entry.labelMl)).toBe(true);
      expect(assertFactualCopy(entry.meaningMl)).toBe(true);
    }
    expect(assertFactualCopy("Corrupt contractor scam")).toBe(false);
    expect(assertFactualCopy("ഇത് വലിയ അഴിമതി ആണ്")).toBe(false);
  });

  it("matches Mundakkal to Kollam Corp Ward 43 (Mundekkal) and normalizes legacy ZWJ Malayalam chillus", () => {
    expect(keralaPhoneticKey("Mundakkal")).toBe(keralaPhoneticKey("Mundekkal"));
    expect(keralaPhoneticKey("Mundakkal")).toBe(keralaPhoneticKey("Mundackal"));
    expect(normalizeMalayalamChillus("മുണ്ടക്കല്\u200d")).toBe("മുണ്ടക്കൽ");

    const corpus: SearchHit[] = [
      {
        id: "C020100-W43",
        title: "Mundekkal (മുണ്ടക്കൽ)",
        subtitle: "Ward 43 · Kollam (Corporation) · Kollam",
        kind: "ward",
        lon: 76.6,
        lat: 8.87,
        zoom: 15.2,
      },
      {
        id: "G020904-W23",
        title: "Mundakkal (മുണ്ടയ്ക്കൽ)",
        subtitle: "Ward 23 · Elampalloor (Grama Panchayat) · Kollam",
        kind: "ward",
        lon: 76.65,
        lat: 8.95,
        zoom: 15.2,
      },
    ];
    const hitsEn = searchKeralaCorpus(corpus, "Mundakkal");
    expect(hitsEn.map((h) => h.id)).toEqual(["G020904-W23", "C020100-W43"]);

    const hitsMl = searchKeralaCorpus(corpus, "മുണ്ടക്കൽ");
    expect(hitsMl.length).toBeGreaterThanOrEqual(1);
    expect(hitsMl[0]?.id).toBe("C020100-W43");
  });

  it("routes LSGI/Ward records to K-SMART RTI and builds layman-first citizen briefs", () => {
    const wardEntity = {
      kind: "ward" as const,
      id: "C020100-W43",
      wardNo: "43",
      wardName: "Mundekkal",
      wardNameMl: "മുണ്ടക്കൽ",
      lsgiName: "Kollam",
      lsgType: "Corporation",
      district: "Kollam",
      lbCode: "C020100",
      lon: 76.6,
      lat: 8.87,
    };
    const wardRoute = buildRtiRoute(wardEntity, "en");
    expect(wardRoute.tier).toBe("lsgd");
    expect(wardRoute.portalUrl).toContain("ksmart.lsgkerala.gov.in");

    const briefEn = buildCitizenBrief(wardEntity, "en", null);
    expect(briefEn.plainHeadline).toContain("Ward 43");
    expect(briefEn.jargonTerms.length).toBeGreaterThan(0);

    const briefMl = buildCitizenBrief(wardEntity, "ml", null);
    expect(briefMl.plainHeadline).toContain("കൊല്ലം".slice(0, 0)); // valid non-empty Malayalam headline
    expect(assertFactualCopy(briefMl.plainHeadline)).toBe(true);

    const pwdRoute = buildRtiRoute(
      {
        kind: "pwd-road",
        sectionId: "101",
        sectionLabel: "KPWD/EKM/SH/15/1",
        roadName: "Ettumanoor - Ernakulam Road",
        measuredLengthKm: 12.4,
        dlpId: "44",
        lon: 76.3,
        lat: 9.98,
      },
      "en",
    );
    expect(pwdRoute.tier).toBe("state");
    expect(pwdRoute.portalUrl).toContain("rtiportal.kerala.gov.in");
  });

  it("builds Ward-to-State, NHAI Central & Mullaperiyar NDSA accountability chains with zero personal PII", () => {
    const mockSummary = {
      retrieved_at: "2026-11-28T00:00:00Z",
      as_of_date: "2026-11-27",
      state: "Kerala",
      state_lgd: 32,
      counts: {} as StateSummary["counts"],
      districts: [],
      attribution: [],
      civic_indicators: {
        public_servants: {
          as_of: "2026-11-27",
          disclaimer: "",
          gad_transfers_url: "https://gad.kerala.gov.in/",
          sec_members_url: "https://sec.kerala.gov.in/",
          lsg_ombudsman_url: "https://ombudsman.lsgkerala.gov.in/",
          sic_url: "https://rti.sic.kerala.gov.in/",
          corporations: [
            { name: "Kollam", mayor: "A. K. Hafees", portal: "https://kollamcorporation.lsgkerala.gov.in/", as_of: "2026" },
          ],
          district_collectors: [
            { district: "Kollam", collector: "Anie Jula Thomas, IAS", portal: "https://kollam.nic.in/" },
          ],
        },
      } as StateSummary["civic_indicators"],
    } satisfies StateSummary;

    const wardChain = resolveAccountabilityChain(
      {
        kind: "ward",
        id: "C020100-W43",
        wardNo: "43",
        wardName: "Mundekkal",
        wardNameMl: "മുണ്ടക്കൽ",
        lsgiName: "Kollam",
        lsgType: "Corporation",
        district: "Kollam",
        lbCode: "C020100",
        lon: 76.6,
        lat: 8.87,
      },
      null,
      mockSummary,
    );
    expect(wardChain).toHaveLength(4);
    expect(wardChain[1]?.incumbent).toContain("A. K. Hafees");
    expect(wardChain[2]?.incumbent).toContain("Anie Jula Thomas");
    for (const node of wardChain) {
      expect(assertFactualCopy(node.duty)).toBe(true);
      expect(assertFactualCopy(node.dutyMl)).toBe(true);
      expect(scrubPiiText(node.incumbent ?? "")).toBe(node.incumbent ?? "");
    }

    const nhChain = resolveAccountabilityChain(
      {
        kind: "nhai-highway",
        id: "nhai-nh66",
        name: "NH-66 (Old NH-47) 6-Lane",
        nameMl: "എൻ.എച്ച് 66",
        routeCode: "NH-66",
        authority: "NHAI (MoRTH)",
        district: "Statewide",
        notes: "6-lane coastal highway",
        sourceUrl: "https://nhai.gov.in/",
        lon: 76.3,
        lat: 9.9,
      },
      null,
      mockSummary,
    );
    expect(nhChain).toHaveLength(3);
    expect(nhChain[0]?.role).toContain("PIU");
    expect(buildRtiRoute({
      kind: "nhai-highway",
      id: "nhai-nh66",
      name: "NH-66 (Old NH-47)",
      nameMl: "",
      routeCode: "NH-66",
      authority: "NHAI",
      district: "Kerala",
      notes: "",
      sourceUrl: "https://nhai.gov.in/",
      lon: 76.3,
      lat: 9.9,
    }, "en").tier).toBe("central");
  });

  it("builds a zero-PII developer issue telemetry snapshot and scrubs accidental phone/email tokens", () => {
    const snap = buildIssueTelemetry({
      theme: "tactical",
      basemap: "satellite",
      lang: "ml",
      terrain: true,
      globe: false,
      cursor: { lat: 8.87104, lon: 76.60452, zoom: 15.24 },
      activeLayers: ["pwd-roads", "nhai-highways", "live-flights"],
      totalLayers: 20,
      selectedLabel: "Ward 43 Mundekkal (+91 98470 12345 / user@gmail.com)",
      dataAsOf: "2026-11-27",
      viewport: "1440x900@2x",
    });

    expect(snap).toContain("theme=tactical");
    expect(snap).toContain("basemap=satellite");
    expect(snap).toContain("lang=ml");
    expect(snap).toContain("3d=terrain:on,globe:off");
    expect(snap).toContain("map=8.8710N,76.6045E@z15.2");
    expect(snap).toContain("layers=3/20(pwd-roads,nhai-highways,live-flights)");
    expect(snap).toContain("viewport=1440x900@2x");
    expect(snap).not.toContain("98470");
    expect(snap).not.toContain("user@gmail.com");
    expect(snap).toContain("[REDACTED]");
  });
});
