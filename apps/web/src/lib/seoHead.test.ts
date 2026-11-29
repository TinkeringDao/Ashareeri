import { describe, expect, it } from "vitest";
import { computeDocumentSeoMeta } from "./seoHead";

describe("computeDocumentSeoMeta", () => {
  it("returns English root canonical metadata by default", () => {
    const meta = computeDocumentSeoMeta({ lang: "en", rightSheet: null });
    expect(meta.htmlLang).toBe("en");
    expect(meta.title).toContain("Ashareeri");
    expect(meta.title).toContain("അശരീരി");
    expect(meta.canonical).toBe("https://ashareeri.tinkeringdao.dev/");
  });

  it("points Malayalam mode canonical to /ml/", () => {
    const meta = computeDocumentSeoMeta({ lang: "ml", rightSheet: null });
    expect(meta.htmlLang).toBe("ml");
    expect(meta.title).toContain("അശരീരി");
    expect(meta.canonical).toBe("https://ashareeri.tinkeringdao.dev/ml/");
  });

  it("sets district SitRep canonical to /kerala/<slug>/", () => {
    const meta = computeDocumentSeoMeta({
      lang: "en",
      rightSheet: "sitrep",
      district: "Ernakulam",
    });
    expect(meta.title).toContain("Ernakulam");
    expect(meta.title).toContain("എറണാകുളം");
    expect(meta.canonical).toBe("https://ashareeri.tinkeringdao.dev/kerala/ernakulam/");
  });

  it("sets Almanac and Disaster Recon canonicals to matching static guides", () => {
    const almanac = computeDocumentSeoMeta({ lang: "en", rightSheet: "almanac" });
    expect(almanac.canonical).toBe("https://ashareeri.tinkeringdao.dev/guide/kerala-budget-tax-rupee/");

    const disaster = computeDocumentSeoMeta({ lang: "en", rightSheet: "disaster" });
    expect(disaster.canonical).toBe("https://ashareeri.tinkeringdao.dev/guide/kerala-dams-landslides-disaster/");
  });

  it("includes selected entity name in title without exposing PII", () => {
    const meta = computeDocumentSeoMeta({
      lang: "en",
      rightSheet: null,
      selectedTitle: "Mullaperiyar Dam",
    });
    expect(meta.title).toContain("Mullaperiyar Dam");
    expect(meta.canonical).toBe("https://ashareeri.tinkeringdao.dev/");
  });
});
