/**
 * Zero-cost Cloudflare Pages Edge Middleware for WhatsApp / Telegram / Social OG link previews.
 *
 * Security & BNS Sec. 356 Guardrail:
 * - Only intercepts HTML responses on `/` when a known messaging/social crawler User-Agent
 *   requests a deep-linked URL (`?district=`, `?view=`, `?entity=`, `?lang=`).
 * - NEVER reflects arbitrary untrusted query strings into OpenGraph tags; maps strictly
 *   from closed canonical allowlists (14 Kerala districts, 5 views, known entity kinds).
 */

interface PagesMiddlewareContext {
  request: Request;
  next: () => Promise<Response>;
}

const CRAWLER_UA_RE =
  /WhatsApp|facebookexternalhit|Facebot|TelegramBot|Twitterbot|LinkedInBot|Slackbot|Discordbot/i;

const CANONICAL_DISTRICTS: ReadonlyMap<string, { en: string; ml: string }> = new Map([
  ["thiruvananthapuram", { en: "Thiruvananthapuram", ml: "തിരുവനന്തപുരം" }],
  ["kollam", { en: "Kollam", ml: "കൊല്ലം" }],
  ["pathanamthitta", { en: "Pathanamthitta", ml: "പത്തനംതിട്ട" }],
  ["alappuzha", { en: "Alappuzha", ml: "ആലപ്പുഴ" }],
  ["kottayam", { en: "Kottayam", ml: "കോട്ടയം" }],
  ["idukki", { en: "Idukki", ml: "ഇടുക്കി" }],
  ["ernakulam", { en: "Ernakulam", ml: "എറണാകുളം" }],
  ["thrissur", { en: "Thrissur", ml: "തൃശ്ശൂർ" }],
  ["palakkad", { en: "Palakkad", ml: "പാലക്കാട്" }],
  ["malappuram", { en: "Malappuram", ml: "മലപ്പുറം" }],
  ["kozhikode", { en: "Kozhikode", ml: "കോഴിക്കോട്" }],
  ["wayanad", { en: "Wayanad", ml: "വയനാട്" }],
  ["kannur", { en: "Kannur", ml: "കണ്ണൂർ" }],
  ["kasaragod", { en: "Kasaragod", ml: "കാസർഗോഡ്" }],
]);

const ENTITY_LABELS: ReadonlyMap<string, { en: string; ml: string; descEn: string; descMl: string }> = new Map([
  [
    "pwd-road",
    {
      en: "Kerala PWD Road & DLP Warranty Record | Ashareeri",
      ml: "കേരള PWD റോഡ് & വാറന്റി (DLP) രേഖ | അശരീരി",
      descEn: "Inspect official Kerala PWD Defect Liability Period (DLP) warranty, road division & PWD4U reporting.",
      descMl: "ഔദ്യോഗിക കേരള PWD റോഡ് വാറന്റി (DLP), ഡിവിഷൻ & കുഴി പരാതി (PWD4U) വിവരങ്ങൾ പരിശോധിക്കൂ.",
    },
  ],
  [
    "ward",
    {
      en: "Kerala Civic Ward Record & ₹10 RTI Draft | Ashareeri",
      ml: "കേരള വാർഡ് ഔദ്യോഗിക രേഖ & ₹10 RTI കരട് | അശരീരി",
      descEn: "Inspect delimited Kerala ward boundary, local works, officer chain & printable ₹10 RTI draft.",
      descMl: "വാർഡ് അതിർത്തി, പ്രാദേശിക പദ്ധതികൾ, ഉത്തരവാദിത്ത ശൃംഖല & ₹10 വിവരാവകാശ കരട് പരിശോധിക്കൂ.",
    },
  ],
  [
    "kiifb-project",
    {
      en: "KIIFB Public Project Accountability Record | Ashareeri",
      ml: "കിഫ്ബി പദ്ധതി ഔദ്യോഗിക രേഖ | അശരീരി",
      descEn: "Inspect sanctioned KIIFB amount, SPV status, and official accountability links on Ashareeri.",
      descMl: "കിഫ്ബി അനുവദിച്ച തുക, SPV നില, ഔദ്യോഗിക രേഖകൾ എന്നിവ അശരീരിയിൽ പരിശോധിക്കൂ.",
    },
  ],
  [
    "kiifb-corridor",
    {
      en: "KIIFB Road Corridor Progress Record | Ashareeri",
      ml: "കിഫ്ബി റോഡ് ഇടനാഴി പുരോഗതി | അശരീരി",
      descEn: "Inspect KIIFB highway/corridor physical progress, sanctioned funds & official records.",
      descMl: "കിഫ്ബി റോഡ് നവീകരണ പുരോഗതി, അനുവദിച്ച തുക & ഔദ്യോഗിക രേഖകൾ പരിശോധിക്കൂ.",
    },
  ],
  [
    "dam",
    {
      en: "Kerala Dam Water Level & KSDMA Alert | Ashareeri",
      ml: "കേരള അണക്കെട്ട് ജലനിരപ്പും KSDMA മുന്നറിയിപ്പും | അശരീരി",
      descEn: "Live Kerala reservoir status, storage percentage, rule curve alerts & KSDMA emergency contacts.",
      descMl: "അണക്കെട്ട് ജലനിരപ്പ്, സംഭരണശേഷി, KSDMA മുന്നറിയിപ്പുകൾ & അടിയന്തര നമ്പറുകൾ.",
    },
  ],
  [
    "landslide",
    {
      en: "GSI & KSDMA Landslide Risk Site | Ashareeri",
      ml: "GSI & KSDMA ഉരുൾപൊട്ടൽ ജാഗ്രതാ മേഖല | അശരീരി",
      descEn: "Inspect Western Ghats GSI Bhusanket landslide susceptibility site and KSDMA emergency helplines.",
      descMl: "GSI ഭൂസങ്കേത് ഉരുൾപൊട്ടൽ ജാഗ്രതാ മേഖലയും KSDMA അടിയന്തര ഹെൽപ്‌ലൈനുകളും.",
    },
  ],
]);

function computeEdgeOgMeta(url: URL): { title: string; description: string } | null {
  const qs = url.searchParams;
  const isMl = (qs.get("lang") ?? "").toLowerCase() === "ml";
  const view = (qs.get("view") ?? "").toLowerCase();
  const distKey = (qs.get("district") ?? "").trim().toLowerCase();
  const dist = CANONICAL_DISTRICTS.get(distKey);
  const rawEntity = (qs.get("entity") ?? "").trim().toLowerCase();
  const entityKind = rawEntity.includes(":") ? rawEntity.split(":", 1)[0] : "";

  if (view === "finance") {
    return isMl
      ? {
          title: "കേരള പൊതുജന ധനകാര്യം & ഔദ്യോഗിക പലിശ നിരക്കുകൾ | അശരീരി",
          description: "RBI റിപ്പോ 5.50%, SCSS 8.20%, KSFE 7.25–7.75%, ട്രഷറി 7.50%, DICGC ₹5 ലക്ഷം സുരക്ഷ & KSEB വൈദ്യുതി സ്ലാബുകൾ.",
        }
      : {
          title: "Kerala Citizen Finance — Safe Deposit Ladder & Official Rates | Ashareeri",
          description: "RBI Repo 5.50%, SCSS 8.20%, KSFE 7.25–7.75%, Kerala Treasury 7.50%, DICGC ₹5L safety ladder & KSEB slabs.",
        };
  }

  if (view === "disaster") {
    return isMl
      ? {
          title: "കേരള ദുരന്ത നിരീക്ഷണം — അണക്കെട്ടുകൾ, ഉരുൾപൊട്ടൽ & മഴ റഡാർ | അശരീരി",
          description: "മുല്ലപ്പെരിയാർ അടക്കം 38 അണക്കെട്ടുകൾ, 213 GSI ഉരുൾപൊട്ടൽ മേഖലകൾ, തത്സമയ മഴ റഡാർ & KSDMA 1077.",
        }
      : {
          title: "Kerala Disaster Recon — 38 Dams, 213 Landslide Sites & Live Radar | Ashareeri",
          description: "Live KSDMA dam alerts, 213 GSI landslide risk sites, IMD Doppler rain radar & 1077 emergency contacts.",
        };
  }

  if (view === "sitrep" && dist) {
    return isMl
      ? {
          title: `${dist.ml} (${dist.en}) ജില്ലാ സിവിക് റിപ്പോർട്ട് | അശരീരി`,
          description: `${dist.ml} ജില്ലയിലെ വാർഡുകൾ, PWD റോഡ് വാറന്റി (DLP), കിഫ്ബി പ്രവൃത്തികൾ, അണക്കെട്ടുകൾ & കളക്ടർ വിവരങ്ങൾ.`,
        }
      : {
          title: `${dist.en} (${dist.ml}) Civic SitRep — Wards, Roads, KIIFB & Dams | Ashareeri`,
          description: `Live civic accountability brief for ${dist.en}, Kerala — wards, PWD road warranties (DLP), KIIFB works, dams & Collector contacts.`,
        };
  }

  if (view === "almanac") {
    return isMl
      ? {
          title: "കേരള ബജറ്റ് (₹100 കണക്ക്), കാരുണ്യ KASP & ക്ഷേമ അവകാശങ്ങൾ | അശരീരി",
          description: "കേരള സംസ്ഥാന ബജറ്റ് 100 രൂപ കണക്ക്, eHealth OP, കാരുണ്യ KASP ₹5 ലക്ഷം, പെൻഷൻ & സർക്കാർ പോർട്ടൽ നില.",
        }
      : {
          title: "Kerala ₹100 Budget, KASP Healthcare & Welfare Rights | Ashareeri",
          description: "Follow every ₹100 of Kerala's budget, KASP ₹5L healthcare, eHealth OP, social pensions & live GoK portal uptime.",
        };
  }

  if (entityKind && ENTITY_LABELS.has(entityKind)) {
    const spec = ENTITY_LABELS.get(entityKind)!;
    return isMl
      ? { title: spec.ml, description: spec.descMl }
      : { title: spec.en, description: spec.descEn };
  }

  if (dist) {
    return isMl
      ? {
          title: `${dist.ml} (${dist.en}) സിവിക് ഭൂപടം | അശരീരി`,
          description: `${dist.ml} ജില്ലയിലെ വാർഡുകൾ, PWD റോഡ് വാറന്റി, കിഫ്ബി പ്രവൃത്തികൾ & ഔദ്യോഗിക രേഖകൾ.`,
        }
      : {
          title: `${dist.en} (${dist.ml}) Civic Map | Ashareeri`,
          description: `Explore ${dist.en} wards, PWD road warranties, KIIFB works, dams & official RTI routes on Ashareeri.`,
        };
  }

  return null;
}

export async function onRequest(context: PagesMiddlewareContext): Promise<Response> {
  const url = new URL(context.request.url);
  if (url.pathname !== "/" || !url.search) {
    return context.next();
  }
  const ua = context.request.headers.get("User-Agent") ?? "";
  if (!CRAWLER_UA_RE.test(ua)) {
    return context.next();
  }
  const meta = computeEdgeOgMeta(url);
  if (!meta) {
    return context.next();
  }

  const res = await context.next();
  const ct = res.headers.get("Content-Type") ?? "";
  if (!ct.includes("text/html") || typeof HTMLRewriter === "undefined") {
    return res;
  }

  const canonicalUrl = url.toString();
  return new HTMLRewriter()
    .on("title", {
      element(el) {
        el.setInnerContent(meta.title);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute("content", meta.title);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute("content", meta.description);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute("content", canonicalUrl);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute("content", meta.title);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute("content", meta.description);
      },
    })
    .transform(res);
}
