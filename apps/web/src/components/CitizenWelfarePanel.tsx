import { ArrowUpRight, GraduationCap, HeartHandshake, Hospital, PhoneCall, Users } from "lucide-react";
import type { Language } from "../lib/types";
import { CivicReportRouter } from "./CivicReportRouter";

interface CitizenWelfarePanelProps {
  lang: Language;
  asOfDate?: string;
}

const HEALTH_LINKS = [
  {
    labelEn: "KASP (Karunya ₹5L) Empanelled Hospitals",
    labelMl: "കാരുണ്യ (KASP ₹5 ലക്ഷം) ആശുപത്രി പട്ടിക",
    url: "https://sha.kerala.gov.in/",
  },
  {
    labelEn: "eHealth Kerala — Book Govt OP Token",
    labelMl: "eHealth കേരള — സർക്കാർ OP ടോക്കൺ ബുക്കിംഗ്",
    url: "https://ehealth.kerala.gov.in/portal/",
  },
  {
    labelEn: "DHS Kerala — Govt Hospitals & PHCs",
    labelMl: "ആരോഗ്യ വകുപ്പ് — സർക്കാർ ആശുപത്രികൾ & PHC",
    url: "https://dhs.kerala.gov.in/",
  },
];

const WELFARE_LINKS = [
  {
    labelEn: "Sevana Social Security Pension (DBT Check)",
    labelMl: "സാമൂഹിക സുരക്ഷാ പെൻഷൻ (സേവന പോർട്ടൽ)",
    url: "https://welfarepension.lsgkerala.gov.in/",
  },
  {
    labelEn: "Kerala Ration Card & Civil Supplies",
    labelMl: "റേഷൻ കാർഡ് & സിവിൽ സപ്ലൈസ് പോർട്ടൽ",
    url: "https://civilsupplieskerala.gov.in/",
  },
  {
    labelEn: "e-Grantz Kerala Student Scholarships",
    labelMl: "ഇ-ഗ്രാന്റ്സ് വിദ്യാർത്ഥി സ്കോളർഷിപ്പ്",
    url: "https://egrantz.kerala.gov.in/",
  },
  {
    labelEn: "Kerala Labour Dept (Aawaz & Wage Rights)",
    labelMl: "തൊഴിൽ വകുപ്പ് (ആവാസ് ഇൻഷുറൻസ് & അവകാശങ്ങൾ)",
    url: "https://lc.kerala.gov.in/",
  },
  {
    labelEn: "NORKA Roots (Pravasi & Safe Migration)",
    labelMl: "നോർക്ക റൂട്ട്സ് (പ്രവാസി സഹായം & സുരക്ഷിത കുടിയേറ്റം)",
    url: "https://norkaroots.org/",
  },
  {
    labelEn: "eMigrate — Verify Foreign Job Agent (GoI)",
    labelMl: "eMigrate — വിദേശ തൊഴിൽ ഏജന്റ് പരിശോധന",
    url: "https://emigrate.gov.in/",
  },
];

export function CitizenWelfarePanel({ lang, asOfDate }: CitizenWelfarePanelProps) {
  const isMl = lang === "ml";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-3 py-1.5 text-[11px] font-mono text-[var(--ink-muted)]">
        <span>
          {isMl ? "സ്രോതസ്സ്: SHA കേരള · eHealth · LSGD സേവന · തൊഴിൽ വകുപ്പ്" : "Sources: SHA Kerala · eHealth · LSGD Sevana · Labour Dept"}
        </span>
        <span>{asOfDate ? (isMl ? `പരിശോധിച്ചത്: ${asOfDate}` : `Verified: ${asOfDate}`) : "FY 2026–27"}</span>
      </div>

      {/* 0. 3-Second "What's Broken Near Me?" 8-Tile Official Complaint Router */}
      <CivicReportRouter lang={lang} />

      {/* 1. Public Healthcare, KASP (Karunya ₹5L) & eHealth OP Booking */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
          <Hospital className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>
            {isMl ? "പൊതുജനാരോഗ്യം, കാരുണ്യ (KASP ₹5L) & eHealth OP" : "Public Hospitals, KASP (Karunya ₹5L) & eHealth OP"}
          </span>
        </h3>
        <p className="mt-1 mb-2 text-[12px] leading-snug text-[var(--ink-secondary)]">
          {isMl
            ? "അടിയന്തര ചികിത്സയ്ക്കും ഡയാലിസിസിനും കാരുണ്യ (KASP) പട്ടികയിലുള്ള ആശുപത്രികളും സർക്കാർ മെഡിക്കൽ കോളേജുകളും മുൻകൂട്ടി പരിശോധിക്കാം. OP ക്യൂ ഒഴിവാക്കാൻ eHealth പോർട്ടലിൽ ടോക്കൺ എടുക്കാം."
            : "Check KASP (₹5 lakh/year cashless cover) empanelled hospitals before an emergency, or book a Government Hospital / PHC OP token directly on eHealth Kerala."}
        </p>
        <div className="mb-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold tabular-nums">
          <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-2 py-0.5">
            {isMl ? "ദിശ ആരോഗ്യ ഹെൽപ്‌ലൈൻ:" : "Disha 24×7 Health:"} <strong>1056</strong>
          </span>
          <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-2 py-0.5">
            {isMl ? "ആംബുലൻസ്:" : "Ambulance:"} <strong>108</strong>
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {HEALTH_LINKS.map((lnk) => (
            <a
              key={lnk.url}
              href={lnk.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/40 px-2.5 py-2 text-[12px] font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
            >
              <span className="truncate">{isMl ? lnk.labelMl : lnk.labelEn}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            </a>
          ))}
        </div>
      </section>

      {/* 2. Widows, Elderly, Retirees & Social Security Pensions */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
          <HeartHandshake className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>
            {isMl ? "വിധവ, വാർദ്ധക്യ, ഭിന്നശേഷി പെൻഷനും റേഷൻ അവകാശങ്ങളും" : "Widows, Elderly & Welfare Pension Rights"}
          </span>
        </h3>
        <ul className="mt-2 mb-0 list-disc space-y-1.5 pl-4 text-[12px] leading-snug text-[var(--ink-secondary)]">
          <li>
            <strong className="text-[var(--ink-primary)]">
              {isMl ? "5 സാമൂഹിക സുരക്ഷാ പെൻഷനുകൾ (DBT):" : "5 Kerala Social Security Pensions (Direct Bank Transfer):"}
            </strong>{" "}
            {isMl
              ? "വിധവ പെൻഷൻ, വാർദ്ധക്യ പെൻഷൻ, ഭിന്നശേഷി പെൻഷൻ, കർഷകത്തൊഴിലാളി പെൻഷൻ, 50 വയസ്സ് കഴിഞ്ഞ അവിവാഹിതരായ സ്ത്രീകൾക്കുള്ള പെൻഷൻ (₹1,600/മാസം, ആധാർ-ലിങ്ക്ഡ് DBT)."
              : "Widow, Old-Age, Disability, Agricultural Worker, and Unmarried Women (50+) pensions (₹1,600/month via Aadhaar-linked DBT; status check on Sevana)."}
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">
              {isMl ? "ബി.പി.എൽ (BPL) കാർഡുടമകൾക്ക് ₹0 വിവരാവകാശം (RTI):" : "₹0 RTI Fee for BPL Cardholders (Sec. 7(5)):"}
            </strong>{" "}
            {isMl
              ? "മഞ്ഞ/പിങ്ക് ബി.പി.എൽ റേഷൻ കാർഡ് പകർപ്പ് വെച്ചാൽ ₹10 ഫീസില്ലാതെ ഏത് സർക്കാർ ഓഫീസിലും RTI അപേക്ഷ നൽകാം."
              : "Attach a copy of a BPL Ration Card to file any State or Central RTI application completely free (₹0 fee under RTI Act Sec. 7(5))."}
          </li>
        </ul>
      </section>

      {/* 3. Interstate Guest Workers (Aawaz), Students & Migrating Aspirants */}
      <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-primary)]">
          <Users className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>
            {isMl ? "അതിഥി തൊഴിലാളികൾ (ആവാസ്), വിദ്യാർത്ഥികൾ & പ്രവാസികൾ" : "Guest Workers (Aawaz), Students & Migrating Aspirants"}
          </span>
        </h3>
        <div className="mt-2 space-y-1.5 text-[12px] leading-snug text-[var(--ink-secondary)]">
          <p className="m-0">
            <strong className="text-[var(--ink-primary)]">
              {isMl ? "അതിഥി തൊഴിലാളികൾ (Aawaz ഇൻഷുറൻസ്):" : "Interstate Guest Workers (Aawaz Scheme):"}
            </strong>{" "}
            {isMl
              ? "₹15,000 വരെ സൗജന്യ ചികിത്സയും ₹2 ലക്ഷം അപകട ഇൻഷുറൻസും. തൊഴിൽ പരാതികൾക്ക് ടോൾ-ഫ്രീ: 1800-425-5521."
              : "Free registration at Labour Dept facilitation centres covers ₹15,000 medical care + ₹2 lakh accident cover. Labour Helpline: 1800-425-5521."}
          </p>
          <p className="m-0 flex items-start gap-1.5">
            <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            <span>
              <strong className="text-[var(--ink-primary)]">
                {isMl ? "വിദ്യാർത്ഥികൾ & വിദേശ തൊഴിൽ:" : "Students & Foreign Job Seekers:"}
              </strong>{" "}
              {isMl
                ? "സ്കോളർഷിപ്പുകൾക്ക് e-Grantz പോർട്ടലും, വിദേശ റിക്രൂട്ട്മെന്റ് ഏജന്റുമാരുടെ വിശ്വാസ്യത പരിശോധിക്കാൻ eMigrate / NORKA (1800-425-3939) സേവനവും ഉപയോഗിക്കുക."
                : "Use e-Grantz for state scholarships and always verify overseas job agents on GoI eMigrate or NORKA Roots (24×7: 1800-425-3939) before paying fees."}
            </span>
          </p>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold tabular-nums">
          <span className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-2 py-0.5">
            <PhoneCall className="h-3 w-3 text-[var(--accent-primary)]" />
            {isMl ? "തൊഴിൽ:" : "Labour:"} <strong>1800-425-5521</strong>
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-ground)]/60 px-2 py-0.5">
            <PhoneCall className="h-3 w-3 text-[var(--accent-primary)]" />
            {isMl ? "നോർക്ക പ്രവാസി:" : "NORKA:"} <strong>1800-425-3939</strong>
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {WELFARE_LINKS.map((lnk) => (
            <a
              key={lnk.url}
              href={lnk.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]/40 px-2.5 py-2 text-[12px] font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
            >
              <span className="truncate">{isMl ? lnk.labelMl : lnk.labelEn}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            </a>
          ))}
        </div>
      </section>

      {/* 4. Tribal & Maternal Health Accountability (STDD Tribal Sub-Plan & NHM Kerala) */}
      <section className="rounded-[8px] border border-amber-600/30 bg-amber-500/5 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 text-[13px] font-semibold text-[var(--ink-primary)]">
            {isMl ? "ആദിവാസി & മാതൃ-ശിശു ആരോഗ്യ സുതാര്യത (STDD / NHM)" : "Tribal & Maternal Health Accountability (STDD / NHM)"}
          </h3>
          <a
            href="https://stdd.kerala.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-primary)] no-underline hover:underline"
          >
            <span>STDD</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
        <p className="mt-1.5 mb-0 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
          {isMl
            ? "അട്ടപ്പാടി, വയനാട്, ഇടുക്കി ആദിവാസി മേഖലകളിലെ മാതൃ-ശിശു ആരോഗ്യം, സിക്കിൾ-സെൽ അനീമിയ ചികിത്സ, പോഷകാഹാര പദ്ധതികൾ, ട്രൈബൽ സബ്-പ്ലാൻ (TSP) വിനിയോഗം എന്നിവ ഔദ്യോഗിക STDD, NHM കേരള പോർട്ടലുകളിൽ പരിശോധിക്കാം."
            : "Track official Scheduled Tribes Development Dept. (STDD) Tribal Sub-Plan allocations, NHM maternal/infant nutrition, sickle-cell care & emergency referral routes across Attappady, Wayanad & Idukki."}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <a
            href="https://arogyakeralam.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
          >
            <span>{isMl ? "NHM ആരോഗ്യകേരളം" : "NHM Arogyakeralam"}</span>
            <ArrowUpRight className="h-3 w-3 text-[var(--accent-primary)]" />
          </a>
          <a
            href="tel:1056"
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
          >
            <PhoneCall className="h-3 w-3 text-[var(--accent-primary)]" />
            <span>{isMl ? "ദിശ: 1056" : "Disha: 1056"}</span>
          </a>
          <a
            href="tel:108"
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--ink-primary)] no-underline hover:border-[var(--accent-primary)]"
          >
            <PhoneCall className="h-3 w-3 text-rose-600" />
            <span>{isMl ? "ആംബുലൻസ്: 108" : "Ambulance: 108"}</span>
          </a>
        </div>
      </section>
    </div>
  );
}
