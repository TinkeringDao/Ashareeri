import { describe, expect, it } from "vitest";
import {
  buildMaritimeVesselIconExpr,
  REGISTERED_MAP_ICON_IDS,
  resolveMaritimeVesselIcon,
  resolvePoiHoverIconId,
} from "./mapIcons";
import { describeMaritimeLine, resolveHoverBoundaryTarget } from "./plainLanguage";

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

  it("describes airway route lines, maritime boundaries, and rail corridors for popups", () => {
    const airway = describeMaritimeLine("live-flight-routes-line", "en", {
      callsign: "QTR4N",
      originCode: "DOH",
      originName: "Hamad International Airport",
      destCode: "COK",
      destName: "Cochin International Airport",
      airline: "Qatar Airways",
    });
    expect(airway?.badge).toContain("AIRWAY");
    expect(airway?.title).toContain("QTR4N");
    expect(airway?.title).toContain("DOH → COK");
    expect(airway?.description).toContain("Qatar Airways");

    const maritimeBoundary = describeMaritimeLine("boundary_2", "en", { maritime: 1, admin_level: 2 });
    expect(maritimeBoundary?.title).toContain("Maritime");
    expect(describeMaritimeLine("boundary_2", "en", { maritime: 0, admin_level: 2 })).toBeNull();

    const rail = describeMaritimeLine("kerala-rail-tracks-line", "en", { name: "Shoranur–Ernakulam Main Line" });
    expect(rail?.badge).toContain("RAIL");
    expect(rail?.title).toContain("Shoranur");
  });

  it("highlights individual Grama Panchayat / Municipality / Corporation when zoomed in, and District at statewide zoom", () => {
    const lsgiProps = { id: "G08045", name: "Manaloor", lsg_type: "Grama Panchayat", district: "Thrissur" };
    const zoomedIn = resolveHoverBoundaryTarget(11.2, "lsgi-fill", lsgiProps);
    expect(zoomedIn).toEqual({
      mode: "lsgi",
      filterKey: "id",
      filterValue: "G08045",
      label: "Manaloor",
      sublabel: "Grama Panchayat",
      district: "Thrissur",
    });

    const statewide = resolveHoverBoundaryTarget(7.2, "lsgi-fill", lsgiProps);
    expect(statewide).toEqual({
      mode: "district",
      filterKey: "district",
      filterValue: "Thrissur",
      label: "Thrissur",
      sublabel: "",
      district: "Thrissur",
    });

    const talukHit = resolveHoverBoundaryTarget(9.5, "taluks-fill", {
      id: "T0801",
      name: "Thrissur",
      district: "Thrissur",
    });
    expect(talukHit).toEqual({
      mode: "taluk",
      filterKey: "id",
      filterValue: "T0801",
      label: "Thrissur",
      sublabel: "Taluk",
      district: "Thrissur",
    });
  });

  it("resolves every interactive POI layer to a valid registered icon ID (never missing icons like icon-camera/icon-festival/icon-industry)", () => {
    const validIds = new Set<string>([
      ...REGISTERED_MAP_ICON_IDS,
      "icon-rail-station",
      "icon-ksrtc-bus",
      "icon-train-express-ne",
      "icon-train-express-se",
      "icon-train-express-sw",
      "icon-train-express-nw",
      "icon-train-vande-ne",
      "icon-train-vande-se",
      "icon-train-vande-sw",
      "icon-train-vande-nw",
    ]);

    const cases: Array<[string, Record<string, unknown>, string]> = [
      ["ai-cameras-symbol", { cam_type: "AI" }, "icon-ai-camera"],
      ["ai-cameras-symbol", { cam_type: "NON_AI" }, "icon-speed-camera"],
      ["ai-cameras-dots", { cam_type: "AI" }, "icon-ai-camera"],
      ["festivals-symbol", { category: "Devaswom Board" }, "icon-festival-anim"],
      ["festivals-symbol", { category: "Government Civic Event" }, "icon-civic-event"],
      ["public-industry-symbol", { kind_sub: "waste" }, "icon-waste"],
      ["public-industry-symbol", { kind_sub: "solar-farm" }, "icon-solar"],
      ["public-industry-symbol", { kind_sub: "industrial-park" }, "icon-tech-park"],
      ["public-industry-symbol", { kind_sub: "psu-factory" }, "icon-psu-factory"],
      ["kiifb-projects-symbol", { sector: "coastal" }, "icon-port"],
      ["kiifb-projects-symbol", { sector: "forest" }, "icon-forest"],
      ["kiifb-projects-symbol", { sector: "it" }, "icon-tech-park"],
      ["kiifb-projects-symbol", { sector: "school", status_raw: "Returned" }, "icon-kiifb-stalled"],
      ["kiifb-projects-dots", { sector: "hospital" }, "icon-kiifb-hospital"],
      ["universities-symbol", { category: "Government Medical College" }, "icon-medical-campus"],
      ["universities-symbol", { category: "State University" }, "icon-university"],
      ["dams-symbol", { is_mullaperiyar: true }, "icon-mullaperiyar-anim"],
      ["dams-symbol", { is_mullaperiyar: false }, "icon-dam"],
      ["forests-symbol", { kind_sub: "st-settlement" }, "icon-forest-st"],
      ["forests-symbol", { kind_sub: "conflict-corridor" }, "icon-forest-conflict"],
      ["forest-fires-symbol", {}, "icon-forest-fire"],
      ["forests-symbol", { kind_sub: "protected-area" }, "icon-forest"],
      ["landslides-symbol", {}, "icon-landslide"],
      ["landslides-dots", {}, "icon-landslide"],
      ["ecology-symbol", {}, "icon-ecology"],
      ["seamarks-lighthouses", {}, "icon-lighthouse"],
      ["maritime-symbol", { kind_sub: "port" }, "icon-port"],
      ["maritime-symbol", { kind_sub: "jetty" }, "icon-jetty"],
      ["maritime-activity-dot", { event_type: "port_visit" }, "icon-vessel-port"],
      ["maritime-activity-dot", { event_type: "fishing" }, "icon-vessel-ais"],
      ["maritime-activity-dot", { event_type: "sar_dark" }, "icon-vessel-sar"],
      ["airports-symbol", {}, "icon-airport"],
      ["live-flights-symbol", {}, "icon-aircraft"],
      ["live-satellites-symbol", { group: "starlink" }, "icon-sat-starlink"],
      ["live-satellites-symbol", { group: "station" }, "icon-sat-station"],
      ["live-satellites-symbol", { group: "isro" }, "icon-sat-isro"],
      ["live-satellites-symbol", { group: "weather" }, "icon-sat-earth"],
      ["ksrtc-symbol", {}, "icon-ksrtc-bus"],
      ["kerala-rail-stations-symbol", {}, "icon-rail-station"],
      ["live-trains-symbol", { sprite_id: "icon-train-vande-se" }, "icon-train-vande-se"],
    ];

    for (const [layerId, props, expected] of cases) {
      const resolved = resolvePoiHoverIconId(layerId, props);
      expect(resolved, `layer ${layerId}`).toBe(expected);
      expect(validIds.has(resolved ?? ""), `icon ${resolved} must be registered`).toBe(true);
    }
  });
});
