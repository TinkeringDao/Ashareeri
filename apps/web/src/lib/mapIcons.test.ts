import { describe, expect, it } from "vitest";
import { buildMaritimeVesselIconExpr, resolveMaritimeVesselIcon } from "./mapIcons";
import { describeMaritimeLine } from "./plainLanguage";

describe("OSINT maritime ship symbols", () => {
  it("maps every GFW maritime event type to its dedicated OSINT vessel symbol", () => {
    expect(resolveMaritimeVesselIcon("port_visit")).toBe("icon-vessel-port");
    expect(resolveMaritimeVesselIcon("fishing")).toBe("icon-vessel-ais");
    expect(resolveMaritimeVesselIcon("sar_dark")).toBe("icon-vessel-sar");
    expect(resolveMaritimeVesselIcon("ais_gap")).toBe("icon-vessel-sar");
    expect(resolveMaritimeVesselIcon("encounter")).toBe("icon-vessel-alert");
    expect(resolveMaritimeVesselIcon("loitering")).toBe("icon-vessel-alert");
    expect(resolveMaritimeVesselIcon("unknown")).toBe("icon-vessel-ais");
  });

  it("builds a MapLibre match expression referencing all 4 maritime vessel icons", () => {
    const expr = buildMaritimeVesselIconExpr();
    const serialized = JSON.stringify(expr);
    expect(serialized).toContain("icon-vessel-port");
    expect(serialized).toContain("icon-vessel-ais");
    expect(serialized).toContain("icon-vessel-sar");
    expect(serialized).toContain("icon-vessel-alert");
  });

  it("describes clickable maritime corridor and EEZ perimeter lines in EN and ML without ZWJ chillus", () => {
    const laneEn = describeMaritimeLine("seamarks-lane", "en");
    const laneMl = describeMaritimeLine("seamarks-lane", "ml");
    const eezEn = describeMaritimeLine("kerala-eez-outline", "en");
    const eezMl = describeMaritimeLine("kerala-eez-outline", "ml");

    expect(laneEn?.title).toContain("Shipping Corridor");
    expect(laneEn?.description).toContain("Vizhinjam");
    expect(laneMl?.title).not.toMatch(/\u0d4d\u200d/);
    expect(laneMl?.description).not.toMatch(/\u0d4d\u200d/);

    expect(eezEn?.title).toContain("EEZ");
    expect(eezEn?.description).toContain("Sentinel-1 SAR");
    expect(eezMl?.title).not.toMatch(/\u0d4d\u200d/);
    expect(eezMl?.description).not.toMatch(/\u0d4d\u200d/);

    expect(describeMaritimeLine("unknown-layer", "en")).toBeNull();
  });
});
