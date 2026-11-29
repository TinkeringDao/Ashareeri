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
