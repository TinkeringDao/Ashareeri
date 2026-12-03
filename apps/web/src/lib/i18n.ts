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
    primarySource: string;
    officialRecordBadge: string;
    advancedDetails: string;
    jargonHeading: string;
    rtiSectionTitle: string;
    copyRti: string;
    copied: string;
    openPortal: string;
    reportPothole: string;
    layerNames: Record<LayerId, string>;
    layerHelp: Record<LayerId, string>;
  }
> = {
  en: {
    subtitle: "Kerala Civic, Infrastructure & Accountability Map",
    searchPlaceholder: "Search ward, dam, collector, G.O., road...",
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
    primarySource: "Verify Primary Government Source",
    officialRecordBadge: "Official Portal Record",
    advancedDetails: "Advanced & Technical Details",
    jargonHeading: "What these terms mean",
    rtiSectionTitle: "Draft RTI Act Sec. 6(1) Request",
    copyRti: "Copy factual RTI draft",
    copied: "Copied draft",
    openPortal: "Open Official RTI Portal",
    reportPothole: "Report Road / Pothole (PWD4U)",
    layerNames: {
      "rain-radar": "Live District Weather & Sky",
      "live-flights": "Live Flights Over Kerala",
      "live-satellites": "Live Satellites (Starlink · ISRO · ISS)",
      "live-trains": "Rail Tracks, Stations & Trains",
      airports: "Kerala Airports (4)",
      maritime: "Ports, Ships & Water Metro (31)",
      seamarks: "Lighthouses & Shipping Lane (13)",
      ksrtc: "KSRTC Bus Hubs (14 · 463 Stops)",
      lsgi: "Panchayats & Corporations (1,034)",
      taluks: "Revenue Taluks (78)",
      nilaavu: "Nilaavu LED Streetlights",
      "pwd-roads": "PWD Road Warranties (8,921)",
      "nhai-highways": "National Highways (NH-66 / 544)",
      "kiifb-corridors": "KIIFB Highway Upgrades (699)",
      "kiifb-projects": "Schools, Hospitals & Works (3,267)",
      "public-industry": "Solar Farms, Waste & PSUs (22)",
      universities: "Public Universities & Colleges (50)",
      ecology: "Miyawaki Forests & Soil (10)",
      forests: "Forests, Indigenous Lands & Wildlife (21)",
      "forest-fires": "Live Forest Fire Hotspots (NASA FIRMS)",
      festivals: "Devaswom & Govt Bodies (10)",
      "ai-cameras": "Safe Kerala AI Cameras (696)",
      dams: "Dams & Reservoirs (38)",
      landslides: "Landslide Risk Zones (212)",
    },
    layerHelp: {
      "rain-radar": "Live 14-district temperature, cloud cover & airport METAR observations.",
      "live-flights": "Real-time aircraft altitude, speed & verified flight corridors (ADS-B).",
      "live-satellites": "Real-time Starlink, ISRO, ISS, Weather & OneWeb orbital passes over Kerala (SGP4).",
      "live-trains": "OSM broad-gauge Kerala rail network, 34 stations & IST timetable-animated trains.",
      airports: "Thiruvananthapuram (TRV), Kochi (COK), Kozhikode (CCJ) & Kannur (CNN) international airports.",
      maritime: "Vizhinjam, Cochin, Kollam, Beypore, Water Metro, jetties & offshore vessel activity.",
      seamarks: "13 DGLL lighthouses, shipping lane & OpenSeaMap buoys.",
      ksrtc: "14 district KSRTC Swift hubs (463 stops & 24,944 live bus routes).",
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
      forests: "Protected reserves, Indigenous forest rights (FRA), boundary audits & wildlife corridors.",
      "forest-fires": "7-day NASA FIRMS VIIRS 375m & MODIS satellite thermal fire anomalies across Kerala.",
      festivals: "Statutory Devaswom Boards & govt-administered civic bodies.",
      "ai-cameras": "Official MVD traffic camera locations & speed limits.",
      dams: "Mullaperiyar watch beacon + 37 KSEB & Irrigation dams.",
      landslides: "Western Ghats GSI Bhusanket & KSDMA landslide sites.",
    },
  },
  ml: {
    subtitle: "കേരള ഓപ്പൺ സിവിക് & അടിസ്ഥാന സൗകര്യ ഭൂപടം",
    searchPlaceholder: "വാർഡ്, അണക്കെട്ട്, കളക്ടർ, ഉത്തരവ്...",
    searchingStreets: "കേരളത്തിലെ തെരുവുകളും വാർഡുകളും തിരയുന്നു...",
    noMatches: "യോജിച്ച വാർഡോ തെരുവോ പദ്ധതിയോ കണ്ടെത്താനായില്ല.",
    daylight: "പകൽ ദൃശ്യം",
    tactical: "രാത്രി ദൃശ്യം",
    globe: "3D ഭൂഗോളം",
    flat: "സാധാരണ ഭൂപടം",
    terrain: "3D ഭൂപ്രകൃതി",
    satellite: "ഉപഗ്രഹം",
    vector: "തെരുവ് ഭൂപടം",
    layersHeading: "അടിസ്ഥാന സൗകര്യ പാളികൾ",
    primarySource: "ഔദ്യോഗിക സർക്കാർ രേഖ പരിശോധിക്കുക",
    officialRecordBadge: "ഔദ്യോഗിക സർക്കാർ രേഖ",
    advancedDetails: "കൂടുതൽ സാങ്കേതിക വിവരങ്ങൾ",
    jargonHeading: "ഈ പദങ്ങളുടെ അർത്ഥം",
    rtiSectionTitle: "വിവരാവകാശ (RTI Sec. 6) അപേക്ഷ തയ്യാറാക്കുക",
    copyRti: "RTI കരട് പകർത്തുക",
    copied: "പകർത്തി",
    openPortal: "ഔദ്യോഗിക RTI പോർട്ടൽ തുറക്കുക",
    reportPothole: "റോഡ് / കുഴി പരാതി (PWD4U)",
    layerNames: {
      "rain-radar": "തത്സമയ ജില്ലാ കാലാവസ്ഥ",
      "live-flights": "തത്സമയ വിമാനങ്ങൾ",
      "live-satellites": "തത്സമയ ഉപഗ്രഹങ്ങൾ (Starlink · ISRO · ISS)",
      "live-trains": "റെയിൽ പാതകൾ, സ്റ്റേഷനുകൾ & ട്രെയിനുകൾ",
      airports: "കേരള വിമാനത്താവളങ്ങൾ (4)",
      maritime: "തുറമുഖങ്ങൾ, കപ്പലുകൾ & വാട്ടർ മെട്രോ (31)",
      seamarks: "ലൈറ്റ്ഹൗസുകളും കപ്പൽപ്പാതയും (13)",
      ksrtc: "KSRTC ബസ് ഡിപ്പോകൾ (14 · 463 സ്റ്റോപ്പുകൾ)",
      lsgi: "പഞ്ചായത്ത് & കോർപറേഷൻ (1,034)",
      taluks: "റവന്യൂ താലൂക്കുകൾ (78)",
      nilaavu: "നിലാവ് LED തെരുവുവിളക്കുകൾ",
      "pwd-roads": "PWD റോഡ് വാറന്റി (8,921)",
      "nhai-highways": "ദേശീയപാത: NH-66 / NH-544",
      "kiifb-corridors": "കിഫ്ബി റോഡ് നവീകരണം (699)",
      "kiifb-projects": "സ്കൂൾ, ആശുപത്രി & പ്രവൃത്തികൾ (3,267)",
      "public-industry": "സോളാർ, മാലിന്യ & PSU പ്ലാന്റ് (22)",
      universities: "പൊതു സർവകലാശാലകളും കോളേജുകളും (50)",
      ecology: "മിയാവാക്കി വനങ്ങൾ & മണ്ണ് (10)",
      forests: "വനഭൂമി, ഗോത്ര ഊരുകൾ & വന്യജീവി (21)",
      "forest-fires": "തത്സമയ കാട്ടുതീ നിരീക്ഷണം (NASA FIRMS)",
      festivals: "ദേവസ്വം & സർക്കാർ സ്ഥാപനങ്ങൾ (10)",
      "ai-cameras": "സേഫ് കേരള AI ക്യാമറകൾ (696)",
      dams: "അണക്കെട്ടുകളും ജലസംഭരണികളും (38)",
      landslides: "ഉരുൾപൊട്ടൽ സാധ്യതാ മേഖലകൾ (212)",
    },
    layerHelp: {
      "rain-radar": "14 ജില്ലകളിലെ തത്സമയ മേഘാവരണവും ആനിമേറ്റഡ് മഴ റഡാറും.",
      "live-flights": "കേരള ആകാശത്തെ വിമാനങ്ങളുടെ തത്സമയ ഉയരവും വേഗവും റൂട്ടും.",
      "live-satellites": "കേരളത്തിന് മുകളിലൂടെ കടന്നുപോകുന്ന സ്റ്റാർലിങ്ക്, ISRO, ISS, കാലാവസ്ഥാ ഉപഗ്രഹങ്ങൾ.",
      "live-trains": "കേരളത്തിലെ റെയിൽ പാതകളും 34 സ്റ്റേഷനുകളും IST ടൈംടേബിൾ ട്രെയിനുകളും.",
      airports: "തിരുവനന്തപുരം (TRV), കൊച്ചി (COK), കോഴിക്കോട് (CCJ), കണ്ണൂർ (CNN) അന്താരാഷ്ട്ര വിമാനത്താവളങ്ങൾ.",
      maritime: "വിഴിഞ്ഞം, കൊച്ചി, കൊല്ലം, ബേപ്പൂർ, വാട്ടർ മെട്രോ & ജെട്ടികൾ.",
      seamarks: "13 DGLL ലൈറ്റ്ഹൗസുകൾ, കപ്പൽപ്പാത & ഓപ്പൺസീമാപ്പ്.",
      ksrtc: "14 ജില്ലാ KSRTC സ്വിഫ്റ്റ് ഡിപ്പോകളും 24,944 റൂട്ടുകളും.",
      lsgi: "ഗ്രാമപഞ്ചായത്ത്, നഗരസഭ, കോർപറേഷൻ അതിർത്തികൾ.",
      taluks: "ഭൂനികുതി, തഹസിൽദാർ & എന്റെ ഭൂമി റീസർവേ താലൂക്കുകൾ.",
      nilaavu: "ഓരോ ജില്ലയിലും നിലാവ് എൽ.ഇ.ഡി തെരുവുവിളക്ക് പുരോഗതി.",
      "pwd-roads": "കരാർ വാറന്റി (DLP) ഉള്ളവയും മറ്റ് പൊതുമരാമത്ത് റോഡുകളും.",
      "nhai-highways": "കേന്ദ്ര NHAI ആറുവരി പാതകൾ (പഴയ NH-47, NH-66, NH-544).",
      "kiifb-corridors": "കിഫ്ബി റോഡ് നവീകരണവും ചെലവഴിച്ച തുകയും.",
      "kiifb-projects": "സ്കൂൾ, ആശുപത്രി, കുടിവെള്ള, പാലം പൊതുപ്രവൃത്തികൾ.",
      "public-industry": "കാസർഗോഡ്/NTPC/CIAL സോളാർ, മാലിന്യ & PSU ഫാക്ടറികൾ.",
      universities: "സംസ്ഥാന/കേന്ദ്ര സർവകലാശാലകൾ, IIT/NIT (REC)/IIM/IISER/IIST, 14 ഗവ. മെഡിക്കൽ & 10 ഗവ. എൻജി. കോളേജുകൾ.",
      ecology: "മിയാവാക്കി വനങ്ങൾ, വിത്ത് ബാങ്കുകൾ & മണ്ണ് ഗവേഷണ കേന്ദ്രങ്ങൾ.",
      forests: "സംരക്ഷിത വനങ്ങൾ, ഗോത്ര സമൂഹ വനാവകാശ മേഖലകൾ, അതിർത്തി ഓഡിറ്റ് & വന്യജീവി മേഖല.",
      "forest-fires": "കേരളത്തിലെ 7 ദിവസത്തെ NASA FIRMS VIIRS 375m / MODIS ഉപഗ്രഹ താപ-തീ സൂചനകൾ.",
      festivals: "നിയമപരമായ ദേവസ്വം ബോർഡുകളും സർക്കാർ പൊതുസ്ഥാപനങ്ങളും.",
      "ai-cameras": "മോട്ടോർ വാഹന വകുപ്പിന്റെ AI ക്യാമറകളും വേഗപ്പരിധിയും.",
      dams: "മുല്ലപ്പെരിയാർ നിരീക്ഷണവും 37 കെ.എസ്.ഇ.ബി/ജലസേചന അണക്കെട്ടുകളും.",
      landslides: "പശ്ചിമഘട്ട GSI ഭൂസങ്കേത് & KSDMA ഉരുൾപൊട്ടൽ മേഖലകൾ.",
    },
  },
};
