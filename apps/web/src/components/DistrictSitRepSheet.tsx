import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Check,
  CloudRain,
  Droplets,
  FileText,
  Link2,
  Printer,
  Radar,
  Route,
  Scale,
  Shield,
  ShieldCheck,
  X,
} from "lucide-react";
import { fetchCivicJson } from "../lib/civicCache";
import { buildDrawerWhatsAppShare } from "../lib/whatsappShare";
import { CivicSlabTabPanel } from "./CivicSlabsDrawer";
import { WhatsAppShareBar } from "./WhatsAppShareBar";
import {
  buildAtlasPermalink,
  formatCount,
  formatDistrictMl,
  formatInrFromCrores,
  KERALA_DISTRICTS,
  normalizeProjectStatus,
  openPrintableSitRep,
} from "../lib/formatters";
import type {
  CivicSlabsPayload,
  KiifbBlockerKey,
  KiifbCorridorIndexRow,
  KiifbSector,
  Language,
  LiveWeatherSnapshot,
  LsgiIndexItem,
  SearchHit,
  StateSummary,
  TalukIndexItem,
} from "../lib/types";

export type GovOpsTabId = "district" | "orders" | "police" | "vigilance";

interface PointGeoJson {
  features: Array<{
    properties: Record<string, unknown>;
    geometry: { type?: string; coordinates: [number, number] };
  }>;
}

interface DistrictSitRepSheetProps {
  open: boolean;
  district: string;
  lang: Language;
  summary: StateSummary | null;
  civicSlabs?: CivicSlabsPayload | null;
  initialTab?: GovOpsTabId;
  weatherSnapshots: LiveWeatherSnapshot[];
  onChangeDistrict: (district: string) => void;
  onJumpTo: (hit: SearchHit) => void;
  onClose: () => void;
}

const BLOCKER_LABELS: Record<Exclude<KiifbBlockerKey, "none">, { en: string; ml: string; color: string }> = {
  la: {
    en: "Land Acquisition (LARR 11/19)",
    ml: "ഭൂമി ഏറ്റെടുക്കൽ (LARR 11/19)",
    color: "#b45309",
  },
  utility_shift: {
    en: "Utility Shifting (KWA / KSEB)",
    ml: "പൈപ്പ് / വൈദ്യുതി മാറ്റിസ്ഥാപിക്കൽ",
    color: "#0e7490",
  },
  clearance: {
    en: "Forest / Railway / CRZ Clearance",
    ml: "വനം / റെയിൽവേ അനുമതികൾ",
    color: "#15803d",
  },
  retender: {
    en: "Retender / Terminated Package",
    ml: "റീ-ടെൻഡർ / റദ്ദാക്കിയ പാക്കേജ്",
    color: "#b91c1c",
  },
  court_stay: {
    en: "High Court / Judicial Stay",
    ml: "കോടതി സ്റ്റേ / നിയമനടപടി",
    color: "#6d28d9",
  },
};

const BLOCKER_ORDER: Array<Exclude<KiifbBlockerKey, "none">> = [
  "la",
  "utility_shift",
  "clearance",
  "retender",
  "court_stay",
];

function matchesDistrict(raw: unknown, targetKey: string): boolean {
  const s = normDist(raw);
  if (!s) return false;
  if (s === targetKey) return true;
  if (s.includes(",")) {
    return s.split(",").some((part) => part.trim() === targetKey);
  }
  return false;
}

const COLLECTORATE_EMAILS: Record<string, string> = {
  thiruvananthapuram: "dctvm.ker@nic.in",
  kollam: "dcklm.ker@nic.in",
  pathanamthitta: "dcpta.ker@nic.in",
  alappuzha: "dcalp.ker@nic.in",
  kottayam: "dcktm.ker@nic.in",
  idukki: "dcidk.ker@nic.in",
  ernakulam: "dcekm.ker@nic.in",
  thrissur: "dctsr.ker@nic.in",
  palakkad: "dcpkd.ker@nic.in",
  malappuram: "dcmpm.ker@nic.in",
  kozhikode: "dckzd.ker@nic.in",
  wayanad: "dcwyd.ker@nic.in",
  kannur: "dcknr.ker@nic.in",
  kasaragod: "dcksd.ker@nic.in",
};

function normDist(raw: unknown): string {
  return String(raw ?? "").trim().toLowerCase();
}

const SPV_SHORT_NAMES: Array<[RegExp, string]> = [
  [/kerala infrastructure and technology for education/i, "KITE"],
  [/kerala institute of local administration/i, "KILA"],
  [/kerala state construction corporation/i, "KSCC"],
  [/kerala water authority/i, "KWA"],
  [/kerala road fund board/i, "KRFB"],
  [/hll infra tech services/i, "HITES / HLL"],
  [/kitco/i, "KITCO"],
  [/kerala state electricity board/i, "KSEB"],
  [/kerala police housing/i, "KPHCC"],
  [/kerala state transport project/i, "KSTP"],
  [/kerala state housing board/i, "KSHB"],
  [/coastal area development corporation/i, "KSCADC"],
  [/kerala state it infrastructure/i, "KSITIL"],
  [/roads and bridges development corporation/i, "RBDCK"],
  [/public works department/i, "PWD"],
  [/inkel/i, "INKEL"],
  [/wapcos/i, "WAPCOS"],
];

function formatSpvShort(raw: string): string {
  for (const [pattern, shortName] of SPV_SHORT_NAMES) {
    if (pattern.test(raw)) return shortName;
  }
  return raw;
}

export function DistrictSitRepSheet({
  open,
  district,
  lang,
  summary,
  civicSlabs = null,
  initialTab = "district",
  weatherSnapshots,
  onChangeDistrict,
  onJumpTo,
  onClose,
}: DistrictSitRepSheetProps) {
  const isMl = lang === "ml";
  const [govTab, setGovTab] = useState<GovOpsTabId>(initialTab);
  const [projectsFc, setProjectsFc] = useState<PointGeoJson | null>(null);
  const [corridors, setCorridors] = useState<KiifbCorridorIndexRow[]>([]);

  useEffect(() => {
    if (open && initialTab) {
      setGovTab(initialTab);
    }
  }, [open, initialTab]);
  const [damsFc, setDamsFc] = useState<PointGeoJson | null>(null);
  const [landslidesFc, setLandslidesFc] = useState<PointGeoJson | null>(null);
  const [camerasFc, setCamerasFc] = useState<PointGeoJson | null>(null);
  const [taluks, setTaluks] = useState<TalukIndexItem[]>([]);
  const [lsgis, setLsgis] = useState<LsgiIndexItem[]>([]);
  const [selectedSpv, setSelectedSpv] = useState<string>("all");
  const [selectedLac, setSelectedLac] = useState<string>("all");
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    Promise.all([
      fetchCivicJson<PointGeoJson>("/data/kiifb-projects.geojson", { features: [] }),
      fetchCivicJson<KiifbCorridorIndexRow[]>("/data/kiifb-corridors-index.json", []),
      fetchCivicJson<PointGeoJson>("/data/dams.geojson", { features: [] }),
      fetchCivicJson<PointGeoJson>("/data/landslides.geojson", { features: [] }),
      fetchCivicJson<PointGeoJson>("/data/ai-cameras.geojson", { features: [] }),
      fetchCivicJson<TalukIndexItem[]>("/data/taluks-index.json", []),
      fetchCivicJson<LsgiIndexItem[]>("/data/lsgi-index.json", []),
    ]).then(([proj, corr, dams, ls, cams, tks, lgs]) => {
      if (!alive) return;
      setProjectsFc(proj);
      setCorridors(Array.isArray(corr) ? corr : []);
      setDamsFc(dams);
      setLandslidesFc(ls);
      setCamerasFc(cams);
      setTaluks(Array.isArray(tks) ? tks : []);
      setLsgis(Array.isArray(lgs) ? lgs : []);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  useEffect(() => {
    setSelectedSpv("all");
    setSelectedLac("all");
  }, [district]);

  const distKey = normDist(district);
  const distMeta = useMemo(
    () => summary?.districts.find((d) => normDist(d.name) === distKey) ?? null,
    [summary, distKey],
  );
  const collectorRow = useMemo(
    () =>
      summary?.civic_indicators?.public_servants?.district_collectors?.find(
        (c) => normDist(c.district) === distKey,
      ) ?? null,
    [summary, distKey],
  );
  const weather = useMemo(
    () => weatherSnapshots.find((w) => normDist(w.district) === distKey) ?? null,
    [weatherSnapshots, distKey],
  );

  const distProjects = useMemo(
    () => (projectsFc?.features ?? []).filter((f) => normDist(f.properties.district) === distKey),
    [projectsFc, distKey],
  );
  const distCorridors = useMemo(
    () => corridors.filter((c) => matchesDistrict(c.district, distKey)),
    [corridors, distKey],
  );
  const distDams = useMemo(
    () => (damsFc?.features ?? []).filter((f) => normDist(f.properties.district) === distKey),
    [damsFc, distKey],
  );
  const distLandslides = useMemo(
    () => (landslidesFc?.features ?? []).filter((f) => normDist(f.properties.district) === distKey),
    [landslidesFc, distKey],
  );
  const distCameras = useMemo(
    () => (camerasFc?.features ?? []).filter((f) => normDist(f.properties.district) === distKey),
    [camerasFc, distKey],
  );
  const distTaluks = useMemo(
    () => taluks.filter((t) => normDist(t.district) === distKey),
    [taluks, distKey],
  );
  const distLsgis = useMemo(
    () => lsgis.filter((l) => normDist(l.district) === distKey),
    [lsgis, distKey],
  );

  const spvOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of distProjects) {
      const spv = String(f.properties.spv ?? "").trim();
      if (spv) counts.set(spv, (counts.get(spv) ?? 0) + 1);
    }
    for (const c of distCorridors) {
      const spv = String(c.spv ?? "").trim();
      if (spv) counts.set(spv, (counts.get(spv) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [distProjects, distCorridors]);

  const lacOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of distProjects) {
      const lac = String(f.properties.lac ?? "").trim();
      if (lac) counts.set(lac, (counts.get(lac) ?? 0) + 1);
    }
    for (const c of distCorridors) {
      const lac = String(c.lac ?? "").trim();
      if (lac) counts.set(lac, (counts.get(lac) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [distProjects, distCorridors]);

  const filteredProjects = useMemo(
    () =>
      distProjects.filter((f) => {
        if (selectedSpv !== "all" && String(f.properties.spv ?? "").trim() !== selectedSpv) return false;
        if (selectedLac !== "all" && String(f.properties.lac ?? "").trim() !== selectedLac) return false;
        return true;
      }),
    [distProjects, selectedSpv, selectedLac],
  );

  const filteredCorridors = useMemo(
    () =>
      distCorridors.filter((c) => {
        if (selectedSpv !== "all" && String(c.spv ?? "").trim() !== selectedSpv) return false;
        if (selectedLac !== "all" && String(c.lac ?? "").trim() !== selectedLac) return false;
        return true;
      }),
    [distCorridors, selectedSpv, selectedLac],
  );

  const metrics = useMemo(() => {
    const returnedToSpv = filteredProjects.filter((f) =>
      String(f.properties.status_raw ?? "").toLowerCase().includes("return"),
    );
    const corridorsOverdue = filteredCorridors.filter((c) => Boolean(c.is_overdue));
    const corridorReachCr = filteredCorridors.reduce((acc, c) => {
      const reach =
        typeof c.pkg_cr === "number" && c.pkg_cr > 0
          ? c.pkg_cr
          : typeof c.contr_cr === "number" && c.contr_cr > 0
            ? c.contr_cr
            : 0;
      return acc + reach;
    }, 0);
    const blockers = { la: 0, utility_shift: 0, clearance: 0, retender: 0, court_stay: 0 };
    for (const c of filteredCorridors) {
      const b = c.blocker ?? "none";
      if (b !== "none" && b in blockers) {
        blockers[b as Exclude<KiifbBlockerKey, "none">] += 1;
      }
    }
    const maxBlocker = Math.max(1, ...Object.values(blockers));
    const alertDams = distDams.filter((d) => {
      const al = String(d.properties.alert ?? "").toLowerCase();
      return Boolean(d.properties.is_mullaperiyar) || al.includes("red") || al.includes("orange") || al.includes("blue");
    });

    type PriorityWork = {
      id: string;
      name: string;
      spv: string;
      status: string;
      note: string;
      badge: string;
      hit: SearchHit;
    };
    const priorityWorks: PriorityWork[] = [];

    for (const c of filteredCorridors) {
      const b = c.blocker ?? "none";
      const hasKnownBlocker = b !== "none" && b in BLOCKER_LABELS;
      if (c.is_overdue || hasKnownBlocker) {
        const statusRaw = c.status_raw || "Approved";
        priorityWorks.push({
          id: c.id,
          name: c.name,
          spv: c.spv || "KRFB / PWD",
          status: statusRaw,
          note: c.progress_note || (c.finish_dt ? `Target finish: ${c.finish_dt}` : ""),
          badge: hasKnownBlocker
            ? isMl
              ? BLOCKER_LABELS[b as Exclude<KiifbBlockerKey, "none">].ml
              : BLOCKER_LABELS[b as Exclude<KiifbBlockerKey, "none">].en
            : isMl
              ? "കാലാവധി കഴിഞ്ഞത്"
              : "Past Finish Date",
          hit: {
            id: `kcorr-${c.id}`,
            title: c.name,
            subtitle: `${c.district} · KIIFB Corridor`,
            kind: "kiifb-corridor",
            lon: c.lon,
            lat: c.lat,
            zoom: 13.2,
            payload: {
              kind: "kiifb-corridor",
              id: c.id,
              name: c.name,
              district: c.district,
              lac: c.lac ?? "",
              spv: c.spv ?? "",
              contractor: c.contractor ?? "",
              asCr: c.as_cr ?? null,
              pkgCr: c.pkg_cr ?? null,
              contrCr: c.contr_cr ?? null,
              paidCr: c.paid_cr ?? null,
              achievedPct: c.achieved_pct ?? null,
              finishDt: c.finish_dt ?? "",
              isOverdue: Boolean(c.is_overdue),
              blocker: c.blocker ?? "none",
              progressNote: c.progress_note ?? "",
              statusRaw,
              statusKey: normalizeProjectStatus(statusRaw),
              sourceUrl: c.source_url || "https://gis.kiifb.org/",
              lon: c.lon,
              lat: c.lat,
            },
          },
        });
      }
    }

    for (const f of returnedToSpv) {
      const p = f.properties;
      const [lon, lat] = f.geometry.coordinates;
      const pid = String(p.id ?? "");
      const pname = String(p.name ?? "KIIFB Work");
      const statusRaw = String(p.status_raw ?? "Return to SPV");
      priorityWorks.push({
        id: pid,
        name: pname,
        spv: String(p.spv ?? ""),
        status: statusRaw,
        note: String(p.lac ?? ""),
        badge: isMl ? "നിർവഹണ ഏജൻസിക്ക് മടക്കി" : "Returned to SPV",
        hit: {
          id: pid,
          title: pname,
          subtitle: `${district} · KIIFB`,
          kind: "kiifb-project",
          lon,
          lat,
          zoom: 13.8,
          payload: {
            kind: "kiifb-project",
            id: pid,
            name: pname,
            department: String(p.department ?? ""),
            sector: (p.sector as KiifbSector) ?? "infra",
            district: String(p.district ?? district),
            lac: String(p.lac ?? ""),
            spv: String(p.spv ?? ""),
            amountCr: p.amount_cr !== undefined && p.amount_cr !== null ? Number(p.amount_cr) : null,
            expenditureCr: p.expenditure_cr !== undefined && p.expenditure_cr !== null ? Number(p.expenditure_cr) : null,
            statusRaw,
            statusKey: normalizeProjectStatus(statusRaw),
            sourceUrl: String(p.source_url ?? "https://gis.kiifb.org/"),
            lon,
            lat,
          },
        },
      });
    }

    return {
      returnedToSpvCount: returnedToSpv.length,
      corridorsOverdueCount: corridorsOverdue.length,
      corridorReachCr,
      blockers,
      maxBlocker,
      alertDams,
      priorityWorks: priorityWorks.slice(0, 18),
    };
  }, [filteredProjects, filteredCorridors, distDams, district, isMl]);

  if (!open) return null;

  const districtMl = distMeta?.name_ml ?? formatDistrictMl(district);
  const collectorEmail = COLLECTORATE_EMAILS[distKey] ?? "collectorate@kerala.gov.in";
  const permalinkUrl =
    typeof window !== "undefined"
      ? buildAtlasPermalink({ district, view: "sitrep", lang }, window.location.origin)
      : buildAtlasPermalink({ district, view: "sitrep", lang }, "https://ashareeri.tinkeringdao.dev");

  const handleCopyPermalink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard
        .writeText(permalinkUrl)
        .then(() => {
          setCopiedLink(true);
          window.setTimeout(() => setCopiedLink(false), 1800);
        })
        .catch(() => {});
    }
  };

  const handlePrintSitRep = () => {
    openPrintableSitRep({
      district,
      districtMl,
      asOfDate: summary?.as_of_date ?? new Date().toISOString().slice(0, 10),
      lang,
      collectorEmail,
      collectorPortal: collectorRow?.portal ?? "https://kerala.gov.in/",
      permalinkUrl,
      kpis: {
        kiifbProjects: filteredProjects.length,
        returnedToSpv: metrics.returnedToSpvCount,
        corridors: filteredCorridors.length,
        corridorsOverdue: metrics.corridorsOverdueCount,
        corridorReachCr: metrics.corridorReachCr,
        dams: distDams.length,
        damAlerts: metrics.alertDams.length,
        landslides: distLandslides.length,
        aiCameras: distCameras.length,
        nilaavuPct: distMeta?.nilaavu_pct ?? null,
        taluks: distTaluks.length,
        lsgis: distLsgis.length,
      },
      blockers: metrics.blockers,
      priorityWorks: metrics.priorityWorks.map((w) => ({
        id: w.id,
        name: w.name,
        spv: w.spv,
        status: w.status,
        note: w.note,
      })),
    });
  };

  const govTabs: Array<{ id: GovOpsTabId; labelEn: string; labelMl: string; icon: typeof ShieldCheck }> = [
    { id: "district", labelEn: "SitRep", labelMl: "സിറ്റ്‌റെപ്", icon: ShieldCheck },
    { id: "police", labelEn: "Police", labelMl: "പോലീസ്", icon: Shield },
    { id: "vigilance", labelEn: "Vigilance", labelMl: "വിജിലൻസ്", icon: Scale },
    { id: "orders", labelEn: "Orders", labelMl: "ഉത്തരവ്", icon: FileText },
  ];

  return (
    <aside
      aria-label={isMl ? `ഭരണകൂടം & ജില്ലാ അവലോകനം — ${districtMl}` : `District & GovOps Brief — ${district}`}
      lang={lang}
      className="atlas-float animate-sheet-left lg:animate-sheet-right fixed bottom-2.5 lg:bottom-12 left-[64px] right-2 lg:left-auto lg:right-[82px] top-[56px] min-[900px]:top-[60px] z-40 min-[900px]:z-30 flex lg:w-[430px] flex-col overflow-hidden rounded-[12px]"
    >
      {/* Fixed-Height Header (Zero vertical layout shift across SitRep, Police, Vigilance, Orders) */}
      <header className="shrink-0 flex flex-col gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--accent-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)]">
                <ShieldCheck className="h-3 w-3" />
                <span>{isMl ? "ഭരണം & ജില്ലാ അവലോകനം" : "District & GovOps"}</span>
              </span>
              <span className="truncate text-[11px] font-medium text-[var(--ink-muted)]">
                {isMl ? "സിറ്റ്‌റെപ് · പോലീസ് · വിജിലൻസ് · ഉത്തരവ്" : "SitRep · Police · Vigilance · Orders"}
              </span>
            </div>
            <h2 className="mt-1 mb-0 truncate text-[16.5px] font-semibold tracking-tight text-[var(--ink-primary)]">
              {govTab === "district"
                ? isMl
                  ? districtMl
                  : `${district} · ${districtMl}`
                : govTab === "orders"
                  ? isMl
                    ? "സർക്കാർ ഉത്തരവുകൾ & നിയമസഭാ ബില്ലുകൾ"
                    : "Government Orders & Passed Bills"
                  : govTab === "police"
                    ? isMl
                      ? "കേരള പോലീസ് (SCRB) സ്ഥിതിവിവരം"
                      : "Kerala Police (SCRB) Safety"
                    : isMl
                      ? "വിജിലൻസ് (VACB) & സിറ്റിസൺ ഓഡിറ്റ്"
                      : "Vigilance (VACB) & Citizen Audit"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isMl ? "അടയ്ക്കുക" : "Close District & GovOps"}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <WhatsAppShareBar
          payload={buildDrawerWhatsAppShare("sitrep", lang, {
            district,
            kiifbCount: distProjects.length,
            damCount: distDams.length,
          })}
          lang={lang}
          compact
          labelEn={govTab === "district" ? `Share ${district} Brief on WhatsApp` : "Share Official Kerala Disclosures"}
          labelMl={govTab === "district" ? `${districtMl} റിപ്പോർട്ട് വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ` : "ഔദ്യോഗിക രേഖകൾ വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ"}
        />
      </header>

      <div
        role="tablist"
        aria-label={isMl ? "ഭരണകൂട വിഭാഗങ്ങൾ" : "District & GovOps sections"}
        className="shrink-0 grid grid-cols-4 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/60"
      >
        {govTabs.map(({ id, labelEn, labelMl, icon: Icon }) => {
          const active = govTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setGovTab(id)}
              className={`flex min-w-0 flex-col items-center gap-0.5 border-0 border-b-2 px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)]"
                  : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-full truncate">{isMl ? labelMl : labelEn}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 divide-y divide-[var(--border-hairline)] overflow-y-auto overscroll-contain">
        {govTab === "orders" && (
          <div className="p-4">
            <CivicSlabTabPanel data={civicSlabs} lang={lang} tab="policies" />
          </div>
        )}
        {govTab === "police" && (
          <div className="p-4">
            <CivicSlabTabPanel data={civicSlabs} lang={lang} tab="police" />
          </div>
        )}
        {govTab === "vigilance" && (
          <div className="p-4">
            <CivicSlabTabPanel data={civicSlabs} lang={lang} tab="vigilance" />
          </div>
        )}
        {govTab === "district" && (
        <>
        {/* District Selector + Permalink + A4 SitRep Print (inside SitRep body so top tab bar never shifts) */}
        <section className="flex flex-wrap items-center gap-1.5 bg-[var(--bg-elevated)]/50 px-4 py-2.5">
          <select
            aria-label={isMl ? "ജില്ല തിരഞ്ഞെടുക്കുക" : "Select Kerala district"}
            value={district}
            onChange={(e) => onChangeDistrict(e.target.value)}
            className="h-[30px] flex-1 min-w-[130px] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[12px] font-semibold text-[var(--ink-primary)] outline-none focus:border-[var(--accent-primary)]"
          >
            {KERALA_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {isMl ? `${formatDistrictMl(d)} (${d})` : d}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCopyPermalink}
            className="inline-flex h-[30px] items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
            <span>{copiedLink ? (isMl ? "പകർത്തി" : "Copied") : isMl ? "ലിങ്ക്" : "Copy Link"}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintSitRep}
            className="inline-flex h-[30px] items-center gap-1 rounded-[6px] border-0 bg-[var(--accent-primary)] px-2.5 text-[11px] font-semibold text-[var(--btn-primary-fg)] hover:opacity-95 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{isMl ? "A4 പ്രിന്റ്" : "A4 SitRep"}</span>
          </button>
        </section>

        {/* 1. Operational KPI Strip */}
        <section className="grid grid-cols-2 gap-2 px-4 py-3">
          <div className="min-w-0 overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span className="truncate">{isMl ? "കിഫ്ബി പദ്ധതികൾ" : "KIIFB Works"}</span>
            </div>
            <div className="mt-1 break-words tabular-nums text-[15px] sm:text-[16px] font-bold text-[var(--ink-primary)]">
              {formatCount(filteredProjects.length)}
            </div>
            <div className="break-words text-[11px] text-[var(--ink-secondary)]">
              {metrics.returnedToSpvCount > 0 ? (
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {metrics.returnedToSpvCount} {isMl ? "ഏജൻസിക്ക് മടക്കി" : "Returned to SPV"}
                </span>
              ) : (
                <span>{isMl ? "മടക്കിയ പ്രവൃത്തികൾ ഇല്ല" : "0 Returned to SPV"}</span>
              )}
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
              <Route className="h-3.5 w-3.5 shrink-0 text-[#b84a27]" />
              <span className="truncate">{isMl ? "റോഡ് ഇടനാഴികൾ" : "Road Corridors"}</span>
            </div>
            <div className="mt-1 break-words tabular-nums text-[15px] sm:text-[16px] font-bold text-[var(--ink-primary)]">
              {formatCount(filteredCorridors.length)}
            </div>
            <div className="break-words text-[11px] text-[var(--ink-secondary)]">
              <span className="tabular-nums font-semibold text-[#b84a27]">
                {metrics.corridorsOverdueCount} {isMl ? "കാലാവധി കഴിഞ്ഞു" : "past date"}
              </span>
              {metrics.corridorReachCr > 0 && ` · ${formatInrFromCrores(metrics.corridorReachCr).compact}`}
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
              <Droplets className="h-3.5 w-3.5 shrink-0 text-[#5b2c7a]" />
              <span className="truncate">{isMl ? "ദുരന്ത നിരീക്ഷണം (DDMA)" : "DDMA Hazard Watch"}</span>
            </div>
            <div className="mt-1 break-words tabular-nums text-[13px] sm:text-[14px] font-bold text-[var(--ink-primary)]">
              {formatCount(distDams.length)} {isMl ? "അണക്കെട്ട്" : "Dams"} · {formatCount(distLandslides.length)}{" "}
              {isMl ? "ഉരുൾപൊട്ടൽ" : "Slides"}
            </div>
            <div className="break-words text-[11px] text-[var(--ink-secondary)]">
              {weather ? (
                <span className="inline-flex items-center gap-1">
                  <CloudRain className="h-3 w-3 shrink-0 text-[#0e7490]" />
                  {weather.tempC !== null ? `${Math.round(weather.tempC)}°C` : "—"} ·{" "}
                  {weather.rainMm > 0 ? `${weather.rainMm.toFixed(1)} mm` : isMl ? "മഴയില്ല" : "Dry"}
                </span>
              ) : (
                <span>DEOC 1077 · SEOC 1070</span>
              )}
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/50 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
              <Radar className="h-3.5 w-3.5 shrink-0 text-[#0b5d63]" />
              <span className="truncate">{isMl ? "ഭരണകൂടം & റോഡ് സുരക്ഷ" : "Civic & Road Safety"}</span>
            </div>
            <div className="mt-1 break-words tabular-nums text-[13px] sm:text-[14px] font-bold text-[var(--ink-primary)]">
              {formatCount(distTaluks.length)} {isMl ? "താലൂക്ക്" : "Taluks"} · {formatCount(distLsgis.length)}{" "}
              {isMl ? "തദ്ദേശ സ്ഥാപനം" : "LSGIs"}
            </div>
            <div className="break-words text-[11px] text-[var(--ink-secondary)]">
              {formatCount(distCameras.length)} {isMl ? "AI ക്യാമറകൾ" : "Safe Kerala AI Cams"}
            </div>
          </div>
        </section>

        {/* 2. LSGD Nilaavu Streetlight Progress Bar */}
        {distMeta && (
          <section className="px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[12px]">
              <span className="min-w-0 font-semibold text-[var(--ink-primary)]">
                {isMl ? "നിലാവ് തെരുവുവിളക്ക് പുരോഗതി (LSGD)" : "Nilaavu LED Streetlight Rollout (LSGD)"}
              </span>
              <span className="shrink-0 tabular-nums font-bold text-[var(--accent-primary)]">
                {distMeta.nilaavu_pct.toFixed(1)}%
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, Math.max(2, distMeta.nilaavu_pct))}%`,
                  backgroundColor: distMeta.nilaavu_pct < 35 ? "#b45309" : "#0b5d63",
                }}
              />
            </div>
            <div className="mt-1 flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
              <span>
                {isMl ? "സ്ഥാപിച്ചത്:" : "Installed:"} {formatCount(distMeta.nilaavu_done)}
              </span>
              <span>
                {isMl ? "ആകെ ആവശ്യം:" : "Demand:"} {formatCount(distMeta.nilaavu_demand)}
              </span>
            </div>
          </section>
        )}

        {/* 3. Inter-Departmental KIIFB Bottleneck Horizontal Bar Slab */}
        <section className="px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h3 className="m-0 min-w-0 text-[12px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "വകുപ്പുതല തടസ്സങ്ങൾ (കിഫ്ബി ഇടനാഴികൾ)" : "Inter-Departmental Bottlenecks (KIIFB Corridors)"}
            </h3>
            <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">gis.kiifb.org</span>
          </div>
          <div className="mt-2.5 space-y-2">
            {BLOCKER_ORDER.map((bKey) => {
              const count = metrics.blockers[bKey];
              const pct = count > 0 ? Math.max(8, Math.round((count / metrics.maxBlocker) * 100)) : 0;
              const meta = BLOCKER_LABELS[bKey];
              return (
                <div key={bKey} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="min-w-0 break-words text-[var(--ink-secondary)]">{isMl ? meta.ml : meta.en}</span>
                    <span className="shrink-0 tabular-nums font-semibold text-[var(--ink-primary)]">{count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: meta.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Interactive DDC Filters (SPV & LAC) */}
        {(spvOptions.length > 0 || lacOptions.length > 0) && (
          <section className="space-y-2 px-4 py-3">
            {spvOptions.length > 0 && (
              <div>
                <div className="mb-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                  {isMl ? "നിർവഹണ ഏജൻസി (SPV) ഫിൽട്ടർ" : "Filter by Executing Agency (SPV)"}
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedSpv("all")}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      selectedSpv === "all"
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {isMl ? "എല്ലാം" : "All"}
                  </button>
                  {spvOptions.map(([spv, cnt]) => (
                    <button
                      key={spv}
                      type="button"
                      title={spv}
                      onClick={() => setSelectedSpv(spv === selectedSpv ? "all" : spv)}
                      className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        selectedSpv === spv
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      <span className="truncate">{formatSpvShort(spv)}</span>
                      <span className="shrink-0 tabular-nums opacity-80">({cnt})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {lacOptions.length > 0 && (
              <div>
                <div className="mb-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                  {isMl ? "നിയോജകമണ്ഡലം (LAC)" : "Assembly Constituency (LAC)"}
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedLac("all")}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      selectedLac === "all"
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {isMl ? "എല്ലാം" : "All"}
                  </button>
                  {lacOptions.map(([lac, cnt]) => (
                    <button
                      key={lac}
                      type="button"
                      onClick={() => setSelectedLac(lac === selectedLac ? "all" : lac)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        selectedLac === lac
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--btn-primary-fg)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      {lac} ({cnt})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 5. Priority Works & Dam Watch Action List */}
        <section className="px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 text-[12px] font-semibold text-[var(--ink-primary)]">
              {isMl ? "അടിയന്തര ഏകോപനം ആവശ്യമുള്ള പ്രവൃത്തികൾ" : "Priority Works & Dam Alerts"}
            </h3>
            <span className="tabular-nums text-[11px] font-semibold text-[var(--ink-muted)]">
              {metrics.priorityWorks.length + metrics.alertDams.length}
            </span>
          </div>

          <div className="mt-2 space-y-1.5">
            {metrics.alertDams.map((d) => {
              const p = d.properties;
              const [lon, lat] = d.geometry.coordinates;
              const dName = String(p.name ?? "Dam");
              const dId = String(p.id ?? dName);
              const pct = p.storage_pct !== undefined && p.storage_pct !== null ? Number(p.storage_pct) : null;
              return (
                <button
                  key={dId}
                  type="button"
                  onClick={() =>
                    onJumpTo({
                      id: dId,
                      title: dName,
                      subtitle: `${district} · ${String(p.alert ?? "Watch")}`,
                      kind: "dam",
                      lon,
                      lat,
                      zoom: 12.4,
                      payload: {
                        kind: "dam",
                        id: dId,
                        name: dName,
                        district: String(p.district ?? district),
                        source: String(p.source ?? "KSDMA"),
                        isMullaperiyar: Boolean(p.is_mullaperiyar),
                        storagePct: pct,
                        waterLevel: p.water_level !== undefined && p.water_level !== null ? Number(p.water_level) : null,
                        frl: p.frl !== undefined && p.frl !== null ? Number(p.frl) : null,
                        alert: String(p.alert ?? "Normal"),
                        date: String(p.date ?? ""),
                        remarks: String(p.remarks ?? ""),
                        sourceUrl: String(p.source_url ?? "https://sdma.kerala.gov.in/dam-water-level/"),
                        lon,
                        lat,
                      },
                    })
                  }
                  className="flex w-full items-start justify-between gap-2 rounded-[7px] border border-amber-500/40 bg-amber-500/10 p-2.5 text-left hover:bg-amber-500/15 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span className="truncate">{dName}</span>
                    </div>
                    <div className="mt-0.5 text-[12px] text-[var(--ink-secondary)]">
                      {String(p.alert ?? "Rule-Curve Watch")}
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                </button>
              );
            })}

            {metrics.priorityWorks.length === 0 ? (
              <p className="m-0 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/40 p-2.5 text-[12px] text-[var(--ink-secondary)]">
                {isMl
                  ? "ഈ ഫിൽട്ടറിൽ കാലാവധി കഴിഞ്ഞതോ തടസ്സപ്പെട്ടതോ ആയ കിഫ്ബി പ്രവൃത്തികൾ രേഖപ്പെടുത്തിയിട്ടില്ല."
                  : "No overdue or bottleneck-flagged KIIFB works under the current filter."}
              </p>
            ) : (
              metrics.priorityWorks.map((w) => (
                <button
                  key={`${w.hit.kind}-${w.id}`}
                  type="button"
                  onClick={() => onJumpTo(w.hit)}
                  className="flex w-full items-start justify-between gap-2 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-left hover:border-[var(--accent-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold leading-snug text-[var(--ink-primary)]">
                      {w.name}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded bg-[var(--accent-primary-soft)] px-1.5 py-0.5 font-semibold text-[var(--accent-primary)]">
                        {w.badge}
                      </span>
                      <span className="font-mono text-[var(--ink-muted)]">{w.id}</span>
                      {w.spv && <span className="text-[var(--ink-secondary)]">· {w.spv}</span>}
                    </div>
                    {w.note && (
                      <div className="mt-1 line-clamp-2 text-[12px] text-[var(--ink-muted)]">
                        {w.note}
                      </div>
                    )}
                  </div>
                  <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                </button>
              ))
            )}
          </div>
        </section>

        {/* 6. Institutional Collectorate & DEOC Verification Footer */}
        <section className="space-y-1.5 bg-[var(--bg-ground)]/40 px-4 py-3 text-[12px]">
          <div className="font-semibold text-[var(--ink-primary)]">
            {isMl ? "ജില്ലാ കളക്ടറേറ്റ് & ദുരന്തനിവാരണ കൺട്രോൾ റൂം" : "District Collectorate & DEOC Contacts"}
          </div>
          <div className="text-[12px] text-[var(--ink-secondary)]">
            {isMl ? "അടിയന്തര കൺട്രോൾ റൂം:" : "Emergency DEOC:"}{" "}
            <strong className="tabular-nums text-[var(--ink-primary)]">1077</strong> · SEOC{" "}
            <strong className="tabular-nums text-[var(--ink-primary)]">1070</strong>
            {" · "}
            <span className="break-all font-mono text-[11px]">{collectorEmail}</span>
          </div>
          <div className="flex flex-wrap gap-3 pt-1 text-[11px]">
            {collectorRow?.portal && (
              <a
                href={collectorRow.portal}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
              >
                <span>{isMl ? "ജില്ലാ പോർട്ടൽ" : "District .nic.in Portal"}</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            )}
            <a
              href="https://gis.kiifb.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
            >
              <span>{isMl ? "കിഫ്ബി ഭൂപടം" : "KIIFB GIS"}</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
            <a
              href="https://sdma.kerala.gov.in/dam-water-level/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-primary)] no-underline hover:underline"
            >
              <span>{isMl ? "കെ.എസ്.ഡി.എം.എ അണക്കെട്ടുകൾ" : "KSDMA Dams"}</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </section>
        </>
        )}
      </div>
    </aside>
  );
}
