import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Anchor,
  ArrowUpRight,
  Building2,
  Bus,
  Camera,
  Check,
  ChevronDown,
  CloudRain,
  Copy,
  Droplets,
  Factory,
  FileText,
  GraduationCap,
  HelpCircle,
  Landmark,
  Leaf,
  MapPin,
  Mountain,
  Plane,
  Printer,
  Radar,
  Route,
  SlidersHorizontal,
  Waves,
  Wind,
  X,
} from "lucide-react";
import { AccountabilityTree } from "./AccountabilityTree";
import {
  buildRtiRoute,
  formatCount,
  formatInrFromCrores,
  openPrintableRtiForm,
  STATUS_EXPLAINERS,
} from "../lib/formatters";
import { COPY } from "../lib/i18n";
import {
  buildCitizenBrief,
  normalizeMalayalamChillus,
  summarizeMarineForCitizen,
  summarizeTelemetryForCitizen,
} from "../lib/plainLanguage";
import type {
  AirportFlightBoard,
  CivicStatusKey,
  Language,
  LiveMarineTelemetry,
  LiveTelemetry,
  PwdDlpDetails,
  SelectedEntity,
  StateSummary,
} from "../lib/types";

interface CivicInspectorProps {
  entity: SelectedEntity | null;
  summary: StateSummary | null;
  lang: Language;
  issueTelemetry?: string;
  onClose: () => void;
}

export function CivicInspector({ entity, summary, lang, issueTelemetry = "", onClose }: CivicInspectorProps) {
  const [dlp, setDlp] = useState<PwdDlpDetails | null>(null);
  const [loadingDlp, setLoadingDlp] = useState(false);
  const [telemetry, setTelemetry] = useState<LiveTelemetry | null>(null);
  const [marine, setMarine] = useState<LiveMarineTelemetry | null>(null);
  const [flightBoard, setFlightBoard] = useState<AirportFlightBoard | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [showStatusHelp, setShowStatusHelp] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showRtiDraft, setShowRtiDraft] = useState(false);
  const [copied, setCopied] = useState(false);
  const t = COPY[lang];

  useEffect(() => {
    setShowStatusHelp(false);
    setShowAdvanced(false);
    setShowRtiDraft(false);
    setCopied(false);

    if (!entity) {
      setDlp(null);
      setTelemetry(null);
      setMarine(null);
      setFlightBoard(null);
      return;
    }

    const ac = new AbortController();

    // Live per-coordinate weather, rain forecast, air quality (AQI/PM2.5/PM10) & topsoil telemetry
    fetch(`/api/telemetry?lat=${entity.lat.toFixed(4)}&lon=${entity.lon.toFixed(4)}`, { signal: ac.signal })
      .then((r) => (r.ok ? (r.json() as Promise<LiveTelemetry>) : { available: false }))
      .then((tel) => {
        if (!ac.signal.aborted) setTelemetry(tel);
      })
      .catch(() => {
        if (!ac.signal.aborted) setTelemetry(null);
      });

    // Live Arabian Sea wave, swell, SST & ocean current telemetry for maritime ports, harbours & jetties
    if (entity.kind === "maritime") {
      fetch(`/api/marine?lat=${entity.lat.toFixed(4)}&lon=${entity.lon.toFixed(4)}`, { signal: ac.signal })
        .then((r) => (r.ok ? (r.json() as Promise<LiveMarineTelemetry>) : { available: false }))
        .then((m) => {
          if (!ac.signal.aborted) setMarine(m);
        })
        .catch(() => {
          if (!ac.signal.aborted) setMarine(null);
        });
    } else {
      setMarine(null);
    }

    // Live 24h Inbound Arrivals & Outbound Departures board for Kerala 4 Intl Airports (VOTV, VOCI, VOCL, VOKN)
    if (entity.kind === "airport" && /^(VOTV|VOCI|VOCL|VOKN)$/.test(entity.icao)) {
      setLoadingBoard(true);
      fetch(`/api/airport-flights?icao=${encodeURIComponent(entity.icao)}`, { signal: ac.signal })
        .then((r) => (r.ok ? (r.json() as Promise<AirportFlightBoard>) : { available: false, icao: entity.icao, arrivals: [], departures: [] }))
        .then((b) => {
          if (!ac.signal.aborted) {
            setFlightBoard(b);
            setLoadingBoard(false);
          }
        })
        .catch(() => {
          if (!ac.signal.aborted) {
            setFlightBoard(null);
            setLoadingBoard(false);
          }
        });
    } else {
      setFlightBoard(null);
      setLoadingBoard(false);
    }

    if (entity.kind !== "pwd-road" || !entity.sectionId) {
      setDlp(null);
      return () => ac.abort();
    }

    setLoadingDlp(true);
    fetch(`/api/pwd/dlp/${encodeURIComponent(entity.sectionId)}`, { signal: ac.signal })
      .then((r) => r.json())
      .then((data: PwdDlpDetails) => {
        setDlp(data);
        setLoadingDlp(false);
      })
      .catch(() => {
        if (!ac.signal.aborted) {
          setDlp({ available: false, sectionId: entity.sectionId, sourceUrl: "https://pwdrmms.kerala.gov.in/citizen/" });
          setLoadingDlp(false);
        }
      });

    return () => ac.abort();
  }, [entity]);

  if (!entity) return null;

  const rti = buildRtiRoute(entity, lang);
  const akshaya = summary?.civic_indicators?.akshaya_rti;

  let statusKey: CivicStatusKey | null = null;
  if (entity.kind === "kiifb-project" || entity.kind === "kiifb-corridor") {
    statusKey = entity.statusKey;
  } else if (entity.kind === "pwd-road") {
    if (dlp?.dlpEndDate) {
      const endTs = Date.parse(dlp.dlpEndDate);
      statusKey = !Number.isNaN(endTs) && endTs >= Date.now() ? "active_dlp" : "expired_dlp";
    } else if (entity.dlpId) {
      statusKey = "active_dlp";
    }
  }

  const statusMeta = statusKey ? STATUS_EXPLAINERS[statusKey] : null;
  const distName = entity.kind === "pwd-road" ? "" : entity.district;
  const distMeta =
    summary?.districts.find((d) => d.name.toLowerCase() === distName.toLowerCase()) ?? null;
  const brief = buildCitizenBrief(entity, lang, distMeta);

  const copyDraft = () => {
    void navigator.clipboard.writeText(rti.draftText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const entityKey =
    entity.kind === "pwd-road" ? `pwd-${entity.sectionId}` : `${entity.kind}-${entity.id}`;

  const title =
    entity.kind === "ward"
      ? `Ward ${entity.wardNo}, ${entity.wardName}`
      : entity.kind === "taluk"
        ? `${entity.name} Taluk`
        : entity.kind === "aircraft"
          ? `Flight ${entity.callsign}`
          : entity.kind === "pwd-road"
            ? entity.roadName
            : entity.kind === "ai-camera" || entity.kind === "landslide"
              ? entity.location || entity.id
              : entity.name;

  const malayalamTitle =
    entity.kind === "ward"
      ? normalizeMalayalamChillus(entity.wardNameMl)
      : entity.kind === "lsgi" ||
          entity.kind === "university" ||
          entity.kind === "festival" ||
          entity.kind === "ecology" ||
          entity.kind === "airport" ||
          entity.kind === "maritime" ||
          entity.kind === "ksrtc" ||
          entity.kind === "public-industry" ||
          entity.kind === "nhai-highway"
        ? normalizeMalayalamChillus(entity.nameMl)
        : "";

  const kindLabel =
    entity.kind === "ward"
      ? `${entity.lsgiName} ${entity.lsgType}`
      : entity.kind === "taluk"
        ? `Revenue Taluk, ${entity.district}`
        : entity.kind === "aircraft"
          ? `Live ADS-B Aircraft (${entity.aircraftType || entity.source})`
          : entity.kind === "airport"
            ? `${entity.iata} · ${entity.category}`
            : entity.kind === "maritime"
              ? `${entity.category} · ${entity.authority}`
              : entity.kind === "nhai-highway"
                ? `Central Govt ${entity.routeCode} · ${entity.authority}`
                : entity.kind === "ksrtc"
                  ? `KSRTC Public Bus Terminal · ${entity.district}`
                  : entity.kind === "public-industry"
                  ? `${entity.category} · ${entity.authority}`
                  : entity.kind === "university"
                    ? entity.category
                    : entity.kind === "festival"
                      ? `${entity.category} · ${entity.status}`
                      : entity.kind === "ecology"
                        ? entity.category
                        : entity.kind === "place"
                          ? `Street / Locality (${entity.category})`
                          : entity.kind === "lsgi"
                            ? entity.lsgType
                            : entity.kind === "pwd-road"
                              ? "Kerala PWD Road"
                              : entity.kind === "kiifb-project"
                                ? `KIIFB · ${entity.department || "Public Work"}`
                                : entity.kind === "kiifb-corridor"
                                  ? "KIIFB Road Corridor"
                                  : entity.kind === "ai-camera"
                                    ? "Safe Kerala AI Camera"
                                    : entity.kind === "dam"
                                      ? `Kerala Reservoir (${entity.source ?? "KSDMA"})`
                                      : "GSI Landslide Record";

  const primaryUrl =
    entity.kind === "lsgi" || entity.kind === "ward"
      ? "https://plan.lsgkerala.gov.in/formulation/Public.aspx"
      : entity.kind === "taluk"
        ? "https://entebhoomi.kerala.gov.in/"
        : entity.kind === "aircraft"
          ? `https://globe.adsbexchange.com/?icao=${encodeURIComponent(entity.hex.toLowerCase())}`
          : entity.kind === "place"
            ? `https://www.openstreetmap.org/?mlat=${entity.lat.toFixed(5)}&mlon=${entity.lon.toFixed(5)}#map=17/${entity.lat.toFixed(5)}/${entity.lon.toFixed(5)}`
            : entity.kind === "pwd-road"
              ? "https://pwdrmms.kerala.gov.in/citizen/"
              : entity.sourceUrl;

  const telSummary = telemetry?.available ? summarizeTelemetryForCitizen(telemetry, lang) : null;
  const marineSummary = marine?.available ? summarizeMarineForCitizen(marine, lang) : null;

  return (
    <aside
      lang={lang}
      className="atlas-sheet animate-sheet-right fixed right-3 top-[60px] bottom-12 z-20 flex w-[400px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[10px]"
    >
      {/* Editorial Dossier Header */}
      <div key={entityKey} className="animate-swap flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--accent-primary)]">
            {(entity.kind === "lsgi" || entity.kind === "ward" || entity.kind === "taluk" || entity.kind === "festival") && (
              <Landmark className="h-3.5 w-3.5 shrink-0" />
            )}
            {entity.kind === "aircraft" && <Radar className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "airport" && <Plane className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "maritime" && <Anchor className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "ksrtc" && <Bus className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "public-industry" && <Factory className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "university" && <GraduationCap className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "ecology" && <Leaf className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "place" && <MapPin className="h-3.5 w-3.5 shrink-0" />}
            {(entity.kind === "pwd-road" || entity.kind === "nhai-highway") && <Route className="h-3.5 w-3.5 shrink-0" />}
            {(entity.kind === "kiifb-project" || entity.kind === "kiifb-corridor") && (
              <Building2 className="h-3.5 w-3.5 shrink-0" />
            )}
            {entity.kind === "ai-camera" && <Camera className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "dam" && <Droplets className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "landslide" && <Mountain className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{kindLabel}</span>
          </div>
          <h2 className="mt-1 mb-0 text-[18px] font-bold leading-tight tracking-[-0.015em] text-[var(--ink-primary)]">
            {title}
          </h2>
          {malayalamTitle && (
            <div lang="ml" className="mt-0.5 text-[14.5px] font-medium text-[var(--ink-secondary)]">
              {malayalamTitle}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[var(--ink-muted)]">
              {t.officialRecordBadge}
              {summary?.as_of_date ? `, ${summary.as_of_date}` : ""}
            </span>
            {statusMeta && statusKey && (
              <button
                type="button"
                onClick={() => setShowStatusHelp((v) => !v)}
                className={`status-pill status-${statusKey} border-0 cursor-pointer`}
              >
                <span>{lang === "ml" ? statusMeta.labelMl : statusMeta.labelEn}</span>
                <HelpCircle className="h-3 w-3 opacity-75" />
              </button>
            )}
          </div>
          <div className="disclosure-grid" data-open={Boolean(showStatusHelp && statusMeta)}>
            <div className="disclosure-inner">
              {statusMeta && (
                <p className="mt-2 mb-0 border-l-2 border-[var(--border-strong)] pl-2.5 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {lang === "ml" ? statusMeta.meaningMl : statusMeta.meaningEn}
                </p>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Editorial Body */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
        {/* 1. PLAIN-LANGUAGE EDITORIAL LEAD */}
        <section className="px-4 py-3.5">
          <div className="border-l-2 border-[var(--accent-primary)] pl-3 space-y-2">
            <p className="m-0 text-[13.5px] font-semibold leading-snug text-[var(--ink-primary)]">
              {brief.plainHeadline}
            </p>
            {brief.bullets.map((b) => (
              <p key={b.label} className="m-0 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                <strong className="font-semibold text-[var(--ink-primary)]">{b.label}: </strong>
                {b.text}
              </p>
            ))}
          </div>
        </section>

        {/* 1a. VISUAL WARD-TO-STATE PUBLIC-SERVANT ACCOUNTABILITY HIERARCHY TREE */}
        <AccountabilityTree entity={entity} dlp={dlp} summary={summary} lang={lang} />

        {/* 1b. LIVE AIRCRAFT TELEMETRY STRIP (WorldView ADS-B) */}
        {entity.kind === "aircraft" && (
          <section className="grid grid-cols-3 divide-x divide-[var(--border-hairline)]">
            <div className="px-3.5 py-2.5">
              <div className="text-[10.5px] text-[var(--ink-muted)]">Altitude</div>
              <div className="tabular-nums mt-0.5 text-[14.5px] font-bold">
                {entity.onGround ? "Ground" : entity.altitudeFt !== null ? `${formatCount(entity.altitudeFt)} ft` : "—"}
              </div>
            </div>
            <div className="px-3.5 py-2.5">
              <div className="text-[10.5px] text-[var(--ink-muted)]">Ground Speed</div>
              <div className="tabular-nums mt-0.5 text-[14.5px] font-bold">
                {entity.speedKts !== null ? `${entity.speedKts} kts` : "—"}
              </div>
            </div>
            <div className="px-3.5 py-2.5">
              <div className="text-[10.5px] text-[var(--ink-muted)]">Heading / Reg</div>
              <div className="tabular-nums mt-0.5 text-[14.5px] font-bold">
                {entity.heading}° {entity.registration ? `· ${entity.registration}` : ""}
              </div>
            </div>
          </section>
        )}

        {/* 1b-2. LIVE AIRPORT INBOUND ARRIVALS & OUTBOUND DEPARTURES BOARD (OpenSky 24h + Official FIDS) */}
        {entity.kind === "airport" && (
          <section className="px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                <Plane className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {lang === "ml"
                  ? `വരുന്നതും പുറപ്പെടുന്നതുമായ വിമാനങ്ങൾ (${entity.iata})`
                  : `Live Inbound & Outbound Flights (${entity.iata} / ${entity.icao})`}
              </span>
              <span className="tabular-nums text-[10.5px] text-[var(--ink-muted)]">24h ADS-B</span>
            </div>

            {loadingBoard ? (
              <div className="text-[11.5px] text-[var(--ink-secondary)]">
                {lang === "ml" ? "തത്സമയ വിമാന വിവരങ്ങൾ ശേഖരിക്കുന്നു..." : "Fetching live inbound/outbound flight board..."}
              </div>
            ) : flightBoard?.available ? (
              <div className="grid grid-cols-2 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2 text-[11px]">
                <div className="pr-2 space-y-1">
                  <div className="font-bold text-[var(--accent-primary)]">
                    {lang === "ml" ? `വരുന്ന വിമാനങ്ങൾ (${flightBoard.arrivals.length})` : `Inbound Arrivals (${flightBoard.arrivals.length})`}
                  </div>
                  {flightBoard.arrivals.slice(0, 6).map((fl, i) => (
                    <div key={`arr-${fl.icao24}-${i}`} className="flex items-center justify-between gap-1 tabular-nums">
                      <span className="font-semibold text-[var(--ink-primary)]">{fl.callsign}</span>
                      <span className="text-[10px] text-[var(--ink-muted)]">{fl.fromIcao ?? "—"}</span>
                    </div>
                  ))}
                </div>
                <div className="pl-2 space-y-1">
                  <div className="font-bold text-[var(--accent-earth)]">
                    {lang === "ml" ? `പുറപ്പെടുന്ന വിമാനങ്ങൾ (${flightBoard.departures.length})` : `Outbound Departures (${flightBoard.departures.length})`}
                  </div>
                  {flightBoard.departures.slice(0, 6).map((fl, i) => (
                    <div key={`dep-${fl.icao24}-${i}`} className="flex items-center justify-between gap-1 tabular-nums">
                      <span className="font-semibold text-[var(--ink-primary)]">{fl.callsign}</span>
                      <span className="text-[10px] text-[var(--ink-muted)]">{fl.toIcao ?? "AIR"}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-[11.5px] text-[var(--ink-muted)]">
                {lang === "ml"
                  ? "ഇപ്പോഴത്തെ തത്സമയ റഡാർ വിവരം കുറവാണ് — താഴെയുള്ള വിമാന സമയക്രമം തുറക്കുക."
                  : `Live ground-receiver traffic sparse for ${entity.icao} in current window — open live scheduled FIDS below.`}
              </div>
            )}

            <div className="flex flex-wrap gap-2 text-[11.5px]">
              <a
                href={`https://www.flightradar24.com/data/airports/${entity.iata.toLowerCase()}/arrivals`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary-soft)] px-2.5 py-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
              >
                <span>{lang === "ml" ? "വരവ് സമയക്രമം" : "Live Arrivals Schedule"}</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <a
                href={`https://www.flightradar24.com/data/airports/${entity.iata.toLowerCase()}/departures`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
              >
                <span>{lang === "ml" ? "പുറപ്പെടൽ സമയക്രമം" : "Live Departures"}</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </section>
        )}

        {/* 1c. LIVE ARABIAN SEA STATE & VESSEL AIS RADAR LINKS (Ports, Harbours & Jetties) */}
        {entity.kind === "maritime" && (
          <section className="px-4 py-3 space-y-2">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                <Waves className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {lang === "ml" ? "തത്സമയ കടൽ & കപ്പൽ നിരീക്ഷണം" : "Live Arabian Sea State & Vessel AIS Radar"}
              </span>
              {marine?.seaSurfaceTempC !== null && marine?.seaSurfaceTempC !== undefined && (
                <span className="tabular-nums font-bold text-[var(--accent-primary)]">
                  {marine.seaSurfaceTempC.toFixed(1)}°C SST
                </span>
              )}
            </div>
            {marineSummary ? (
              <div className="space-y-1 text-[12px] text-[var(--ink-secondary)]">
                <div>{marineSummary.seaVerdict}</div>
                <div>{marineSummary.currentText}</div>
              </div>
            ) : (
              <div className="text-[11.5px] text-[var(--ink-muted)]">
                Backwater / inland waterway node — verify INCOIS coastal alerts & live port AIS traffic below.
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-1 text-[11.5px]">
              <a
                href={`https://www.vesselfinder.com/?lat=${entity.lat.toFixed(4)}&lon=${entity.lon.toFixed(4)}&zoom=13`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary-soft)] px-2.5 py-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
              >
                <span>Live AIS Ships & Arrivals</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <a
                href={`https://www.marinetraffic.com/en/ais/home/centerx:${entity.lon.toFixed(3)}/centery:${entity.lat.toFixed(3)}/zoom:13`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
              >
                <span>Port Calls (MarineTraffic)</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <a
                href="https://incois.gov.in/portal/osf/osf.jsp"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
              >
                <span>INCOIS Sea Alerts</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </section>
        )}

        {/* 1d. LIVE LOCATION WEATHER, RAIN, AIR QUALITY & SOIL TELEMETRY */}
        {telemetry?.available && telSummary && (
          <section className="px-4 py-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                <CloudRain className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {lang === "ml" ? "തത്സമയ കാലാവസ്ഥ, വായു & മണ്ണ്" : "Live Weather, Air & Soil Conditions"}
              </span>
              {telemetry.weather?.tempC !== null && telemetry.weather?.tempC !== undefined && (
                <span className="tabular-nums font-bold text-[var(--ink-primary)]">
                  {telemetry.weather.tempC.toFixed(1)}°C
                  {telemetry.weather.humidityPct !== null && telemetry.weather.humidityPct !== undefined
                    ? ` · ${Math.round(telemetry.weather.humidityPct)}% RH`
                    : ""}
                </span>
              )}
            </div>
            <div className="space-y-1 text-[12px] text-[var(--ink-secondary)]">
              <div>{telSummary.rainVerdict}</div>
              <div className="flex items-center gap-1.5">
                <Wind className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                <span>{telSummary.airVerdict}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Leaf className="h-3 w-3 shrink-0 text-[#1a6b3c]" />
                <span>{telSummary.soilVerdict}</span>
              </div>
            </div>
          </section>
        )}

        {/* 2. KEY METRIC LEDGER STRIP */}
        {entity.kind === "kiifb-project" && (
          <section className="grid grid-cols-2 divide-x divide-[var(--border-hairline)]">
            <div className="px-4 py-3">
              <div className="text-[11px] text-[var(--ink-muted)]">
                {lang === "ml" ? "അനുവദിച്ച ബജറ്റ്" : "Approved budget"}
              </div>
              <div
                className="tabular-nums mt-0.5 text-[17px] font-bold text-[var(--ink-primary)]"
                title={formatInrFromCrores(entity.amountCr).exact ?? undefined}
              >
                {formatInrFromCrores(entity.amountCr).compact}
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="text-[11px] text-[var(--ink-muted)]">
                {lang === "ml" ? "ഇതുവരെ ചെലവഴിച്ചത്" : "Spent so far"}
              </div>
              <div
                className="tabular-nums mt-0.5 text-[17px] font-bold text-[var(--ink-primary)]"
                title={formatInrFromCrores(entity.expenditureCr).exact ?? undefined}
              >
                {formatInrFromCrores(entity.expenditureCr).compact}
              </div>
            </div>
          </section>
        )}

        {entity.kind === "kiifb-corridor" && (
          <section className="grid grid-cols-3 divide-x divide-[var(--border-hairline)]">
            <div className="px-3.5 py-3">
              <div className="text-[10.5px] text-[var(--ink-muted)]">Budget (AS)</div>
              <div className="tabular-nums mt-0.5 text-[14.5px] font-bold">
                {formatInrFromCrores(entity.asCr).compact}
              </div>
            </div>
            <div className="px-3.5 py-3">
              <div className="text-[10.5px] text-[var(--ink-muted)]">Paid</div>
              <div className="tabular-nums mt-0.5 text-[14.5px] font-bold">
                {formatInrFromCrores(entity.paidCr).compact}
              </div>
            </div>
            <div className="px-3.5 py-3">
              <div className="text-[10.5px] text-[var(--ink-muted)]">Progress</div>
              <div className="tabular-nums mt-0.5 text-[14.5px] font-bold">
                {entity.achievedPct !== null ? `${entity.achievedPct}%` : "—"}
              </div>
            </div>
          </section>
        )}

        {entity.kind === "dam" && (
          <section className="grid grid-cols-2 divide-x divide-[var(--border-hairline)]">
            {entity.isMullaperiyar ? (
              <>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {lang === "ml" ? "സുപ്രീം കോടതി പരിധി / FRL" : "SC Permissible Cap / FRL"}
                  </div>
                  <div className="tabular-nums mt-0.5 text-[17px] font-bold text-[var(--ink-primary)]">
                    142 ft <span className="text-[12px] font-medium text-[var(--ink-muted)]">/ 152 ft</span>
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {lang === "ml" ? "നിർമാണ വർഷം" : "Commissioned"}
                  </div>
                  <div className="tabular-nums mt-0.5 text-[15px] font-bold text-[var(--ink-primary)]">
                    1895 <span className="text-[12px] font-medium text-[var(--ink-muted)]">(131 yrs)</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {lang === "ml" ? "ജലസംഭരണം" : "Reservoir full"}
                  </div>
                  <div className="tabular-nums mt-0.5 text-[18px] font-bold text-[var(--ink-primary)]">
                    {entity.storagePct !== null ? `${entity.storagePct}%` : "—"}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {lang === "ml" ? "ജാഗ്രത നില" : "Alert stage"}
                  </div>
                  <div className="mt-0.5 text-[15px] font-bold text-[var(--ink-primary)]">{entity.alert}</div>
                </div>
              </>
            )}
          </section>
        )}

        {/* Dedicated Mullaperiyar Official Government Documents, Statutes & Supreme Court Judgments */}
        {entity.kind === "dam" && entity.isMullaperiyar && (
          <section className="px-4 py-3 space-y-2.5">
            <div className="text-[12px] font-bold text-[var(--ink-primary)]">
              {lang === "ml"
                ? "മുല്ലപ്പെരിയാർ — ഔദ്യോഗിക സർക്കാർ രേഖകളും കോടതി വിധികളും"
                : "Official Government Documents, Statutes & Judgments"}
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              {[
                {
                  title: "KSDMA Official Dam Water-Level Bulletins",
                  sub: "Live Kerala State Disaster Management Authority levels & shutter alerts",
                  url: "https://sdma.kerala.gov.in/dam-water-level/",
                },
                {
                  title: "Dam Safety Act, 2021 (Act No. 41 of 2021 — India Code)",
                  sub: "Statutory law establishing NDSA, interstate dam safety oversight & rule curves (Secs. 8–9)",
                  url: "https://www.indiacode.nic.in/handle/123456789/17238",
                },
                {
                  title: "Supreme Court Constitution Bench (2014) — (2014) 12 SCC 696",
                  sub: "State of Tamil Nadu v. State of Kerala: fixed 142 ft permissible level & Supervisory Committee",
                  url: "https://indiankanoon.org/doc/147228546/",
                },
                {
                  title: "Supreme Court Orders (2022) — Dr. Joe Joseph v. State of TN",
                  sub: "Directed NDSA statutory takeover & technical strengthening of the Supervisory Committee",
                  url: "https://www.sci.gov.in/",
                },
                {
                  title: "Ministry of Jal Shakti (DoWR, RD & GR) — CWC / NDSA",
                  sub: "Union Ministry overseeing Central Water Commission rule curves & dam safety reviews",
                  url: "https://jalshakti-dowr.gov.in/",
                },
                {
                  title: "Kerala Irrigation Design & Research Board (IDRB)",
                  sub: "Kerala Water Resources Dept. technical wing for hydrology & dam safety assessments",
                  url: "https://idrb.kerala.gov.in/",
                },
                {
                  title: "Idukki District Administration & Disaster Control (1077)",
                  sub: "Downstream Periyar emergency advisories (Vallakkadavu → Vandiperiyar → Idukki → Aluva)",
                  url: "https://idukki.nic.in/",
                },
              ].map((doc) => (
                <a
                  key={doc.title}
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start justify-between gap-2 py-2 no-underline hover:bg-[var(--bg-hover)]"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[var(--ink-primary)]">{doc.title}</div>
                    <div className="text-[11px] leading-snug text-[var(--ink-secondary)]">{doc.sub}</div>
                  </div>
                  <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              ))}
            </div>
            <div className="border-t border-[var(--border-hairline)] pt-2 text-[11px] leading-relaxed text-[var(--ink-muted)]">
              <strong className="text-[var(--ink-secondary)]">Statutory timeline:</strong> 1886 Periyar Lake 999-yr Lease → 1895 Masonry Dam Commissioned → 1970 Supplemental Agreements → 2006 SC Judgment (3 SCC 643) → 2014 Constitution Bench (12 SCC 696, 142 ft) → 2021 Dam Safety Act &amp; CWC Rule Curve → 2022 SC NDSA Order.
            </div>
          </section>
        )}

        {(entity.kind === "lsgi" || entity.kind === "ward") && distMeta && (
          <section className="px-4 py-3">
            <div className="flex items-baseline justify-between text-[12px]">
              <span className="font-medium text-[var(--ink-secondary)]">
                {lang === "ml"
                  ? `${distMeta.name_ml} ജില്ലയിലെ നിലാവ് LED വിളക്കുകൾ`
                  : `${distMeta.name} District Nilaavu LED streetlights`}
              </span>
              <span className="tabular-nums font-bold text-[var(--accent-primary)]">{distMeta.nilaavu_pct}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500"
                style={{ width: `${Math.min(100, distMeta.nilaavu_pct)}%` }}
              />
            </div>
            <div className="tabular-nums mt-1.5 text-[11px] text-[var(--ink-muted)]">
              {lang === "ml"
                ? `ആവശ്യപ്പെട്ട ${formatCount(distMeta.nilaavu_demand)} വിളക്കുകളിൽ ${formatCount(distMeta.nilaavu_done)} എണ്ണം സ്ഥാപിച്ചു`
                : `${formatCount(distMeta.nilaavu_done)} installed of ${formatCount(distMeta.nilaavu_demand)} requested`}
            </div>
          </section>
        )}

        {/* Direct Action Rows */}
        {entity.kind === "pwd-road" && (
          <section className="px-4 py-3">
            <a
              href="https://play.google.com/store/apps/details?id=com.iroads.pwd.pwd4u"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between rounded-[7px] bg-[var(--accent-earth-soft)] px-3 py-2.5 text-[13px] font-semibold text-[var(--accent-earth)] no-underline transition-colors hover:bg-[var(--accent-earth)] hover:text-white"
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {t.reportPothole}
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </section>
        )}

        {(entity.kind === "lsgi" || entity.kind === "ward") && (
          <section className="divide-y divide-[var(--border-hairline)]">
            <a
              href="https://plan.lsgkerala.gov.in/formulation/Public.aspx"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between px-4 py-2.5 text-[12.5px] font-medium text-[var(--ink-primary)] no-underline transition-colors hover:bg-[var(--bg-hover)]"
            >
              <span>
                {lang === "ml"
                  ? "സുലേഖ വാർഡ് പ്രവൃത്തികളും ഫണ്ടുകളും കാണുക"
                  : "Inspect Sulekha ward works & sanction PDFs"}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
            <a
              href="https://go.lsgkerala.gov.in/pages/orderGlance.php?select=go"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between px-4 py-2.5 text-[12.5px] font-medium text-[var(--ink-primary)] no-underline transition-colors hover:bg-[var(--bg-hover)]"
            >
              <span>
                {lang === "ml"
                  ? "തദ്ദേശ വകുപ്പ് ഉത്തരവുകൾ (31,476+ GOs)"
                  : "Browse LSGD Government Orders (31,476+)"}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </section>
        )}

        {/* 3. SMOOTH ON-DEMAND ADVANCED & TECHNICAL DETAILS */}
        <section>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-[12.5px] font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)] bg-transparent border-0 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              {t.advancedDetails}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--ink-muted)] transition-transform duration-200 ${
                showAdvanced ? "rotate-180" : ""
              }`}
            />
          </button>

          <div className="disclosure-grid" data-open={showAdvanced}>
            <div className="disclosure-inner">
              <div className="space-y-3 bg-[var(--bg-ground)]/50 px-4 pb-3.5 pt-2 text-[12.5px]">
                {entity.kind === "ward" && (
                  <dl className="m-0 grid grid-cols-2 gap-y-2 gap-x-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Ward number</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.wardNo}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">SEC local body code</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.lbCode || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Local body</dt>
                      <dd className="m-0">{entity.lsgiName}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">District</dt>
                      <dd className="m-0">{entity.district}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "place" && (
                  <dl className="m-0 space-y-2">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Full OpenStreetMap address</dt>
                      <dd className="m-0 font-medium">{entity.displayName}</dd>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Street</dt>
                        <dd className="m-0">{entity.street || "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">PIN code</dt>
                        <dd className="tabular-nums m-0">{entity.postcode || "—"}</dd>
                      </div>
                    </div>
                  </dl>
                )}

                {entity.kind === "lsgi" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">District</dt>
                      <dd className="m-0 font-semibold">{entity.district || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">SEC code</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.id || "—"}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "pwd-road" && (
                  <div className="space-y-2.5">
                    <dl className="m-0 grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">PWD section code</dt>
                        <dd className="tabular-nums m-0 font-semibold break-all">{entity.sectionLabel}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Measured length</dt>
                        <dd className="tabular-nums m-0 font-semibold">
                          {entity.measuredLengthKm !== null ? `${entity.measuredLengthKm.toFixed(2)} km` : "—"}
                        </dd>
                      </div>
                    </dl>
                    <div className="border-t border-[var(--border-hairline)] pt-2 space-y-1.5">
                      <div className="text-[11.5px] font-semibold text-[var(--ink-primary)]">
                        Live PWD DLP Register
                      </div>
                      {loadingDlp ? (
                        <div className="text-[var(--ink-secondary)]">Querying apipwdrmms.kerala.gov.in...</div>
                      ) : dlp?.available ? (
                        <dl className="m-0 space-y-1.5">
                          <div>
                            <dt className="text-[11px] text-[var(--ink-muted)]">Contractor</dt>
                            <dd className="m-0 font-medium">{dlp.contractor ?? "—"}</dd>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <dt className="text-[11px] text-[var(--ink-muted)]">DLP start</dt>
                              <dd className="tabular-nums m-0">{dlp.dlpStartDate ?? "—"}</dd>
                            </div>
                            <div>
                              <dt className="text-[11px] text-[var(--ink-muted)]">DLP expiry</dt>
                              <dd className="tabular-nums m-0">{dlp.dlpEndDate ?? "—"}</dd>
                            </div>
                          </div>
                          <div>
                            <dt className="text-[11px] text-[var(--ink-muted)]">Supervising PWD office</dt>
                            <dd className="m-0">
                              {[dlp.sectionOffice, dlp.subDivision, dlp.division].filter(Boolean).join(" / ") || "—"}
                            </dd>
                          </div>
                          {dlp.workDescription && (
                            <div>
                              <dt className="text-[11px] text-[var(--ink-muted)]">Scope</dt>
                              <dd className="m-0 text-[var(--ink-secondary)]">{dlp.workDescription}</dd>
                            </div>
                          )}
                        </dl>
                      ) : (
                        <div className="text-[var(--ink-secondary)]">
                          No active DLP contract returned for section #{entity.sectionId}.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {entity.kind === "kiifb-project" && (
                  <dl className="m-0 space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Project code</dt>
                        <dd className="tabular-nums m-0 font-semibold">{entity.id}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Assembly (LAC)</dt>
                        <dd className="m-0 font-medium">{entity.lac || "—"}</dd>
                      </div>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Upstream status</dt>
                      <dd className="m-0 font-medium">{entity.statusRaw}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Executing agency / SPV</dt>
                      <dd className="m-0">{[entity.department, entity.spv].filter(Boolean).join(", ") || "—"}</dd>
                    </div>
                    {formatInrFromCrores(entity.amountCr).exact && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Exact sanctioned rupees</dt>
                        <dd className="tabular-nums m-0">{formatInrFromCrores(entity.amountCr).exact}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {entity.kind === "kiifb-corridor" && (
                  <dl className="m-0 space-y-2">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Corridor code</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.id}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Contractor</dt>
                      <dd className="m-0">{entity.contractor || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Status / District</dt>
                      <dd className="m-0">
                        {entity.statusRaw} ({entity.district || "—"})
                      </dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "ai-camera" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">KELTRON / MVD ID</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.id}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">Camera type</dt>
                      <dd className="m-0 font-medium">{entity.camType}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "dam" && (
                  <dl className="m-0 space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Level / FRL</dt>
                        <dd className="tabular-nums m-0 font-medium">
                          {entity.waterLevel ?? "—"} m / {entity.frl ?? "—"} m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Bulletin date</dt>
                        <dd className="tabular-nums m-0">{entity.date || "—"}</dd>
                      </div>
                    </div>
                    {entity.remarks && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Official remarks</dt>
                        <dd className="m-0 text-[var(--ink-secondary)]">{entity.remarks}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {entity.kind === "landslide" && (
                  <dl className="m-0 space-y-2">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">District / Year</dt>
                      <dd className="m-0 font-medium">
                        {entity.district || "—"} {entity.year ? `(${entity.year})` : ""}
                      </dd>
                    </div>
                    {entity.material && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">Movement / Material</dt>
                        <dd className="m-0">{entity.material}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {telemetry?.available && (
                  <dl className="m-0 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-2">
                    <div>
                      <dt className="text-[10.5px] text-[var(--ink-muted)]">PM2.5 / PM10</dt>
                      <dd className="tabular-nums m-0 font-medium">
                        {telemetry.airQuality?.pm25 ?? "—"} / {telemetry.airQuality?.pm10 ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] text-[var(--ink-muted)]">Soil Temp</dt>
                      <dd className="tabular-nums m-0 font-medium">
                        {telemetry.soil?.tempC !== null && telemetry.soil?.tempC !== undefined
                          ? `${telemetry.soil.tempC.toFixed(1)}°C`
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] text-[var(--ink-muted)]">UV / Wind</dt>
                      <dd className="tabular-nums m-0 font-medium">
                        {telemetry.airQuality?.uvIndex ?? "—"} / {telemetry.weather?.windKmh ?? "—"} km/h
                      </dd>
                    </div>
                  </dl>
                )}

                <div className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                  WGS84 {entity.lat.toFixed(5)}°N, {entity.lon.toFixed(5)}°E
                </div>

                {brief.jargonTerms.length > 0 && (
                  <div className="border-t border-[var(--border-hairline)] pt-2.5 space-y-1.5">
                    <div className="text-[11.5px] font-semibold text-[var(--ink-primary)]">{t.jargonHeading}</div>
                    {brief.jargonTerms.map((g) => (
                      <div key={g.term} className="text-[12px] leading-snug text-[var(--ink-secondary)]">
                        <strong className="font-semibold text-[var(--ink-primary)]">{g.term}: </strong>
                        {g.meaning}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 4. FILL, PRINT & FILE KERALA RTI SEC. 6(1) KIT (Online ₹10 / Print A4 / Akshaya e-Centre) */}
        <section>
          <button
            type="button"
            onClick={() => setShowRtiDraft((v) => !v)}
            aria-expanded={showRtiDraft}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-[12.5px] font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)] bg-transparent border-0 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FileText className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              {t.rtiSectionTitle}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--ink-muted)] transition-transform duration-200 ${
                showRtiDraft ? "rotate-180" : ""
              }`}
            />
          </button>

          <div className="disclosure-grid" data-open={showRtiDraft}>
            <div className="disclosure-inner">
              <div className="space-y-2.5 bg-[var(--bg-ground)]/50 px-4 pb-3.5 pt-2">
                <div className="text-[12px] text-[var(--ink-secondary)]">
                  Routed authority: <strong className="text-[var(--ink-primary)]">{rti.portalName}</strong>
                </div>
                <pre className="m-0 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-[11px] leading-relaxed text-[var(--ink-primary)] font-mono">
                  {rti.draftText}
                </pre>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={copyDraft}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-[var(--accent-primary)] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--btn-primary-fg)] border-0 cursor-pointer transition-transform active:scale-[0.98]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? t.copied : t.copyRti}
                  </button>
                  <button
                    type="button"
                    onClick={() => openPrintableRtiForm(rti)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--accent-primary)]"
                  >
                    <Printer className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>{lang === "ml" ? "A4 അപേക്ഷ അച്ചടിക്കുക (₹10)" : "Print A4 (₹10)"}</span>
                  </button>
                </div>

                {/* Transparent Filing Costs & Local Akshaya e-Centre Helper */}
                <div className="border-t border-[var(--border-hairline)] pt-2 text-[11px] leading-relaxed text-[var(--ink-secondary)] space-y-1">
                  <div>
                    <strong className="text-[var(--ink-primary)]">Filing cost:</strong> ₹{akshaya?.statutory_fee_inr ?? 10} statutory fee (<strong>₹0 FREE</strong> for BPL ration cardholders · ₹{akshaya?.copy_fee_per_page_inr ?? 3}/page copy under S.R.O. 790/2021).
                  </div>
                  <div>
                    <strong className="text-[var(--ink-primary)]">Need help filing?</strong> Take this printed draft to any local{" "}
                    <a
                      href={akshaya?.akshaya_locator_url ?? "https://akshaya.kerala.gov.in/"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                    >
                      Akshaya e-Centre ↗
                    </a>{" "}
                    (~₹{akshaya?.akshaya_base_service_fee_inr ?? 25} regulated service fee + ₹{akshaya?.akshaya_print_scan_per_page_inr ?? 3}/page · Helpline{" "}
                    <span className="tabular-nums font-medium">{akshaya?.akshaya_helpline ?? "0471-2525444"}</span>).
                  </div>
                  <div className="flex flex-wrap gap-3 pt-0.5">
                    <a
                      href={rti.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                    >
                      <span>{t.openPortal}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                    <a
                      href={akshaya?.akshaya_locator_url ?? "https://akshaya.kerala.gov.in/"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink-primary)] no-underline hover:underline"
                    >
                      <span>{lang === "ml" ? "അടുത്തുള്ള അക്ഷയ കേന്ദ്രം" : "Find Nearest Akshaya"}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Provenance Hairline Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-4 py-2.5 text-[11px] text-[var(--ink-muted)]">
        <div className="flex items-center gap-2.5">
          <a
            href={`https://github.com/TinkeringDao/Ashareeri/issues/new?template=data-correction.yml&record_id=${encodeURIComponent(title)}&diagnostics=${encodeURIComponent(issueTelemetry)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--ink-secondary)] no-underline hover:text-[var(--ink-primary)] hover:underline"
          >
            {lang === "ml" ? "തെറ്റ് രേഖപ്പെടുത്തുക" : "Fix info"}
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={`https://github.com/TinkeringDao/Ashareeri/issues/new?template=bug-report.yml&location_context=${encodeURIComponent(title)}&diagnostics=${encodeURIComponent(issueTelemetry)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--ink-secondary)] no-underline hover:text-[var(--ink-primary)] hover:underline"
          >
            {lang === "ml" ? "പിഴവ് രേഖപ്പെടുത്തുക" : "Report bug"}
          </a>
        </div>
        <a
          href={primaryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
        >
          <span>{t.primarySource}</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </aside>
  );
}
