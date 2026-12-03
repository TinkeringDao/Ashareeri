import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Anchor,
  ArrowUpRight,
  Building2,
  Bus,
  Check,
  ChevronDown,
  CloudRain,
  Compass,
  Copy,
  Cpu,
  Droplets,
  Factory,
  FileText,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Landmark,
  Leaf,
  Link2,
  MapPin,
  Mountain,
  Plane,
  Printer,
  Radar,
  Recycle,
  Route,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  TrainFront,
  Trees,
  Trophy,
  Waves,
  Wind,
  X,
  Zap,
} from "lucide-react";
import { AccountabilityTree } from "./AccountabilityTree";
import { WhatsAppShareBar } from "./WhatsAppShareBar";
import { fetchCivicJson } from "../lib/civicCache";
import { getKeralaRailSecurityInfo, getStationScheduledTrains } from "../lib/keralaRailEngine";
import { buildEntityWhatsAppShare } from "../lib/whatsappShare";
import { diagnostics } from "../lib/telemetry";
import {
  buildAtlasPermalink,
  buildRtiRoute,
  estimateFlightProgress,
  formatCount,
  formatDistrictMl,
  formatInrFromCrores,
  formatLsgTypeMl,
  isRtiApplicable,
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
  FlightRouteInfo,
  KiifbSector,
  Language,
  LiveMarineTelemetry,
  LiveTelemetry,
  PoiPhotoApiResponse,
  PoiPhotoSeedEntry,
  PwdDlpDetails,
  SelectedEntity,
  StateSummary,
} from "../lib/types";

const KIIFB_SECTOR_ICON_MAP: Record<KiifbSector, typeof Building2> = {
  power: Zap,
  water: Droplets,
  coastal: Anchor,
  school: GraduationCap,
  hospital: HeartPulse,
  road: Route,
  forest: Trees,
  it: Cpu,
  infra: Building2,
};

type ImdRadarProduct = "sri" | "caz" | "ppi" | "pac" | "vp2";
type SkycamFeedId = "eumetsat_eview" | "eumetsat_convection" | "insat_ctbt" | "insat_ir1" | "insat_vis";

const IMD_RADAR_PRODUCTS: ReadonlyArray<{
  id: ImdRadarProduct;
  labelEn: string;
  labelMl: string;
  descEn: string;
  descMl: string;
}> = [
  {
    id: "sri",
    labelEn: "SRI mm/h",
    labelMl: "മഴ തോത് (SRI)",
    descEn: "Surface Rainfall Intensity (mm/hr) — active rain bands hitting the ground.",
    descMl: "ഭൂതലത്തിൽ പെയ്യുന്ന മഴയുടെ തീവ്രത (mm/hr).",
  },
  {
    id: "caz",
    labelEn: "MAX dBZ",
    labelMl: "മേഘ തീവ്രത (dBZ)",
    descEn: "Maximum composite reflectivity (dBZ) — vertical storm core intensity.",
    descMl: "മഴമേഘങ്ങളുടെ പരമാവധി റഡാർ പ്രതിഫലന തീവ്രത (dBZ).",
  },
  {
    id: "ppi",
    labelEn: "PPI Base",
    labelMl: "PPI സ്കാൻ",
    descEn: "Plan Position Indicator — low-elevation 250 km horizon sweep.",
    descMl: "താഴ്ന്ന വിതാനത്തിലെ 250 കി.മീ ചുറ്റളവിലുള്ള റഡാർ സ്കാൻ.",
  },
  {
    id: "pac",
    labelEn: "24h Rain",
    labelMl: "24 മണിക്കൂർ മഴ",
    descEn: "24-hour radar precipitation accumulation across coastal and ghat basins.",
    descMl: "കഴിഞ്ഞ 24 മണിക്കൂറിൽ റഡാർ രേഖപ്പെടുത്തിയ ആകെ മഴ.",
  },
  {
    id: "vp2",
    labelEn: "Wind VP2",
    labelMl: "കാറ്റിന്റെ ഗതി",
    descEn: "Vertical wind profile — upper-air speed and shear by altitude.",
    descMl: "വിവിധ ഉയരങ്ങളിലെ കാറ്റിന്റെ വേഗതയും ദിശയും (VP2).",
  },
];

const SATELLITE_SKYCAM_FEEDS: ReadonlyArray<{
  id: SkycamFeedId;
  labelEn: string;
  labelMl: string;
  descEn: string;
  descMl: string;
  creditEn: string;
  creditMl: string;
  sourceUrl: string;
}> = [
  {
    id: "eumetsat_eview",
    labelEn: "Kerala Natural",
    labelMl: "കേരളം (EUMETSAT)",
    descEn: "Meteosat-9 Indian Ocean natural-color view cropped over Kerala & Lakshadweep Sea (15-min).",
    descMl: "കേരളവും ലക്ഷദ്വീപ് കടലും ഉൾപ്പെടുന്ന EUMETSAT ഉപഗ്രഹ ദൃശ്യം (15 മിനിറ്റ് ഇടവേള).",
    creditEn: "© EUMETSAT (Meteosat-9 IODC Open Data)",
    creditMl: "© EUMETSAT (Meteosat-9 ഉപഗ്രഹ രേഖ)",
    sourceUrl: "https://view.eumetsat.int/",
  },
  {
    id: "eumetsat_convection",
    labelEn: "Storm Towers",
    labelMl: "ഇടിമിന്നൽ മേഘം",
    descEn: "Meteosat-9 severe convection RGB — highlights deep cumulonimbus storm tops.",
    descMl: "ശക്തമായ ഇടിമിന്നൽ മേഘങ്ങളെ വേർതിരിച്ചു കാണിക്കുന്ന EUMETSAT ദൃശ്യം.",
    creditEn: "© EUMETSAT (Meteosat-9 IODC Open Data)",
    creditMl: "© EUMETSAT (Meteosat-9 ഉപഗ്രഹ രേഖ)",
    sourceUrl: "https://view.eumetsat.int/",
  },
  {
    id: "insat_ctbt",
    labelEn: "Cloud-Top Temp",
    labelMl: "മേഘ താപനില",
    descEn: "INSAT-3DR colorized brightness temperature — colder tops indicate heavier monsoon cells.",
    descMl: "IMD INSAT-3DR മേഘമുകളിലെ താപനില — കനത്ത മഴമേഘങ്ങൾ തിരിച്ചറിയാം.",
    creditEn: "Source: IMD INSAT-3DR (GODL-India)",
    creditMl: "സ്രോതസ്സ്: കേന്ദ്ര കാലാവസ്ഥാ വകുപ്പ് (IMD INSAT-3DR)",
    sourceUrl: "https://mausam.imd.gov.in/imd_latest/contents/satellite.php",
  },
  {
    id: "insat_ir1",
    labelEn: "Thermal IR",
    labelMl: "ഇൻഫ്രാറെഡ് (24h)",
    descEn: "INSAT-3DR 10.8 µm thermal infrared — tracks cloud cover day and night.",
    descMl: "രാത്രിയിലും പകലും മേഘങ്ങളുടെ സാന്നിധ്യം നിരീക്ഷിക്കുന്ന INSAT-3DR ഇൻഫ്രാറെഡ് ദൃശ്യം.",
    creditEn: "Source: IMD INSAT-3DR (GODL-India)",
    creditMl: "സ്രോതസ്സ്: കേന്ദ്ര കാലാവസ്ഥാ വകുപ്പ് (IMD INSAT-3DR)",
    sourceUrl: "https://mausam.imd.gov.in/imd_latest/contents/satellite.php",
  },
  {
    id: "insat_vis",
    labelEn: "Visible",
    labelMl: "ദൃശ്യ പ്രകാശം",
    descEn: "INSAT-3DR daytime visible albedo over South India and the Arabian Sea.",
    descMl: "പകൽ സമയത്തെ തെക്കേ ഇന്ത്യയുടെയും അറബിക്കടലിന്റെയും INSAT-3DR ഉപഗ്രഹ ചിത്രം.",
    creditEn: "Source: IMD INSAT-3DR (GODL-India)",
    creditMl: "സ്രോതസ്സ്: കേന്ദ്ര കാലാവസ്ഥാ വകുപ്പ് (IMD INSAT-3DR)",
    sourceUrl: "https://mausam.imd.gov.in/imd_latest/contents/satellite.php",
  },
];

function computeEsriAerialTileUrl(lat: number, lon: number, zoom = 17): string {
  const n = 2 ** zoom;
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const x = Math.min(n - 1, Math.max(0, Math.floor(((lon + 180) / 360) * n)));
  const y = Math.min(
    n - 1,
    Math.max(0, Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n)),
  );
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
}

interface ResolvedPoiPhoto {
  imageUrl: string;
  pageUrl: string;
  author: string;
  license: string;
  source: "wikimedia" | "panoramax" | "aerial";
}

function buildAerialFallbackPhoto(lat: number, lon: number): ResolvedPoiPhoto {
  return {
    imageUrl: computeEsriAerialTileUrl(lat, lon, 17),
    pageUrl: `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=17/${lat.toFixed(5)}/${lon.toFixed(5)}`,
    author: "Esri World Imagery",
    license: "z17 Aerial",
    source: "aerial",
  };
}

function resolveCanonicalPhotoQueryTitle(entity: SelectedEntity, fallbackTitle: string): string {
  if ("name" in entity && entity.name) return entity.name;
  if (entity.kind === "ward") return `${entity.wardName} ${entity.lsgiName}`;
  if (entity.kind === "pwd-road") return entity.roadName;
  if (entity.kind === "ai-camera" || entity.kind === "landslide") return entity.location;
  return fallbackTitle;
}

function PoiPhotoBanner({
  entity,
  title,
  isMl,
}: {
  entity: SelectedEntity;
  title: string;
  isMl: boolean;
}) {
  const [photo, setPhoto] = useState<ResolvedPoiPhoto | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const entityId = entity.kind === "pwd-road" ? entity.sectionId : entity.id;
  const qid = entity.kind === "lsgi" ? entity.wikidata : "";
  const lat = entity.lat;
  const lon = entity.lon;
  const queryTitle = resolveCanonicalPhotoQueryTitle(entity, title);

  useEffect(() => {
    const ac = new AbortController();
    setImgFailed(false);
    setPhoto(null);

    const aerialFallback = buildAerialFallbackPhoto(lat, lon);

    fetchCivicJson<Record<string, PoiPhotoSeedEntry>>("/data/poi-photos.json", {})
      .then((seedMap) => {
        if (ac.signal.aborted) return;
        const seeded = seedMap[entityId];
        if (seeded?.image_url) {
          setPhoto({
            imageUrl: seeded.image_url,
            pageUrl: seeded.page_url,
            author: seeded.author,
            license: seeded.license,
            source: seeded.source,
          });
          return;
        }
        const qs = new URLSearchParams({
          lat: lat.toFixed(4),
          lon: lon.toFixed(4),
        });
        if (qid) qs.set("qid", qid);
        if (queryTitle) qs.set("title", queryTitle.slice(0, 90));
        return fetch(`/api/poi-photo?${qs.toString()}`, { signal: ac.signal })
          .then((r): Promise<PoiPhotoApiResponse> =>
            r.ok ? (r.json() as Promise<PoiPhotoApiResponse>) : Promise.resolve({ available: false }),
          )
          .then((res) => {
            if (ac.signal.aborted) return;
            if (res.available && res.imageUrl && res.source) {
              setPhoto({
                imageUrl: res.imageUrl,
                pageUrl: res.pageUrl ?? "https://commons.wikimedia.org/",
                author: res.author ?? "Open Contributor",
                license: res.license ?? "CC BY-SA",
                source: res.source,
              });
            } else {
              setPhoto(aerialFallback);
            }
          });
      })
      .catch(() => {
        if (!ac.signal.aborted) {
          setPhoto(aerialFallback);
        }
      });

    return () => ac.abort();
  }, [entityId, qid, queryTitle, lat, lon]);

  if (!photo || imgFailed) return null;

  return (
    <section className="px-4 py-3">
      <div className="overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60">
        <div className="relative h-[148px] w-full overflow-hidden bg-[var(--bg-surface)]">
          <img
            key={photo.imageUrl}
            src={photo.imageUrl}
            alt={title}
            loading="lazy"
            onError={() => {
              if (photo.source !== "aerial") {
                setPhoto(buildAerialFallbackPhoto(lat, lon));
              } else {
                setImgFailed(true);
              }
            }}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-2.5 py-1.5 text-[11px] text-[var(--ink-muted)]">
          <span className="truncate">
            {photo.source === "aerial"
              ? isMl
                ? "ഉപഗ്രഹ ദൃശ്യം (z17) · Esri World Imagery"
                : "Overhead Satellite Context (z17) · Esri"
              : `${photo.author} · ${photo.license}`}
          </span>
          <a
            href={photo.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>
              {photo.source === "panoramax"
                ? "Panoramax"
                : photo.source === "aerial"
                  ? "OSM"
                  : "Commons"}
            </span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    </section>
  );
}

function WeatherSkycamDeck({ lat, isMl }: { lat: number; isMl: boolean }) {
  const [skycamMode, setSkycamMode] = useState<"radar" | "satellite">("radar");
  const [radarStation, setRadarStation] = useState<"tvm" | "koc">(lat <= 9.6 ? "tvm" : "koc");
  const [radarProduct, setRadarProduct] = useState<ImdRadarProduct>("sri");
  const [skycamFeed, setSkycamFeed] = useState<SkycamFeedId>("eumetsat_eview");
  const [skycamFailed, setSkycamFailed] = useState(false);
  const [skycamRetryNonce, setSkycamRetryNonce] = useState(0);

  useEffect(() => {
    setRadarStation(lat <= 9.6 ? "tvm" : "koc");
    setRadarProduct("sri");
    setSkycamFailed(false);
  }, [lat]);

  const activeRadarMeta = IMD_RADAR_PRODUCTS.find((p) => p.id === radarProduct) ?? IMD_RADAR_PRODUCTS[0]!;
  const activeSatMeta = SATELLITE_SKYCAM_FEEDS.find((f) => f.id === skycamFeed) ?? SATELLITE_SKYCAM_FEEDS[0]!;
  const imgSrc =
    skycamMode === "radar"
      ? `/api/imd-radar?station=${radarStation}&product=${radarProduct}${skycamRetryNonce ? `&r=${skycamRetryNonce}` : ""}`
      : `/api/skycam?feed=${skycamFeed}${skycamRetryNonce ? `&r=${skycamRetryNonce}` : ""}`;
  const imgAlt =
    skycamMode === "radar"
      ? `IMD Doppler Weather Radar (${radarStation.toUpperCase()} ${radarProduct.toUpperCase()})`
      : `Live Atmospheric Skycam (${activeSatMeta.labelEn})`;
  const creditText =
    skycamMode === "radar"
      ? isMl
        ? "സ്രോതസ്സ്: കേന്ദ്ര കാലാവസ്ഥാ വകുപ്പ് (IMD GODL-India · 10 മിനിറ്റ് ഇടവേള)"
        : "Source: India Meteorological Dept. (GODL-India · 10-min DWR scan)"
      : isMl
        ? activeSatMeta.creditMl
        : activeSatMeta.creditEn;
  const primarySourceUrl =
    skycamMode === "radar"
      ? "https://mausam.imd.gov.in/imd_latest/contents/index_radar.php"
      : activeSatMeta.sourceUrl;

  return (
    <div className="space-y-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-ground)]/50 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-primary)]">
          <Radar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          {isMl ? "തത്സമയ റഡാർ & ഉപഗ്രഹ ദൃശ്യം" : "Live Storm Radar & Skycam"}
        </span>
        <div
          role="group"
          aria-label={isMl ? "ദൃശ്യ രീതി തിരഞ്ഞെടുക്കുക" : "Select Skycam mode"}
          className="inline-flex rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[11px]"
        >
          <button
            type="button"
            onClick={() => {
              setSkycamMode("radar");
              setSkycamFailed(false);
            }}
            aria-pressed={skycamMode === "radar"}
            className={`rounded-[4px] px-2 py-0.5 font-semibold cursor-pointer ${
              skycamMode === "radar"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                : "bg-transparent text-[var(--ink-secondary)]"
            }`}
          >
            {isMl ? "റഡാർ (10m)" : "Doppler (10m)"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSkycamMode("satellite");
              setSkycamFailed(false);
            }}
            aria-pressed={skycamMode === "satellite"}
            className={`rounded-[4px] px-2 py-0.5 font-semibold cursor-pointer ${
              skycamMode === "satellite"
                ? "bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                : "bg-transparent text-[var(--ink-secondary)]"
            }`}
          >
            {isMl ? "ഉപഗ്രഹം (15m)" : "Satellite (15m)"}
          </button>
        </div>
      </div>

      {skycamMode === "radar" ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11.5px]">
            <span className="text-[var(--ink-muted)]">{isMl ? "റഡാർ കേന്ദ്രം:" : "DWR Station:"}</span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setRadarStation("tvm");
                  setSkycamFailed(false);
                }}
                aria-pressed={radarStation === "tvm"}
                className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                  radarStation === "tvm"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                    : "border-[var(--border-subtle)] bg-transparent text-[var(--ink-secondary)]"
                }`}
              >
                {isMl ? "തിരുവനന്തപുരം" : "TVM"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRadarStation("koc");
                  setSkycamFailed(false);
                }}
                aria-pressed={radarStation === "koc"}
                className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                  radarStation === "koc"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                    : "border-[var(--border-subtle)] bg-transparent text-[var(--ink-secondary)]"
                }`}
              >
                {isMl ? "കൊച്ചി" : "Kochi"}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {IMD_RADAR_PRODUCTS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setRadarProduct(p.id);
                  setSkycamFailed(false);
                }}
                aria-pressed={radarProduct === p.id}
                className={`rounded-[4px] border px-1.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                  radarProduct === p.id
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--accent-primary)]"
                }`}
              >
                {isMl ? p.labelMl : p.labelEn}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1">
          {SATELLITE_SKYCAM_FEEDS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setSkycamFeed(f.id);
                setSkycamFailed(false);
              }}
              aria-pressed={skycamFeed === f.id}
              className={`rounded-[4px] border px-1.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                skycamFeed === f.id
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--accent-primary)]"
              }`}
            >
              {isMl ? f.labelMl : f.labelEn}
            </button>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {skycamFailed ? (
          <div className="flex flex-col items-center justify-center gap-1.5 px-3 py-6 text-center text-[12px] text-[var(--ink-secondary)]">
            <span>
              {isMl
                ? "ഔദ്യോഗിക കാലാവസ്ഥാ സ്കാൻ ഇപ്പോൾ പുതുക്കുകയാണ്."
                : "Official atmospheric scan is updating upstream."}
            </span>
            <button
              type="button"
              onClick={() => {
                setSkycamFailed(false);
                setSkycamRetryNonce((n) => n + 1);
              }}
              className="rounded-[4px] border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--accent-primary)]"
            >
              {isMl ? "വീണ്ടും ശ്രമിക്കുക" : "Reload scan"}
            </button>
          </div>
        ) : (
          <img
            key={imgSrc}
            src={imgSrc}
            alt={imgAlt}
            loading="lazy"
            onError={() => setSkycamFailed(true)}
            className="block w-full h-auto"
          />
        )}
      </div>

      <p className="m-0 text-[12px] leading-snug text-[var(--ink-secondary)]">
        {skycamMode === "radar"
          ? isMl
            ? activeRadarMeta.descMl
            : activeRadarMeta.descEn
          : isMl
            ? activeSatMeta.descMl
            : activeSatMeta.descEn}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--ink-muted)]">
        <span>{creditText}</span>
        <a
          href={primarySourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
        >
          <span>{isMl ? "ഔദ്യോഗിക ഉറവിടം" : "Upstream source"}</span>
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}

interface CivicInspectorProps {
  entity: SelectedEntity | null;
  summary: StateSummary | null;
  lang: Language;
  issueTelemetry?: string;
  onOpenDistrictSitRep?: (district: string) => void;
  onClose: () => void;
}

export function CivicInspector({
  entity,
  summary,
  lang,
  issueTelemetry = "",
  onOpenDistrictSitRep,
  onClose,
}: CivicInspectorProps) {
  const [dlp, setDlp] = useState<PwdDlpDetails | null>(null);
  const [loadingDlp, setLoadingDlp] = useState(false);
  const [telemetry, setTelemetry] = useState<LiveTelemetry | null>(null);
  const [marine, setMarine] = useState<LiveMarineTelemetry | null>(null);
  const [flightBoard, setFlightBoard] = useState<AirportFlightBoard | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [flightRoute, setFlightRoute] = useState<FlightRouteInfo | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [showStatusHelp, setShowStatusHelp] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showRtiDraft, setShowRtiDraft] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedEntityLink, setCopiedEntityLink] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const t = COPY[lang];
  const isMl = lang === "ml";

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setShowStatusHelp(false);
    setShowAdvanced(false);
    setShowRtiDraft(false);
    setCopied(false);
    setCopiedEntityLink(false);

    if (!entity) {
      setDlp(null);
      setTelemetry(null);
      setMarine(null);
      setFlightBoard(null);
      setFlightRoute(null);
      return;
    }

    const ac = new AbortController();

    // Skip single-model ground telemetry on district consensus weather nodes & airborne ADS-B aircraft
    if (
      entity.kind === "weather" ||
      entity.kind === "aircraft" ||
      entity.kind === "satellite" ||
      entity.kind === "forest-fire" ||
      entity.kind === "train" ||
      entity.kind === "rail-station" ||
      entity.kind === "maritime-activity"
    ) {
      setTelemetry(null);
    } else {
      fetch(`/api/telemetry?lat=${entity.lat.toFixed(4)}&lon=${entity.lon.toFixed(4)}`, { signal: ac.signal })
        .then((r) => (r.ok ? (r.json() as Promise<LiveTelemetry>) : { available: false }))
        .then((tel) => {
          if (!ac.signal.aborted) setTelemetry(tel);
        })
        .catch(() => {
          if (!ac.signal.aborted) setTelemetry(null);
        });
    }

    if (entity.kind === "maritime" || entity.kind === "maritime-activity") {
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

    if (entity.kind === "aircraft" && entity.callsign) {
      setLoadingRoute(true);
      fetch(`/api/flight-route?callsign=${encodeURIComponent(entity.callsign)}`, { signal: ac.signal })
        .then((r) => (r.ok ? (r.json() as Promise<FlightRouteInfo>) : { available: false }))
        .then((rt) => {
          if (!ac.signal.aborted) {
            setFlightRoute(rt);
            setLoadingRoute(false);
          }
        })
        .catch(() => {
          if (!ac.signal.aborted) {
            setFlightRoute(null);
            setLoadingRoute(false);
          }
        });
    } else {
      setFlightRoute(null);
      setLoadingRoute(false);
    }

    if (entity.kind === "airport" && /^(VOTV|VOCI|VOCL|VOKN)$/.test(entity.icao)) {
      setLoadingBoard(true);
      fetch(`/api/airport-flights?icao=${encodeURIComponent(entity.icao)}`, { signal: ac.signal })
        .then((r) =>
          r.ok
            ? (r.json() as Promise<AirportFlightBoard>)
            : { available: false, icao: entity.icao, arrivals: [], departures: [] },
        )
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
      setLoadingDlp(false);
      return () => ac.abort();
    }

    setLoadingDlp(true);
    fetch(`/api/pwd/dlp/${encodeURIComponent(entity.sectionId)}`, { signal: ac.signal })
      .then((r) =>
        r.ok
          ? (r.json() as Promise<PwdDlpDetails>)
          : ({ available: false, sectionId: entity.sectionId, sourceUrl: "https://pwdrmms.kerala.gov.in/citizen/" } as PwdDlpDetails),
      )
      .then((data: PwdDlpDetails) => {
        if (!ac.signal.aborted) {
          setDlp(data);
          setLoadingDlp(false);
        }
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

  const showRti = isRtiApplicable(entity);
  const rti = showRti ? buildRtiRoute(entity, lang) : null;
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
  const hasValidIata = entity.kind === "airport" && Boolean(entity.iata && /^[A-Z]{3}$/.test(entity.iata));

  const copyDraft = () => {
    if (!rti || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(rti.draftText)
      .then(() => {
        setCopied(true);
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        // Ignore clipboard permission denial
      });
  };

  const entityKey =
    entity.kind === "pwd-road" ? `pwd-${entity.sectionId}` : `${entity.kind}-${entity.id}`;

  const title =
    entity.kind === "ward"
      ? isMl
        ? `വാർഡ് ${entity.wardNo}, ${normalizeMalayalamChillus(entity.wardNameMl) || entity.wardName}`
        : `Ward ${entity.wardNo}, ${entity.wardName}`
      : entity.kind === "taluk"
        ? isMl
          ? `${entity.name} താലൂക്ക്`
          : `${entity.name} Taluk`
        : entity.kind === "weather"
          ? isMl
            ? `${formatDistrictMl(entity.district)} കാലാവസ്ഥ & മഴ`
            : `${entity.district} Live Weather & Rain`
          : entity.kind === "aircraft"
          ? isMl
            ? `വിമാനം ${entity.callsign}`
            : `Flight ${entity.callsign}`
          : entity.kind === "satellite"
            ? entity.name
          : entity.kind === "forest-fire"
            ? isMl
              ? `${formatDistrictMl(entity.district)} താപ-തീ സൂചന`
              : `${entity.district} Thermal Fire Hotspot`
          : entity.kind === "train"
            ? isMl
              ? `${entity.number} ${entity.nameMl}`
              : `${entity.number} ${entity.name}`
          : entity.kind === "rail-station"
            ? isMl
              ? `${entity.nameMl} (${entity.code})`
              : `${entity.name} (${entity.code})`
          : entity.kind === "maritime-activity"
            ? entity.vesselName
          : entity.kind === "pwd-road"
            ? entity.roadName
            : entity.kind === "ai-camera" || entity.kind === "landslide"
              ? entity.location || entity.id
              : isMl &&
                  ("nameMl" in entity && entity.nameMl)
                ? normalizeMalayalamChillus(entity.nameMl)
                : entity.name;

  const secondaryTitle =
    entity.kind === "ward"
      ? isMl
        ? `Ward ${entity.wardNo}, ${entity.wardName}`
        : ""
      : "nameMl" in entity && entity.nameMl && isMl
        ? entity.name
        : "";

  const kindLabel =
    entity.kind === "ward"
      ? isMl
        ? `${formatDistrictMl(entity.lsgiName)} (${formatLsgTypeMl(entity.lsgType)})`
        : `${entity.lsgiName} (${entity.lsgType})`
      : entity.kind === "taluk"
        ? isMl
          ? `റവന്യൂ താലൂക്ക് · ${formatDistrictMl(entity.district)}`
          : `Revenue Taluk, ${entity.district}`
        : entity.kind === "weather"
          ? isMl
            ? "തത്സമയ കാലാവസ്ഥ & മഴ നിരീക്ഷണം"
            : "Live District Weather & Rain Feed"
          : entity.kind === "aircraft"
          ? isMl
            ? `തത്സമയ ADS-B വിമാനം (${entity.aircraftType || entity.source})`
            : `Live ADS-B Aircraft (${entity.aircraftType || entity.source})`
          : entity.kind === "satellite"
            ? isMl
              ? `തത്സമയ ഉപഗ്രഹം · NORAD #${entity.noradId} (${entity.orbitClass})`
              : `Live Orbital Pass · NORAD #${entity.noradId} (${entity.orbitClass})`
          : entity.kind === "forest-fire"
            ? isMl
              ? `NASA FIRMS (${entity.sensor}) · ${entity.acqDate}`
              : `NASA FIRMS (${entity.sensor}) · ${entity.acqDate}`
          : entity.kind === "train"
            ? isMl
              ? `${entity.category} · IST ടൈംടേബിൾ സ്ഥാനം`
              : `${entity.category} · Scheduled Position (IST)`
          : entity.kind === "rail-station"
            ? isMl
              ? `റെയിൽവേ സ്റ്റേഷൻ · ${entity.code}`
              : `Southern Railway Station · ${entity.code}`
          : entity.kind === "maritime-activity"
            ? isMl
              ? `കേരള EEZ കടൽ നിരീക്ഷണം (${entity.source === "gfw-sar-v3" ? "Sentinel-1 SAR" : "GFW AIS v3"})`
              : `Kerala EEZ Maritime Watch (${entity.source === "gfw-sar-v3" ? "Sentinel-1 SAR" : "GFW AIS v3"})`
          : entity.kind === "airport"
            ? isMl
              ? `${hasValidIata ? entity.iata : entity.icao || "ICAO"} · ${hasValidIata ? "വിമാനത്താവളം" : "നാവിക വ്യോമകേന്ദ്രം"}`
              : `${hasValidIata ? entity.iata : entity.icao || "ICAO"} · ${entity.category}`
            : entity.kind === "maritime"
              ? isMl
                ? `${entity.subKind === "lighthouse" ? "ലൈറ്റ്ഹൗസ് (DGLL)" : entity.subKind === "water-metro" ? "വാട്ടർ മെട്രോ" : entity.subKind === "jetty" ? "ബോട്ട് ജെട്ടി" : "തുറമുഖം"} · ${formatDistrictMl(entity.district)}`
                : `${entity.category} · ${entity.authority}`
              : entity.kind === "nhai-highway"
                ? isMl
                  ? `കേന്ദ്ര ദേശീയപാത · ${entity.routeCode}`
                  : `Central Govt ${entity.routeCode} · ${entity.authority}`
                : entity.kind === "ksrtc"
                  ? isMl
                    ? `KSRTC പൊതു ബസ് ടെർമിനൽ · ${formatDistrictMl(entity.district)}`
                    : `KSRTC Public Bus Terminal · ${entity.district}`
                  : entity.kind === "public-industry"
                    ? isMl
                      ? `പൊതുമേഖലാ സ്ഥാപനം · ${formatDistrictMl(entity.district)}`
                      : `${entity.category} · ${entity.authority}`
                    : entity.kind === "university"
                      ? isMl
                        ? `${entity.category.toLowerCase().includes("medical") ? "ഗവ. മെഡിക്കൽ കോളേജ്" : entity.category.toLowerCase().includes("engineering") ? "ഗവ. എൻജിനീയറിംഗ് കോളേജ്" : entity.category.toLowerCase().includes("national importance") ? "ദേശീയ പ്രാധാന്യമുള്ള സ്ഥാപനം" : "പൊതു സർവകലാശാല / ഗവേഷണ കേന്ദ്രം"} · ${formatDistrictMl(entity.district)}`
                        : entity.category
                      : entity.kind === "festival"
                        ? isMl
                          ? `ദേവസ്വം / സർക്കാർ സ്ഥാപനം · ${formatDistrictMl(entity.district)}`
                          : `${entity.category} · ${entity.status}`
                        : entity.kind === "ecology"
                          ? isMl
                            ? `പരിസ്ഥിതി & കൃഷി കേന്ദ്രം · ${formatDistrictMl(entity.district)}`
                            : entity.category
                          : entity.kind === "forest"
                            ? isMl
                              ? `വനഭൂമി · ഗോത്ര വനാവകാശം · വന്യജീവി · ${formatDistrictMl(entity.district)}`
                              : `${entity.category} · ${entity.district}`
                            : entity.kind === "place"
                            ? isMl
                              ? `തെരുവ് / പ്രദേശം`
                              : `Street / Locality (${entity.category})`
                            : entity.kind === "lsgi"
                              ? isMl
                                ? formatLsgTypeMl(entity.lsgType)
                                : entity.lsgType
                              : entity.kind === "pwd-road"
                                ? isMl
                                  ? "കേരള പൊതുമരാമത്ത് (PWD) റോഡ്"
                                  : "Kerala PWD Road"
                                : entity.kind === "kiifb-project"
                                  ? isMl
                                    ? `കിഫ്ബി · ${entity.department || "പൊതുപ്രവൃത്തി"}`
                                    : `KIIFB · ${entity.department || "Public Work"}`
                                  : entity.kind === "kiifb-corridor"
                                    ? isMl
                                      ? "കിഫ്ബി റോഡ് ഇടനാഴി"
                                      : "KIIFB Road Corridor"
                                    : entity.kind === "ai-camera"
                                      ? isMl
                                        ? "സേഫ് കേരള AI ട്രാഫിക് ക്യാമറ"
                                        : "Safe Kerala AI Camera"
                                      : entity.kind === "dam"
                                        ? isMl
                                          ? `കേരള അണക്കെട്ട് (${entity.source ?? "KSDMA"})`
                                          : `Kerala Reservoir (${entity.source ?? "KSDMA"})`
                                        : isMl
                                          ? "GSI ഉരുൾപൊട്ടൽ ചരിത്രരേഖ"
                                          : "GSI Landslide Record";

  const primaryUrl =
    entity.kind === "lsgi" || entity.kind === "ward"
      ? "https://plan.lsgkerala.gov.in/formulation/Public.aspx"
      : entity.kind === "taluk"
        ? "https://entebhoomi.kerala.gov.in/"
        : entity.kind === "aircraft"
          ? `https://globe.adsbexchange.com/?icao=${encodeURIComponent(entity.hex.toLowerCase())}`
          : entity.kind === "satellite"
            ? `https://www.n2yo.com/satellite/?s=${encodeURIComponent(String(entity.noradId))}`
          : entity.kind === "forest-fire"
            ? entity.sourceUrl || "https://fire.forest.kerala.gov.in/"
          : entity.kind === "train" || entity.kind === "rail-station"
            ? "https://enquiry.indianrail.gov.in/mntes/"
          : entity.kind === "maritime-activity"
            ? `https://globalfishingwatch.org/map?latitude=${entity.lat.toFixed(3)}&longitude=${entity.lon.toFixed(3)}&zoom=7`
          : entity.kind === "place"
            ? `https://www.openstreetmap.org/?mlat=${entity.lat.toFixed(5)}&mlon=${entity.lon.toFixed(5)}#map=17/${entity.lat.toFixed(5)}/${entity.lon.toFixed(5)}`
            : entity.kind === "pwd-road"
              ? "https://pwdrmms.kerala.gov.in/citizen/"
              : entity.sourceUrl;

  const telSummary = telemetry?.available ? summarizeTelemetryForCitizen(telemetry, lang) : null;
  const marineSummary = marine?.available ? summarizeMarineForCitizen(marine, lang) : null;

  return (
    <aside
      role="dialog"
      aria-label={title}
      lang={lang}
      className="atlas-sheet animate-sheet-left lg:animate-sheet-right fixed left-[64px] right-2 lg:left-auto lg:right-[82px] top-[56px] min-[900px]:top-[60px] bottom-2.5 lg:bottom-12 z-40 min-[900px]:z-30 flex lg:w-[400px] flex-col overflow-hidden rounded-[12px]"
    >
      {/* Editorial Dossier Header */}
      <div key={entityKey} className="animate-swap flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--accent-primary)]">
            {(entity.kind === "lsgi" || entity.kind === "ward" || entity.kind === "taluk") && (
              <Landmark className="h-3.5 w-3.5 shrink-0" />
            )}
            {entity.kind === "festival" &&
              (entity.category === "Government Civic Event" ? (
                <Trophy className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Landmark className="h-3.5 w-3.5 shrink-0" />
              ))}
            {entity.kind === "weather" && <CloudRain className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "aircraft" && <Radar className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "satellite" && <Radar className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "forest-fire" && <Radar className="h-3.5 w-3.5 shrink-0" />}
            {(entity.kind === "train" || entity.kind === "rail-station") && <TrainFront className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "maritime-activity" && <Radar className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "airport" && <Plane className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "maritime" &&
              (entity.subKind === "lighthouse" ? (
                <Compass className="h-3.5 w-3.5 shrink-0" />
              ) : entity.subKind === "water-metro" || entity.subKind === "jetty" ? (
                <Waves className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Anchor className="h-3.5 w-3.5 shrink-0" />
              ))}
            {entity.kind === "ksrtc" && <Bus className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "public-industry" &&
              (entity.subKind === "solar-farm" ? (
                <Sun className="h-3.5 w-3.5 shrink-0" />
              ) : entity.subKind === "waste" ? (
                <Recycle className="h-3.5 w-3.5 shrink-0" />
              ) : entity.subKind === "industrial-park" ? (
                <Cpu className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Factory className="h-3.5 w-3.5 shrink-0" />
              ))}
            {entity.kind === "university" &&
              (entity.category.toLowerCase().includes("medical") ? (
                <HeartPulse className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              ))}
            {entity.kind === "ecology" && <Leaf className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "forest" && <Trees className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "place" && <MapPin className="h-3.5 w-3.5 shrink-0" />}
            {(entity.kind === "pwd-road" || entity.kind === "nhai-highway" || entity.kind === "kiifb-corridor") && (
              <Route className="h-3.5 w-3.5 shrink-0" />
            )}
            {entity.kind === "kiifb-project" && (() => {
              const SectorIcon = KIIFB_SECTOR_ICON_MAP[entity.sector ?? "infra"];
              return <SectorIcon className="h-3.5 w-3.5 shrink-0" />;
            })()}
            {entity.kind === "ai-camera" && (
              <span className="inline-flex shrink-0 items-center gap-1">
                <Radar className="h-3.5 w-3.5 shrink-0" />
                <span className="rounded-[3px] bg-[var(--accent-primary-soft)] px-1 py-0.5 font-mono text-[11px] font-extrabold leading-none tracking-tight text-[var(--accent-primary)]">
                  AI
                </span>
              </span>
            )}
            {entity.kind === "dam" && <Droplets className="h-3.5 w-3.5 shrink-0" />}
            {entity.kind === "landslide" && <Mountain className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{kindLabel}</span>
          </div>
          <h2 className="mt-1 mb-0 text-[18px] font-bold leading-tight tracking-[-0.015em] text-[var(--ink-primary)]">
            {title}
          </h2>
          {secondaryTitle && secondaryTitle !== title && (
            <div className="mt-0.5 text-[13.5px] font-medium text-[var(--ink-secondary)]">
              {secondaryTitle}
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
                aria-expanded={showStatusHelp}
                className={`status-pill status-${statusKey} border-0 cursor-pointer`}
              >
                <span>{isMl ? statusMeta.labelMl : statusMeta.labelEn}</span>
                <HelpCircle className="h-3 w-3 opacity-75" />
              </button>
            )}
            {onOpenDistrictSitRep &&
              "district" in entity &&
              entity.district &&
              summary?.districts.some((d) => d.name.toLowerCase() === entity.district.toLowerCase()) && (
                <button
                  type="button"
                  onClick={() => onOpenDistrictSitRep(entity.district)}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <ShieldCheck className="h-3 w-3" />
                  <span>{isMl ? `${formatDistrictMl(entity.district)} സ്ഥിതിവിവരം` : `${entity.district} SitRep`}</span>
                </button>
              )}
          </div>
          <div className="disclosure-grid" data-open={Boolean(showStatusHelp && statusMeta)}>
            <div className="disclosure-inner">
              {statusMeta && (
                <p className="mt-2 mb-0 border-l-2 border-[var(--border-strong)] pl-2.5 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {isMl ? statusMeta.meaningMl : statusMeta.meaningEn}
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {"id" in entity && entity.id && (
            <button
              type="button"
              onClick={() => {
                const origin = typeof window !== "undefined" ? window.location.origin : "https://ashareeri.tinkeringdao.dev";
                const link = buildAtlasPermalink(
                  { entityKind: entity.kind, entityId: entity.id, lang },
                  origin,
                );
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  navigator.clipboard
                    .writeText(link)
                    .then(() => {
                      setCopiedEntityLink(true);
                      window.setTimeout(() => setCopiedEntityLink(false), 1800);
                    })
                    .catch(() => {});
                }
              }}
              title={isMl ? "പങ്കുവയ്ക്കാവുന്ന ലിങ്ക് പകർത്തുക" : "Copy shareable permalink"}
              aria-label={isMl ? "പങ്കുവയ്ക്കാവുന്ന ലിങ്ക് പകർത്തുക" : "Copy shareable permalink"}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--accent-primary)] cursor-pointer"
            >
              {copiedEntityLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={isMl ? "വിവരങ്ങൾ അടയ്ക്കുക" : "Close inspector"}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 1-Tap WhatsApp Share Bar — turns every ward/road/work lookup into a Residents' Association forward */}
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 px-4 py-2">
        <WhatsAppShareBar
          payload={buildEntityWhatsAppShare(entity, lang)}
          lang={lang}
          compact
          labelEn={
            entity.kind === "pwd-road"
              ? "Share this Road on WhatsApp"
              : entity.kind === "ward"
                ? "Share this Ward on WhatsApp"
                : entity.kind === "dam"
                  ? "Share Dam Status on WhatsApp"
                  : "Share on WhatsApp"
          }
          labelMl={
            entity.kind === "pwd-road"
              ? "ഈ റോഡ് വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"
              : entity.kind === "ward"
                ? "ഈ വാർഡ് വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"
                : entity.kind === "dam"
                  ? "അണക്കെട്ട് നില വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"
                  : "വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"
          }
        />
      </div>

      {/* Scrollable Editorial Body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-[var(--border-hairline)]">
        {/* 0. ZERO-STORAGE ATTRIBUTED POI PHOTO OR AERIAL CONTEXT (Wikimedia / Panoramax / z17 Satellite) */}
        {entity.kind !== "weather" &&
          entity.kind !== "aircraft" &&
          entity.kind !== "train" &&
          entity.kind !== "rail-station" &&
          entity.kind !== "maritime-activity" && (
            <PoiPhotoBanner entity={entity} title={title} isMl={isMl} />
          )}

        {entity.kind === "maritime-activity" && (
          <section className="px-4 py-3.5 space-y-3 bg-[var(--bg-elevated)]/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 text-[11px] font-bold ${
                  entity.eventType === "sar_dark" || entity.eventType === "ais_gap"
                    ? "bg-red-600/15 text-red-700 dark:text-red-400"
                    : entity.eventType === "port_visit"
                      ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                    : entity.eventType === "encounter" || entity.eventType === "loitering"
                      ? "bg-amber-600/15 text-amber-700 dark:text-amber-400"
                      : "bg-cyan-600/15 text-cyan-800 dark:text-cyan-300"
                }`}
              >
                <Radar className="h-3.5 w-3.5" />
                <span>
                  {entity.eventType === "sar_dark"
                    ? isMl ? "SAR ഡാർക്ക് കപ്പൽ (AIS ഓഫ്)" : "SAR Dark Vessel (AIS Off)"
                    : entity.eventType === "port_visit"
                      ? isMl ? "തുറമുഖ സന്ദർശനം / കപ്പൽ" : "Port Visit / Docked Vessel"
                    : entity.eventType === "ais_gap"
                      ? isMl ? "AIS സിഗ്നൽ വിച്ഛേദം" : "AIS Disabling Gap"
                      : entity.eventType === "encounter"
                        ? isMl ? "കടലിലെ കപ്പൽ സമ്പർക്കം" : "At-Sea Encounter"
                        : entity.eventType === "loitering"
                          ? isMl ? "തീരക്കടലിൽ നിലയുറപ്പിക്കൽ" : "Offshore Loitering"
                          : isMl ? "മത്സ്യബന്ധന പ്രവർത്തനം" : "Apparent Fishing"}
                </span>
              </span>
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                Global Fishing Watch v3
              </span>
            </div>

            <div className="overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 grid grid-cols-2 gap-2.5 text-[12px]">
              <div className="min-w-0">
                <div className="text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                  {isMl ? "കപ്പൽ / ലക്ഷ്യം" : "Vessel / Target"}
                </div>
                <div className="break-words font-semibold text-[var(--ink-primary)]">{entity.vesselName}</div>
              </div>
              <div className="min-w-0">
                <div className="text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                  {isMl ? "പതാക / ക്ലാസ്" : "Flag / Class"}
                </div>
                <div className="break-words font-semibold text-[var(--ink-primary)]">
                  {[entity.flag, entity.vesselType].filter(Boolean).join(" · ") || "—"}
                </div>
              </div>
              {entity.ssvid && (
                <div>
                  <div className="text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">MMSI</div>
                  <div className="font-mono font-semibold text-[var(--ink-primary)]">{entity.ssvid}</div>
                </div>
              )}
              {entity.durationHours !== null && (
                <div>
                  <div className="text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                    {isMl ? "ദൈർഘ്യം" : "Duration"}
                  </div>
                  <div className="font-semibold text-[var(--ink-primary)]">{entity.durationHours} h</div>
                </div>
              )}
              {entity.distanceFromShoreKm !== null && (
                <div>
                  <div className="text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                    {isMl ? "തീരത്തുനിന്നുള്ള ദൂരം" : "Distance from Shore"}
                  </div>
                  <div className="font-semibold text-[var(--ink-primary)]">{entity.distanceFromShoreKm} km</div>
                </div>
              )}
              {entity.detections !== null && (
                <div>
                  <div className="text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                    {isMl ? "SAR റഡാർ കണ്ടെത്തലുകൾ" : "SAR Detections"}
                  </div>
                  <div className="font-semibold text-[var(--ink-primary)]">{entity.detections}</div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href={`https://globalfishingwatch.org/map?latitude=${entity.lat.toFixed(3)}&longitude=${entity.lon.toFixed(3)}&zoom=7`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-cyan-700 px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-cyan-800"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span>{isMl ? "GFW മാപ്പിൽ തുറക്കുക" : "Inspect on Global Fishing Watch"}</span>
              </a>
              <a
                href="tel:1554"
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <span>{isMl ? "കോസ്റ്റ് ഗാർഡ് 1554" : "Coast Guard 1554"}</span>
              </a>
            </div>
          </section>
        )}

        {entity.kind === "rail-station" && (() => {
          const stationTrains = getStationScheduledTrains(entity.code);
          const sec = getKeralaRailSecurityInfo(entity.code);
          return (
            <section className="px-4 py-3.5 space-y-3 bg-[var(--bg-elevated)]/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-[5px] bg-amber-600/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-400">
                  <TrainFront className="h-3.5 w-3.5" />
                  <span>{entity.code} · {isMl ? sec.grpStationMl : sec.grpStation}</span>
                </span>
                <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                  {isMl ? formatDistrictMl(entity.district) : entity.district}
                </span>
              </div>

              <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-1.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                  {isMl
                    ? `ഈ സ്റ്റേഷനിലെ പ്രധാന ട്രെയിനുകൾ (${stationTrains.length})`
                    : `Major Scheduled Trains (${stationTrains.length})`}
                </div>
                {stationTrains.length > 0 ? (
                  <div className="max-h-[168px] overflow-y-auto divide-y divide-[var(--border-hairline)] text-[11.5px]">
                    {stationTrains.map((tr) => (
                      <div key={`${tr.number}-${tr.timeIst}`} className="flex items-center justify-between gap-2 py-1.5">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[var(--ink-primary)]">
                            {tr.number} · {isMl ? tr.nameMl : tr.name}
                          </div>
                          <div className="truncate text-[10px] text-[var(--ink-muted)]">
                            {tr.source} → {tr.destination}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[10.5px] font-bold text-[var(--accent-primary)]">
                          {tr.timeIst}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {isMl ? "തത്സമയ ട്രെയിൻ സമയത്തിനായി NTES പരിശോധിക്കുക." : "Check NTES live board below for branch/passenger schedules."}
                  </div>
                )}
              </div>

              <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-1.5 text-[11.5px]">
                <div className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                  {isMl ? "ഔദ്യോഗിക റെയിൽവേ പോലീസ് (GRP) & RPF" : "Official Railway Police (GRP) & RPF"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <a href={`tel:${sec.railMadad}`} className="inline-flex items-center gap-1 rounded-[5px] bg-[var(--accent-primary-soft)] px-2 py-1 font-semibold text-[var(--accent-primary)] no-underline">
                    RailMadad {sec.railMadad}
                  </a>
                  <a href={`tel:${sec.rpfHelpline}`} className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] px-2 py-1 font-semibold text-[var(--ink-primary)] no-underline">
                    RPF {sec.rpfHelpline}
                  </a>
                  <a href={`tel:${sec.grpLandline.replace(/[^0-9+]/g, "")}`} className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] px-2 py-1 font-semibold text-[var(--ink-primary)] no-underline">
                    GRP: {sec.grpLandline}
                  </a>
                  <a href={`tel:${sec.rpfControlLandline.replace(/[^0-9+]/g, "")}`} className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] px-2 py-1 font-semibold text-[var(--ink-primary)] no-underline">
                    RPF Ctrl: {sec.rpfControlLandline}
                  </a>
                </div>
              </div>

              <a
                href="https://enquiry.indianrail.gov.in/mntes/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--btn-primary-fg)] no-underline"
              >
                <span>{isMl ? "NTES ലൈവ് സ്റ്റേഷൻ ബോർഡ്" : "NTES Live Station Board"}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </section>
          );
        })()}

        {entity.kind === "train" && (
          <section className="px-4 py-3.5 space-y-3 bg-[var(--bg-elevated)]/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-[5px] bg-amber-600/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-400">
                <TrainFront className="h-3.5 w-3.5" />
                <span>{entity.category}</span>
              </span>
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                {isMl ? "IST ടൈംടേബിൾ · സതേൺ റെയിൽവേ" : "Scheduled (IST) · Southern Railway"}
              </span>
            </div>

            <div className="overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-2">
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                    {isMl ? "പുറപ്പെടൽ" : "Origin"}
                  </div>
                  <div className="break-words font-semibold text-[var(--ink-primary)]">{entity.source}</div>
                </div>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                    {isMl ? "ലക്ഷ്യസ്ഥാനം" : "Destination"}
                  </div>
                  <div className="break-words font-semibold text-[var(--ink-primary)]">{entity.destination}</div>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11.5px]">
                  <span className="min-w-0 break-words text-[var(--ink-secondary)]">
                    {entity.prevStationName} ({entity.prevStation}) →{" "}
                    <strong className="text-[var(--ink-primary)]">
                      {entity.nextStationName} ({entity.nextStation})
                    </strong>
                  </span>
                  <span className="shrink-0 tabular-nums font-bold text-[var(--accent-primary)]">{entity.nextEtaIst}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                  <div
                    className="h-full rounded-full bg-amber-600 transition-all"
                    style={{ width: `${Math.max(4, Math.min(100, entity.segmentPct))}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1.5">
              <div className="text-[11.5px] font-bold text-[var(--ink-primary)]">
                {isMl ? `കേരളത്തിലെ സ്റ്റോപ്പുകൾ (${entity.stops.length})` : `Kerala Corridor Stops (${entity.stops.length})`}
              </div>
              <div className="max-h-[210px] overflow-y-auto divide-y divide-[var(--border-hairline)]">
                {entity.stops.map((st) => (
                  <div
                    key={`${st.code}-${st.timeIst}`}
                    className={`flex items-center justify-between gap-2 py-1.5 text-[11.5px] ${
                      st.passed ? "opacity-55" : "font-semibold"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                          st.code === entity.nextStation
                            ? "bg-amber-600"
                            : st.passed
                              ? "bg-[var(--ink-muted)]"
                              : "bg-[var(--accent-primary)]"
                        }`}
                      />
                      <span className="truncate text-[var(--ink-primary)]">
                        {isMl ? st.nameMl : st.name}{" "}
                        <span className="font-mono text-[10.5px] text-[var(--ink-muted)]">({st.code})</span>
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0 font-mono text-[11px] text-[var(--ink-secondary)]">
                      {st.timeIst}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-2">
              {(() => {
                const sec = getKeralaRailSecurityInfo(
                  entity.segmentPct >= 50 ? entity.nextStation : entity.prevStation,
                );
                return (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-bold text-[var(--ink-primary)]">
                        {isMl ? "ട്രെയിൻ സുരക്ഷ & റെയിൽവേ പോലീസ് (GRP / RPF)" : "Train Security & Railway Police (GRP / RPF)"}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                        {isMl ? "24×7 ഔദ്യോഗികം" : "24×7 Official"}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 text-[11.5px]">
                      <div className="flex items-center justify-between gap-2 rounded-[5px] bg-[var(--bg-elevated)]/70 px-2.5 py-1.5">
                        <span className="text-[var(--ink-secondary)] truncate">
                          {isMl ? sec.grpStationMl : sec.grpStation}
                        </span>
                        <a
                          href={`tel:${sec.grpLandline.replace(/[^0-9]/g, "")}`}
                          className="shrink-0 font-mono font-bold text-[var(--accent-primary)] no-underline hover:underline"
                        >
                          {sec.grpLandline}
                        </a>
                      </div>
                      <div className="flex items-center justify-between gap-2 rounded-[5px] bg-[var(--bg-elevated)]/70 px-2.5 py-1.5">
                        <span className="text-[var(--ink-secondary)] truncate">
                          {isMl ? sec.rpfDivisionMl : sec.rpfDivision}
                        </span>
                        <a
                          href={`tel:${sec.rpfControlLandline.replace(/[^0-9]/g, "")}`}
                          className="shrink-0 font-mono font-bold text-[var(--accent-primary)] no-underline hover:underline"
                        >
                          {sec.rpfControlLandline}
                        </a>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px]">
                      <a
                        href="tel:139"
                        className="inline-flex items-center gap-1 rounded-[5px] bg-blue-600/12 px-2 py-1 font-semibold text-blue-800 dark:text-blue-300 no-underline hover:bg-blue-600/20"
                      >
                        {isMl ? "റെയിൽമദദ് / മേരി സഹേലി: 139" : "RailMadad / Meri Saheli: 139"}
                      </a>
                      <a
                        href="tel:182"
                        className="inline-flex items-center gap-1 rounded-[5px] bg-red-600/12 px-2 py-1 font-semibold text-red-800 dark:text-red-300 no-underline hover:bg-red-600/20"
                      >
                        {isMl ? "RPF സുരക്ഷ: 182" : "RPF Security: 182"}
                      </a>
                      <a
                        href={`tel:${sec.railAlertHelpline}`}
                        className="inline-flex items-center gap-1 rounded-[5px] bg-amber-600/12 px-2 py-1 font-semibold text-amber-800 dark:text-amber-300 no-underline hover:bg-amber-600/20"
                      >
                        {isMl ? `GRP റെയിൽ അലേർട്ട്: ${sec.railAlertHelpline}` : `GRP Rail Alert: ${sec.railAlertHelpline}`}
                      </a>
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href="https://enquiry.indianrail.gov.in/mntes/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-primary)] px-3 py-1.5 text-[12px] font-semibold text-[var(--btn-primary-fg)] no-underline hover:opacity-95"
              >
                <span>{isMl ? "തത്സമയ വൈകൽ പരിശോധിക്കുക (NTES)" : "Verify Live Delay on Official NTES"}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://railmadad.indianrailways.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
              >
                <span>{isMl ? "റെയിൽമദദ് 139" : "RailMadad 139"}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              </a>
            </div>
          </section>
        )}

        {/* 0c. LIVE AIRCRAFT ROUTE (ORIGIN -> DEST, AIRLINE, LIVE ETA) & TELEMETRY STRIP — Top of Sidebar */}
        {entity.kind === "aircraft" && (() => {
          const prog = flightRoute?.available
            ? estimateFlightProgress({
                originLat: flightRoute.origin?.lat ?? null,
                originLon: flightRoute.origin?.lon ?? null,
                destLat: flightRoute.destination?.lat ?? null,
                destLon: flightRoute.destination?.lon ?? null,
                currLat: entity.lat,
                currLon: entity.lon,
                speedKts: entity.speedKts,
                onGround: entity.onGround,
              })
            : null;
          return (
            <>
              <section className="px-4 py-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                    <Plane className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    {flightRoute?.airlineName
                      ? `${flightRoute.airlineName}${flightRoute.flightIata ? ` · ${flightRoute.flightIata}` : ""}`
                      : isMl
                        ? `വിമാന റൂട്ട് (${entity.callsign})`
                        : `Flight Route (${entity.callsign})`}
                  </span>
                  {entity.registration && (
                    <span className="tabular-nums text-[10.5px] font-semibold text-[var(--ink-muted)]">
                      {entity.registration}
                    </span>
                  )}
                </div>

                {loadingRoute ? (
                  <div className="text-[11.5px] text-[var(--ink-secondary)]">
                    {isMl ? "വിമാനത്തിന്റെ പുറപ്പെടൽ & ലക്ഷ്യസ്ഥാനം പരിശോധിക്കുന്നു..." : "Resolving live origin, destination & ETA..."}
                  </div>
                ) : flightRoute?.available && (flightRoute.origin || flightRoute.destination) ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-ground)]/60 px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="tabular-nums text-[16px] font-bold text-[var(--ink-primary)]">
                          {flightRoute.origin?.iata || flightRoute.origin?.icao || "—"}
                        </div>
                        <div className="truncate text-[10.5px] text-[var(--ink-secondary)]">
                          {flightRoute.origin?.city || flightRoute.origin?.name || (isMl ? "പുറപ്പെടൽ" : "Origin")}
                        </div>
                      </div>
                      <div className="flex flex-col items-center px-1 text-[var(--accent-primary)]">
                        <Plane className="h-3.5 w-3.5 rotate-90" />
                        {prog?.remainingKm !== null && prog?.remainingKm !== undefined && (
                          <span className="tabular-nums mt-0.5 text-[9.5px] font-semibold text-[var(--ink-muted)]">
                            {formatCount(prog.remainingKm)} km
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 text-right">
                        <div className="tabular-nums text-[16px] font-bold text-[var(--ink-primary)]">
                          {flightRoute.destination?.iata || flightRoute.destination?.icao || "—"}
                        </div>
                        <div className="truncate text-[10.5px] text-[var(--ink-secondary)]">
                          {flightRoute.destination?.city || flightRoute.destination?.name || (isMl ? "ലക്ഷ്യസ്ഥാനം" : "Destination")}
                        </div>
                      </div>
                    </div>

                    {prog?.progressPct !== null && prog?.progressPct !== undefined && (
                      <div className="space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent-primary)]"
                            style={{ width: `${prog.progressPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
                          <span className="tabular-nums">
                            {isMl ? `പൂർത്തിയായത്: ${prog.progressPct}%` : `En route: ${prog.progressPct}%`}
                          </span>
                          {prog.etaIst && (
                            <span className="tabular-nums font-semibold text-[var(--accent-primary)]">
                              {isMl ? `എത്താൻ സാധ്യത: ${prog.etaIst}` : `Est. Arrival: ${prog.etaIst}`}
                              {prog.etaMinutes !== null ? ` (~${prog.etaMinutes}m)` : ""}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-[11.5px] text-[var(--ink-muted)]">
                    {isMl
                      ? `${entity.callsign} റൂട്ട് ഡാറ്റ പൊതു രജിസ്റ്ററിൽ ലഭ്യമല്ല — താഴെയുള്ള ലൈവ് ഷെഡ്യൂൾ കാണുക.`
                      : `Public callsign route not published for ${entity.callsign} — check live schedule below.`}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <a
                    href={`https://www.flightaware.com/live/flight/${encodeURIComponent(entity.callsign)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[5px] bg-[var(--accent-primary-soft)] px-2 py-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                  >
                    <span>{isMl ? "ഷെഡ്യൂൾ & ഗേറ്റ് (FlightAware)" : "Scheduled Arrival / Gate (FlightAware)"}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                  <a
                    href={`https://www.flightradar24.com/${encodeURIComponent(entity.callsign)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] px-2 py-1 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                  >
                    <span>Flightradar24</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>
              </section>

              <section className="grid grid-cols-3 divide-x divide-[var(--border-hairline)]">
                <div className="min-w-0 px-2.5 sm:px-3.5 py-2.5">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "ഉയരം" : "Altitude"}</div>
                  <div className="break-words tabular-nums mt-0.5 text-[12.5px] sm:text-[14.5px] leading-tight font-bold">
                    {entity.onGround
                      ? isMl ? "നിലത്ത്" : "Ground"
                      : entity.altitudeFt !== null
                        ? `${formatCount(entity.altitudeFt)} ft`
                        : "—"}
                  </div>
                </div>
                <div className="min-w-0 px-2.5 sm:px-3.5 py-2.5">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "വേഗം" : "Ground Speed"}</div>
                  <div className="break-words tabular-nums mt-0.5 text-[12.5px] sm:text-[14.5px] leading-tight font-bold">
                    {entity.speedKts !== null ? `${entity.speedKts} kts` : "—"}
                  </div>
                </div>
                <div className="min-w-0 px-2.5 sm:px-3.5 py-2.5">
                  <div className="text-[10px] sm:text-[10.5px] text-[var(--ink-muted)]">{isMl ? "ദിശ / സ്ക്വാക്ക്" : "Heading / Squawk"}</div>
                  <div className="break-words tabular-nums mt-0.5 text-[12.5px] sm:text-[14.5px] leading-tight font-bold">
                    {entity.heading}° {entity.squawk ? `· ${entity.squawk}` : ""}
                  </div>
                </div>
              </section>
            </>
          );
        })()}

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

        {/* 1a. VISUAL WARD-TO-STATE PUBLIC-SERVANT ACCOUNTABILITY ORGANIGRAM (omitted on pure weather nodes) */}
        {entity.kind !== "weather" && <AccountabilityTree entity={entity} dlp={dlp} summary={summary} lang={lang} />}

        {/* 1a-1. 1-CLICK "CHECK THIS LAND / PLOT" REALITY CHECK (Place / Ward / LSGI) */}
        {(entity.kind === "place" || entity.kind === "ward" || entity.kind === "lsgi") && (
          <section className="px-4 py-3 space-y-2 bg-[var(--bg-ground)]/40">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[var(--ink-primary)]">
                {isMl ? "ഭൂമി വാങ്ങും / നിർമ്മിക്കും മുൻപ് പരിശോധിക്കുക" : "Before You Buy or Build — Check This Plot"}
              </span>
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">IGR · K-SMART</span>
            </div>
            <p className="m-0 text-[12px] leading-snug text-[var(--ink-secondary)]">
              {isMl
                ? "അഡ്വാൻസ് നൽകും മുൻപ് നിലം/പുരയിടം തരം, ഭൂമി ന്യായവില, റോഡ് വീതി, ഉരുൾപൊട്ടൽ/പ്രളയ സാധ്യത എന്നിവ ഔദ്യോഗിക പോർട്ടലുകളിൽ ഉറപ്പാക്കുക."
                : "Verify Nilam vs. Purayidam land class, official Fair Value, road width, and landslide/flood risk before paying an advance."}
            </p>
            <div className="grid grid-cols-1 gap-1.5 text-[11.5px] sm:grid-cols-2">
              <a
                href="https://igr.kerala.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-0 items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <span className="truncate">{isMl ? "IGR ന്യായവില" : "IGR Fair Value"}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
              </a>
              <a
                href="https://entebhoomi.kerala.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <span className="truncate">{isMl ? "എന്റെ ഭൂമി" : "Ente Bhoomi"}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
              </a>
              <a
                href="https://ksmart.lsgkerala.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <span className="truncate">{isMl ? "K-SMART പെർമിറ്റ്" : "K-SMART Permit"}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
              </a>
              <a
                href="https://sdma.kerala.gov.in/landslide-early-warning/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <span className="truncate">{isMl ? "KSDMA ഉരുൾപൊട്ടൽ" : "KSDMA Hazard"}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
              </a>
            </div>
            <div className="pt-1.5 border-t border-[var(--border-hairline)]/70">
              <div className="mb-1.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                {isMl ? "പ്രാദേശിക ഫണ്ട്, കുടിവെള്ളം & ജനപ്രതിനിധി സുതാര്യത" : "Local Fund, Tap Water & MLA/MP Transparency"}
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 text-[11px]">
                <a
                  href="https://sulekha.lsgkerala.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  <span className="truncate">{isMl ? "സുലേഖ പ്ലാൻ ഫണ്ട്" : "Sulekha Plan %"}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                </a>
                <a
                  href="https://ejalshakti.gov.in/jjmreport/JJMIndia.aspx"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  <span className="truncate">{isMl ? "JJM / KWA കുടിവെള്ളം" : "JJM Tap Water %"}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                </a>
                <a
                  href="https://mplads.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  <span className="truncate">{isMl ? "MP / MLA ഫണ്ട്" : "MPLADS e-Sakshi"}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                </a>
              </div>
            </div>
          </section>
        )}

        {/* 1a-1b. 1-TAP LIVE AIS SHIP TRAFFIC & INCOIS OCEAN ALERTS (Maritime Ports, Harbours & Lighthouses) */}
        {entity.kind === "maritime" && (
          <section className="px-4 py-2.5 bg-[var(--bg-ground)]/40">
            <div className="flex flex-wrap gap-1.5 text-[11.5px]">
              <a
                href={`https://www.vesselfinder.com/?lat=${entity.lat.toFixed(4)}&lon=${entity.lon.toFixed(4)}&zoom=11`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-[6px] bg-[var(--accent-primary)] px-2.5 py-1.5 font-semibold text-[var(--btn-primary-fg)] no-underline hover:opacity-95"
              >
                <span>{isMl ? "തത്സമയ കപ്പൽ ഗതാഗതം (AIS)" : "Live AIS Ship Traffic"}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              </a>
              <a
                href="https://incois.gov.in/portal/osf/osf.jsp"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
              >
                <span>{isMl ? "INCOIS തിരമാല മുന്നറിയിപ്പ്" : "INCOIS Wave Alerts"}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              </a>
            </div>
          </section>
        )}

        {/* 1a-2. DEDICATED LIVE WEATHER HERO CARD, AIRPORT METAR & LIVE IMD DOPPLER RADAR */}
        {entity.kind === "weather" && (() => {
          const rainToday = entity.todayRainMm ?? entity.rainMm;
          const rainProb = Math.max(entity.rainProbPct, entity.todayRainProbPct ?? 0);
          const isRainingNow = Boolean(entity.isRaining && entity.rainMm >= 0.5);
          const skyLabelEn = isRainingNow
            ? `Active Rain · ${entity.rainMm.toFixed(1)} mm/h`
            : entity.cloudPct === null
              ? "Live Forecast"
              : entity.cloudPct <= 25
                ? "Clear Sky"
                : entity.cloudPct <= 65
                  ? "Partly Cloudy"
                  : "Overcast Cloud Cover";
          const skyLabelMl = isRainingNow
            ? `തത്സമയ മഴ · ${entity.rainMm.toFixed(1)} mm/h`
            : entity.cloudPct === null
              ? "തത്സമയ കാലാവസ്ഥ"
              : entity.cloudPct <= 25
                ? "തെളിഞ്ഞ ആകാശം"
                : entity.cloudPct <= 65
                  ? "ഭാഗിക മേഘാവൃതം"
                  : "മേഘാവൃതം";

          return (
            <section className="px-4 py-3.5 space-y-3">
              {/* Hero Sky Banner */}
              <div
                className={`rounded-[10px] border p-3.5 ${
                  isRainingNow
                    ? "border-sky-500/40 bg-gradient-to-br from-sky-600/15 to-cyan-500/10"
                    : "border-amber-500/30 bg-gradient-to-br from-amber-500/12 to-sky-500/8"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface)]/90 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] border border-[var(--border-hairline)]">
                      {isRainingNow ? (
                        <CloudRain className="h-3.5 w-3.5 text-sky-600" />
                      ) : (
                        <Sun className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      <span>{isMl ? skyLabelMl : skyLabelEn}</span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="tabular-nums text-[34px] font-extrabold leading-none tracking-tight text-[var(--ink-primary)]">
                        {entity.tempC !== null ? `${entity.tempC}°C` : "—"}
                      </span>
                      {entity.cloudPct !== null && (
                        <span className="tabular-nums text-[12px] font-medium text-[var(--ink-secondary)]">
                          {isMl ? `${entity.cloudPct}% മേഘം` : `${entity.cloudPct}% cloud`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10.5px] font-medium text-[var(--ink-muted)]">
                      {isMl ? "മഴ സാധ്യത" : "Rain Chance"}
                    </div>
                    <div className="tabular-nums text-[22px] font-bold leading-tight text-[var(--accent-primary)]">
                      {rainProb}%
                    </div>
                    <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-[var(--border-hairline)]">
                      <div
                        className="h-full rounded-full bg-sky-500 transition-all"
                        style={{ width: `${Math.min(100, Math.max(4, rainProb))}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 Scannable Metric Tiles */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
                <div className="min-w-0 overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 sm:px-2 py-2">
                  <div className="text-[10px] sm:text-[10.5px] font-medium text-[var(--ink-muted)]">
                    {isMl ? "ഇന്ന് ആകെ മഴ" : "Today Rain"}
                  </div>
                  <div className="mt-0.5 break-words tabular-nums text-[13px] sm:text-[15px] leading-tight font-bold text-[var(--accent-primary)]">
                    {rainToday.toFixed(1)} mm
                  </div>
                </div>
                <div className="min-w-0 overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 sm:px-2 py-2">
                  <div className="text-[10px] sm:text-[10.5px] font-medium text-[var(--ink-muted)]">
                    {isMl ? "അടുത്ത 6 മണിക്കൂർ" : "Next 6h Rain"}
                  </div>
                  <div className="mt-0.5 break-words tabular-nums text-[13px] sm:text-[15px] leading-tight font-bold text-[var(--ink-primary)]">
                    {(entity.next6hRainMm ?? 0).toFixed(1)} mm
                  </div>
                </div>
                <div className="min-w-0 overflow-hidden rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 sm:px-2 py-2">
                  <div className="text-[10px] sm:text-[10.5px] font-medium text-[var(--ink-muted)]">
                    {isMl ? "കാറ്റിന്റെ വേഗത" : "Wind Speed"}
                  </div>
                  <div className="mt-0.5 break-words tabular-nums text-[13px] sm:text-[15px] leading-tight font-bold text-[var(--ink-primary)]">
                    {entity.windKmh !== null ? `${entity.windKmh} km/h` : "—"}
                  </div>
                </div>
              </div>

              {entity.peakRainHourIst && (
                <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[7px] border border-sky-500/25 bg-[var(--accent-primary-soft)] px-3 py-2 text-[12px] text-[var(--ink-primary)]">
                  <span className="min-w-0 font-semibold">
                    {isMl ? "ഇന്ന് കൂടുതൽ മഴയ്ക്ക് സാധ്യത:" : "Peak rainfall window today:"}
                  </span>
                  <span className="shrink-0 tabular-nums font-bold text-[var(--accent-primary)]">{entity.peakRainHourIst}</span>
                </div>
              )}

              {entity.metarRaw && (
                <div className="rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-3 py-2 text-[11px]">
                  <div className="font-semibold text-[var(--ink-primary)]">
                    {isMl
                      ? `വിമാനത്താവള തത്സമയ നിരീക്ഷണം (${entity.metarStation ?? "METAR"})`
                      : `Live Airport Ground METAR (${entity.metarStation ?? "METAR"})`}
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-secondary)] break-all">
                    {entity.metarRaw}
                  </div>
                </div>
              )}

              {/* Live Atmospheric & Storm Skycam Deck (IMD 5-Product Doppler Radar + EUMETSAT/INSAT-3DR Satellite) */}
              <WeatherSkycamDeck lat={entity.lat} isMl={isMl} />

              <div className="flex flex-wrap gap-2 text-[11.5px]">
                <a
                  href="https://mausam.imd.gov.in/thiruvananthapuram/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary)] px-2.5 py-1.5 font-semibold text-[var(--btn-primary-fg)] no-underline"
                >
                  <span>{isMl ? "IMD കേരള മുന്നറിയിപ്പ്" : "IMD Kerala Bulletins"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://sdma.kerala.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1.5 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
                >
                  <span>{isMl ? "KSDMA മഴ അലേർട്ട്" : "KSDMA Rain Alerts"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </section>
          );
        })()}

        {/* 1b-2. LIVE AIRPORT INBOUND ARRIVALS & OUTBOUND DEPARTURES BOARD */}
        {entity.kind === "airport" && hasValidIata && (
          <section className="px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                <Plane className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {isMl
                  ? `ഇൻബൗണ്ട് & ഔട്ട്ബൗണ്ട് വിമാനങ്ങൾ (${entity.iata})`
                  : `Live Inbound & Outbound Flights (${entity.iata} / ${entity.icao})`}
              </span>
              <span className="tabular-nums text-[10.5px] text-[var(--ink-muted)]">24h ADS-B</span>
            </div>

            {loadingBoard ? (
              <div className="text-[11.5px] text-[var(--ink-secondary)]">
                {isMl ? "തത്സമയ വിമാന പട്ടിക ശേഖരിക്കുന്നു..." : "Fetching live inbound/outbound flight board..."}
              </div>
            ) : flightBoard?.available ? (
              <div className="grid grid-cols-2 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2 text-[11px]">
                <div className="pr-2 space-y-1">
                  <div className="font-bold text-[var(--accent-primary)]">
                    {isMl ? `വരവുകൾ (${flightBoard.arrivals.length})` : `Inbound Arrivals (${flightBoard.arrivals.length})`}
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
                    {isMl ? `പുറപ്പെടലുകൾ (${flightBoard.departures.length})` : `Outbound Departures (${flightBoard.departures.length})`}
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
                {isMl
                  ? `${entity.icao} തത്സമയ റഡാർ സിഗ്നലുകൾ കുറവാണ് — താഴെയുള്ള പൂർണ ഷെഡ്യൂൾ പരിശോധിക്കുക.`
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
                <span>{isMl ? "തത്സമയ വരവ് പട്ടിക" : "Live Arrivals Schedule"}</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <a
                href={`https://www.flightradar24.com/data/airports/${entity.iata.toLowerCase()}/departures`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
              >
                <span>{isMl ? "തത്സമയ പുറപ്പെടൽ" : "Live Departures"}</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </section>
        )}

        {/* 1c. LIVE ARABIAN SEA STATE & VESSEL AIS RADAR LINKS */}
        {entity.kind === "maritime" && (
          <section className="px-4 py-3 space-y-2">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                <Waves className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {isMl ? "തത്സമയ കടൽ & കപ്പൽ നിരീക്ഷണം" : "Live Arabian Sea State & Vessel AIS Radar"}
              </span>
              {marine?.seaSurfaceTempC !== null && marine?.seaSurfaceTempC !== undefined && (
                <span className="tabular-nums font-bold text-[var(--accent-primary)]">
                  {marine.seaSurfaceTempC.toFixed(1)}°C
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
                {isMl
                  ? "കായൽ / ഉൾനാടൻ ജലപാത — തത്സമയ കപ്പൽ ഗതാഗതവും INCOIS മുന്നറിയിപ്പുകളും താഴെ കാണുക."
                  : "Backwater / inland waterway node — verify INCOIS coastal alerts & live port AIS traffic below."}
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-1 text-[11.5px]">
              <a
                href={`https://www.vesselfinder.com/?lat=${entity.lat.toFixed(4)}&lon=${entity.lon.toFixed(4)}&zoom=13`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-primary-soft)] px-2.5 py-1 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
              >
                <span>{isMl ? "തത്സമയ AIS കപ്പലുകൾ" : "Live AIS Ships & Arrivals"}</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <a
                href={`https://www.marinetraffic.com/en/ais/home/centerx:${entity.lon.toFixed(3)}/centery:${entity.lat.toFixed(3)}/zoom:13`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
              >
                <span>{isMl ? "തുറമുഖ ഷെഡ്യൂൾ" : "Port Calls (MarineTraffic)"}</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <a
                href="https://incois.gov.in/portal/osf/osf.jsp"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1 font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
              >
                <span>{isMl ? "INCOIS കടൽ മുന്നറിയിപ്പ്" : "INCOIS Sea Alerts"}</span>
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
                {isMl ? "തത്സമയ കാലാവസ്ഥ, വായു & മണ്ണ്" : "Live Weather, Air & Soil Conditions"}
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
                {isMl ? "അനുവദിച്ച ബജറ്റ്" : "Approved budget"}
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
                {isMl ? "ഇതുവരെ ചെലവഴിച്ചത്" : "Spent so far"}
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
          <section className="divide-y divide-[var(--border-hairline)]">
            <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)]">
              <div className="min-w-0 px-2.5 sm:px-3.5 py-3">
                <div className="text-[10.5px] sm:text-[11px] text-[var(--ink-muted)]">
                  {entity.pkgCr ? (isMl ? "പാക്കേജ് തുക" : "Reach Pkg") : isMl ? "ഭരണാനുമതി" : "Budget (AS)"}
                </div>
                <div className="break-words tabular-nums mt-0.5 text-[12.5px] sm:text-[14.5px] leading-tight font-bold">
                  {formatInrFromCrores(entity.pkgCr ?? entity.contrCr ?? entity.asCr).compact}
                </div>
              </div>
              <div className="min-w-0 px-2.5 sm:px-3.5 py-3">
                <div className="text-[10.5px] sm:text-[11px] text-[var(--ink-muted)]">{isMl ? "നൽകിയ തുക" : "Paid"}</div>
                <div className="break-words tabular-nums mt-0.5 text-[12.5px] sm:text-[14.5px] leading-tight font-bold">
                  {formatInrFromCrores(entity.paidCr).compact}
                </div>
              </div>
              <div className="min-w-0 px-2.5 sm:px-3.5 py-3">
                <div className="text-[10.5px] sm:text-[11px] text-[var(--ink-muted)]">{isMl ? "പുരോഗതി" : "Progress"}</div>
                <div className="break-words tabular-nums mt-0.5 text-[12.5px] sm:text-[14.5px] leading-tight font-bold">
                  {entity.achievedPct !== null ? `${entity.achievedPct}%` : "—"}
                </div>
              </div>
            </div>
            {(entity.finishDt || entity.progressNote) && (
              <div className="space-y-1 bg-[var(--bg-ground)]/40 px-4 py-2.5 text-[12px]">
                {entity.finishDt && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[var(--ink-muted)]">{isMl ? "കരാർ കാലാവധി:" : "Contract Finish:"}</span>
                    <span className={`tabular-nums font-semibold ${entity.isOverdue ? "text-amber-700 dark:text-amber-400" : "text-[var(--ink-primary)]"}`}>
                      {entity.finishDt} {entity.isOverdue ? (isMl ? "(കാലാവധി കഴിഞ്ഞു)" : "(Past Finish Date)") : ""}
                    </span>
                  </div>
                )}
                {entity.progressNote && (
                  <p className="m-0 text-[12px] leading-snug text-[var(--ink-secondary)]">
                    {entity.progressNote}
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {entity.kind === "dam" && (
          <section className="grid grid-cols-2 divide-x divide-[var(--border-hairline)]">
            {entity.isMullaperiyar ? (
              <>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {isMl ? "സുപ്രീം കോടതി പരിധി / FRL" : "SC Permissible Cap / FRL"}
                  </div>
                  <div className="tabular-nums mt-0.5 text-[17px] font-bold text-[var(--ink-primary)]">
                    142 ft <span className="text-[12px] font-medium text-[var(--ink-muted)]">/ 152 ft</span>
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {isMl ? "നിർമാണ വർഷം" : "Commissioned"}
                  </div>
                  <div className="tabular-nums mt-0.5 text-[15px] font-bold text-[var(--ink-primary)]">
                    1895 <span className="text-[12px] font-medium text-[var(--ink-muted)]">({isMl ? "131 വർഷം" : "131 yrs"})</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {isMl ? "ജലസംഭരണം" : "Reservoir full"}
                  </div>
                  <div className="tabular-nums mt-0.5 text-[18px] font-bold text-[var(--ink-primary)]">
                    {entity.storagePct !== null ? `${entity.storagePct}%` : "—"}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {isMl ? "ജാഗ്രത നില" : "Alert stage"}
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
              {isMl
                ? "മുല്ലപ്പെരിയാർ — ഔദ്യോഗിക സർക്കാർ രേഖകളും കോടതി വിധികളും"
                : "Official Government Documents, Statutes & Judgments"}
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              {[
                {
                  title: isMl ? "KSDMA തത്സമയ അണക്കെട്ട് ജലനിരപ്പ് ബുള്ളറ്റിൻ" : "KSDMA Official Dam Water-Level Bulletins",
                  sub: isMl ? "കേരള ദുരന്തനിവാരണ അതോറിറ്റിയുടെ ഔദ്യോഗിക ജലനിരപ്പും മുന്നറിയിപ്പുകളും" : "Live Kerala State Disaster Management Authority levels & shutter alerts",
                  url: "https://sdma.kerala.gov.in/dam-water-level/",
                },
                {
                  title: isMl ? "ഡാം സുരക്ഷാ നിയമം, 2021 (India Code)" : "Dam Safety Act, 2021 (Act No. 41 of 2021 — India Code)",
                  sub: isMl ? "NDSA രൂപീകരണവും അന്തർസംസ്ഥാന അണക്കെട്ട് സുരക്ഷാ ചട്ടങ്ങളും" : "Statutory law establishing NDSA, interstate dam safety oversight & rule curves (Secs. 8–9)",
                  url: "https://www.indiacode.nic.in/handle/123456789/17238",
                },
                {
                  title: isMl ? "സുപ്രീം കോടതി ഭരണഘടനാ ബെഞ്ച് വിധി (2014)" : "Supreme Court Constitution Bench (2014) — (2014) 12 SCC 696",
                  sub: isMl ? "142 അടി ജലനിരപ്പ് പരിധിയും മേൽനോട്ട സമിതിയും നിശ്ചയിച്ച വിധി" : "State of Tamil Nadu v. State of Kerala: fixed 142 ft permissible level & Supervisory Committee",
                  url: "https://indiankanoon.org/doc/147228546/",
                },
                {
                  title: isMl ? "സുപ്രീം കോടതി NDSA ഉത്തരവ് (2022)" : "Supreme Court Orders (2022) — Dr. Joe Joseph v. State of TN",
                  sub: isMl ? "മേൽനോട്ട സമിതി ശക്തിപ്പെടുത്തലും NDSA ചുമതലകളും" : "Directed NDSA statutory takeover & technical strengthening of the Supervisory Committee",
                  url: "https://www.sci.gov.in/",
                },
                {
                  title: isMl ? "കേന്ദ്ര ജലശക്തി മന്ത്രാലയം — CWC / NDSA" : "Ministry of Jal Shakti (DoWR, RD & GR) — CWC / NDSA",
                  sub: isMl ? "കേന്ദ്ര ജല കമ്മീഷൻ റൂൾ കർവ് & സുരക്ഷാ പരിശോധനകൾ" : "Union Ministry overseeing Central Water Commission rule curves & dam safety reviews",
                  url: "https://jalshakti-dowr.gov.in/",
                },
                {
                  title: isMl ? "കേരള ഇറിഗേഷൻ ഡിസൈൻ & റിസർച്ച് ബോർഡ് (IDRB)" : "Kerala Irrigation Design & Research Board (IDRB)",
                  sub: isMl ? "കേരള ജലവിഭവ വകുപ്പിന്റെ സാങ്കേതിക സുരക്ഷാ വിഭാഗം" : "Kerala Water Resources Dept. technical wing for hydrology & dam safety assessments",
                  url: "https://idrb.kerala.gov.in/",
                },
                {
                  title: isMl ? "ഇടുക്കി ജില്ലാ ഭരണകൂടം & ദുരന്ത കൺട്രോൾ (1077)" : "Idukki District Administration & Disaster Control (1077)",
                  sub: isMl ? "പെരിയാർ താഴ്‌വരയിലെ അടിയന്തര ജാഗ്രതാ നിർദേശങ്ങൾ" : "Downstream Periyar emergency advisories (Vallakkadavu → Vandiperiyar → Idukki → Aluva)",
                  url: "https://idukki.nic.in/",
                },
              ].map((doc) => (
                <a
                  key={doc.url + doc.title}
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
              <strong className="text-[var(--ink-secondary)]">{isMl ? "നിയമപരമായ നാൾവഴി:" : "Statutory timeline:"}</strong>{" "}
              {isMl
                ? "1886 പാട്ടക്കരാർ → 1895 നിർമാണം → 1970 അനുബന്ധ കരാർ → 2006 & 2014 സുപ്രീം കോടതി വിധികൾ (142 അടി) → 2021 ഡാം സുരക്ഷാ നിയമം → 2022 NDSA ഉത്തരവ്."
                : "1886 Periyar Lake 999-yr Lease → 1895 Masonry Dam Commissioned → 1970 Supplemental Agreements → 2006 SC Judgment (3 SCC 643) → 2014 Constitution Bench (12 SCC 696, 142 ft) → 2021 Dam Safety Act & CWC Rule Curve → 2022 SC NDSA Order."}
            </div>
          </section>
        )}

        {(entity.kind === "lsgi" || entity.kind === "ward") && distMeta && (
          <section className="px-4 py-3">
            <div className="flex items-baseline justify-between text-[12px]">
              <span className="font-medium text-[var(--ink-secondary)]">
                {isMl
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
              {isMl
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
                {isMl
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
                {isMl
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
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "വാർഡ് നമ്പർ" : "Ward number"}</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.wardNo}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "SEC കോഡ്" : "SEC local body code"}</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.lbCode || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "തദ്ദേശ സ്ഥാപനം" : "Local body"}</dt>
                      <dd className="m-0">{isMl ? formatDistrictMl(entity.lsgiName) : entity.lsgiName}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ജില്ല" : "District"}</dt>
                      <dd className="m-0">{isMl ? formatDistrictMl(entity.district) : entity.district}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "taluk" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "താലൂക്ക് ഐ.ഡി" : "Taluk ID"}</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.id}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ജില്ല" : "District"}</dt>
                      <dd className="m-0 font-semibold">{isMl ? formatDistrictMl(entity.district) : entity.district}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "place" && (
                  <dl className="m-0 space-y-2">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "പൂർണ വിലാസം (OSM)" : "Full OpenStreetMap address"}</dt>
                      <dd className="m-0 font-medium">{entity.displayName}</dd>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "തെരുവ്" : "Street"}</dt>
                        <dd className="m-0">{entity.street || "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "പിൻ കോഡ്" : "PIN code"}</dt>
                        <dd className="tabular-nums m-0">{entity.postcode || "—"}</dd>
                      </div>
                    </div>
                  </dl>
                )}

                {entity.kind === "lsgi" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ജില്ല" : "District"}</dt>
                      <dd className="m-0 font-semibold">
                        {entity.district ? (isMl ? formatDistrictMl(entity.district) : entity.district) : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "SEC കോഡ്" : "SEC code"}</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.id || "—"}</dd>
                    </div>
                  </dl>
                )}

                {(entity.kind === "university" ||
                  entity.kind === "ecology" ||
                  entity.kind === "festival" ||
                  entity.kind === "public-industry" ||
                  entity.kind === "maritime" ||
                  entity.kind === "forest") && (
                  <dl className="m-0 space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "വിഭാഗം" : "Category"}</dt>
                        <dd className="m-0 font-medium">{entity.category || "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ജില്ല" : "District"}</dt>
                        <dd className="m-0 font-medium">
                          {entity.district ? (isMl ? formatDistrictMl(entity.district) : entity.district) : "—"}
                        </dd>
                      </div>
                    </div>
                    {"authority" in entity && entity.authority && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ചുമതലയുള്ള അതോറിറ്റി" : "Governing authority"}</dt>
                        <dd className="m-0">{entity.authority}</dd>
                      </div>
                    )}
                    {entity.notes && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ഔദ്യോഗിക കുറിപ്പ്" : "Record notes"}</dt>
                        <dd className="m-0 text-[var(--ink-secondary)]">{entity.notes}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {entity.kind === "airport" && (
                  <dl className="m-0 space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">IATA / ICAO</dt>
                        <dd className="tabular-nums m-0 font-semibold">
                          {hasValidIata ? entity.iata : "—"} / {entity.icao || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ജില്ല" : "District"}</dt>
                        <dd className="m-0 font-medium">{isMl ? formatDistrictMl(entity.district) : entity.district}</dd>
                      </div>
                    </div>
                    {entity.notes && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "വിവരണം" : "Facility notes"}</dt>
                        <dd className="m-0 text-[var(--ink-secondary)]">{entity.notes}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {entity.kind === "forest-fire" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ഉപഗ്രഹ സെൻസർ" : "Satellite Sensor"}</dt>
                      <dd className="m-0 font-semibold">{entity.sensor}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "താപശക്തി (FRP)" : "Fire Radiative Power"}</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold text-amber-500">{entity.frpMw.toFixed(2)} MW</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "തീയതി & സമയം" : "Detected (UTC)"}</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold">{entity.acqDate} · {entity.acqTimeUtc}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "വിശ്വാസ്യത" : "Confidence / Pass"}</dt>
                      <dd className="m-0 font-mono font-semibold uppercase">{entity.confidence} · {entity.daynight}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "താപനില (Bright)" : "Brightness Temp"}</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold">{entity.brightnessK.toFixed(1)} K</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "വനം ഹെൽപ്പ്‌ലൈൻ" : "24×7 KFD Helpline"}</dt>
                      <dd className="m-0 font-mono font-semibold">
                        <a href="tel:18004254733" className="text-[var(--accent-primary)] underline">1800-425-4733</a>
                      </dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "satellite" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">NORAD Catalog ID</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold">#{entity.noradId}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ഭ്രമണപഥം" : "Orbit Class"}</dt>
                      <dd className="m-0 font-mono font-semibold">{entity.orbitClass} · {entity.inclinationDeg.toFixed(1)}°</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ഉയരം" : "Altitude"}</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold">{entity.altitudeKm.toLocaleString("en-IN")} km</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "വേഗത" : "Orbital Velocity"}</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold">
                        {entity.speedKmS.toFixed(2)} km/s ({Math.round(entity.speedKmS * 3600).toLocaleString("en-IN")} km/h)
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "കേരളത്തിൽ നിന്നുള്ള ഉയരക്കോൺ" : "Elevation from Kerala"}</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold">{entity.elevationDeg}°</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ദൃശ്യപരിധി" : "Horizon Footprint"}</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold">~{entity.footprintRadiusKm.toLocaleString("en-IN")} km</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ഭ്രമണപഥ ഡാറ്റ ഉറവിടം" : "Orbital Ephemeris Source"}</dt>
                      <dd className="m-0 text-[11.5px] text-[var(--ink-secondary)]">
                        CelesTrak NORAD OMM (SGP4){entity.epochFetchedAt ? ` · ${entity.epochFetchedAt}` : ""}
                      </dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "aircraft" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">ICAO24 Hex</dt>
                      <dd className="tabular-nums m-0 font-mono font-semibold">{entity.hex}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "സ്രോതസ്സ്" : "ADS-B source"}</dt>
                      <dd className="m-0 font-medium">{entity.source}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "nhai-highway" && (
                  <dl className="m-0 space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "പാത കോഡ്" : "Route code"}</dt>
                        <dd className="tabular-nums m-0 font-semibold">{entity.routeCode}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "മേഖല" : "Corridor"}</dt>
                        <dd className="m-0">{isMl ? formatDistrictMl(entity.district) : entity.district}</dd>
                      </div>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "അതോറിറ്റി" : "Authority"}</dt>
                      <dd className="m-0">{entity.authority}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "ksrtc" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "തത്സമയ സ്റ്റോപ്പുകൾ" : "Live Swift stops"}</dt>
                      <dd className="tabular-nums m-0 font-semibold">{formatCount(entity.stopsTotal)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "OD റൂട്ടുകൾ" : "OD routes"}</dt>
                      <dd className="tabular-nums m-0 font-semibold">{formatCount(entity.routesTotal)}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "pwd-road" && (
                  <div className="space-y-2.5">
                    <dl className="m-0 grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "PWD സെക്ഷൻ കോഡ്" : "PWD section code"}</dt>
                        <dd className="tabular-nums m-0 font-semibold break-all">{entity.sectionLabel}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "റോഡ് ദൂരം" : "Measured length"}</dt>
                        <dd className="tabular-nums m-0 font-semibold">
                          {entity.measuredLengthKm !== null ? `${entity.measuredLengthKm.toFixed(2)} km` : "—"}
                        </dd>
                      </div>
                    </dl>
                    <div className="border-t border-[var(--border-hairline)] pt-2 space-y-1.5">
                      <div className="text-[11.5px] font-semibold text-[var(--ink-primary)]">
                        {isMl ? "തത്സമയ PWD DLP രജിസ്റ്റർ" : "Live PWD DLP Register"}
                      </div>
                      {loadingDlp ? (
                        <div className="text-[var(--ink-secondary)]">
                          {isMl ? "PWD രേഖകൾ പരിശോധിക്കുന്നു..." : "Querying apipwdrmms.kerala.gov.in..."}
                        </div>
                      ) : dlp?.available ? (
                        <dl className="m-0 space-y-1.5">
                          <div>
                            <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "കരാറുകാരൻ" : "Contractor"}</dt>
                            <dd className="m-0 font-medium">{dlp.contractor ?? "—"}</dd>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "DLP ആരംഭം" : "DLP start"}</dt>
                              <dd className="tabular-nums m-0">{dlp.dlpStartDate ?? "—"}</dd>
                            </div>
                            <div>
                              <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "DLP കാലാവധി" : "DLP expiry"}</dt>
                              <dd className="tabular-nums m-0">{dlp.dlpEndDate ?? "—"}</dd>
                            </div>
                          </div>
                          <div>
                            <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "മേൽനോട്ട PWD ഓഫീസ്" : "Supervising PWD office"}</dt>
                            <dd className="m-0">
                              {[dlp.sectionOffice, dlp.subDivision, dlp.division].filter(Boolean).join(" / ") || "—"}
                            </dd>
                          </div>
                          {dlp.workDescription && (
                            <div>
                              <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "പ്രവൃത്തി വിവരണം" : "Scope"}</dt>
                              <dd className="m-0 text-[var(--ink-secondary)]">{dlp.workDescription}</dd>
                            </div>
                          )}
                        </dl>
                      ) : (
                        <div className="text-[var(--ink-secondary)]">
                          {isMl
                            ? `സെക്ഷൻ #${entity.sectionId} -ൽ സജീവ DLP കരാർ രേഖകളില്ല.`
                            : `No active DLP contract returned for section #${entity.sectionId}.`}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {entity.kind === "kiifb-project" && (
                  <dl className="m-0 space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "പ്രോജക്ട് കോഡ്" : "Project code"}</dt>
                        <dd className="tabular-nums m-0 font-semibold">{entity.id}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "നിയോജകമണ്ഡലം" : "Assembly (LAC)"}</dt>
                        <dd className="m-0 font-medium">{entity.lac || "—"}</dd>
                      </div>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ഔദ്യോഗിക അവസ്ഥ" : "Upstream status"}</dt>
                      <dd className="m-0 font-medium">{entity.statusRaw}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "നിർവഹണ ഏജൻസി / SPV" : "Executing agency / SPV"}</dt>
                      <dd className="m-0">{[entity.department, entity.spv].filter(Boolean).join(", ") || "—"}</dd>
                    </div>
                    {formatInrFromCrores(entity.amountCr).exact && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "അനുവദിച്ച കൃത്യതുക" : "Exact sanctioned rupees"}</dt>
                        <dd className="tabular-nums m-0">{formatInrFromCrores(entity.amountCr).exact}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {entity.kind === "kiifb-corridor" && (
                  <dl className="m-0 space-y-2">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ഇടനാഴി കോഡ്" : "Corridor code"}</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.id}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "കരാറുകാരൻ" : "Contractor"}</dt>
                      <dd className="m-0">{entity.contractor || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "അവസ്ഥ / ജില്ല" : "Status / District"}</dt>
                      <dd className="m-0">
                        {entity.statusRaw} ({entity.district ? (isMl ? formatDistrictMl(entity.district) : entity.district) : "—"})
                      </dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "ai-camera" && (
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ക്യാമറ ഐ.ഡി" : "KELTRON / MVD ID"}</dt>
                      <dd className="tabular-nums m-0 font-semibold">{entity.id}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ക്യാമറ വിഭാഗം" : "Camera type"}</dt>
                      <dd className="m-0 font-medium">{entity.camType}</dd>
                    </div>
                  </dl>
                )}

                {entity.kind === "dam" && (
                  <dl className="m-0 space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ജലനിരപ്പ് / FRL" : "Level / FRL"}</dt>
                        <dd className="tabular-nums m-0 font-medium">
                          {entity.waterLevel ?? "—"} m / {entity.frl ?? "—"} m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "തീയതി" : "Bulletin date"}</dt>
                        <dd className="tabular-nums m-0">{entity.date || "—"}</dd>
                      </div>
                    </div>
                    {entity.remarks && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ഔദ്യോഗിക കുറിപ്പ്" : "Official remarks"}</dt>
                        <dd className="m-0 text-[var(--ink-secondary)]">{entity.remarks}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {entity.kind === "landslide" && (
                  <dl className="m-0 space-y-2">
                    <div>
                      <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "ജില്ല / റഫറൻസ്" : "District / Reference"}</dt>
                      <dd className="m-0 font-medium">
                        {entity.district ? (isMl ? formatDistrictMl(entity.district) : entity.district) : "—"}{" "}
                        {entity.year ? `(${entity.year})` : ""}
                      </dd>
                    </div>
                    {entity.material && (
                      <div>
                        <dt className="text-[11px] text-[var(--ink-muted)]">{isMl ? "വിവരണം" : "Movement / Material"}</dt>
                        <dd className="m-0">{entity.material}</dd>
                      </div>
                    )}
                  </dl>
                )}

                {telemetry?.available && (
                  <dl className="m-0 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-2">
                    <div className="min-w-0">
                      <dt className="text-[10.5px] text-[var(--ink-muted)]">PM2.5 / PM10</dt>
                      <dd className="break-words tabular-nums m-0 font-medium">
                        {telemetry.airQuality?.pm25 ?? "—"} / {telemetry.airQuality?.pm10 ?? "—"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[10.5px] text-[var(--ink-muted)]">{isMl ? "മണ്ണിന്റെ ചൂട്" : "Soil Temp"}</dt>
                      <dd className="break-words tabular-nums m-0 font-medium">
                        {telemetry.soil?.tempC !== null && telemetry.soil?.tempC !== undefined
                          ? `${telemetry.soil.tempC.toFixed(1)}°C`
                          : "—"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[10.5px] text-[var(--ink-muted)]">{isMl ? "UV / കാറ്റ്" : "UV / Wind"}</dt>
                      <dd className="break-words tabular-nums m-0 font-medium">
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

        {/* 4. FILL, PRINT & FILE KERALA RTI SEC. 6(1) KIT — STRICTLY ON ACCOUNTABLE PUBLIC ENTITIES ONLY */}
        {showRti && rti && (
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
                    {isMl ? "ബന്ധപ്പെട്ട പോർട്ടൽ: " : "Routed authority: "}
                    <strong className="text-[var(--ink-primary)]">{rti.portalName}</strong>
                  </div>
                  <pre className="m-0 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-[11px] leading-relaxed text-[var(--ink-primary)] font-mono">
                    {rti.draftText}
                  </pre>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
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
                      onClick={() => {
                        diagnostics.captureRtiPrinted(isMl ? "ml" : "en");
                        openPrintableRtiForm(rti);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--accent-primary)]"
                    >
                      <Printer className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      <span>{isMl ? "A4 പ്രിന്റ് (₹10)" : "Print A4 (₹10)"}</span>
                    </button>
                  </div>

                  {/* Transparent Filing Costs & Local Akshaya e-Centre Helper */}
                  <div className="border-t border-[var(--border-hairline)] pt-2 text-[11px] leading-relaxed text-[var(--ink-secondary)] space-y-1">
                    <div>
                      <strong className="text-[var(--ink-primary)]">{isMl ? "അപേക്ഷാ ഫീസ്:" : "Filing cost:"}</strong>{" "}
                      {rti.tier === "central"
                        ? isMl
                          ? "₹10 കേന്ദ്ര RTI ഫീസ് — rtionline.gov.in (UPI/കാർഡ്) അല്ലെങ്കിൽ ₹10 പോസ്റ്റൽ ഓർഡർ (BPL കാർഡ് ഉടമകൾക്ക് സൗജന്യം)."
                          : "₹10 Central RTI fee via rtionline.gov.in (UPI/NetBanking) or ₹10 Indian Postal Order (₹0 FREE for BPL cardholders)."
                        : isMl
                          ? `₹${akshaya?.statutory_fee_inr ?? 10} സർക്കാർ ഫീസ് (BPL കാർഡ് ഉടമകൾക്ക് സൗജന്യം · പകർപ്പിന് ₹${akshaya?.copy_fee_per_page_inr ?? 3}/പേജ്).`
                          : `₹${akshaya?.statutory_fee_inr ?? 10} statutory fee (₹0 FREE for BPL ration cardholders · ₹${akshaya?.copy_fee_per_page_inr ?? 3}/page copy under S.R.O. 790/2021).`}
                    </div>
                    <div>
                      <strong className="text-[var(--ink-primary)]">{isMl ? "സഹായത്തിന്:" : "Need help filing?"}</strong>{" "}
                      {isMl ? "ഈ പ്രിന്റ് അടുത്തുള്ള " : "Take this printed draft to any local "}
                      <a
                        href={akshaya?.akshaya_locator_url ?? "https://akshaya.kerala.gov.in/"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                      >
                        {isMl ? "അക്ഷയ കേന്ദ്രത്തിൽ ↗" : "Akshaya e-Centre ↗"}
                      </a>{" "}
                      {isMl
                        ? `സമർപ്പിക്കാം (~₹${akshaya?.akshaya_base_service_fee_inr ?? 25} സേവന ഫീസ് + ₹${akshaya?.akshaya_print_scan_per_page_inr ?? 3}/പേജ് · ഹെൽപ്‌ലൈൻ ${akshaya?.akshaya_helpline ?? "0471-2525444"}).`
                        : `(~₹${akshaya?.akshaya_base_service_fee_inr ?? 25} regulated service fee + ₹${akshaya?.akshaya_print_scan_per_page_inr ?? 3}/page · Helpline ${akshaya?.akshaya_helpline ?? "0471-2525444"}).`}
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
                        <span>{isMl ? "അടുത്തുള്ള അക്ഷയ കണ്ടെത്തുക" : "Find Nearest Akshaya"}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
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
            {isMl ? "തെറ്റ് രേഖപ്പെടുത്തുക" : "Fix info"}
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={`https://github.com/TinkeringDao/Ashareeri/issues/new?template=bug-report.yml&location_context=${encodeURIComponent(title)}&diagnostics=${encodeURIComponent(issueTelemetry)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--ink-secondary)] no-underline hover:text-[var(--ink-primary)] hover:underline"
          >
            {isMl ? "പിഴവ് രേഖപ്പെടുത്തുക" : "Report bug"}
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
