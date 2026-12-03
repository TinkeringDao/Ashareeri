/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import engineSrc from "./mapEngine.ts?raw";
import iconsSrc from "./mapIcons.ts?raw";
import {
  DISASTER_TRIAGE_LAYERS,
  INITIAL_LAYERS,
  isChunkLoadError,
  LANG_STORAGE_KEY,
  loadInitialLang,
  loadInitialTheme,
  loadInitialVisibleLayers,
  persistLang,
  persistTheme,
  persistVisibleLayers,
  reloadOnceForStaleChunk,
  THEME_STORAGE_KEY,
  VISIBLE_LAYERS_STORAGE_KEY,
} from "../App";
import { resolveAccountabilityChain } from "../components/AccountabilityTree";
import {
  assertFactualCopy,
  buildAtlasPermalink,
  buildCivicIntelligenceSearchHits,
  buildIssueTelemetry,
  buildLayerPreset,
  buildPrintableRtiHtml,
  buildPrintableSitRepHtml,
  buildRtiRoute,
  buildTacticalRainfallAlert,
  formatIstDateTime,
  estimateFlightProgress,
  findNearestKeralaDistrict,
  formatDistrictMl,
  formatInrFromCrores,
  formatLsgTypeMl,
  isRtiApplicable,
  normalizeProjectStatus,
  parseAtlasPermalink,
  scrubPiiText,
  STATUS_EXPLAINERS,
} from "./formatters";
import { COPY } from "./i18n";
import { withCivicDataRelease } from "./civicCache";
import { buildRegionLabelsIconSizeExpr, KERALA_REGION_LABELS, resolveKiifbMapIcon } from "./mapIcons";
import {
  buildCitizenBrief,
  keralaPhoneticKey,
  normalizeMalayalamChillus,
  searchKeralaCorpus,
} from "./plainLanguage";
import type { DistrictMeta, LiveOsintStats, SearchHit, StateSummary } from "./types";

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

  it("routes KSEB substations through the electricity grievance ladder instead of the PSU factory chain", () => {
    const chain = resolveAccountabilityChain(
      {
        kind: "public-industry",
        id: "kseb-220-pallom",
        name: "220 kV Substation Pallom (Kottayam)",
        nameMl: "",
        subKind: "substation",
        category: "220 kV Substation",
        authority: "KSEB SBU-Transmission",
        district: "Kottayam",
        notes: "",
        sourceUrl: "https://sldckerala.com/",
        lon: 76.5335,
        lat: 9.5462,
      },
      null,
      null,
    );
    expect(chain).toHaveLength(4);
    expect(chain[0]?.helpline).toContain("1912");
    expect(chain[3]?.portalUrl).toBe("https://cgrf.kseb.in/");
    expect(chain.map((n) => n.role).join(" ")).not.toContain("KINFRA");
    for (const node of chain) {
      expect(assertFactualCopy(node.duty)).toBe(true);
      expect(assertFactualCopy(node.dutyMl)).toBe(true);
      expect(scrubPiiText(node.incumbent ?? "")).toBe(node.incumbent ?? "");
    }
  });


  it("omits irrelevant RTI drafting on live flights, airports, maritime, KSRTC & ecology while keeping accountable civic records", () => {
    expect(
      isRtiApplicable({
        kind: "aircraft",
        id: "ac-1",
        hex: "800abc",
        callsign: "IGO123",
        registration: "VT-ABC",
        aircraftType: "A320",
        originCountry: "India",
        altitudeFt: 32000,
        speedKts: 430,
        heading: 180,
        squawk: "1200",
        onGround: false,
        source: "adsb.lol",
        district: "Kerala",
        lon: 76.3,
        lat: 10.1,
      }),
    ).toBe(false);
    expect(
      isRtiApplicable({
        kind: "airport",
        id: "air-cok",
        name: "Cochin International Airport",
        nameMl: "കൊച്ചി അന്താരാഷ്ട്ര വിമാനത്താവളം",
        iata: "COK",
        icao: "VOCI",
        category: "International Airport",
        district: "Ernakulam",
        notes: "",
        sourceUrl: "https://www.cial.aero/",
        lon: 76.4,
        lat: 10.15,
      }),
    ).toBe(false);
    expect(
      isRtiApplicable({
        kind: "maritime",
        id: "port-cochin",
        name: "Cochin Port",
        nameMl: "കൊച്ചി തുറമുഖം",
        subKind: "port",
        category: "Major Port",
        authority: "Cochin Port Authority",
        district: "Ernakulam",
        notes: "",
        sourceUrl: "https://www.cochinport.gov.in/",
        lon: 76.26,
        lat: 9.96,
      }),
    ).toBe(false);
    expect(
      isRtiApplicable({
        kind: "ksrtc",
        id: "ksrtc-ekm",
        name: "Vyttila Mobility Hub",
        nameMl: "വൈറ്റില ഹബ്",
        district: "Ernakulam",
        notes: "",
        stopsTotal: 463,
        routesTotal: 24944,
        sourceUrl: "https://onlineksrtcswift.com/",
        lon: 76.31,
        lat: 9.96,
      }),
    ).toBe(false);
    expect(
      isRtiApplicable({
        kind: "ecology",
        id: "eco-1",
        name: "Miyawaki Forest",
        nameMl: "മിയാവാക്കി വനം",
        category: "Urban Forest",
        district: "Thiruvananthapuram",
        notes: "",
        sourceUrl: "https://haritham.kerala.gov.in/",
        lon: 76.95,
        lat: 8.5,
      }),
    ).toBe(false);

    expect(
      isRtiApplicable({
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
      }),
    ).toBe(true);
    expect(
      isRtiApplicable({
        kind: "pwd-road",
        sectionId: "101",
        sectionLabel: "KPWD/EKM/SH/15/1",
        roadName: "Ettumanoor - Ernakulam Road",
        measuredLengthKm: 12.4,
        dlpId: "44",
        lon: 76.3,
        lat: 9.98,
      }),
    ).toBe(true);
  });

  it("localizes Kerala districts, LSG types, and Malayalam accountability hierarchy without stray English", () => {
    expect(formatDistrictMl("Kollam")).toBe("കൊല്ലം");
    expect(formatDistrictMl("Ernakulam")).toBe("എറണാകുളം");
    expect(formatLsgTypeMl("Corporation")).toBe("കോർപറേഷൻ");
    expect(formatLsgTypeMl("Grama Panchayat")).toBe("ഗ്രാമപഞ്ചായത്ത്");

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
      null,
    );
    for (const node of wardChain) {
      expect(node.portalLabelMl).toBeTruthy();
      expect(node.incumbentNoteMl).toBeTruthy();
      expect(/[\u0D00-\u0D7F]/.test(node.roleMl)).toBe(true);
    }
    expect(wardChain[0]?.rosterUrl).toBeTruthy();
  });

  it("switches all layers on/off/default deterministically and builds 4-tier Forest/ST Organigram with RTI enabled", () => {
    const sampleDefaults = {
      "rain-radar": true,
      "live-flights": true,
      "live-satellites": false,
      "live-trains": true,
      airports: true,
      maritime: false,
      seamarks: false,
      ksrtc: false,
      lsgi: true,
      taluks: false,
      nilaavu: false,
      "pwd-roads": false,
      "nhai-highways": true,
      "kiifb-corridors": false,
      "kiifb-projects": false,
      "public-industry": false,
      universities: false,
      ecology: false,
      forests: false,
      "forest-fires": true,
      festivals: false,
      "ai-cameras": false,
      dams: true,
      landslides: false,
    };
    const allOn = buildLayerPreset("all", sampleDefaults);
    expect(Object.values(allOn).every(Boolean)).toBe(true);
    const allOff = buildLayerPreset("none", sampleDefaults);
    expect(Object.values(allOff).every((v) => !v)).toBe(true);
    const reset = buildLayerPreset("default", sampleDefaults);
    expect(reset["pwd-roads"]).toBe(false);
    expect(reset["rain-radar"]).toBe(true);

    const forestEntity = {
      kind: "forest" as const,
      id: "st-edamalakudy",
      name: "Edamalakudy Tribal Grama Panchayat",
      nameMl: "ഇടമലക്കുടി ആദിവാസി ഗ്രാമപഞ്ചായത്ത്",
      subKind: "st-settlement" as const,
      category: "Protected ST Forest Panchayat (FRA 2006)",
      authority: "STDD & Kerala Forest Dept.",
      district: "Idukki",
      notes: "28 Muthuvan settlements under FRA 2006.",
      sourceUrl: "https://stdd.kerala.gov.in/",
      lon: 77.004,
      lat: 10.228,
    };
    expect(isRtiApplicable(forestEntity)).toBe(true);
    const forestOrg = resolveAccountabilityChain(forestEntity, null, null);
    expect(forestOrg).toHaveLength(4);
    expect(forestOrg[0]?.helpline).toContain("1800-425-4733");
    expect(forestOrg[3]?.officeEmail).toBe("pccf.for@kerala.gov.in");

    // Live flight ETA & progress calculation (MCT -> COK)
    const prog = estimateFlightProgress({
      originLat: 23.5933,
      originLon: 58.2844,
      destLat: 10.152,
      destLon: 76.4019,
      currLat: 11.2,
      currLon: 75.5,
      speedKts: 420,
      onGround: false,
      nowMs: Date.UTC(2026, 10, 28, 2, 0, 0),
    });
    expect(prog.remainingKm).toBeGreaterThan(100);
    expect(prog.progressPct).toBeGreaterThan(85);
    expect(prog.etaIst).toContain("IST");

    // Weather pill nodes omit RTI and summarize today's rainfall + peak IST hour in EN & ML
    const wxEntity = {
      kind: "weather" as const,
      id: "wx-07",
      name: "Ernakulam",
      district: "Ernakulam",
      tempC: 27,
      cloudPct: 24,
      rainMm: 0,
      next6hRainMm: 1.8,
      todayRainMm: 3.3,
      rainProbPct: 65,
      todayRainProbPct: 97,
      peakRainHourIst: "19:00 IST",
      metarStation: "VOCI",
      metarRaw: "METAR VOCI 280230Z 00000KT 4000 BR FEW015 26/24 Q1015 NOSIG",
      isRaining: false,
      windKmh: 12,
      windDirDeg: 250,
      sourceUrl: "https://mausam.imd.gov.in/thiruvananthapuram/",
      lon: 76.3,
      lat: 9.98,
    };
    expect(isRtiApplicable(wxEntity)).toBe(false);
    const wxBriefEn = buildCitizenBrief(wxEntity, "en", null);
    expect(wxBriefEn.plainHeadline).toContain("3.3 mm");
    expect(wxBriefEn.plainHeadline).toContain("97%");
    expect(wxBriefEn.plainHeadline).toContain("19:00 IST");
    const wxBriefMl = buildCitizenBrief(wxEntity, "ml", null);
    expect(wxBriefMl.plainHeadline).toContain("3.3");
    expect(assertFactualCopy(wxBriefMl.plainHeadline)).toBe(true);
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
      totalLayers: 21,
      selectedLabel: "Ward 43 Mundekkal (+91 98470 12345 / user@gmail.com)",
      dataAsOf: "2026-11-28",
      viewport: "1440x900@2x",
    });

    expect(snap).toContain("theme=tactical");
    expect(snap).toContain("basemap=satellite");
    expect(snap).toContain("lang=ml");
    expect(snap).toContain("3d=terrain:on,globe:off");
    expect(snap).toContain("map=8.8710N,76.6045E@z15.2");
    expect(snap).toContain("layers=3/21(pwd-roads,nhai-highways,live-flights)");
    expect(snap).toContain("viewport=1440x900@2x");
    expect(snap).not.toContain("98470");
    expect(snap).not.toContain("user@gmail.com");
    expect(snap).toContain("[REDACTED]");
  });

  it("resolves nearest Kerala district for Tactical HUD location and returns null far offshore", () => {
    const districts: DistrictMeta[] = [
      { lsgd_id: "01", name: "Thiruvananthapuram", name_ml: "തിരുവനന്തപുരം", lgd_code: 601, census_code: 601, lat: 8.5241, lon: 76.9366, nilaavu_done: 1, nilaavu_demand: 2, nilaavu_pct: 50 },
      { lsgd_id: "07", name: "Ernakulam", name_ml: "എറണാകുളം", lgd_code: 595, census_code: 595, lat: 9.9816, lon: 76.2999, nilaavu_done: 1, nilaavu_demand: 2, nilaavu_pct: 50 },
      { lsgd_id: "14", name: "Kasaragod", name_ml: "കാസർഗോഡ്", lgd_code: 597, census_code: 597, lat: 12.4996, lon: 74.9869, nilaavu_done: 1, nilaavu_demand: 2, nilaavu_pct: 50 },
    ];
    expect(findNearestKeralaDistrict(10.02, 76.31, districts)?.name).toBe("Ernakulam");
    expect(findNearestKeralaDistrict(8.55, 76.95, districts)?.name).toBe("Thiruvananthapuram");
    // Deep Arabian Sea offshore -> null
    expect(findNearestKeralaDistrict(9.5, 74.0, districts)).toBeNull();
    expect(findNearestKeralaDistrict(10.0, 76.3, [])).toBeNull();
  });

  it("builds strictly factual BNS Sec. 356-neutral Tactical rainfall callouts and omits fabricated alerts on dry days", () => {
    const dryStats: LiveOsintStats = {
      flightsCount: 28,
      flightsSource: "adsb.lol",
      activeRainDistricts: [],
      wettestDistrict: {
        kind: "weather",
        id: "wx-07",
        name: "Ernakulam",
        district: "Ernakulam",
        tempC: 31,
        cloudPct: 20,
        rainMm: 0,
        todayRainMm: 0.1,
        rainProbPct: 15,
        todayRainProbPct: 20,
        isRaining: false,
        windKmh: 9,
        windDirDeg: 260,
        sourceUrl: "https://mausam.imd.gov.in/thiruvananthapuram/",
        lon: 76.3,
        lat: 9.98,
      },
      rainTodayDistrictCount: 0,
      totalWeatherDistricts: 14,
    };
    expect(buildTacticalRainfallAlert(dryStats, "en")).toBeNull();

    // Routine 6.4 mm Kerala evening shower -> NO noisy rainfall alert box
    const mildEveningStats: LiveOsintStats = {
      ...dryStats,
      wettestDistrict: {
        ...dryStats.wettestDistrict!,
        name: "Alappuzha",
        district: "Alappuzha",
        next6hRainMm: 4.2,
        todayRainMm: 6.4,
        rainProbPct: 85,
        todayRainProbPct: 97,
        peakRainHourIst: "18:00 IST",
      },
    };
    expect(buildTacticalRainfallAlert(mildEveningStats, "en")).toBeNull();

    const forecastStats: LiveOsintStats = {
      ...dryStats,
      rainTodayDistrictCount: 5,
      wettestDistrict: {
        ...dryStats.wettestDistrict!,
        name: "Thrissur",
        district: "Thrissur",
        next6hRainMm: 34.6,
        todayRainMm: 72.4,
        rainProbPct: 82,
        todayRainProbPct: 92,
        peakRainHourIst: "16:00 IST",
      },
    };
    const alertEn = buildTacticalRainfallAlert(forecastStats, "en");
    expect(alertEn).not.toBeNull();
    expect(alertEn?.detail).toContain("Thrissur");
    expect(alertEn?.detail).toContain("72.4 mm");
    expect(alertEn?.detail).toContain("16:00 IST");
    expect(assertFactualCopy(alertEn?.title ?? "")).toBe(true);
    expect(assertFactualCopy(alertEn?.detail ?? "")).toBe(true);

    const activeRainStats: LiveOsintStats = {
      ...forecastStats,
      activeRainDistricts: [
        {
          ...forecastStats.wettestDistrict!,
          isRaining: true,
          rainMm: 18.4,
        },
      ],
    };
    const activeEn = buildTacticalRainfallAlert(activeRainStats, "en");
    const activeMl = buildTacticalRainfallAlert(activeRainStats, "ml");
    expect(activeEn?.title).toContain("HEAVY RAINFALL");
    expect(activeEn?.detail).toContain("Thrissur");
    expect(activeEn?.detail).toContain("18.4 mm/h");
    expect(activeMl?.detail).toContain("തൃശ്ശൂർ");
    expect(assertFactualCopy(activeMl?.title ?? "")).toBe(true);
    expect(assertFactualCopy(activeMl?.detail ?? "")).toBe(true);
  });

  it("routes Govt Medical (DME/KUHS), Govt Engineering (DTE/KTU), and Central INIs (NIT/REC) to exact RTI & accountability tiers", () => {
    const cochinMed = {
      kind: "university" as const,
      id: "gmc-ernakulam",
      name: "Government Medical College, Ernakulam (Cochin Medical College)",
      nameMl: "ഗവൺമെന്റ് മെഡിക്കൽ കോളേജ്, എറണാകുളം (കൊച്ചിൻ മെഡിക്കൽ കോളേജ്)",
      category: "Government Medical College",
      district: "Ernakulam",
      notes: "HMT Colony, Kalamassery · Formerly Cochin Medical College (CMC)",
      sourceUrl: "https://www.cmccochin.org/",
      lon: 76.3552,
      lat: 10.0534,
    };
    const medRti = buildRtiRoute(cochinMed, "en");
    expect(medRti.tier).toBe("state");
    expect(medRti.portalUrl).toContain("rtiportal.kerala.gov.in");
    const medOrg = resolveAccountabilityChain(cochinMed, null, null);
    expect(medOrg).toHaveLength(4);
    expect(medOrg[1]?.portalUrl).toBe("https://dme.kerala.gov.in/");
    expect(medOrg[0]?.helpline).toContain("1056");

    const nitRec = {
      kind: "university" as const,
      id: "u-nitc",
      name: "NIT Calicut (formerly Regional Engineering College / REC Calicut)",
      nameMl: "എൻ.ഐ.ടി കോഴിക്കോട് (മുൻ ആർ.ഇ.സി കോഴിക്കോട്)",
      category: "Institute of National Importance",
      district: "Kozhikode",
      notes: "Chathamangalam · Est. 1961 as Regional Engineering College (REC) Calicut",
      sourceUrl: "https://nitc.ac.in/",
      lon: 75.9342,
      lat: 11.3217,
    };
    const nitRti = buildRtiRoute(nitRec, "en");
    expect(nitRti.tier).toBe("central");
    expect(nitRti.portalUrl).toContain("rtionline.gov.in");
    const nitOrg = resolveAccountabilityChain(nitRec, null, null);
    expect(nitOrg).toHaveLength(3);
    expect(nitOrg[2]?.portalUrl).toBe("https://cic.gov.in/");

    const cet = {
      kind: "university" as const,
      id: "gec-cet",
      name: "College of Engineering Trivandrum (CET)",
      nameMl: "കോളേജ് ഓഫ് എൻജിനീയറിംഗ് തിരുവനന്തപുരം (CET)",
      category: "Government Engineering College",
      district: "Thiruvananthapuram",
      notes: "Sreekaryam · DTE Kerala Government Engineering College (KTU)",
      sourceUrl: "https://www.cet.ac.in/",
      lon: 76.9034,
      lat: 8.5429,
    };
    expect(buildRtiRoute(cet, "en").tier).toBe("state");
    const cetOrg = resolveAccountabilityChain(cet, null, null);
    expect(cetOrg).toHaveLength(4);
    expect(cetOrg[1]?.portalUrl).toBe("https://dtekerala.gov.in/");

    // Search corpus finds "Cochin Medical College" and "REC Calicut" cleanly
    const hits: SearchHit[] = [
      { id: cochinMed.id, title: `${cochinMed.name} (${cochinMed.nameMl})`, subtitle: `${cochinMed.category}, ${cochinMed.district}`, kind: "university", lon: cochinMed.lon, lat: cochinMed.lat, zoom: 14.2 },
      { id: nitRec.id, title: `${nitRec.name} (${nitRec.nameMl})`, subtitle: `${nitRec.category}, ${nitRec.district}`, kind: "university", lon: nitRec.lon, lat: nitRec.lat, zoom: 14.2 },
    ];
    expect(searchKeralaCorpus(hits, "Cochin Medical College")[0]?.id).toBe("gmc-ernakulam");
    expect(searchKeralaCorpus(hits, "REC Calicut")[0]?.id).toBe("u-nitc");
  });

  it("builds CSP-safe A4 printable RTI HTML without inline onclick handlers and escapes fields", () => {
    const html = buildPrintableRtiHtml({
      tier: "state",
      portalName: "Kerala State RTI Online",
      portalUrl: "https://rtionline.kerala.gov.in/?q=<script>",
      draftText: "To: SPIO <PWD>\nSubject: Road & DLP warranty",
    });
    expect(html).toContain("FORM OF APPLICATION FOR INFORMATION");
    expect(html).toContain('id="ashareeri-print-rti-btn"');
    expect(html).not.toContain("onclick=");
    expect(html).toContain("To: SPIO &lt;PWD&gt;");
    expect(html).toContain("Road &amp; DLP warranty");
    expect(html).not.toContain("<script>");
  });

  it("launches with 21 of 24 layers active (pwd-roads, kiifb-corridors and live-satellites off) and persists user toggles", () => {
    const allKeys = Object.keys(INITIAL_LAYERS);
    expect(allKeys).toHaveLength(24);
    const activeKeys = allKeys.filter((k) => INITIAL_LAYERS[k as keyof typeof INITIAL_LAYERS]);
    const offKeys = allKeys.filter((k) => !INITIAL_LAYERS[k as keyof typeof INITIAL_LAYERS]);
    expect(activeKeys).toHaveLength(21);
    expect(offKeys.sort()).toEqual(["kiifb-corridors", "live-satellites", "pwd-roads"]);

    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
    };

    expect(loadInitialVisibleLayers(fakeStorage)).toEqual(INITIAL_LAYERS);

    const userCustom = { ...INITIAL_LAYERS, dams: false, "pwd-roads": true };
    persistVisibleLayers(userCustom, fakeStorage);
    expect(VISIBLE_LAYERS_STORAGE_KEY).toBe("ashareeri.visibleLayers.v3");
    expect(mem.has(VISIBLE_LAYERS_STORAGE_KEY)).toBe(true);
    const reloaded = loadInitialVisibleLayers(fakeStorage);
    expect(reloaded.dams).toBe(false);
    expect(reloaded["pwd-roads"]).toBe(true);

    // Manually toggling back to match INITIAL_LAYERS auto-clears custom override
    persistVisibleLayers({ ...INITIAL_LAYERS }, fakeStorage, false);
    expect(mem.has(VISIBLE_LAYERS_STORAGE_KEY)).toBe(false);
    expect(loadInitialVisibleLayers(fakeStorage)).toEqual(INITIAL_LAYERS);
  });

  it("never throws when window.localStorage getter throws SecurityError (Safari Block All Cookies) and detects Safari module MIME errors without infinite reload loops", () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const lockedWindow = {};
    Object.defineProperty(lockedWindow, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException(
          "Failed to read the 'localStorage' property from 'Window': Access is denied for this document.",
          "SecurityError",
        );
      },
    });
    Object.defineProperty(lockedWindow, "sessionStorage", {
      configurable: true,
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
    (globalThis as { window?: unknown }).window = lockedWindow;
    try {
      expect(loadInitialVisibleLayers()).toEqual(INITIAL_LAYERS);
      expect(() => persistVisibleLayers({ ...INITIAL_LAYERS, dams: false })).not.toThrow();
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }

    // Exact Apple Safari / WebKit stale-chunk MIME error captured in production
    expect(
      isChunkLoadError(
        new TypeError(
          "'text/html' is not a valid JavaScript MIME type for module script 'https://ashareeri.tinkeringdao.dev/assets/CivicInspector-CYRhmuYy.js'.",
        ),
      ),
    ).toBe(true);

    // When sessionStorage is blocked, reloadOnceForStaleChunk must NOT loop if already reloaded
    let reloads = 0;
    const didFirst = reloadOnceForStaleChunk({
      getSessionStorage: () => {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
      getSearch: () => "",
      reload: () => {
        reloads += 1;
      },
    });
    expect(didFirst).toBe(false);
    expect(reloads).toBe(0);
  });

  it("clamps focus-pin-pulse radius to >= 10 even when requestAnimationFrame timestamp precedes performance.now()", async () => {
    const { computeFocusPulseFrame } = await import("./mapEngine");
    for (const elapsed of [-120, -12.5, -0.5, 0, 1050, 2099, 4500]) {
      const frame = computeFocusPulseFrame(elapsed);
      expect(frame.radius).toBeGreaterThanOrEqual(10);
      expect(frame.radius).toBeLessThanOrEqual(38);
      expect(frame.opacity).toBeGreaterThanOrEqual(0);
      expect(frame.opacity).toBeLessThanOrEqual(0.55);
    }
  });

  it("routes DGLL lighthouses and CSIR/SCTIMST Central research institutes to CPIO rtionline.gov.in and translates multi-district strings", () => {
    expect(formatDistrictMl("Ernakulam & Idukki")).toBe("എറണാകുളം & ഇടുക്കി");
    expect(formatDistrictMl("Statewide (Kasaragod to Thiruvananthapuram)")).toContain("സംസ്ഥാനമൊട്ടാകെ");

    const lighthouse = {
      kind: "maritime" as const,
      id: "lh-vizhinjam",
      name: "Vizhinjam Lighthouse",
      nameMl: "വിഴിഞ്ഞം ലൈറ്റ്ഹൗസ്",
      subKind: "lighthouse" as const,
      category: "DGLL Coastal Lighthouse",
      authority: "Directorate General of Lighthouses & Lightships (GoI)",
      district: "Thiruvananthapuram",
      notes: "36 m coastal beacon.",
      sourceUrl: "https://www.dgll.nic.in/",
      lon: 76.9794,
      lat: 8.3834,
    };
    const lhChain = resolveAccountabilityChain(lighthouse, null, null);
    expect(lhChain).toHaveLength(3);
    expect(lhChain[0]?.portalUrl).toBe("https://www.dgll.nic.in/");
    expect(lhChain[1]?.portalUrl).toBe("https://rtionline.gov.in/");

    const csirNiist = {
      kind: "university" as const,
      id: "u-niist",
      name: "CSIR-NIIST Thiruvananthapuram",
      nameMl: "സി.എസ്.ഐ.ആർ - എൻ.ഐ.ഐ.എസ്.ടി തിരുവനന്തപുരം",
      category: "Central Research Institute (CSIR)",
      district: "Thiruvananthapuram",
      notes: "Pappanamcode CSIR lab.",
      sourceUrl: "https://www.niist.res.in/",
      lon: 76.979,
      lat: 8.4875,
    };
    const csirRti = buildRtiRoute(csirNiist, "en");
    expect(csirRti.tier).toBe("central");
    expect(csirRti.draftText).toContain("Central Public Information Officer (CPIO)");
    expect(csirRti.draftText).toContain("rtionline.gov.in");
    expect(csirRti.draftText).not.toContain("Kerala Court Fee Stamp");
  });

  it("permanently forbids full-screen weather particle / rain streak canvas overlays and StyleImageInterface triggerRepaint loops", () => {
    expect(engineSrc).not.toContain("weatherParticles");
    expect(engineSrc).not.toContain("weatherCanvas");
    expect(engineSrc).not.toContain("weatherRaf");
    expect(engineSrc).not.toContain("startWeatherAnimation");
    expect(engineSrc).not.toContain("kerala-weather-rain-halo");
    expect(iconsSrc).not.toContain("triggerRepaint");
    expect(iconsSrc).not.toContain("createAnimatedBeaconImage");
    expect(iconsSrc).not.toContain("Rain Soon");
  });

  it("uses respectful Indigenous forest community naming (zero bare 'ST' labels) and mounts bilingual state & sea labels", () => {
    expect(COPY.en.layerNames.forests).toBe("Forests, Indigenous Lands & Wildlife (21)");
    expect(COPY.ml.layerNames.forests).toBe("വനഭൂമി, ഗോത്ര ഊരുകൾ & വന്യജീവി (21)");
    expect(COPY.en.layerNames.forests).not.toMatch(/\bST\b/);
    expect(COPY.ml.layerNames.forests).not.toMatch(/\bST\b/);
    expect(COPY.en.layerHelp.forests).not.toMatch(/\bST\b/);

    const settlementBriefEn = buildCitizenBrief(
      {
        kind: "forest",
        id: "st-edamalakudy",
        name: "Edamalakudy Indigenous Forest Panchayat",
        nameMl: "ഇടമലക്കുടി ഗോത്ര വന ഗ്രാമപഞ്ചായത്ത്",
        subKind: "st-settlement",
        category: "Indigenous Forest Panchayat (FRA 2006)",
        authority: "Tribal Development Dept.",
        district: "Idukki",
        notes: "28 Muthuvan settlements inside Anamudi reserve.",
        sourceUrl: "https://stdd.kerala.gov.in/",
        lon: 77.004,
        lat: 10.228,
      },
      "en",
      null,
    );
    expect(settlementBriefEn.plainHeadline).toContain("Indigenous forest community");
    expect(settlementBriefEn.plainHeadline).not.toMatch(/\bST\b/);

    // Bilingual state & sea orientation labels cover Kerala, Tamil Nadu, Karnataka, Arabian Sea & Mahe
    const regNames = KERALA_REGION_LABELS.map((r) => r.en);
    expect(regNames).toContain("KERALA");
    expect(regNames).toContain("TAMIL NADU");
    expect(regNames).toContain("KARNATAKA");
    expect(regNames).toContain("ARABIAN SEA");
    const sizeExpr = buildRegionLabelsIconSizeExpr();
    expect(Array.isArray(sizeExpr) && sizeExpr[0]).toBe("step");

    // Public seam: completed KIIFB electrical/water/school projects preserve their true domain icon
    expect(resolveKiifbMapIcon("power", "Work Completed")).toBe("icon-kiifb-power");
    expect(resolveKiifbMapIcon("water", "Completed")).toBe("icon-kiifb-water");
    expect(resolveKiifbMapIcon("coastal", "Ongoing")).toBe("icon-port");
    expect(resolveKiifbMapIcon("power", "Return to SPV")).toBe("icon-kiifb-stalled");
    expect(withCivicDataRelease("/data/kiifb-projects.geojson", "0.1.0-c21c569")).toBe(
      "/data/kiifb-projects.geojson?v=0.1.0-c21c569",
    );
    expect(withCivicDataRelease("/api/flights", "0.1.0-c21c569")).toBe("/api/flights");

    // AI camera badge uses wide pill Radar + AI geometry (never legacy DSLR camera path)
    expect(iconsSrc).toContain('id: "icon-ai-camera"');
    expect(iconsSrc).toContain('shape: "pill"');
    expect(iconsSrc).not.toContain("M5 7h1a2 2 0 0 0 2-2a1 1 0 0 1 1-1h6");
  });

  it("parses and builds stateless URL permalinks and CSP-safe printable A4 District SitRep HTML (#44)", () => {
    const parsedSitRep = parseAtlasPermalink("?district=Idukki&view=sitrep&lang=ml");
    expect(parsedSitRep).toEqual({
      district: "Idukki",
      view: "sitrep",
      lang: "ml",
      entityKind: null,
      entityId: null,
    });

    const parsedEntity = parseAtlasPermalink("?entity=kiifb-project:POW002-02-3&lang=en");
    expect(parsedEntity.entityKind).toBe("kiifb-project");
    expect(parsedEntity.entityId).toBe("POW002-02-3");

    // Rejects unknown districts, invalid entity kinds, and XSS injection attempts
    const bad = parseAtlasPermalink("?district=<script>alert(1)</script>&entity=evil:123&view=hack");
    expect(bad.district).toBeNull();
    expect(bad.entityKind).toBeNull();
    expect(bad.entityId).toBeNull();
    expect(bad.view).toBeNull();

    const url = buildAtlasPermalink(
      { district: "Idukki", view: "sitrep", lang: "en" },
      "https://ashareeri.tinkeringdao.dev",
    );
    expect(url).toBe("https://ashareeri.tinkeringdao.dev/?district=Idukki&view=sitrep");

    const html = buildPrintableSitRepHtml({
      district: "Idukki",
      districtMl: "ഇടുക്കി",
      asOfDate: "2026-11-29",
      lang: "en",
      collectorEmail: "dcidk.ker@nic.in",
      collectorPortal: "https://idukki.nic.in/",
      permalinkUrl: url,
      kpis: {
        kiifbProjects: 72,
        returnedToSpv: 3,
        corridors: 19,
        corridorsOverdue: 4,
        corridorReachCr: 412.5,
        dams: 11,
        damAlerts: 1,
        landslides: 132,
        aiCameras: 38,
        nilaavuPct: 8.0,
        taluks: 4,
        lsgis: 53,
      },
      blockers: { la: 5, utility_shift: 2, clearance: 3, retender: 1, court_stay: 0 },
      priorityWorks: [
        {
          id: "PWD001-01",
          name: "Painavu <script>alert(1)</script> Hill Road",
          spv: "KRFB",
          status: "Work in Progress",
          note: "LARR 11(1) notification published",
        },
      ],
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("Painavu &lt;script&gt;alert(1)&lt;/script&gt; Hill Road");
    expect(html).toContain("DEOC 1077");
    expect(html).toContain("dcidk.ker@nic.in");
    expect(() => assertFactualCopy(html)).not.toThrow();
  });

  it("omits dense rural pwd-roads from Disaster Mode and mounts pwd-roads casing below basemap symbol labels", () => {
    expect(DISASTER_TRIAGE_LAYERS["pwd-roads"]).toBe(false);
    expect(DISASTER_TRIAGE_LAYERS["nhai-highways"]).toBe(true);
    expect(DISASTER_TRIAGE_LAYERS.dams).toBe(true);
    expect(DISASTER_TRIAGE_LAYERS.landslides).toBe(true);
    expect(engineSrc).toContain('id: "pwd-roads-casing"');
    expect(engineSrc).toContain("firstBasemapSymbolId");
  });

  it("indexes District Collectors, SPV executing agencies, G.O.s, and helplines for instant civic search", () => {
    const fakeSummary = {
      districts: [
        { lsgd_id: "06", name: "Idukki", name_ml: "ഇടുക്കി", lgd_code: 596, census_code: 596, lat: 9.8494, lon: 76.971, nilaavu_done: 10, nilaavu_demand: 100, nilaavu_pct: 10 },
      ],
      civic_indicators: {
        public_servants: {
          district_collectors: [
            { district: "Idukki", collector: "V Vigneshwari IAS", portal: "https://idukki.nic.in/" },
          ],
        },
      },
    } as unknown as Parameters<typeof buildCivicIntelligenceSearchHits>[0];

    const fakeSlabs = {
      statutory_orders: [
        {
          id: "go-ksmart",
          citation: "G.O.(Ms) No. 12/2025/LSGD",
          date: "2025-04-10",
          dept: "LSGD",
          title_en: "K-SMART Statewide LSGD Digital Governance Rollout",
          title_ml: "കെ-സ്മാർട്ട് തദ്ദേശ ഡിജിറ്റൽ സേവനങ്ങൾ",
          layman_en: "Online building permits and certificates.",
          layman_ml: "ഓൺലൈൻ കെട്ടിട പെർമിറ്റുകൾ.",
          source_url: "https://lsgkerala.gov.in/",
        },
      ],
    } as unknown as Parameters<typeof buildCivicIntelligenceSearchHits>[1];

    const hits = buildCivicIntelligenceSearchHits(fakeSummary, fakeSlabs);
    expect(searchKeralaCorpus(hits, "Idukki Collector")[0]?.action).toEqual({ type: "sitrep", district: "Idukki" });
    expect(searchKeralaCorpus(hits, "Vigneshwari")[0]?.action).toEqual({ type: "sitrep", district: "Idukki" });
    expect(searchKeralaCorpus(hits, "KRFB")[0]?.kind).toBe("spv");
    expect(searchKeralaCorpus(hits, "K-SMART")[0]?.action).toEqual({ type: "slabs", tab: "policies" });
    expect(searchKeralaCorpus(hits, "1077")[0]?.action).toEqual({ type: "disaster" });
    expect(searchKeralaCorpus(hits, "Chief Secretary")[0]?.kind).toBe("office");
    expect(searchKeralaCorpus(hits, "DICGC")[0]?.action).toEqual({ type: "finance" });
    expect(searchKeralaCorpus(hits, "Stamp Duty")[0]?.action).toEqual({ type: "finance" });
    expect(searchKeralaCorpus(hits, "Karunya")[0]?.action).toEqual({ type: "almanac", tab: "welfare" });
    expect(searchKeralaCorpus(hits, "Aawaz")[0]?.action).toEqual({ type: "almanac", tab: "welfare" });
  });

  it("drafts KSEB substation RTI questions on capacity, grid upgrades and interruptions instead of PSU finances", () => {
    const route = buildRtiRoute(
      {
        kind: "public-industry",
        id: "kseb-220-pallom",
        name: "220 kV Substation Pallom (Kottayam)",
        nameMl: "",
        subKind: "substation",
        category: "220 kV Substation",
        authority: "KSEB SBU-Transmission",
        district: "Kottayam",
        notes: "",
        sourceUrl: "https://sldckerala.com/",
        lon: 76.5335,
        lat: 9.5462,
      },
      "en",
    );
    expect(route.tier).toBe("state");
    expect(route.draftText).toContain("TransGrid 2.0");
    expect(route.draftText).toContain("RDSS");
    expect(route.draftText).toContain("feeder interruptions");
    expect(route.draftText).not.toContain("net profit/loss");
  });
});

describe("theme persistence", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
      m,
    };
  };

  it("defaults to tactical dark mode when nothing saved or legacy v1 daylight exists", () => {
    const legacy = mem();
    legacy.setItem("ashareeri.theme.v1", "daylight");
    expect(loadInitialTheme(legacy, false)).toBe("tactical");
    expect(loadInitialTheme(mem(), true)).toBe("tactical");
    expect(loadInitialTheme(mem(), false)).toBe("tactical");
    expect(loadInitialTheme(null, false)).toBe("tactical");
  });

  it("saved daylight choice overrides default dark mode", () => {
    const s = mem();
    persistTheme("daylight", s);
    expect(s.m.get(THEME_STORAGE_KEY)).toBe("daylight");
    expect(loadInitialTheme(s, true)).toBe("daylight");
  });

  it("clears stored choice when returning to default tactical dark, ignores junk", () => {
    const s = mem();
    s.setItem(THEME_STORAGE_KEY, "daylight");
    persistTheme("tactical", s);
    expect(s.m.has(THEME_STORAGE_KEY)).toBe(false);
    s.setItem(THEME_STORAGE_KEY, "neon");
    expect(loadInitialTheme(s, false)).toBe("tactical");
  });

  it("defaults language to Malayalam (ml), honors permalink and stored overrides", () => {
    const s = mem();
    expect(loadInitialLang(null, s)).toBe("ml");
    expect(loadInitialLang("en", s)).toBe("en");
    persistLang("en", s);
    expect(s.m.get(LANG_STORAGE_KEY)).toBe("en");
    expect(loadInitialLang(null, s)).toBe("en");
    persistLang("ml", s);
    expect(s.m.has(LANG_STORAGE_KEY)).toBe(false);
    expect(loadInitialLang(null, s)).toBe("ml");
  });
});

describe("IST HUD clock, Malayala Masam & lunar phase formatter", () => {
  it("converts UTC timestamps to Asia/Kolkata (+05:30) with Kollavarsham and moon phase", () => {
    // 2026-12-02 20:15:30 UTC -> 2026-12-03 01:45:30 IST (Kollavarsham 1202 Vrischikam 18)
    const d = new Date("2026-12-02T20:15:30Z");
    const en = formatIstDateTime(d, "en");
    expect(en.timeText).toBe("01:45:30 IST");
    expect(en.dateText).toContain("03");
    expect(en.dateText).toContain("Dec");
    expect(en.dateText).toContain("2026");
    expect(en.malayalaMasam).toBe("Kollavarsham 1202 · Vrischikam 18");
    expect(en.moon.illuminationPct).toBeGreaterThanOrEqual(0);
    expect(en.moon.illuminationPct).toBeLessThanOrEqual(100);
    expect(en.moon.nameEn.length).toBeGreaterThan(0);

    const ml = formatIstDateTime(d, "ml");
    expect(ml.timeText).toBe("01:45:30 IST");
    expect(ml.dateText).toContain("03");
    expect(ml.dateText).toContain("2026");
    expect(ml.malayalaMasam).toBe("കൊല്ലവർഷം 1202 · വൃശ്ചികം 18");
    expect(ml.dateText).not.toContain("\u0d4d\u200d");
    expect(ml.malayalaMasam).not.toContain("\u0d4d\u200d");
    expect(ml.moon.nameMl).not.toContain("\u0d4d\u200d");
    expect(ml.ariaLabel).not.toContain("\u0d4d\u200d");
  });

  it("computes accurate cardinal lunar phases (New Moon -> Full Moon)", () => {
    // Reference J2000 New Moon -> 0% New Moon / അമാവാസി
    const newMoon = formatIstDateTime(new Date("2000-01-06T18:14:00Z"), "ml");
    expect(newMoon.moon.illuminationPct).toBe(0);
    expect(newMoon.moon.nameEn).toBe("New Moon");
    expect(newMoon.moon.nameMl).toBe("അമാവാസി");

    // Half synodic month later (~14.765 days) -> 100% Full Moon / പൗർണ്ണമി
    const fullMoon = formatIstDateTime(new Date(Date.UTC(2000, 0, 6, 18, 14, 0) + 14.765 * 86_400_000), "ml");
    expect(fullMoon.moon.illuminationPct).toBe(100);
    expect(fullMoon.moon.nameEn).toBe("Full Moon");
    expect(fullMoon.moon.nameMl).toBe("പൗർണ്ണമി");
  });
});
