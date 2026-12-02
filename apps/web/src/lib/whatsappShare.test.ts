import { describe, expect, it } from "vitest";
import { assertFactualCopy } from "../../../../packages/compliance/src/index";
import { buildAtlasPermalink, parseAtlasPermalink } from "./formatters";
import { ARATTAI_WEB_URL, buildDrawerWhatsAppShare, buildEntityWhatsAppShare, shareViaArattai } from "./whatsappShare";
import type { SelectedEntity } from "./types";

describe("WhatsApp viral share loop & expanded permalinks", () => {
  it("roundtrips finance, disaster, and slabs views in Atlas permalinks", () => {
    for (const view of ["finance", "disaster", "slabs", "sitrep", "almanac"] as const) {
      const url = buildAtlasPermalink({ view, lang: "ml" }, "https://ashareeri.tinkeringdao.dev");
      const parsed = parseAtlasPermalink(new URL(url).search);
      expect(parsed.view).toBe(view);
      expect(parsed.lang).toBe("ml");
    }
  });

  it("builds strictly factual, zero-PII bilingual WhatsApp messages for PWD roads and wards", () => {
    const road: SelectedEntity = {
      kind: "pwd-road",
      sectionId: "4412",
      sectionLabel: "SH-15 Section 1",
      roadName: "MG Road Ernakulam call 9847012345 contractor@gmail.com",
      measuredLengthKm: 4.2,
      dlpId: "DLP-2027",
      lon: 76.285,
      lat: 9.972,
    };

    const en = buildEntityWhatsAppShare(road, "en", "https://ashareeri.tinkeringdao.dev");
    expect(en.waUrl).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(en.url).toContain("entity=pwd-road%3A4412");
    expect(en.message).not.toContain("9847012345");
    expect(en.message).not.toContain("contractor@gmail.com");
    expect(() => assertFactualCopy(en.message)).not.toThrow();

    const ml = buildEntityWhatsAppShare(road, "ml", "https://ashareeri.tinkeringdao.dev");
    expect(ml.url).toContain("lang=ml");
    expect(ml.message).toContain("വാറന്റി (DLP)");
    expect(() => assertFactualCopy(ml.message)).not.toThrow();
  });

  it("builds factual bilingual WhatsApp share payloads for SitRep, Finance, Disaster, and Almanac", () => {
    const sitrep = buildDrawerWhatsAppShare("sitrep", "en", { district: "Wayanad", kiifbCount: 84, damCount: 2 });
    expect(sitrep.url).toContain("district=Wayanad");
    expect(sitrep.url).toContain("view=sitrep");
    expect(sitrep.message).toContain("KIIFB Works: 84");
    expect(() => assertFactualCopy(sitrep.message)).not.toThrow();

    const financeMl = buildDrawerWhatsAppShare("finance", "ml");
    expect(financeMl.url).toContain("view=finance");
    expect(financeMl.url).toContain("lang=ml");
    expect(financeMl.message).toContain("KSFE");
    expect(() => assertFactualCopy(financeMl.message)).not.toThrow();

    const disaster = buildDrawerWhatsAppShare("disaster", "en", { activeDamAlerts: 3 });
    expect(disaster.url).toContain("view=disaster");
    expect(disaster.message).toContain("Active dam alerts: 3");
    expect(() => assertFactualCopy(disaster.message)).not.toThrow();
  });

  it("shares via native OS share sheet on mobile and falls back to clipboard + web.arattai.in on desktop", async () => {
    const payload = buildDrawerWhatsAppShare("finance", "en");

    // 1. Mobile native share path
    let sharedData: ShareData | null = null;
    let openedUrl: string | null = null;
    const mobileOutcome = await shareViaArattai(payload, {
      nav: {
        share: async (data) => {
          sharedData = data;
        },
      },
      openWindow: (u) => {
        openedUrl = u;
      },
    });
    expect(mobileOutcome).toBe("native-share");
    expect(sharedData).toEqual({
      title: "Ashareeri (അശരീരി)",
      text: payload.message,
      url: payload.url,
    });
    expect(openedUrl).toBeNull();

    // 2. User cancels native share sheet (AbortError) -> no fallback popup
    const cancelOutcome = await shareViaArattai(payload, {
      nav: {
        share: async () => {
          const e = new Error("User cancelled");
          e.name = "AbortError";
          throw e;
        },
      },
      openWindow: (u) => {
        openedUrl = u;
      },
    });
    expect(cancelOutcome).toBe("cancelled");
    expect(openedUrl).toBeNull();

    // 3. Desktop fallback (no navigator.share) -> copy message + open web.arattai.in
    let copiedText = "";
    let openedFeatures = "";
    const desktopOutcome = await shareViaArattai(payload, {
      nav: {
        clipboard: {
          writeText: async (txt) => {
            copiedText = txt;
          },
        },
      },
      openWindow: (u, _t, f) => {
        openedUrl = u;
        openedFeatures = f;
      },
    });
    expect(desktopOutcome).toBe("copied-web");
    expect(copiedText).toBe(payload.message);
    expect(openedUrl).toBe(ARATTAI_WEB_URL);
    expect(openedFeatures).toBe("noopener,noreferrer");
  });
});
