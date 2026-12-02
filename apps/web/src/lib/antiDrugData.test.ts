import { describe, expect, it } from "vitest";
import {
  ANTI_DRUG_HELPLINES,
  buildAntiDrugRtiDraft,
  buildYodhavTipWhatsAppUrl,
  HC_NDPS_ACCOUNTABILITY,
  VIMUKTHI_CENTRES,
  vimukthiCentreToSearchHit,
} from "./antiDrugData";
import { KERALA_DISTRICTS } from "./formatters";
import { buildVacbTipWhatsAppUrl } from "../components/VigilancePanel";

describe("Kerala Anti-Drug help, tip handoff & HC accountability seam", () => {
  it("covers all 14 Kerala districts with valid coordinates and Vimukthi search hits", () => {
    expect(VIMUKTHI_CENTRES).toHaveLength(14);
    const districts = new Set(VIMUKTHI_CENTRES.map((c) => c.district));
    for (const d of KERALA_DISTRICTS) {
      expect(districts.has(d)).toBe(true);
    }
    for (const c of VIMUKTHI_CENTRES) {
      expect(c.lat).toBeGreaterThan(8.0);
      expect(c.lat).toBeLessThan(12.9);
      expect(c.lon).toBeGreaterThan(74.8);
      expect(c.lon).toBeLessThan(77.6);
      const hit = vimukthiCentreToSearchHit(c);
      expect(hit.lat).toBe(c.lat);
      expect(hit.lon).toBe(c.lon);
    }
  });

  it("formats zero-storage Yodhav WhatsApp tip handoff URLs cleanly in EN and ML", () => {
    const enUrl = buildYodhavTipWhatsAppUrl({
      lat: 9.9816,
      lon: 76.2999,
      district: "Ernakulam",
      landmark: "Near bus stand",
      lang: "en",
    });
    expect(enUrl.startsWith("https://wa.me/919995966666?text=")).toBe(true);
    expect(decodeURIComponent(enUrl)).toContain("Ernakulam");
    expect(decodeURIComponent(enUrl)).toContain("9.98160, 76.29990");
    expect(decodeURIComponent(enUrl)).toContain("Near bus stand");

    const mlUrl = buildYodhavTipWhatsAppUrl({
      lat: 11.2588,
      lon: 75.7804,
      district: "Kozhikode",
      lang: "ml",
    });
    expect(mlUrl.startsWith("https://wa.me/919995966666?text=")).toBe(true);
    expect(decodeURIComponent(mlUrl)).toContain("യോദ്ധാവ്");
  });

  it("generates district-tailored RTI drafts for FSL, School 100-Yard, and Special NDPS Courts with official helplines", () => {
    expect(ANTI_DRUG_HELPLINES.map((h) => h.number)).toEqual(["9995966666", "1933", "14405", "14416"]);
    expect(HC_NDPS_ACCOUNTABILITY).toHaveLength(4);

    for (const kind of ["fsl", "school", "ndps_court"] as const) {
      const en = buildAntiDrugRtiDraft(kind, "Kozhikode", "en");
      const ml = buildAntiDrugRtiDraft(kind, "Kozhikode", "ml");
      expect(en.portalUrl).toBe("https://rtionline.kerala.gov.in/");
      expect(en.draftText).toContain("Kozhikode");
      expect(en.draftText).toContain("Section 6(1)");
      expect(ml.draftText).toContain("Kozhikode");
      expect(ml.draftText).not.toContain("\u0d4d\u200d");
    }
  });

  it("formats zero-storage VACB Anti-Bribe WhatsApp tip handoff URLs cleanly in EN and ML", () => {
    const enUrl = buildVacbTipWhatsAppUrl({
      lat: 10.5276,
      lon: 76.2144,
      district: "Thrissur",
      officeOrLandmark: "Sub-Registrar Office",
      lang: "en",
    });
    expect(enUrl.startsWith("https://wa.me/919447789100?text=")).toBe(true);
    const decodedEn = decodeURIComponent(enUrl);
    expect(decodedEn).toContain("Thrissur");
    expect(decodedEn).toContain("Sub-Registrar Office");
    expect(decodedEn).toContain("10.52760, 76.21440");
    expect(decodedEn).toContain("https://maps.google.com/?q=10.52760,76.21440");

    const mlUrl = buildVacbTipWhatsAppUrl({
      lat: 9.9312,
      lon: 76.2673,
      district: "Ernakulam",
      lang: "ml",
    });
    expect(mlUrl.startsWith("https://wa.me/919447789100?text=")).toBe(true);
    const decodedMl = decodeURIComponent(mlUrl);
    expect(decodedMl).toContain("വിജിലൻസ്");
    expect(decodedMl).toContain("9.93120, 76.26730");
    expect(decodedMl).not.toContain("\u0d4d\u200d");
  });
});
