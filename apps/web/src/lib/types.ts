export type ThemeMode = "daylight" | "tactical";
export type Language = "en" | "ml";
export type BasemapMode = "vector" | "satellite";
export type KiifbSector =
  | "school"
  | "hospital"
  | "road"
  | "water"
  | "power"
  | "coastal"
  | "forest"
  | "it"
  | "infra";

export type CivicStatusKey =
  | "active_dlp"
  | "expired_dlp"
  | "completed"
  | "ongoing"
  | "bill_pending"
  | "stalled"
  | "hc_stayed"
  | "self_reported";

export type LayerId =
  | "rain-radar"
  | "live-flights"
  | "live-satellites"
  | "live-trains"
  | "airports"
  | "maritime"
  | "seamarks"
  | "ksrtc"
  | "lsgi"
  | "taluks"
  | "nilaavu"
  | "pwd-roads"
  | "nhai-highways"
  | "kiifb-corridors"
  | "kiifb-projects"
  | "public-industry"
  | "universities"
  | "ecology"
  | "forests"
  | "forest-fires"
  | "festivals"
  | "ai-cameras"
  | "dams"
  | "landslides";

export interface DistrictMeta {
  lsgd_id: string;
  name: string;
  name_ml: string;
  lgd_code: number;
  census_code: number;
  lat: number;
  lon: number;
  nilaavu_done: number;
  nilaavu_demand: number;
  nilaavu_pct: number;
}

export interface AttributionEntry {
  name: string;
  license: string;
  url: string;
}

export interface PipelineFeedStatus {
  id: string;
  label: string;
  mode: "live" | "snapshot_fallback" | "verified_seed";
  records: number;
  duration_ms: number;
  source_url: string;
  synced_at?: string;
}

export interface PipelineStatusSummary {
  as_of_date: string;
  last_sync_utc: string;
  schedule_cron: string;
  cadence_hours: number;
  max_healthy_age_hours: number;
  trigger: string;
  total_duration_ms: number;
  upstream_requests: number;
  upstream_failures: number;
  live_count: number;
  seed_count?: number;
  fallback_count: number;
  feeds: PipelineFeedStatus[];
}

export interface PortalUptimeEntry {
  id: string;
  label: string;
  label_ml: string;
  url: string;
  status: "up" | "slow" | "down";
  http_status: number;
  latency_ms: number;
  checked_at_utc: string;
}

export interface SldcReservoirStorage {
  name: string;
  frl_m: number | null;
  level_m: number | null;
  storage_pct: number | null;
  generation_capability_mu: number | null;
}

export interface SldcPowerGridSnapshot {
  available: boolean;
  source_url: string;
  as_of_date: string;
  checked_at_utc: string;
  /** True when today's SLDC fetch was empty and these are the last published figures. */
  stale?: boolean;
  peak_demand?: SldcPeakDemand | null;
  hydel_mu: number | null;
  bess_mu: number | null;
  thermal_mu: number | null;
  ipp_mu: number | null;
  net_import_mu: number | null;
  total_consumption_mu: number | null;
  import_share_pct: number | null;
  hydro_storage_pct: number | null;
  hydro_storage_mu: number | null;
  hydro_capacity_mu: number | null;
  idukki_storage_pct: number | null;
  reservoirs?: SldcReservoirStorage[];
}

/** Previous day's Kerala maximum demand from SLDC (30-minute MD blocks, MW). */
export interface SldcPeakDemand {
  source_url: string;
  as_of_date: string | null;
  evening_md_mw: number | null;
  evening_md_block: string | null;
  morning_md_mw: number | null;
  morning_md_block: string | null;
  month_record_mw: number | null;
  month_record_date: string | null;
  all_time_record_mw: number | null;
  all_time_record_date: string | null;
}

export interface StateSummary {
  retrieved_at: string;
  as_of_date: string;
  state: string;
  state_lgd: number;
  pipeline_status?: PipelineStatusSummary;
  portal_uptime?: PortalUptimeEntry[];
  power_grid?: SldcPowerGridSnapshot;
  counts: {
    lsgi_polygons: number;
    taluks?: number;
    wards_indexed?: number;
    universities?: number;
    ecology_sites?: number;
    festivals?: number;
    airports?: number;
    maritime_nodes?: number;
    public_industry_sites?: number;
    nhai_corridors?: number;
    ksrtc_hubs?: number;
    ksrtc_live_stops?: number;
    ksrtc_live_routes?: number;
    ai_cameras: number;
    kiifb_projects: number;
    kiifb_corridors: number;
    dams: number;
    aqi_stations: number;
    landslides: number;
    lighthouses?: number;
    forest_sites?: number;
    pwd_road_sections: number;
    pwd_road_km: number;
    price_dlp_works: number;
    lsgd_fy26_projects: number;
    lsgd_fy26_outlay_cr: number;
    nilaavu_demand: number;
    nilaavu_done: number;
    lsgi_total: number;
    wards_2025: number;
    schools_sametham?: number;
  };
  civic_indicators?: {
    taxpayer_budget?: {
      fiscal_year: string;
      authority: string;
      as_of: string;
      source_url: string;
      prs_url: string;
      total_net_expenditure_cr: number;
      revenue_expenditure_cr: number;
      capital_outlay_cr: number;
      committed_expenditure_cr: number;
      committed_share_revenue_pct: number;
      slices: Array<{
        id: string;
        label: string;
        label_ml: string;
        amount_cr: number;
        group: "committed" | "sector";
        color: string;
        note: string;
      }>;
    };
    public_servants?: {
      as_of: string;
      disclaimer: string;
      gad_transfers_url: string;
      sec_members_url: string;
      lsg_ombudsman_url: string;
      sic_url: string;
      corporations: Array<{ name: string; mayor: string; portal: string; as_of: string }>;
      district_collectors: Array<{ district: string; collector: string | null; portal: string }>;
    };
    akshaya_rti?: {
      statutory_fee_inr: number;
      bpl_fee_inr: number;
      copy_fee_per_page_inr: number;
      copy_fee_rule: string;
      treasury_head: string;
      akshaya_base_service_fee_inr: number;
      akshaya_print_scan_per_page_inr: number;
      akshaya_locator_url: string;
      akshaya_helpline: string;
      akshaya_email: string;
      state_rti_url: string;
      state_rti_alt_url: string;
      ksmart_rti_url: string;
      central_rti_url: string;
      note: string;
    };
    public_economy?: {
      authority: string;
      as_of: string;
      source_url: string;
      state_psu_turnover_cr: number;
      state_psu_net_loss_cr: number;
      state_psu_profitable_count: number;
      central_psu_gross_block_cr: number;
      ksidc_units: number;
      ksidc_employment: number;
      waste_summary: string;
      waste_portal_url: string;
      unemployment_summary: string;
      unemployment_youth_note: string;
      employment_portal_url: string;
      kkem_portal_url: string;
    };
    forest_st_conflicts?: {
      authority: string;
      as_of: string;
      recorded_forest_sqkm: number;
      forest_share_pct: number;
      national_parks: number;
      wildlife_sanctuaries: number;
      tiger_reserves: number;
      forest_divisions: number;
      wildlife_helpline: string;
      state_disaster_note: string;
      fra_st_note: string;
      forest_portal_url: string;
      stdd_portal_url: string;
    };
    vital_statistics?: {
      authority: string;
      as_of: string;
      source_url: string;
      crs_portal_url: string;
      birth_rate_per_1000: number;
      india_birth_rate_per_1000: number;
      death_rate_per_1000: number;
      india_death_rate_per_1000: number;
      natural_growth_rate: number;
      imr_per_1000: number;
      india_imr_per_1000: number;
      tfr: number;
      india_tfr: number;
      note: string;
    };
    speed_limits: {
      authority: string;
      as_of: string;
      source_url: string;
      rules: Array<{ road: string; limit_kmh: number; note: string }>;
    };
    bevco: {
      authority: string;
      as_of: string;
      source_url: string;
      fy2526_turnover_cr: number;
      fy2526_exchequer_cr: number;
      fy2425_turnover_cr: number;
      fy2425_exchequer_cr: number;
      retail_outlets: number;
    };
    narcotics_ndps: {
      authority: string;
      as_of: string;
      source_url: string;
      police_cases_2023: number;
      police_cases_2024: number;
      police_cases_2025: number;
      police_cases_2026_jul: number;
      excise_cases_2024: number;
      excise_cases_2025_aug: number;
      dhunt_peak_week_cases: number;
      dhunt_peak_week_arrests: number;
    };
    migration_kms: {
      authority: string;
      as_of: string;
      source_url: string;
      total_emigrants_m: number;
      student_emigrants: number;
      student_emigrants_2018: number;
      inward_remittances_cr: number;
      outward_remittances_cr: number;
      top_remittance_districts: string;
    };
    digital_resurvey: {
      authority: string;
      as_of: string;
      source_url: string;
      phase1_villages_done: number;
      phase1_area_lakh_ha: number;
      total_kerala_villages: number;
      tech_stack: string;
    };
    agriculture_ecology?: {
      authority: string;
      as_of: string;
      source_url: string;
      soil_profile: string;
      pachathuruthu_note: string;
      portals: Array<{ name: string; url: string }>;
    };
    gold_rates?: {
      authority: string;
      as_of: string;
      source_url: string;
      rate_22k_gram_inr: number;
      rate_22k_sovereign_8g_inr: number;
      note: string;
    };
    grocery_rates?: {
      authority: string;
      as_of: string;
      source_url: string;
      market_price_url: string;
      agmarknet_url: string;
      items: Array<{ item: string; item_ml: string; unit: string; price_inr: string }>;
    };
    reporting_portals?: Array<{
      name: string;
      scope: string;
      contact: string;
      url: string;
    }>;
    holidays_2026_2027: Array<{
      date: string;
      name: string;
      name_ml: string;
      kind: string;
    }>;
  };
  districts: DistrictMeta[];
  attribution: AttributionEntry[];
}

export interface TalukIndexItem {
  id: string;
  name: string;
  district: string;
  lon: number;
  lat: number;
}

export interface LsgiIndexItem {
  id: string;
  name: string;
  name_ml: string;
  district: string;
  lsg_type: string;
  wikidata: string;
  lon: number;
  lat: number;
}

export interface WardIndexRow {
  id: string;
  w: string;
  n: string;
  ml: string;
  l: string;
  t: string;
  d: string;
  c: string;
  x: number;
  y: number;
}

export interface GeocodeResult {
  id: string;
  name: string;
  displayName: string;
  category: string;
  street: string;
  houseNumber: string;
  postcode: string;
  district: string;
  localBody: string;
  lat: number;
  lon: number;
  source: "photon" | "nominatim";
}

export interface ReverseAddress {
  available: boolean;
  displayName?: string;
  street?: string;
  houseNumber?: string;
  locality?: string;
  postcode?: string;
  district?: string;
}

export interface PwdDlpDetails {
  available: boolean;
  sectionId: string;
  roadName?: string | null;
  division?: string | null;
  subDivision?: string | null;
  sectionOffice?: string | null;
  contractor?: string | null;
  workDescription?: string | null;
  dlpStartDate?: string | null;
  dlpEndDate?: string | null;
  officeEmail?: string | null;
  sourceUrl: string;
  retrievedAt?: string;
}

export interface LiveTelemetry {
  available: boolean;
  fetchedAt?: string;
  weather?: {
    tempC: number | null;
    feelsLikeC: number | null;
    humidityPct: number | null;
    rainMm: number | null;
    windKmh: number | null;
    weatherCode: number | null;
    maxRainProb6h: number | null;
    totalRain6hMm: number | null;
  };
  airQuality?: {
    usAqi: number | null;
    euAqi: number | null;
    pm25: number | null;
    pm10: number | null;
    no2: number | null;
    uvIndex: number | null;
  };
  soil?: {
    tempC: number | null;
    moistureM3: number | null;
  };
}

export interface CivicChangeEntry {
  date: string;
  timestamp: string;
  category: string;
  entity: string;
  summary: string;
  source_url: string;
}

export interface LiveAircraft {
  hex: string;
  callsign: string;
  registration: string;
  aircraftType: string;
  originCountry: string;
  lat: number;
  lon: number;
  altitudeFt: number | null;
  speedKts: number | null;
  heading: number;
  squawk: string;
  onGround: boolean;
  source: "adsb.fi" | "adsb.lol" | "opensky" | "fr24";
}

export interface FlightRouteEndpoint {
  iata: string;
  icao: string;
  name: string;
  city: string;
  country: string;
  lat: number | null;
  lon: number | null;
}

export interface FlightRouteInfo {
  available: boolean;
  callsign?: string;
  flightIata?: string | null;
  airlineName?: string | null;
  airlineCountry?: string | null;
  origin?: FlightRouteEndpoint | null;
  destination?: FlightRouteEndpoint | null;
}

export interface AirportFlightBoard {
  available: boolean;
  icao: string;
  arrivals: Array<{ callsign: string; icao24: string; fromIcao: string | null; toIcao: string | null; seenAt: number }>;
  departures: Array<{ callsign: string; icao24: string; fromIcao: string | null; toIcao: string | null; seenAt: number }>;
  fetchedAt?: string;
}

export interface LiveMarineTelemetry {
  available: boolean;
  fetchedAt?: string;
  waveHeightM?: number | null;
  waveDirectionDeg?: number | null;
  wavePeriodS?: number | null;
  swellHeightM?: number | null;
  seaSurfaceTempC?: number | null;
  currentVelocityKmh?: number | null;
  currentDirectionDeg?: number | null;
}

/** Kerala demand for the current 15-minute block from Vidyut PRAVAH (Ministry of Power), via /api/kerala-power-live. */
export interface KeralaPowerLive {
  available: boolean;
  sourceUrl?: string;
  fetchedAt?: string;
  blockDate?: string | null;
  timeBlock?: string | null;
  demandMetMw?: number | null;
  demandMetSameBlockYesterdayMw?: number | null;
  exchangePurchaseMw?: number | null;
  exchangePriceRsPerUnit?: number | null;
  peakShortageYesterdayMw?: number | null;
  /** True when the live fetch failed and this is the last good reading. */
  stale?: boolean;
}

export type CivicSlabTab = "policies" | "migration" | "police" | "vigilance";

export interface StatutoryOrderItem {
  id: string;
  citation: string;
  date: string;
  dept: string;
  title_en: string;
  title_ml: string;
  layman_en: string;
  layman_ml: string;
  source_url: string;
}

export interface CivicBarMetric {
  label_en: string;
  label_ml: string;
  value_text: string;
  value_text_ml?: string;
  pct: number;
  benchmark_en: string;
  benchmark_ml: string;
  color: string;
}

export interface CivicSlabsPayload {
  updated_at: string;
  statutory_orders: StatutoryOrderItem[];
  migration_kms: {
    authority: string;
    authority_ml?: string;
    source_url: string;
    summary_en: string;
    summary_ml: string;
    bars: CivicBarMetric[];
  };
  police_safety_scrb: {
    authority: string;
    authority_ml?: string;
    source_url: string;
    helplines: string;
    helplines_ml?: string;
    explainer_en: string;
    explainer_ml: string;
    bars: CivicBarMetric[];
  };
  vigilance_audit_cag: {
    authority: string;
    authority_ml?: string;
    vacb_live: boolean;
    vacb_url: string;
    cag_url: string;
    helpline: string;
    helpline_ml?: string;
    summary_en: string;
    summary_ml: string;
    vacb_bars: CivicBarMetric[];
    cag_bars: CivicBarMetric[];
  };
}

export interface PoiPhotoSeedEntry {
  image_url: string;
  page_url: string;
  author: string;
  license: string;
  source: "wikimedia" | "panoramax";
}

export interface PoiPhotoApiResponse {
  available: boolean;
  source?: "wikimedia" | "panoramax";
  imageUrl?: string;
  pageUrl?: string;
  author?: string;
  license?: string;
}

export type SelectedEntity =
  | {
      kind: "weather";
      id: string;
      name: string;
      district: string;
      tempC: number | null;
      cloudPct: number | null;
      rainMm: number;
      next6hRainMm?: number;
      todayRainMm?: number;
      rainProbPct: number;
      todayRainProbPct?: number;
      peakRainHourIst?: string | null;
      metarStation?: string;
      metarRaw?: string;
      isRaining: boolean;
      windKmh: number | null;
      windDirDeg: number;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "aircraft";
      id: string;
      hex: string;
      callsign: string;
      registration: string;
      aircraftType: string;
      originCountry: string;
      altitudeFt: number | null;
      speedKts: number | null;
      heading: number;
      squawk: string;
      onGround: boolean;
      source: string;
      district: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "rail-station";
      id: string;
      code: string;
      name: string;
      nameMl: string;
      district: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "train";
      id: string;
      number: string;
      name: string;
      nameMl: string;
      category: string;
      source: string;
      destination: string;
      prevStation: string;
      prevStationName: string;
      nextStation: string;
      nextStationName: string;
      nextEtaIst: string;
      segmentPct: number;
      heading: number;
      stops: Array<{ code: string; name: string; nameMl: string; timeIst: string; passed: boolean }>;
      district: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "maritime-activity";
      id: string;
      name: string;
      district: string;
      eventType: "port_visit" | "ais_gap" | "loitering" | "encounter" | "fishing" | "sar_dark";
      vesselName: string;
      flag: string | null;
      vesselType: string | null;
      ssvid: string | null;
      start: string | null;
      end: string | null;
      durationHours: number | null;
      distanceFromShoreKm: number | null;
      detections: number | null;
      source: "gfw-events-v3" | "gfw-sar-v3";
      lon: number;
      lat: number;
    }
  | {
      kind: "airport";
      id: string;
      name: string;
      nameMl: string;
      iata: string;
      icao: string;
      category: string;
      district: string;
      notes: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "maritime";
      id: string;
      name: string;
      nameMl: string;
      subKind: "port" | "harbour" | "water-metro" | "jetty" | "lighthouse";
      category: string;
      authority: string;
      district: string;
      notes: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "nhai-highway";
      id: string;
      name: string;
      nameMl: string;
      routeCode: string;
      authority: string;
      district: string;
      notes: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "ksrtc";
      id: string;
      name: string;
      nameMl: string;
      district: string;
      notes: string;
      stopsTotal: number;
      routesTotal: number;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "public-industry";
      id: string;
      name: string;
      nameMl: string;
      subKind: "waste" | "psu-factory" | "industrial-park" | "solar-farm" | "substation";
      category: string;
      authority: string;
      district: string;
      notes: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "ecology";
      id: string;
      name: string;
      nameMl: string;
      category: string;
      district: string;
      notes: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "forest";
      id: string;
      name: string;
      nameMl: string;
      subKind: "protected-area" | "st-settlement" | "encroachment-audit" | "conflict-corridor";
      category: string;
      authority: string;
      district: string;
      notes: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "ward";
      id: string;
      wardNo: string;
      wardName: string;
      wardNameMl: string;
      lsgiName: string;
      lsgType: string;
      district: string;
      lbCode: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "place";
      id: string;
      name: string;
      displayName: string;
      category: string;
      street: string;
      houseNumber: string;
      postcode: string;
      district: string;
      localBody: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "taluk";
      id: string;
      name: string;
      district: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "university";
      id: string;
      name: string;
      nameMl: string;
      category: string;
      district: string;
      notes: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "festival";
      id: string;
      name: string;
      nameMl: string;
      category: string;
      district: string;
      schedule: string;
      status: string;
      hasFireworks: boolean;
      notes: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "lsgi";
      id: string;
      name: string;
      nameMl: string;
      district: string;
      lsgType: string;
      wikidata: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "pwd-road";
      sectionId: string;
      sectionLabel: string;
      roadName: string;
      measuredLengthKm: number | null;
      dlpId: string | null;
      lon: number;
      lat: number;
    }
  | {
      kind: "kiifb-project";
      id: string;
      name: string;
      department: string;
      sector?: KiifbSector;
      district: string;
      lac: string;
      spv: string;
      amountCr: number | null;
      expenditureCr?: number | null;
      statusRaw: string;
      statusKey: CivicStatusKey;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "kiifb-corridor";
      id: string;
      name: string;
      district: string;
      lac?: string;
      spv?: string;
      contractor: string;
      asCr: number | null;
      pkgCr?: number | null;
      contrCr?: number | null;
      paidCr: number | null;
      achievedPct: number | null;
      finishDt?: string;
      isOverdue?: boolean;
      blocker?: KiifbBlockerKey;
      progressNote?: string;
      statusRaw: string;
      statusKey: CivicStatusKey;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "ai-camera";
      id: string;
      location: string;
      district: string;
      camType: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "dam";
      id: string;
      name: string;
      district: string;
      source?: string;
      isMullaperiyar?: boolean;
      storagePct: number | null;
      waterLevel: number | null;
      frl: number | null;
      alert: string;
      date: string;
      remarks?: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "landslide";
      id: string;
      location: string;
      district: string;
      year: string;
      material: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "forest-fire";
      id: string;
      name: string;
      sensor: string;
      satellite: string;
      acqDate: string;
      acqTimeUtc: string;
      frpMw: number;
      brightnessK: number;
      confidence: "high" | "nominal" | "low";
      daynight: string;
      district: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    }
  | {
      kind: "satellite";
      id: string;
      noradId: number;
      name: string;
      group: "station" | "isro" | "starlink" | "oneweb" | "weather" | "earth";
      orbitClass: "LEO" | "MEO" | "GEO" | "HEO";
      altitudeKm: number;
      speedKmS: number;
      headingDeg: number;
      elevationDeg: number;
      inclinationDeg: number;
      footprintRadiusKm: number;
      epochFetchedAt: string;
      district: string;
      sourceUrl: string;
      lon: number;
      lat: number;
    };

export type LiveWeatherSnapshot = Extract<SelectedEntity, { kind: "weather" }>;

export interface LiveOsintStats {
  flightsCount: number | null;
  flightsSource: string | null;
  satellitesCount?: number | null;
  activeRainDistricts: LiveWeatherSnapshot[];
  wettestDistrict: LiveWeatherSnapshot | null;
  rainTodayDistrictCount: number;
  totalWeatherDistricts: number;
}

export type SearchHitAction =
  | { type: "sitrep"; district: string }
  | { type: "slabs"; tab: CivicSlabTab }
  | { type: "disaster" }
  | { type: "finance" }
  | { type: "almanac"; tab?: "budget" | "changes" | "welfare" };

export interface SearchHit {
  id: string;
  title: string;
  titleMl?: string;
  subtitle: string;
  subtitleMl?: string;
  kind:
    | "district"
    | "taluk"
    | "lsgi"
    | "ward"
    | "place"
    | "airport"
    | "maritime"
    | "nhai-highway"
    | "ksrtc"
    | "public-industry"
    | "university"
    | "ecology"
    | "forest"
    | "festival"
    | "kiifb-project"
    | "kiifb-corridor"
    | "ai-camera"
    | "dam"
    | "landslide"
    | "office"
    | "spv"
    | "policy";
  lon: number;
  lat: number;
  zoom: number;
  payload?: SelectedEntity;
  action?: SearchHitAction;
}

export type KiifbBlockerKey = "la" | "utility_shift" | "clearance" | "retender" | "court_stay" | "none";

export interface KiifbCorridorIndexRow {
  id: string;
  name: string;
  district: string;
  lac?: string;
  spv?: string;
  contractor: string;
  as_cr?: number | null;
  pkg_cr?: number | null;
  contr_cr?: number | null;
  paid_cr?: number | null;
  achieved_pct?: number | null;
  finish_dt?: string;
  is_overdue?: boolean;
  blocker?: KiifbBlockerKey;
  progress_note?: string;
  status_raw?: string;
  source_url?: string;
  lon: number;
  lat: number;
}
