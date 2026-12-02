/**
 * Deterministic Malayalam Kollavarsham (കൊല്ലവർഷം) solar calendar approximation
 * and IST/UTC freshness formatting for Kerala civic disclosures.
 */

export interface KollavarshamDate {
  year: number;
  monthEn: string;
  monthMl: string;
  day: number;
}

const MALAYALAM_MONTHS: ReadonlyArray<{ startMonth: number; startDay: number; en: string; ml: string }> = [
  { startMonth: 8, startDay: 17, en: "Chingam", ml: "ചിങ്ങം" },
  { startMonth: 9, startDay: 17, en: "Kanni", ml: "കന്നി" },
  { startMonth: 10, startDay: 17, en: "Thulam", ml: "തുലാം" },
  { startMonth: 11, startDay: 16, en: "Vrischikam", ml: "വൃശ്ചികം" },
  { startMonth: 12, startDay: 16, en: "Dhanu", ml: "ധനു" },
  { startMonth: 1, startDay: 15, en: "Makaram", ml: "മകരം" },
  { startMonth: 2, startDay: 13, en: "Kumbham", ml: "കുംഭം" },
  { startMonth: 3, startDay: 15, en: "Meenam", ml: "മീനം" },
  { startMonth: 4, startDay: 14, en: "Medam", ml: "മേടം" },
  { startMonth: 5, startDay: 15, en: "Edavam", ml: "ഇടവം" },
  { startMonth: 6, startDay: 15, en: "Mithunam", ml: "മിഥുനം" },
  { startMonth: 7, startDay: 17, en: "Karkidakam", ml: "കർക്കടകം" },
];

export function toKollavarsham(date: Date = new Date()): KollavarshamDate {
  // Compute in Asia/Kolkata solar calendar boundary
  const istMs = date.getTime() + 5.5 * 3600_000;
  const ist = new Date(istMs);
  const gYear = ist.getUTCFullYear();
  const gMonth = ist.getUTCMonth() + 1;
  const gDay = ist.getUTCDate();

  // Chingam 1 (~Aug 17) starts the new Kollavarsham year (Gregorian - 824 after Chingam 1, else - 825)
  const isNewYear = gMonth > 8 || (gMonth === 8 && gDay >= 17);
  const kYear = isNewYear ? gYear - 824 : gYear - 825;

  // Build ordered start dates spanning the current Kollavarsham cycle
  const baseYear = isNewYear ? gYear : gYear - 1;
  const starts = MALAYALAM_MONTHS.map((m) => {
    const y = m.startMonth >= 8 ? baseYear : baseYear + 1;
    return {
      ...m,
      utcMs: Date.UTC(y, m.startMonth - 1, m.startDay),
    };
  });

  const todayUtcMs = Date.UTC(gYear, gMonth - 1, gDay);
  let active = starts[0]!;
  for (const st of starts) {
    if (todayUtcMs >= st.utcMs) active = st;
  }
  const day = Math.max(1, Math.floor((todayUtcMs - active.utcMs) / 86400_000) + 1);
  return { year: kYear, monthEn: active.en, monthMl: active.ml, day };
}

export interface MoonPhaseInfo {
  /** Synodic cycle fraction in [0, 1): 0 = New Moon, 0.25 = First Quarter, 0.5 = Full Moon, 0.75 = Last Quarter */
  phase: number;
  /** Illuminated disc percentage (0-100) */
  illuminationPct: number;
  /** Lunar age in days (0.0-29.5) */
  ageDays: number;
  nameEn: string;
  nameMl: string;
}

const SYNODIC_MONTH_DAYS = 29.530588853;
const SYNODIC_MONTH_MS = SYNODIC_MONTH_DAYS * 86_400_000;
// J2000 reference New Moon (Jean Meeus): 2000-01-06 18:14 UTC
const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

/**
 * Deterministic astronomical lunar phase calculation (zero external APIs).
 */
export function getMoonPhase(date: Date = new Date()): MoonPhaseInfo {
  const diff = date.getTime() - NEW_MOON_EPOCH_MS;
  const wrapped = ((diff % SYNODIC_MONTH_MS) + SYNODIC_MONTH_MS) % SYNODIC_MONTH_MS;
  const phase = wrapped / SYNODIC_MONTH_MS;
  const illuminationPct = Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100);
  const ageDays = Math.round(phase * SYNODIC_MONTH_DAYS * 10) / 10;

  let nameEn: string;
  let nameMl: string;
  if (phase < 0.03 || phase >= 0.97) {
    nameEn = "New Moon";
    nameMl = "അമാവാസി";
  } else if (phase < 0.22) {
    nameEn = "Waxing Crescent";
    nameMl = "വളരുന്ന ചന്ദ്രക്കല";
  } else if (phase < 0.28) {
    nameEn = "First Quarter";
    nameMl = "ശുക്ലപക്ഷ അഷ്ടമി";
  } else if (phase < 0.47) {
    nameEn = "Waxing Gibbous";
    nameMl = "വളരുന്ന ചന്ദ്രൻ";
  } else if (phase < 0.53) {
    nameEn = "Full Moon";
    nameMl = "പൗർണ്ണമി";
  } else if (phase < 0.72) {
    nameEn = "Waning Gibbous";
    nameMl = "തേയുന്ന ചന്ദ്രൻ";
  } else if (phase < 0.78) {
    nameEn = "Last Quarter";
    nameMl = "കൃഷ്ണപക്ഷ അഷ്ടമി";
  } else {
    nameEn = "Waning Crescent";
    nameMl = "തേയുന്ന ചന്ദ്രക്കല";
  }

  return { phase, illuminationPct, ageDays, nameEn, nameMl };
}

export interface PipelineFreshnessView {
  ageHours: number | null;
  maxHealthyAgeHours: number;
  stale: boolean;
}

export function evaluatePipelineFreshness(
  retrievedAt: string | undefined,
  maxHealthyAgeHours = 9,
  nowMs: number = Date.now(),
): PipelineFreshnessView {
  if (!retrievedAt) {
    return { ageHours: null, maxHealthyAgeHours, stale: true };
  }
  const parsedMs = Date.parse(retrievedAt);
  if (Number.isNaN(parsedMs)) {
    return { ageHours: null, maxHealthyAgeHours, stale: true };
  }
  const ageHours = Math.max(0, (nowMs - parsedMs) / 3_600_000);
  return {
    ageHours,
    maxHealthyAgeHours,
    stale: ageHours > maxHealthyAgeHours,
  };
}

export function formatLastRefreshed(isoString: string | undefined, lang: "en" | "ml" = "en"): string {
  if (!isoString) return lang === "ml" ? "പുതുക്കിയിട്ടില്ല" : "Not synced";
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return isoString;
  try {
    return (
      new Intl.DateTimeFormat(lang === "ml" ? "ml-IN" : "en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(new Date(ts)) + " IST"
    );
  } catch {
    return isoString;
  }
}
