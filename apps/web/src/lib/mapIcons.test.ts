import { describe, expect, it } from "vitest";
import { buildMaritimeVesselIconExpr, resolveMaritimeVesselIcon } from "./mapIcons";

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
});
