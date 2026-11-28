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
    searchPlaceholder: "Search any ward, street, address, road, KIIFB work, or AI camera...",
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
      "rain-radar": "Live Rain Radar & Clouds (Animated)",
      "live-flights": "Live Flights Over Kerala (ADS-B)",
      airports: "Kerala Airports & Naval Air Station (5)",
      maritime: "Ports, Harbours, Water Metro & Jetties (31)",
      seamarks: "Arabian Sea Nautical Marks & Lighthouses",
      ksrtc: "KSRTC Bus Depots & Live Network (463 Stops)",
      lsgi: "Panchayats & Corporations (1,034)",
      taluks: "Revenue Taluks (61)",
      nilaavu: "Nilaavu LED Streetlight Coverage",
      "pwd-roads": "PWD Roads & Pothole Warranty (8,921)",
      "nhai-highways": "Central Govt NH-66 / NH-544 (Old NH-47) Upgrades",
      "kiifb-corridors": "KIIFB Highway & Road Upgrades (699)",
      "kiifb-projects": "Schools, Hospitals & Public Works (3,267)",
      "public-industry": "Solar Farms, Waste Plants & State PSUs (22)",
      universities: "Universities & Premier Campuses (21)",
      ecology: "Miyawaki Forests, Permaculture & Soil (10)",
      festivals: "Devaswom Boards & Govt Civic Bodies (10)",
      "ai-cameras": "Safe Kerala AI Traffic Cameras (696)",
      dams: "Mullaperiyar & Kerala Dams (38)",
      landslides: "GSI Landslide Risk Sites",
    },
    layerHelp: {
      "rain-radar": "Switchable live animated precipitation radar hovering over Kerala.",
      "live-flights": "Real-time aircraft altitude, speed & heading over Kerala skies (ADS-B).",
      airports: "TRV, COK (CIAL), CCJ, CNN international airports & INS Garuda Kochi.",
      maritime: "Vizhinjam, Cochin, Kollam, Beypore ports, Water Metro & SWTD boat jetties.",
      seamarks: "OpenSeaMap buoys, lighthouses, harbour channels & Arabian Sea shipping aids.",
      ksrtc: "14 district KSRTC Swift bus terminals & 24,944 live inter-city bus route edges.",
      lsgi: "Local government boundaries (Grama Panchayats, Municipalities, Corporations).",
      taluks: "Revenue Taluk boundaries for land records, Tahsildar & Ente Bhoomi resurvey.",
      nilaavu: "Share of requested LED streetlights reported installed per district.",
      "pwd-roads": "State roads showing active contractor warranty (DLP) vs. routine upkeep.",
      "nhai-highways": "Union Govt NHAI 6-lane upgrades (NH-66 / NH-544 old NH-47, NH-744, NH-85, NH-766).",
      "kiifb-corridors": "Major road-widening corridors funded by KIIFB with budget vs. paid.",
      "kiifb-projects": "Geolocated schools, hospitals, water & bridge works with sector icons.",
      "public-industry": "Public solar parks (Kasaragod 200MW/NTPC/CIAL), waste plants & PSU factories.",
      universities: "State, Central, IIT/NIT/IIM/IISER & public university campuses across Kerala.",
      ecology: "Miyawaki micro-forests, seed banks, Kuttanad GIAHS & soil fertility research hubs.",
      festivals: "Strictly statutory Devaswom Boards & government-administered civic events only.",
      "ai-cameras": "Official MVD traffic enforcement camera coordinates & speed limits.",
      dams: "Mullaperiyar watch beacon + 37 KSEB & Irrigation dams with storage levels.",
      landslides: "Historical Western Ghats slope-failure sites mapped by GSI.",
    },
  },
  ml: {
    subtitle: "കേരള പൊതുവിവര-അടിസ്ഥാനസൗകര്യ ഭൂപടം",
    searchPlaceholder: "വാർഡ്, തെരുവ്, വിലാസം, റോഡ്, കിഫ്ബി പ്രവൃത്തി, AI ക്യാമറ തിരയുക...",
    searchingStreets: "കേരളത്തിലെ തെരുവുകളും വാർഡുകളും തിരയുന്നു...",
    noMatches: "യോജിച്ച വാർഡോ തെരുവോ പദ്ധതിയോ കണ്ടെത്താനായില്ല.",
    daylight: "പകൽ വെളിച്ചം",
    tactical: "രാത്രി ദൃശ്യം",
    globe: "ത്രിമാന ഭൂഗോളം",
    flat: "പരന്ന ഭൂപടം",
    terrain: "മലനിരകൾ (3D)",
    satellite: "ഉപഗ്രഹ ചിത്രം",
    vector: "തെരുവ് ഭൂപടം",
    layersHeading: "അടിസ്ഥാന സൗകര്യ പാളികൾ",
    quickJump: "പ്രദേശം തിരഞ്ഞെടുക്കുക",
    statePulse: "കേരള തത്സമയ സ്ഥിതിവിവരം",
    lsgdOutlay: "തദ്ദേശ പദ്ധതി 2026–27",
    pwdNetwork: "PWD റോഡുകൾ & DLP",
    kiifbProjects: "കിഫ്ബി പ്രവൃത്തികൾ",
    nilaavuLeds: "നിലാവ് LED വിളക്കുകൾ",
    inspectPromptTitle: "ഏതൊരു തെരുവോ വാർഡോ റോഡോ അടയാളമോ തിരഞ്ഞെടുക്കുക",
    inspectPromptBody:
      "മുണ്ടക്കൽ പോലുള്ള ഏതൊരു വാർഡോ തെരുവോ തിരയുക — അല്ലെങ്കിൽ ഭൂപടത്തിലെ റോഡ്, സ്കൂൾ, ആശുപത്രി, എ.ഐ ക്യാമറ, അണക്കെട്ട് എന്നിവ തിരഞ്ഞെടുത്ത് ലളിതമായ വിവരങ്ങളും ഔദ്യോഗിക രേഖകളും കാണുക.",
    primarySource: "ഔദ്യോഗിക സർക്കാർ രേഖ പരിശോധിക്കുക",
    officialRecordBadge: "ഔദ്യോഗിക സർക്കാർ രേഖ",
    advancedDetails: "കൂടുതൽ സാങ്കേതിക വിവരങ്ങൾ",
    jargonHeading: "ഈ പദങ്ങളുടെ അർത്ഥം",
    rtiSectionTitle: "വിവരാവകാശ (RTI Sec. 6) അപേക്ഷ തയ്യാറാക്കുക",
    copyRti: "വിവരാവകാശ കരട് പകർത്തുക",
    copied: "പകർത്തി",
    openPortal: "ഔദ്യോഗിക വിവരാവകാശ പോർട്ടൽ തുറക്കുക",
    reportPothole: "റോഡ് കുഴി രേഖപ്പെടുത്തുക (PWD4U)",
    nonPartisanNote: "നിഷ്പക്ഷ ഔദ്യോഗിക പൊതുരേഖകൾ മാത്രം · വ്യക്തിഗത വിവരങ്ങളില്ല · Apache-2.0",
    layerNames: {
      "rain-radar": "തത്സമയ മഴമേഘ റഡാർ",
      "live-flights": "തത്സമയ വിമാന ഗതാഗതം (ADS-B)",
      airports: "കേരള വിമാനത്താവളങ്ങൾ (5)",
      maritime: "തുറമുഖങ്ങൾ, വാട്ടർ മെട്രോ & ബോട്ട് ജെട്ടികൾ (31)",
      seamarks: "അറബിക്കടൽ കപ്പൽപ്പാതകളും വിളക്കുമരങ്ങളും",
      ksrtc: "KSRTC ബസ് ഡിപ്പോകളും പാതകളും (463 സ്റ്റോപ്പുകൾ)",
      lsgi: "പഞ്ചായത്തുകളും കോർപ്പറേഷനുകളും (1,034)",
      taluks: "റവന്യൂ താലൂക്കുകൾ (61)",
      nilaavu: "നിലാവ് LED തെരുവുവിളക്ക് ഭൂപടം",
      "pwd-roads": "പൊതുമരാമത്ത് റോഡുകളും പരിപാലന കാലാവധിയും (8,921)",
      "nhai-highways": "കേന്ദ്ര NH-66 / NH-544 (പഴയ NH-47) ദേശീയപാതകൾ",
      "kiifb-corridors": "കിഫ്ബി റോഡ് നവീകരണം (699)",
      "kiifb-projects": "സ്കൂളുകൾ, ആശുപത്രികൾ & പ്രവൃത്തികൾ (3,267)",
      "public-industry": "സൗരോർജ നിലയങ്ങൾ, മാലിന്യ പ്ലാന്റുകൾ & പൊതുമേഖല ഫാക്ടറികൾ (22)",
      universities: "സർവകലാശാലകളും പ്രമുഖ ക്യാമ്പസുകളും (21)",
      ecology: "മിയാവാക്കി വനങ്ങൾ, കൃഷി & മണ്ണ് (10)",
      festivals: "ദേവസ്വം ബോർഡുകളും സർക്കാർ സ്ഥാപനങ്ങളും (10)",
      "ai-cameras": "മോട്ടോർ വാഹന വകുപ്പ് AI ക്യാമറകൾ (696)",
      dams: "മുല്ലപ്പെരിയാർ & കേരള അണക്കെട്ടുകൾ (38)",
      landslides: "GSI ഉരുൾപൊട്ടൽ മേഖലകൾ",
    },
    layerHelp: {
      "rain-radar": "കേരളത്തിന് മുകളിലുള്ള തത്സമയ മഴമേഘങ്ങളുടെ ചലനം.",
      "live-flights": "കേരള ആകാശത്തുള്ള വിമാനങ്ങളുടെ തത്സമയ ഉയരവും വേഗവും ദിശയും.",
      airports: "തിരുവനന്തപുരം, കൊച്ചി, കോഴിക്കോട്, കണ്ണൂർ വിമാനത്താവളങ്ങൾ & INS ഗരുഡ.",
      maritime: "വിഴിഞ്ഞം, കൊച്ചി, കൊല്ലം, ബേപ്പൂർ തുറമുഖങ്ങൾ, വാട്ടർ മെട്രോ, SWTD ബോട്ട് ജെട്ടികൾ.",
      seamarks: "കടൽ ചാലുകൾ, വിളക്കുമരങ്ങൾ, തുറമുഖ അടയാളങ്ങൾ.",
      ksrtc: "14 ജില്ലാ KSRTC സ്വിഫ്റ്റ് ബസ് ടെർമിനലുകളും 24,944 തത്സമയ പാതകളും.",
      lsgi: "ഗ്രാമപഞ്ചായത്ത്, നഗരസഭ, കോർപ്പറേഷൻ അതിർത്തികൾ.",
      taluks: "ഭൂനികുതി, തഹസിൽദാർ സേവനങ്ങൾ, എന്റെ ഭൂമി ഡിജിറ്റൽ സർവേ താലൂക്കുകൾ.",
      nilaavu: "ഓരോ ജില്ലയിലും നിലാവ് എൽ.ഇ.ഡി തെരുവുവിളക്കുകൾ സ്ഥാപിച്ചതിന്റെ കണക്ക്.",
      "pwd-roads": "കരാറുകാരന്റെ സൗജന്യ പരിപാലന കാലാവധി (DLP) ഉള്ള റോഡുകളും പൊതുമരാമത്ത് പാതകളും.",
      "nhai-highways": "കേന്ദ്ര NHAI ആറുവരി ദേശീയപാത നവീകരണ ഇടനാഴികൾ (NH-66, NH-544, NH-744).",
      "kiifb-corridors": "കിഫ്ബി വഴി വികസിപ്പിക്കുന്ന പ്രധാന റോഡുകളും ചെലവഴിച്ച തുകയും.",
      "kiifb-projects": "സ്കൂൾ, ആശുപത്രി, കുടിവെള്ളം, പാലം പ്രവൃത്തികൾ അടയാളങ്ങളോടെ.",
      "public-industry": "പൊതു സൗരോർജ പാർക്കുകൾ (കാസർഗോഡ്/NTPC/CIAL), മാലിന്യ പ്ലാന്റുകൾ, പൊതുമേഖല ഫാക്ടറികൾ.",
      universities: "സംസ്ഥാന, കേന്ദ്ര, ഐ.ഐ.ടി/എൻ.ഐ.ടി/ഐ.ഐ.എം സർവകലാശാലാ ക്യാമ്പസുകൾ.",
      ecology: "മിയാവാക്കി വനങ്ങൾ, വിത്ത് ബാങ്കുകൾ, കുട്ടനാട് കൃഷി & മണ്ണ് ഗവേഷണ കേന്ദ്രങ്ങൾ.",
      festivals: "നിയമപരമായ ദേവസ്വം ബോർഡുകളും സർക്കാർ നിയന്ത്രിത പൊതുസ്ഥാപനങ്ങളും മാത്രം.",
      "ai-cameras": "മോട്ടോർ വാഹന വകുപ്പിന്റെ ക്യാമറ സ്ഥാനങ്ങളും വേഗപരിധിയും.",
      dams: "മുല്ലപ്പെരിയാർ നിരീക്ഷണവും 37 കെ.എസ്.ഇ.ബി/ജലസേചന അണക്കെട്ടുകളും.",
      landslides: "ജിയോളജിക്കൽ സർവേ ഓഫ് ഇന്ത്യ രേഖപ്പെടുത്തിയ ഉരുൾപൊട്ടൽ സ്ഥലങ്ങൾ.",
    },
  },
};
