import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { assertFactualCopy, assertSafeUpstreamUrl, scrubPiiText } from "../../../../packages/compliance/src/index";
import {
  filterNarangamittayiNgos,
  getNarangamittayiDisclaimer,
  NARANGAMITTAYI_MANIFEST,
  NarangamittayiCandyIcon,
  NarangamittayiSheet,
} from "./NarangamittayiSheet";

const VETTED_DONATE_ALLOWLIST = [
  "https://donate.satsang-foundation.org/donate",
  "https://www.seva.org/donate",
  "https://aravind.org/donate/",
  "https://palliumindia.org/donate",
  "https://www.alphapalliativecare.org/donate",
  "https://ashwini.org/donate/",
] as const;

const FORBIDDEN_PAYMENT_OR_SELF_PATTERNS = [
  /upi:\/\//i,
  /pa=/i,
  /polar\.sh/i,
  /tinkeringdao\.dev\/donate/i,
  /paypal/i,
  /razorpay/i,
  /stripe\.com/i,
  /buymeacoffee/i,
  /ko-fi/i,
  /patreon/i,
  /github\.com\/sponsors/i,
  /akshayapatra/i,
  /akshaya\s*patra/i,
  /\bsvym\b/i,
  /utm_/i,
  /\bref=/i,
];

describe("Gift a Narangamittayi Forward — zero-touch charity-forward seam", () => {
  it("enforces the exact 6 red-team-vetted HTTPS NGO URLs with zero fees, zero intermediaries, and zero tracking params", () => {
    expect(NARANGAMITTAYI_MANIFEST.platformFee).toBe(0);
    expect(NARANGAMITTAYI_MANIFEST.intermediary).toBe(false);
    expect(NARANGAMITTAYI_MANIFEST.ngos).toHaveLength(6);

    const urls = NARANGAMITTAYI_MANIFEST.ngos.map((n) => n.donateUrl);
    expect(urls).toEqual([...VETTED_DONATE_ALLOWLIST]);

    for (const ngo of NARANGAMITTAYI_MANIFEST.ngos) {
      const parsed = new URL(ngo.donateUrl);
      expect(parsed.protocol).toBe("https:");
      expect(parsed.search).toBe("");
      expect(parsed.hash).toBe("");

      if (ngo.registrations.usAffiliateUrl) {
        const aff = new URL(ngo.registrations.usAffiliateUrl);
        expect(aff.protocol).toBe("https:");
        expect(aff.search).toBe("");
      }

      const serialized = JSON.stringify(ngo);
      expect(assertSafeUpstreamUrl(ngo.donateUrl).ok).toBe(true);
      if (ngo.registrations.usAffiliateUrl) {
        expect(assertSafeUpstreamUrl(ngo.registrations.usAffiliateUrl).ok).toBe(true);
      }
      expect(scrubPiiText(serialized)).toBe(serialized);
      expect(assertFactualCopy(ngo.tagline)).toBe(true);
      expect(assertFactualCopy(ngo.taglineMl)).toBe(true);
      for (const rx of FORBIDDEN_PAYMENT_OR_SELF_PATTERNS) {
        expect(serialized).not.toMatch(rx);
      }
    }
  });

  it("filters NGOs accurately across all 5 cause pills without dropping any vetted organisation", () => {
    expect(filterNarangamittayiNgos("all")).toHaveLength(6);
    expect(filterNarangamittayiNgos("children-education").map((n) => n.id)).toEqual(["satsang-foundation"]);
    expect(filterNarangamittayiNgos("hunger-relief").map((n) => n.id)).toEqual(["satsang-foundation"]);
    expect(filterNarangamittayiNgos("hospice-palliative").map((n) => n.id)).toEqual([
      "pallium-india",
      "alpha-palliative-care",
    ]);
    expect(filterNarangamittayiNgos("rural-health").map((n) => n.id)).toEqual(["ashwini-gudalur"]);
    expect(filterNarangamittayiNgos("gift-of-sight").map((n) => n.id)).toEqual([
      "seva-foundation",
      "aravind-eye-care",
    ]);
  });

  it("renders mandatory § 5 UWG non-affiliation disclaimers (en/ml/de), 80G/FCRA/501(c)(3) badges, and rel='noopener noreferrer' links", () => {
    expect(getNarangamittayiDisclaimer("en")).toContain("TinkeringDao Labs is not affiliated with them");
    expect(getNarangamittayiDisclaimer("en")).toContain("never collects, holds, or processes donations");
    expect(getNarangamittayiDisclaimer("ml")).toContain("100%");
    expect(getNarangamittayiDisclaimer("ml")).toContain("TinkeringDao Labs");
    expect(getNarangamittayiDisclaimer("de")).toContain("steht in keiner Verbindung");
    expect(getNarangamittayiDisclaimer("de")).toContain("§ 10b EStG");

    const htmlEn = renderToStaticMarkup(
      createElement(NarangamittayiSheet, { open: true, lang: "en", onClose: () => {} }),
    );
    expect(htmlEn).toContain("Gift a Narangamittayi Forward");
    expect(htmlEn).toContain("TinkeringDao Labs is not affiliated with them");
    expect(htmlEn).toContain("80G");
    expect(htmlEn).toContain("FCRA");
    expect(htmlEn).toContain("501(c)(3)");

    for (const url of VETTED_DONATE_ALLOWLIST) {
      expect(htmlEn).toContain(`href="${url}"`);
    }

    // Every external anchor must carry target="_blank" and rel="noopener noreferrer"
    const anchors = [...htmlEn.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
    expect(anchors.length).toBeGreaterThanOrEqual(6);
    for (const tag of anchors) {
      expect(tag).toContain('target="_blank"');
      expect(tag).toContain('rel="noopener noreferrer"');
    }

    for (const rx of FORBIDDEN_PAYMENT_OR_SELF_PATTERNS) {
      expect(htmlEn).not.toMatch(rx);
    }

    const htmlMl = renderToStaticMarkup(
      createElement(NarangamittayiSheet, { open: true, lang: "ml", onClose: () => {} }),
    );
    expect(htmlMl).toContain("ഒരു നാരങ്ങമിഠായി — നന്മയ്ക്കായി പങ്കുവെക്കൂ");
    expect(htmlMl).toContain("TinkeringDao Labs");

    const htmlClosed = renderToStaticMarkup(
      createElement(NarangamittayiSheet, { open: false, lang: "en", onClose: () => {} }),
    );
    expect(htmlClosed).toBe("");
  });

  it("renders animated citrus-wedge hooks when idle and settles animation when active", () => {
    const idleIcon = renderToStaticMarkup(createElement(NarangamittayiCandyIcon, { active: false }));
    expect(idleIcon).toContain("nm-candy-icon");
    expect(idleIcon).toContain('data-active="false"');
    expect(idleIcon).toContain("nm-wedge-red");
    expect(idleIcon).toContain("nm-wedge-yellow");
    expect(idleIcon).toContain("nm-sugar-glint");

    const activeIcon = renderToStaticMarkup(createElement(NarangamittayiCandyIcon, { active: true }));
    expect(activeIcon).toContain('data-active="true"');
  });
});
