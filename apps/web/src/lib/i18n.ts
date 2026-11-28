import type { Language, LayerId } from "./types";

export const COPY: Record<
  Language,
  {
    subtitle: string;
    searchPlaceholder: string;
    searchingStreets: string;
    noMatches: string;
    daylight: string;
    tactical: string;
    globe: string;
    flat: string;
    terrain: string;
    satellite: string;
    vector: string;
    layersHeading: string;
    quickJump: string;
    statePulse: string;
    lsgdOutlay: string;
    pwdNetwork: string;
    kiifbProjects: string;
    nilaavuLeds: string;
    inspectPromptTitle: string;
    inspectPromptBody: string;
    primarySource: string;
    officialRecordBadge: string;
    advancedDetails: string;
    jargonHeading: string;
    rtiSectionTitle: string;
    copyRti: string;
    copied: string;
    openPortal: string;
    reportPothole: string;
    nonPartisanNote: string;
    layerNames: Record<LayerId, string>;
    layerHelp: Record<LayerId, string>;
  }
> = {
  en: {
    subtitle: "Kerala Civic, Infrastructure & Accountability Map",
    searchPlaceholder: "Search ward, road, place...",
    searchingStreets: "Searching Kerala streets, wards & addresses...",
    noMatches: "No matching Kerala ward, street, or project found.",
    daylight: "Civic Daylight",
    tactical: "Tactical OSINT",
    globe: "3D Globe",
    flat: "Flat Map",
    terrain: "3D Terrain",
    satellite: "Satellite",
    vector: "Street Map",
    layersHeading: "Infrastructure & Civic Layers",
    quickJump: "Jump to Region",
    statePulse: "Kerala Live Civic Pulse",
    lsgdOutlay: "FY26–27 Local Plan",
    pwdNetwork: "PWD Roads & DLP",
    kiifbProjects: "KIIFB Public Works",
    nilaavuLeds: "Nilaavu LED Lamps",
    inspectPromptTitle: "Click any street, ward, road, or icon",
    inspectPromptBody:
      "Search any Kerala locality or street (like Mundakkal, MG Road, or your ward) — or click any road, school, hospital, AI camera, or dam icon to see plain-English explanations, who is responsible, and official links.",
    primarySource: "Verify Primary Government Source",
    officialRecordBadge: "Official Portal Record",
    advancedDetails: "Advanced & Technical Details",
    jargonHeading: "What these terms mean",
    rtiSectionTitle: "Draft RTI Act Sec. 6(1) Request",
    copyRti: "Copy factual RTI draft",
    copied: "Copied draft",
    openPortal: "Open Official RTI Portal",
    reportPothole: "Report Road / Pothole (PWD4U)",
    nonPartisanNote: "Non-partisan primary public records only · Zero citizen PII · Apache-2.0",
    layerNames: {
      "rain-radar": "Live Rain Radar & Clouds",
      "live-flights": "Live Flights Over Kerala",
      airports: "Kerala Airports & INS Garuda (5)",
      maritime: "Ports, Water Metro & Jetties (31)",
      seamarks: "Nautical Marks & Lighthouses",
      ksrtc: "KSRTC Bus Hubs & Routes (463)",
      lsgi: "Panchayats & Corporations (1,034)",
      taluks: "Revenue Taluks (61)",
      nilaavu: "Nilaavu LED Streetlights",
      "pwd-roads": "PWD Roads & Pothole DLP (8,921)",
      "nhai-highways": "NHAI Highways: NH-66 / NH-544",
      "kiifb-corridors": "KIIFB Highway Upgrades (699)",
      "kiifb-projects": "Schools, Hospitals & Works (3,267)",
      "public-industry": "Solar Farms, Waste & PSUs (22)",
      universities: "Public Universities, Medical & Engg. (50)",
      ecology: "Miyawaki Forests & Soil (10)",
      forests: "Forest Land, ST & Conflicts (21)",
      festivals: "Devaswom & Govt Bodies (10)",
      "ai-cameras": "Safe Kerala AI Cameras (696)",
      dams: "Mullaperiyar & Kerala Dams (38)",
      landslides: "GSI Landslide Risk Sites (213)",
    },
    layerHelp: {
      "rain-radar": "Live 14-district cloud cover pills & animated rain radar.",
      "live-flights": "Real-time aircraft altitude, speed & heading (ADS-B).",
      airports: "TRV, COK (CIAL), CCJ, CNN airports & INS Garuda Kochi.",
      maritime: "Vizhinjam, Cochin, Kollam, Beypore, Water Metro & jetties.",
      seamarks: "13 DGLL lighthouses, shipping lane & OpenSeaMap buoys.",
      ksrtc: "14 district KSRTC Swift hubs & 24,944 live bus routes.",
      lsgi: "Grama Panchayat, Municipality & Corporation borders.",
      taluks: "Revenue Taluk boundaries for land & Ente Bhoomi resurvey.",
      nilaavu: "Installed share of requested LED streetlights per district.",
      "pwd-roads": "State roads with active contractor pothole warranty (DLP).",
      "nhai-highways": "Union 6-lane upgrades: NH-66 / NH-544 (old NH-47), NH-744.",
      "kiifb-corridors": "Major KIIFB road-widening corridors with budget vs. paid.",
      "kiifb-projects": "Geolocated schools, hospitals, water & bridge works.",
      "public-industry": "Kasaragod 200MW/NTPC/CIAL solar, waste plants & PSUs.",
      universities: "State & Central universities, IIT/NIT (REC)/IIM/IISER/IIST/IIIT, 14 Govt Medical & 10 Govt Engg. colleges.",
      ecology: "Miyawaki micro-forests, seed banks & soil research hubs.",
      forests: "Protected reserves, ST/FRA hamlets, encroachment & wildlife conflicts.",
      festivals: "Statutory Devaswom Boards & govt-administered civic bodies.",
      "ai-cameras": "Official MVD traffic camera locations & speed limits.",
      dams: "Mullaperiyar watch beacon + 37 KSEB & Irrigation dams.",
      landslides: "Western Ghats GSI Bhusanket & KSDMA landslide sites.",
    },
  },
  ml: {
    subtitle: "കേരള ഓപ്പൺ സിവിക് & അടിസ്ഥാന സൗകര്യ ഭൂപടം",
    searchPlaceholder: "വാർഡ്, റോഡ് തിരയുക...",
    searchingStreets: "കേരളത്തിലെ തെരുവുകളും വാർഡുകളും തിരയുന്നു...",
    noMatches: "യോജിച്ച വാർഡോ തെരുവോ പദ്ധതിയോ കണ്ടെത്താനായില്ല.",
    daylight: "ഡേലൈറ്റ്",
    tactical: "ടാക്റ്റിക്കൽ OSINT",
    globe: "3D ഗ്ലോബ്",
    flat: "ഫ്ലാറ്റ് മാപ്പ്",
    terrain: "3D ഭൂപ്രകൃതി",
    satellite: "സാറ്റലൈറ്റ്",
    vector: "തെരുവ് മാപ്പ്",
    layersHeading: "അടിസ്ഥാന സൗകര്യ പാളികൾ",
    quickJump: "പ്രദേശം തിരഞ്ഞെടുക്കുക",
    statePulse: "കേരള തത്സമയ കണക്ക്",
    lsgdOutlay: "തദ്ദേശ പദ്ധതി 2026–27",
    pwdNetwork: "PWD റോഡുകൾ & DLP",
    kiifbProjects: "കിഫ്ബി പ്രവൃത്തികൾ",
    nilaavuLeds: "നിലാവ് LED വിളക്കുകൾ",
    inspectPromptTitle: "ഏതൊരു തെരുവും വാർഡും റോഡും ഐക്കണും ക്ലിക്ക് ചെയ്യുക",
    inspectPromptBody:
      "മുണ്ടക്കൽ പോലുള്ള ഏതൊരു വാർഡോ തെരുവോ തിരയുക — അല്ലെങ്കിൽ മാപ്പിലെ റോഡ്, സ്കൂൾ, ആശുപത്രി, AI ക്യാമറ, അണക്കെട്ട് എന്നിവ ക്ലിക്ക് ചെയ്ത് ലളിതമായ വിവരങ്ങളും ഔദ്യോഗിക രേഖകളും കാണുക.",
    primarySource: "ഔദ്യോഗിക സർക്കാർ രേഖ പരിശോധിക്കുക",
    officialRecordBadge: "ഔദ്യോഗിക സർക്കാർ രേഖ",
    advancedDetails: "കൂടുതൽ സാങ്കേതിക വിവരങ്ങൾ",
    jargonHeading: "ഈ പദങ്ങളുടെ അർത്ഥം",
    rtiSectionTitle: "വിവരാവകാശ (RTI Sec. 6) അപേക്ഷ തയ്യാറാക്കുക",
    copyRti: "RTI കരട് പകർത്തുക",
    copied: "പകർത്തി",
    openPortal: "ഔദ്യോഗിക RTI പോർട്ടൽ തുറക്കുക",
    reportPothole: "റോഡ് / കുഴി പരാതി (PWD4U)",
    nonPartisanNote: "നിഷ്പക്ഷ ഔദ്യോഗിക പൊതുരേഖകൾ മാത്രം · വ്യക്തിഗത വിവരങ്ങളില്ല · Apache-2.0",
    layerNames: {
      "rain-radar": "തത്സമയ മഴ റഡാർ & മേഘം",
      "live-flights": "തത്സമയ വിമാനങ്ങൾ (ADS-B)",
      airports: "കേരള വിമാനത്താവളങ്ങൾ (5)",
      maritime: "തുറമുഖങ്ങൾ & വാട്ടർ മെട്രോ (31)",
      seamarks: "കടൽ അടയാളങ്ങൾ & ലൈറ്റ്ഹൗസ്",
      ksrtc: "KSRTC ഡിപ്പോകൾ & റൂട്ടുകൾ (463)",
      lsgi: "പഞ്ചായത്ത് & കോർപറേഷൻ (1,034)",
      taluks: "റവന്യൂ താലൂക്കുകൾ (61)",
      nilaavu: "നിലാവ് LED തെരുവുവിളക്കുകൾ",
      "pwd-roads": "PWD റോഡുകൾ & DLP (8,921)",
      "nhai-highways": "ദേശീയപാത: NH-66 / NH-544",
      "kiifb-corridors": "കിഫ്ബി റോഡ് നവീകരണം (699)",
      "kiifb-projects": "സ്കൂൾ, ആശുപത്രി & പ്രവൃത്തികൾ (3,267)",
      "public-industry": "സോളാർ, മാലിന്യ & PSU പ്ലാന്റ് (22)",
      universities: "പൊതു സർവകലാശാല, മെഡിക്കൽ & എൻജി. (50)",
      ecology: "മിയാവാക്കി വനങ്ങൾ & മണ്ണ് (10)",
      forests: "വനഭൂമി, ST ഊരുകൾ & സംഘർഷങ്ങൾ (21)",
      festivals: "ദേവസ്വം & സർക്കാർ സ്ഥാപനങ്ങൾ (10)",
      "ai-cameras": "സേഫ് കേരള AI ക്യാമറകൾ (696)",
      dams: "മുല്ലപ്പെരിയാർ & അണക്കെട്ടുകൾ (38)",
      landslides: "GSI ഉരുൾപൊട്ടൽ മേഖലകൾ (213)",
    },
    layerHelp: {
      "rain-radar": "14 ജില്ലകളിലെ തത്സമയ മേഘാവരണവും ആനിമേറ്റഡ് മഴ റഡാറും.",
      "live-flights": "കേരള ആകാശത്തെ വിമാനങ്ങളുടെ തത്സമയ ഉയരവും വേഗവും.",
      airports: "തിരുവനന്തപുരം, കൊച്ചി, കോഴിക്കോട്, കണ്ണൂർ & INS ഗരുഡ.",
      maritime: "വിഴിഞ്ഞം, കൊച്ചി, കൊല്ലം, ബേപ്പൂർ, വാട്ടർ മെട്രോ & ജെട്ടികൾ.",
      seamarks: "13 DGLL ലൈറ്റ്ഹൗസുകൾ, കപ്പൽപ്പാത & ഓപ്പൺസീമാപ്പ്.",
      ksrtc: "14 ജില്ലാ KSRTC സ്വിഫ്റ്റ് ഡിപ്പോകളും 24,944 റൂട്ടുകളും.",
      lsgi: "ഗ്രാമപഞ്ചായത്ത്, നഗരസഭ, കോർപറേഷൻ അതിർത്തികൾ.",
      taluks: "ഭൂനികുതി, തഹസിൽദാർ & എന്റെ ഭൂമി റീസർവേ താലൂക്കുകൾ.",
      nilaavu: "ഓരോ ജില്ലയിലും നിലാവ് എൽ.ഇ.ഡി തെരുവുവിളക്ക് പുരോഗതി.",
      "pwd-roads": "കരാർ വാറന്റി (DLP) ഉള്ളതും പൊതുമരാമത്ത് റോഡുകളും.",
      "nhai-highways": "കേന്ദ്ര NHAI ആറുവരി പാതകൾ (പഴയ NH-47, NH-66, NH-544).",
      "kiifb-corridors": "കിഫ്ബി റോഡ് നവീകരണവും ചെലവഴിച്ച തുകയും.",
      "kiifb-projects": "സ്കൂൾ, ആശുപത്രി, കുടിവെള്ള, പാലം പൊതുപ്രവൃത്തികൾ.",
      "public-industry": "കാസർഗോഡ്/NTPC/CIAL സോളാർ, മാലിന്യ & PSU ഫാക്ടറികൾ.",
      universities: "സംസ്ഥാന/കേന്ദ്ര സർവകലാശാലകൾ, IIT/NIT (REC)/IIM/IISER/IIST, 14 ഗവ. മെഡിക്കൽ & 10 ഗവ. എൻജി. കോളേജുകൾ.",
      ecology: "മിയാവാക്കി വനങ്ങൾ, വിത്ത് ബാങ്കുകൾ & മണ്ണ് ഗവേഷണ കേന്ദ്രങ്ങൾ.",
      forests: "സംരക്ഷിത വനങ്ങൾ, ST/FRA ഊരുകൾ, കയ്യേറ്റ ഓഡിറ്റ് & വന്യജീവി സംഘർഷം.",
      festivals: "നിയമപരമായ ദേവസ്വം ബോർഡുകളും സർക്കാർ പൊതുസ്ഥാപനങ്ങളും.",
      "ai-cameras": "മോട്ടോർ വാഹന വകുപ്പിന്റെ AI ക്യാമറകളും വേഗപരിധിയും.",
      dams: "മുല്ലപ്പെരിയാർ നിരീക്ഷണവും 37 കെ.എസ്.ഇ.ബി/ജലസേചന അണക്കെട്ടുകളും.",
      landslides: "പശ്ചിമഘട്ട GSI ഭൂസങ്കേത് & KSDMA ഉരുൾപൊട്ടൽ മേഖലകൾ.",
    },
  },
};
