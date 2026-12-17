import { KERALA_RAIL_LEG_PATHS } from "./keralaRailPaths";

export interface RailStation {
  code: string;
  name: string;
  nameMl: string;
  district: string;
  lat: number;
  lon: number;
}

export interface TrainStop {
  station: string; // IR station code
  min: number; // IST minutes from 00:00 (can exceed 1440 for overnight runs)
}

export type TrainCategory = "Vande Bharat" | "Jan Shatabdi" | "Rajdhani" | "Superfast" | "Express";

export interface KeralaTrainSchedule {
  number: string;
  name: string;
  nameMl: string;
  category: TrainCategory;
  source: string;
  destination: string;
  stops: TrainStop[];
}

export interface LiveScheduledTrain {
  number: string;
  name: string;
  nameMl: string;
  category: TrainCategory;
  source: string;
  destination: string;
  lat: number;
  lon: number;
  heading: number;
  prevStation: string;
  prevStationName: string;
  nextStation: string;
  nextStationName: string;
  nextEtaIst: string;
  segmentPct: number;
  stops: Array<{ code: string; name: string; nameMl: string; timeIst: string; passed: boolean }>;
}

export const KERALA_RAIL_STATIONS: RailStation[] = [
  { code: "MAQ", name: "Mangaluru Central", nameMl: "മംഗളൂരു സെൻട്രൽ", district: "Kasaragod Border", lat: 12.8622, lon: 74.8423 },
  { code: "KGQ", name: "Kasaragod", nameMl: "കാസർഗോഡ്", district: "Kasaragod", lat: 12.49130, lon: 74.98763 },
  { code: "KZE", name: "Kanhangad", nameMl: "കാഞ്ഞങ്ങാട്", district: "Kasaragod", lat: 12.3177, lon: 75.0867 },
  { code: "PAY", name: "Payyannur", nameMl: "പയ്യന്നൂർ", district: "Kannur", lat: 12.09108, lon: 75.19465 },
  { code: "CAN", name: "Kannur", nameMl: "കണ്ണൂർ", district: "Kannur", lat: 11.87150, lon: 75.36844 },
  { code: "TLY", name: "Thalassery", nameMl: "തലശ്ശേരി", district: "Kannur", lat: 11.75375, lon: 75.49246 },
  { code: "BDJ", name: "Vadakara", nameMl: "വടകര", district: "Kozhikode", lat: 11.59395, lon: 75.58703 },
  { code: "CLT", name: "Kozhikode", nameMl: "കോഴിക്കോട്", district: "Kozhikode", lat: 11.2470, lon: 75.7804 },
  { code: "TIR", name: "Tirur", nameMl: "തിരൂർ", district: "Malappuram", lat: 10.9163, lon: 75.9218 },
  { code: "KTU", name: "Kuttippuram", nameMl: "കുറ്റിപ്പുറം", district: "Malappuram", lat: 10.8442, lon: 76.0341 },
  { code: "NIL", name: "Nilambur Road", nameMl: "നിലമ്പൂർ റോഡ്", district: "Malappuram", lat: 11.27989, lon: 76.25311 },
  { code: "SRR", name: "Shoranur Jn", nameMl: "ഷൊർണൂർ ജംഗ്ഷൻ", district: "Palakkad", lat: 10.7586, lon: 76.2711 },
  { code: "OTP", name: "Ottappalam", nameMl: "ഒറ്റപ്പാലം", district: "Palakkad", lat: 10.76981, lon: 76.37771 },
  { code: "PGT", name: "Palakkad Jn", nameMl: "പാലക്കാട് ജംഗ്ഷൻ", district: "Palakkad", lat: 10.79933, lon: 76.63760 },
  { code: "TCR", name: "Thrissur", nameMl: "തൃശ്ശൂർ", district: "Thrissur", lat: 10.5176, lon: 76.2081 },
  { code: "GUV", name: "Guruvayur", nameMl: "ഗുരുവായൂർ", district: "Thrissur", lat: 10.59726, lon: 76.04592 },
  { code: "CKI", name: "Chalakudy", nameMl: "ചാലക്കുടി", district: "Thrissur", lat: 10.30238, lon: 76.32156 },
  { code: "AFK", name: "Angamaly", nameMl: "അങ്കമാലി", district: "Ernakulam", lat: 10.18353, lon: 76.37792 },
  { code: "AWY", name: "Aluva", nameMl: "ആലുവ", district: "Ernakulam", lat: 10.1076, lon: 76.3570 },
  { code: "ERN", name: "Ernakulam Town", nameMl: "എറണാകുളം ടൗൺ", district: "Ernakulam", lat: 9.99121, lon: 76.28662 },
  { code: "ERS", name: "Ernakulam Jn", nameMl: "എറണാകുളം ജംഗ്ഷൻ", district: "Ernakulam", lat: 9.96862, lon: 76.28946 },
  { code: "SRTL", name: "Cherthala", nameMl: "ചേർത്തല", district: "Alappuzha", lat: 9.69070, lon: 76.32600 },
  { code: "ALLP", name: "Alappuzha", nameMl: "ആലപ്പുഴ", district: "Alappuzha", lat: 9.48633, lon: 76.32171 },
  { code: "KTYM", name: "Kottayam", nameMl: "കോട്ടയം", district: "Kottayam", lat: 9.59483, lon: 76.53175 },
  { code: "TRVL", name: "Tiruvalla", nameMl: "തിരുവല്ല", district: "Pathanamthitta", lat: 9.39257, lon: 76.57985 },
  { code: "CNGR", name: "Chengannur", nameMl: "ചെങ്ങന്നൂർ", district: "Alappuzha", lat: 9.31828, lon: 76.60853 },
  { code: "MVLK", name: "Mavelikara", nameMl: "മാവേലിക്കര", district: "Alappuzha", lat: 9.23965, lon: 76.54572 },
  { code: "KYJ", name: "Kayankulam Jn", nameMl: "കായംകുളം ജംഗ്ഷൻ", district: "Alappuzha", lat: 9.18130, lon: 76.51210 },
  { code: "KPY", name: "Karunagappally", nameMl: "കരുനാഗപ്പള്ളി", district: "Kollam", lat: 9.06523, lon: 76.54464 },
  { code: "QLN", name: "Kollam Jn", nameMl: "കൊല്ലം ജംഗ്ഷൻ", district: "Kollam", lat: 8.8857, lon: 76.5950 },
  { code: "PUU", name: "Punalur", nameMl: "പുനലൂർ", district: "Kollam", lat: 9.02271, lon: 76.91644 },
  { code: "VAK", name: "Varkala Sivagiri", nameMl: "വർക്കല ശിവഗിരി", district: "Thiruvananthapuram", lat: 8.74064, lon: 76.72313 },
  { code: "TVC", name: "Thiruvananthapuram Central", nameMl: "തിരുവനന്തപുരം സെൻട്രൽ", district: "Thiruvananthapuram", lat: 8.4875, lon: 76.9525 },
  { code: "NYY", name: "Neyyattinkara", nameMl: "നെയ്യാറ്റിൻകര", district: "Thiruvananthapuram", lat: 8.41006, lon: 77.08163 },
];

const STATION_MAP = new Map<string, RailStation>(KERALA_RAIL_STATIONS.map((s) => [s.code, s]));

const hm = (h: number, m: number): number => h * 60 + m;

/**
 * Curated Southern Railway Kerala corridor timetables (IST) spanning 24h day & night
 * so active trains glide smoothly along Kerala's rail spines at any hour.
 */
export const KERALA_TRAINS: KeralaTrainSchedule[] = [
  {
    number: "20631",
    name: "Mangaluru–TVC Vande Bharat",
    nameMl: "മംഗളൂരു–തിരുവനന്തപുരം വന്ദേ ഭാരത്",
    category: "Vande Bharat",
    source: "Mangaluru Central (MAQ)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "MAQ", min: hm(6, 25) },
      { station: "KGQ", min: hm(7, 2) },
      { station: "CAN", min: hm(7, 57) },
      { station: "CLT", min: hm(8, 57) },
      { station: "TIR", min: hm(9, 24) },
      { station: "SRR", min: hm(10, 0) },
      { station: "TCR", min: hm(10, 40) },
      { station: "ERS", min: hm(11, 50) },
      { station: "ALLP", min: hm(12, 42) },
      { station: "QLN", min: hm(13, 45) },
      { station: "TVC", min: hm(15, 5) },
    ],
  },
  {
    number: "20632",
    name: "TVC–Mangaluru Vande Bharat",
    nameMl: "തിരുവനന്തപുരം–മംഗളൂരു വന്ദേ ഭാരത്",
    category: "Vande Bharat",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "Mangaluru Central (MAQ)",
    stops: [
      { station: "TVC", min: hm(16, 5) },
      { station: "QLN", min: hm(16, 55) },
      { station: "ALLP", min: hm(17, 57) },
      { station: "ERS", min: hm(18, 50) },
      { station: "TCR", min: hm(19, 42) },
      { station: "SRR", min: hm(20, 17) },
      { station: "TIR", min: hm(20, 54) },
      { station: "CLT", min: hm(21, 25) },
      { station: "CAN", min: hm(22, 26) },
      { station: "KGQ", min: hm(23, 25) },
      { station: "MAQ", min: hm(24, 40) },
    ],
  },
  {
    number: "20633",
    name: "Kasaragod–TVC Vande Bharat",
    nameMl: "കാസർഗോഡ്–തിരുവനന്തപുരം വന്ദേ ഭാരത്",
    category: "Vande Bharat",
    source: "Kasaragod (KGQ)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "KGQ", min: hm(14, 30) },
      { station: "CAN", min: hm(15, 28) },
      { station: "CLT", min: hm(16, 28) },
      { station: "SRR", min: hm(17, 28) },
      { station: "TCR", min: hm(18, 3) },
      { station: "ERN", min: hm(19, 17) },
      { station: "KTYM", min: hm(20, 0) },
      { station: "CNGR", min: hm(20, 32) },
      { station: "QLN", min: hm(21, 18) },
      { station: "TVC", min: hm(22, 35) },
    ],
  },
  {
    number: "20634",
    name: "TVC–Kasaragod Vande Bharat",
    nameMl: "തിരുവനന്തപുരം–കാസർഗോഡ് വന്ദേ ഭാരത്",
    category: "Vande Bharat",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "Kasaragod (KGQ)",
    stops: [
      { station: "TVC", min: hm(5, 20) },
      { station: "QLN", min: hm(6, 7) },
      { station: "CNGR", min: hm(6, 55) },
      { station: "KTYM", min: hm(7, 27) },
      { station: "ERN", min: hm(8, 17) },
      { station: "TCR", min: hm(9, 22) },
      { station: "SRR", min: hm(9, 58) },
      { station: "CLT", min: hm(11, 3) },
      { station: "CAN", min: hm(12, 3) },
      { station: "KGQ", min: hm(13, 25) },
    ],
  },
  {
    number: "12075",
    name: "Kozhikode–TVC Jan Shatabdi",
    nameMl: "കോഴിക്കോട്–തിരുവനന്തപുരം ജനശതാബ്ദി",
    category: "Jan Shatabdi",
    source: "Kozhikode (CLT)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "CLT", min: hm(13, 45) },
      { station: "TIR", min: hm(14, 20) },
      { station: "SRR", min: hm(15, 10) },
      { station: "TCR", min: hm(15, 50) },
      { station: "ERS", min: hm(17, 25) },
      { station: "SRTL", min: hm(18, 13) },
      { station: "ALLP", min: hm(18, 35) },
      { station: "KYJ", min: hm(19, 17) },
      { station: "QLN", min: hm(20, 0) },
      { station: "VAK", min: hm(20, 25) },
      { station: "TVC", min: hm(21, 25) },
    ],
  },
  {
    number: "12076",
    name: "TVC–Kozhikode Jan Shatabdi",
    nameMl: "തിരുവനന്തപുരം–കോഴിക്കോട് ജനശതാബ്ദി",
    category: "Jan Shatabdi",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "Kozhikode (CLT)",
    stops: [
      { station: "TVC", min: hm(5, 55) },
      { station: "VAK", min: hm(6, 30) },
      { station: "QLN", min: hm(6, 53) },
      { station: "KYJ", min: hm(7, 30) },
      { station: "ALLP", min: hm(8, 12) },
      { station: "SRTL", min: hm(8, 34) },
      { station: "ERS", min: hm(9, 25) },
      { station: "TCR", min: hm(10, 40) },
      { station: "SRR", min: hm(11, 25) },
      { station: "TIR", min: hm(12, 8) },
      { station: "CLT", min: hm(12, 55) },
    ],
  },
  {
    number: "12081",
    name: "Kannur–TVC Jan Shatabdi",
    nameMl: "കണ്ണൂർ–തിരുവനന്തപുരം ജനശതാബ്ദി",
    category: "Jan Shatabdi",
    source: "Kannur (CAN)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "CAN", min: hm(4, 50) },
      { station: "TLY", min: hm(5, 10) },
      { station: "BDJ", min: hm(5, 30) },
      { station: "CLT", min: hm(6, 15) },
      { station: "TIR", min: hm(6, 50) },
      { station: "SRR", min: hm(7, 45) },
      { station: "TCR", min: hm(8, 25) },
      { station: "ERN", min: hm(9, 45) },
      { station: "KTYM", min: hm(10, 50) },
      { station: "TRVL", min: hm(11, 20) },
      { station: "CNGR", min: hm(11, 32) },
      { station: "KYJ", min: hm(12, 0) },
      { station: "QLN", min: hm(12, 42) },
      { station: "TVC", min: hm(14, 5) },
    ],
  },
  {
    number: "12082",
    name: "TVC–Kannur Jan Shatabdi",
    nameMl: "തിരുവനന്തപുരം–കണ്ണൂർ ജനശതാബ്ദി",
    category: "Jan Shatabdi",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "Kannur (CAN)",
    stops: [
      { station: "TVC", min: hm(14, 30) },
      { station: "QLN", min: hm(15, 25) },
      { station: "KYJ", min: hm(16, 4) },
      { station: "CNGR", min: hm(16, 28) },
      { station: "TRVL", min: hm(16, 40) },
      { station: "KTYM", min: hm(17, 10) },
      { station: "ERN", min: hm(18, 25) },
      { station: "TCR", min: hm(19, 45) },
      { station: "SRR", min: hm(20, 35) },
      { station: "TIR", min: hm(21, 18) },
      { station: "CLT", min: hm(22, 10) },
      { station: "BDJ", min: hm(22, 48) },
      { station: "TLY", min: hm(23, 8) },
      { station: "CAN", min: hm(23, 55) },
    ],
  },
  {
    number: "16301",
    name: "Shoranur–TVC Venad Express",
    nameMl: "ഷൊർണൂർ–തിരുവനന്തപുരം വേണാട് എക്സ്പ്രസ്",
    category: "Express",
    source: "Shoranur Jn (SRR)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "SRR", min: hm(14, 35) },
      { station: "TCR", min: hm(15, 20) },
      { station: "CKI", min: hm(15, 50) },
      { station: "AFK", min: hm(16, 12) },
      { station: "AWY", min: hm(16, 25) },
      { station: "ERN", min: hm(16, 55) },
      { station: "ERS", min: hm(17, 25) },
      { station: "KTYM", min: hm(18, 45) },
      { station: "TRVL", min: hm(19, 15) },
      { station: "CNGR", min: hm(19, 28) },
      { station: "MVLK", min: hm(19, 42) },
      { station: "KYJ", min: hm(19, 55) },
      { station: "QLN", min: hm(20, 45) },
      { station: "VAK", min: hm(21, 15) },
      { station: "TVC", min: hm(22, 15) },
    ],
  },
  {
    number: "16302",
    name: "TVC–Shoranur Venad Express",
    nameMl: "തിരുവനന്തപുരം–ഷൊർണൂർ വേണാട് എക്സ്പ്രസ്",
    category: "Express",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "Shoranur Jn (SRR)",
    stops: [
      { station: "TVC", min: hm(5, 25) },
      { station: "VAK", min: hm(6, 5) },
      { station: "QLN", min: hm(6, 35) },
      { station: "KYJ", min: hm(7, 25) },
      { station: "MVLK", min: hm(7, 38) },
      { station: "CNGR", min: hm(7, 52) },
      { station: "TRVL", min: hm(8, 5) },
      { station: "KTYM", min: hm(8, 38) },
      { station: "ERS", min: hm(10, 5) },
      { station: "ERN", min: hm(10, 25) },
      { station: "AWY", min: hm(10, 48) },
      { station: "AFK", min: hm(11, 2) },
      { station: "CKI", min: hm(11, 22) },
      { station: "TCR", min: hm(11, 55) },
      { station: "SRR", min: hm(12, 45) },
    ],
  },
  {
    number: "16649",
    name: "Parasuram Express (MAQ→TVC)",
    nameMl: "പരശുറാം എക്സ്പ്രസ്",
    category: "Express",
    source: "Mangaluru Central (MAQ)",
    destination: "Kanyakumari (via TVC)",
    stops: [
      { station: "MAQ", min: hm(5, 5) },
      { station: "KGQ", min: hm(5, 45) },
      { station: "KZE", min: hm(6, 5) },
      { station: "PAY", min: hm(6, 30) },
      { station: "CAN", min: hm(7, 15) },
      { station: "TLY", min: hm(7, 38) },
      { station: "BDJ", min: hm(8, 5) },
      { station: "CLT", min: hm(8, 55) },
      { station: "TIR", min: hm(9, 40) },
      { station: "KTU", min: hm(10, 2) },
      { station: "SRR", min: hm(11, 15) },
      { station: "TCR", min: hm(12, 0) },
      { station: "AWY", min: hm(13, 0) },
      { station: "ERN", min: hm(13, 35) },
      { station: "KTYM", min: hm(15, 25) },
      { station: "CNGR", min: hm(16, 12) },
      { station: "KYJ", min: hm(16, 40) },
      { station: "QLN", min: hm(17, 30) },
      { station: "TVC", min: hm(18, 55) },
      { station: "NYY", min: hm(19, 25) },
    ],
  },
  {
    number: "16650",
    name: "Parasuram Express (TVC→MAQ)",
    nameMl: "പരശുറാം എക്സ്പ്രസ് (മംഗളൂരു)",
    category: "Express",
    source: "Kanyakumari (via TVC)",
    destination: "Mangaluru Central (MAQ)",
    stops: [
      { station: "NYY", min: hm(5, 40) },
      { station: "TVC", min: hm(6, 15) },
      { station: "QLN", min: hm(7, 25) },
      { station: "KYJ", min: hm(8, 12) },
      { station: "CNGR", min: hm(8, 40) },
      { station: "KTYM", min: hm(9, 30) },
      { station: "ERN", min: hm(11, 5) },
      { station: "AWY", min: hm(11, 35) },
      { station: "TCR", min: hm(12, 35) },
      { station: "SRR", min: hm(13, 55) },
      { station: "KTU", min: hm(14, 30) },
      { station: "TIR", min: hm(14, 55) },
      { station: "CLT", min: hm(15, 45) },
      { station: "BDJ", min: hm(16, 30) },
      { station: "TLY", min: hm(16, 55) },
      { station: "CAN", min: hm(17, 25) },
      { station: "PAY", min: hm(18, 0) },
      { station: "KZE", min: hm(18, 25) },
      { station: "KGQ", min: hm(18, 50) },
      { station: "MAQ", min: hm(20, 45) },
    ],
  },
  {
    number: "16629",
    name: "Malabar Express (TVC→MAQ)",
    nameMl: "മലബാർ എക്സ്പ്രസ്",
    category: "Express",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "Mangaluru Central (MAQ)",
    stops: [
      { station: "TVC", min: hm(18, 40) },
      { station: "VAK", min: hm(19, 15) },
      { station: "QLN", min: hm(19, 55) },
      { station: "KYJ", min: hm(20, 45) },
      { station: "CNGR", min: hm(21, 12) },
      { station: "KTYM", min: hm(22, 5) },
      { station: "ERN", min: hm(23, 55) },
      { station: "TCR", min: hm(25, 25) },
      { station: "SRR", min: hm(26, 40) },
      { station: "TIR", min: hm(27, 45) },
      { station: "CLT", min: hm(28, 45) },
      { station: "CAN", min: hm(30, 35) },
      { station: "KGQ", min: hm(32, 10) },
      { station: "MAQ", min: hm(33, 55) },
    ],
  },
  {
    number: "16630",
    name: "Malabar Express (MAQ→TVC)",
    nameMl: "മലബാർ എക്സ്പ്രസ് (തിരുവനന്തപുരം)",
    category: "Express",
    source: "Mangaluru Central (MAQ)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "MAQ", min: hm(18, 15) },
      { station: "KGQ", min: hm(19, 5) },
      { station: "CAN", min: hm(20, 50) },
      { station: "CLT", min: hm(22, 40) },
      { station: "TIR", min: hm(23, 35) },
      { station: "SRR", min: hm(24, 55) },
      { station: "TCR", min: hm(25, 50) },
      { station: "ERN", min: hm(27, 25) },
      { station: "KTYM", min: hm(29, 0) },
      { station: "CNGR", min: hm(29, 55) },
      { station: "KYJ", min: hm(30, 25) },
      { station: "QLN", min: hm(31, 20) },
      { station: "TVC", min: hm(33, 0) },
    ],
  },
  {
    number: "16603",
    name: "Maveli Express (MAQ→TVC)",
    nameMl: "മാവേലി എക്സ്പ്രസ്",
    category: "Express",
    source: "Mangaluru Central (MAQ)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "MAQ", min: hm(17, 30) },
      { station: "KGQ", min: hm(18, 15) },
      { station: "CAN", min: hm(19, 50) },
      { station: "CLT", min: hm(21, 25) },
      { station: "TIR", min: hm(22, 10) },
      { station: "SRR", min: hm(23, 25) },
      { station: "TCR", min: hm(24, 15) },
      { station: "ERS", min: hm(25, 55) },
      { station: "ALLP", min: hm(27, 0) },
      { station: "KYJ", min: hm(27, 50) },
      { station: "QLN", min: hm(28, 40) },
      { station: "TVC", min: hm(30, 20) },
    ],
  },
  {
    number: "16604",
    name: "Maveli Express (TVC→MAQ)",
    nameMl: "മാവേലി എക്സ്പ്രസ് (മംഗളൂരു)",
    category: "Express",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "Mangaluru Central (MAQ)",
    stops: [
      { station: "TVC", min: hm(19, 25) },
      { station: "QLN", min: hm(20, 28) },
      { station: "KYJ", min: hm(21, 10) },
      { station: "ALLP", min: hm(21, 55) },
      { station: "ERS", min: hm(23, 25) },
      { station: "TCR", min: hm(24, 48) },
      { station: "SRR", min: hm(25, 55) },
      { station: "TIR", min: hm(26, 40) },
      { station: "CLT", min: hm(27, 35) },
      { station: "CAN", min: hm(29, 5) },
      { station: "KGQ", min: hm(30, 15) },
      { station: "MAQ", min: hm(31, 15) },
    ],
  },
  {
    number: "12625",
    name: "Kerala Superfast (TVC→NDLS)",
    nameMl: "കേരള എക്സ്പ്രസ് (ഡൽഹി)",
    category: "Superfast",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "New Delhi (NDLS)",
    stops: [
      { station: "TVC", min: hm(12, 30) },
      { station: "QLN", min: hm(13, 25) },
      { station: "KYJ", min: hm(14, 5) },
      { station: "CNGR", min: hm(14, 28) },
      { station: "KTYM", min: hm(15, 10) },
      { station: "ERN", min: hm(16, 25) },
      { station: "AWY", min: hm(16, 52) },
      { station: "TCR", min: hm(17, 45) },
      { station: "OTP", min: hm(18, 45) },
      { station: "PGT", min: hm(19, 25) },
    ],
  },
  {
    number: "12626",
    name: "Kerala Superfast (NDLS→TVC)",
    nameMl: "കേരള എക്സ്പ്രസ് (തിരുവനന്തപുരം)",
    category: "Superfast",
    source: "New Delhi (NDLS)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "PGT", min: hm(14, 15) },
      { station: "OTP", min: hm(14, 50) },
      { station: "TCR", min: hm(15, 45) },
      { station: "AWY", min: hm(16, 40) },
      { station: "ERN", min: hm(17, 15) },
      { station: "KTYM", min: hm(18, 25) },
      { station: "CNGR", min: hm(19, 10) },
      { station: "KYJ", min: hm(19, 35) },
      { station: "QLN", min: hm(20, 20) },
      { station: "TVC", min: hm(21, 55) },
    ],
  },
  {
    number: "16349",
    name: "Rajya Rani Express (TVC→NIL)",
    nameMl: "രാജ്യറാണി എക്സ്പ്രസ് (നിലമ്പൂർ)",
    category: "Express",
    source: "Thiruvananthapuram Central (TVC)",
    destination: "Nilambur Road (NIL)",
    stops: [
      { station: "TVC", min: hm(20, 50) },
      { station: "QLN", min: hm(21, 55) },
      { station: "KTYM", min: hm(23, 50) },
      { station: "ERN", min: hm(25, 10) },
      { station: "TCR", min: hm(26, 35) },
      { station: "SRR", min: hm(27, 45) },
      { station: "NIL", min: hm(29, 35) },
    ],
  },
  {
    number: "16350",
    name: "Rajya Rani Express (NIL→TVC)",
    nameMl: "രാജ്യറാണി എക്സ്പ്രസ് (തിരുവനന്തപുരം)",
    category: "Express",
    source: "Nilambur Road (NIL)",
    destination: "Thiruvananthapuram Central (TVC)",
    stops: [
      { station: "NIL", min: hm(21, 30) },
      { station: "SRR", min: hm(23, 5) },
      { station: "TCR", min: hm(23, 55) },
      { station: "ERN", min: hm(25, 25) },
      { station: "KTYM", min: hm(26, 40) },
      { station: "QLN", min: hm(28, 35) },
      { station: "TVC", min: hm(30, 15) },
    ],
  },
  {
    number: "16791",
    name: "Palaruvi Express (PGT→PUU)",
    nameMl: "പാലരുവി എക്സ്പ്രസ്",
    category: "Express",
    source: "Palakkad Jn (PGT)",
    destination: "Tirunelveli (via Punalur)",
    stops: [
      { station: "PGT", min: hm(16, 5) },
      { station: "OTP", min: hm(16, 35) },
      { station: "TCR", min: hm(17, 35) },
      { station: "AWY", min: hm(18, 35) },
      { station: "ERN", min: hm(19, 5) },
      { station: "KTYM", min: hm(20, 30) },
      { station: "CNGR", min: hm(21, 20) },
      { station: "QLN", min: hm(22, 40) },
      { station: "PUU", min: hm(24, 5) },
    ],
  },
  {
    number: "16127",
    name: "Chennai–Guruvayur Express",
    nameMl: "ചെന്നൈ–ഗുരുവായൂർ എക്സ്പ്രസ്",
    category: "Express",
    source: "Chennai Egmore (MS)",
    destination: "Guruvayur (GUV)",
    stops: [
      { station: "TVC", min: hm(23, 15) },
      { station: "QLN", min: hm(24, 25) },
      { station: "ALLP", min: hm(25, 55) },
      { station: "ERS", min: hm(27, 20) },
      { station: "TCR", min: hm(28, 55) },
      { station: "GUV", min: hm(29, 45) },
    ],
  },
];

function formatIstMinutes(totalMin: number): string {
  const m = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} IST`;
}

function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = Math.PI / 180;
  const dLon = (lon2 - lon1) * toRad;
  const y = Math.sin(dLon) * Math.cos(lat2 * toRad);
  const x =
    Math.cos(lat1 * toRad) * Math.sin(lat2 * toRad) -
    Math.sin(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.cos(dLon);
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

/**
 * Computes live IST timetable-interpolated positions for all currently running Kerala trains.
 * Handles overnight wrap cleanly (e.g., 02:30 IST matches 26:30 on an overnight run).
 */
export function computeActiveKeralaTrains(nowMs = Date.now()): LiveScheduledTrain[] {
  // Convert UTC ms to IST (UTC+5:30 = +330 min)
  const istTotalMin = (((nowMs / 60000 + 330) % 1440) + 1440) % 1440;
  const active: LiveScheduledTrain[] = [];

  for (const train of KERALA_TRAINS) {
    if (train.stops.length < 2) continue;
    const firstMin = train.stops[0]!.min;
    const lastMin = train.stops[train.stops.length - 1]!.min;

    // Check current day window and previous-day overnight tail
    let queryMin: number | null = null;
    if (istTotalMin >= firstMin && istTotalMin <= lastMin) {
      queryMin = istTotalMin;
    } else if (lastMin > 1440 && istTotalMin + 1440 >= firstMin && istTotalMin + 1440 <= lastMin) {
      queryMin = istTotalMin + 1440;
    }
    if (queryMin === null) continue;

    // Locate active segment
    let segIdx = 0;
    for (let i = 0; i < train.stops.length - 1; i++) {
      if (queryMin >= train.stops[i]!.min && queryMin <= train.stops[i + 1]!.min) {
        segIdx = i;
        break;
      }
    }

    const sA = STATION_MAP.get(train.stops[segIdx]!.station);
    const sB = STATION_MAP.get(train.stops[segIdx + 1]!.station);
    if (!sA || !sB) continue;

    const span = Math.max(1, train.stops[segIdx + 1]!.min - train.stops[segIdx]!.min);
    const frac = Math.min(1, Math.max(0, (queryMin - train.stops[segIdx]!.min) / span));
    const snapped = interpolateAlongRailTrack(sA, sB, frac);

    active.push({
      number: train.number,
      name: train.name,
      nameMl: train.nameMl,
      category: train.category,
      source: train.source,
      destination: train.destination,
      lat: snapped.lat,
      lon: snapped.lon,
      heading: snapped.heading,
      prevStation: sA.code,
      prevStationName: sA.name,
      nextStation: sB.code,
      nextStationName: sB.name,
      nextEtaIst: formatIstMinutes(train.stops[segIdx + 1]!.min),
      segmentPct: Math.round(frac * 100),
      stops: train.stops.map((st, idx) => {
        const meta = STATION_MAP.get(st.station);
        return {
          code: st.station,
          name: meta?.name ?? st.station,
          nameMl: meta?.nameMl ?? st.station,
          timeIst: formatIstMinutes(st.min),
          passed: idx <= segIdx,
        };
      }),
    });
  }

  return active;
}

export function buildKeralaStationsGeoJson() {
  return {
    type: "FeatureCollection" as const,
    features: KERALA_RAIL_STATIONS.map((s) => ({
      type: "Feature" as const,
      properties: {
        code: s.code,
        name: s.name,
        name_ml: s.nameMl,
        district: s.district,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [s.lon, s.lat],
      },
    })),
  };
}

export function getStationScheduledTrains(stationCode: string): Array<{
  number: string;
  name: string;
  nameMl: string;
  category: TrainCategory;
  source: string;
  destination: string;
  timeIst: string;
  minOfDay: number;
}> {
  const code = stationCode.toUpperCase();
  const rows: Array<{
    number: string;
    name: string;
    nameMl: string;
    category: TrainCategory;
    source: string;
    destination: string;
    timeIst: string;
    minOfDay: number;
  }> = [];
  for (const train of KERALA_TRAINS) {
    const stop = train.stops.find((st) => st.station === code);
    if (!stop) continue;
    const mod = ((stop.min % 1440) + 1440) % 1440;
    const hh = Math.floor(mod / 60);
    const mm = mod % 60;
    rows.push({
      number: train.number,
      name: train.name,
      nameMl: train.nameMl,
      category: train.category,
      source: train.source,
      destination: train.destination,
      timeIst: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} IST`,
      minOfDay: mod,
    });
  }
  return rows.sort((a, b) => a.minOfDay - b.minOfDay);
}

function interpolateAlongRailTrack(
  sA: RailStation,
  sB: RailStation,
  frac: number,
): { lat: number; lon: number; heading: number } {
  const forwardKey = sA.code < sB.code ? `${sA.code}-${sB.code}` : `${sB.code}-${sA.code}`;
  const rawPts = KERALA_RAIL_LEG_PATHS[forwardKey];
  if (!rawPts || rawPts.length < 2) {
    return {
      lat: sA.lat + (sB.lat - sA.lat) * frac,
      lon: sA.lon + (sB.lon - sA.lon) * frac,
      heading: Math.round(bearingDeg(sA.lat, sA.lon, sB.lat, sB.lon)),
    };
  }
  const pts = sA.code < sB.code ? rawPts : [...rawPts].reverse();
  const cumDist: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const [lon1, lat1] = pts[i - 1]!;
    const [lon2, lat2] = pts[i]!;
    const dx = (lon2 - lon1) * Math.cos(((lat1 + lat2) * Math.PI) / 360);
    const dy = lat2 - lat1;
    total += Math.hypot(dx, dy);
    cumDist.push(total);
  }
  if (total <= 1e-9) {
    return { lat: sA.lat, lon: sA.lon, heading: Math.round(bearingDeg(sA.lat, sA.lon, sB.lat, sB.lon)) };
  }
  const target = total * Math.min(1, Math.max(0, frac));
  let idx = 0;
  while (idx < cumDist.length - 2 && cumDist[idx + 1]! < target) {
    idx += 1;
  }
  const segLen = Math.max(1e-9, cumDist[idx + 1]! - cumDist[idx]!);
  const localT = Math.min(1, Math.max(0, (target - cumDist[idx]!) / segLen));
  const [lon1, lat1] = pts[idx]!;
  const [lon2, lat2] = pts[idx + 1]!;
  return {
    lon: lon1 + (lon2 - lon1) * localT,
    lat: lat1 + (lat2 - lat1) * localT,
    heading: Math.round(bearingDeg(lat1, lon1, lat2, lon2)),
  };
}

export interface KeralaRailSecurityInfo {
  grpStation: string;
  grpStationMl: string;
  grpLandline: string;
  rpfDivision: string;
  rpfDivisionMl: string;
  rpfControlLandline: string;
  railAlertHelpline: string;
  railMadad: string;
  rpfHelpline: string;
}

const GRP_STATION_BY_CODE: Record<string, { name: string; nameMl: string; landline: string; div: "TVC" | "PGT" }> = {
  NYY: { name: "Thiruvananthapuram Railway PS (GRP)", nameMl: "തിരുവനന്തപുരം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0471-2331258", div: "TVC" },
  TVC: { name: "Thiruvananthapuram Railway PS (GRP)", nameMl: "തിരുവനന്തപുരം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0471-2331258", div: "TVC" },
  VAK: { name: "Thiruvananthapuram Railway PS (GRP)", nameMl: "തിരുവനന്തപുരം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0471-2331258", div: "TVC" },
  QLN: { name: "Kollam Railway PS (GRP)", nameMl: "കൊല്ലം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0474-2748073", div: "TVC" },
  KPY: { name: "Kollam Railway PS (GRP)", nameMl: "കൊല്ലം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0474-2748073", div: "TVC" },
  KYJ: { name: "Kollam Railway PS (GRP)", nameMl: "കൊല്ലം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0474-2748073", div: "TVC" },
  PUU: { name: "Punalur Railway PS (GRP)", nameMl: "പുനലൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0475-2222333", div: "TVC" },
  MVLK: { name: "Kottayam Railway PS (GRP)", nameMl: "കോട്ടയം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0481-2562628", div: "TVC" },
  CNGR: { name: "Kottayam Railway PS (GRP)", nameMl: "കോട്ടയം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0481-2562628", div: "TVC" },
  TRVL: { name: "Kottayam Railway PS (GRP)", nameMl: "കോട്ടയം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0481-2562628", div: "TVC" },
  KTYM: { name: "Kottayam Railway PS (GRP)", nameMl: "കോട്ടയം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0481-2562628", div: "TVC" },
  ALLP: { name: "Ernakulam Railway PS (GRP)", nameMl: "എറണാകുളം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0484-2376359", div: "TVC" },
  SRTL: { name: "Ernakulam Railway PS (GRP)", nameMl: "എറണാകുളം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0484-2376359", div: "TVC" },
  ERS: { name: "Ernakulam Railway PS (GRP)", nameMl: "എറണാകുളം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0484-2376359", div: "TVC" },
  ERN: { name: "Ernakulam Railway PS (GRP)", nameMl: "എറണാകുളം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0484-2376359", div: "TVC" },
  AWY: { name: "Ernakulam Railway PS (GRP)", nameMl: "എറണാകുളം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0484-2376359", div: "TVC" },
  AFK: { name: "Ernakulam Railway PS (GRP)", nameMl: "എറണാകുളം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0484-2376359", div: "TVC" },
  CKI: { name: "Ernakulam Railway PS (GRP)", nameMl: "എറണാകുളം റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0484-2376359", div: "TVC" },
  TCR: { name: "Shoranur Railway PS (GRP)", nameMl: "ഷൊർണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0466-2222410", div: "TVC" },
  GUV: { name: "Shoranur Railway PS (GRP)", nameMl: "ഷൊർണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0466-2222410", div: "TVC" },
  SRR: { name: "Shoranur Railway PS (GRP)", nameMl: "ഷൊർണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0466-2222410", div: "PGT" },
  NIL: { name: "Shoranur Railway PS (GRP)", nameMl: "ഷൊർണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0466-2222410", div: "PGT" },
  KTU: { name: "Shoranur Railway PS (GRP)", nameMl: "ഷൊർണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0466-2222410", div: "PGT" },
  TIR: { name: "Shoranur Railway PS (GRP)", nameMl: "ഷൊർണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0466-2222410", div: "PGT" },
  OTP: { name: "Palakkad Railway PS (GRP)", nameMl: "പാലക്കാട് റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0491-2555218", div: "PGT" },
  PGT: { name: "Palakkad Railway PS (GRP)", nameMl: "പാലക്കാട് റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0491-2555218", div: "PGT" },
  CLT: { name: "Kozhikode Railway PS (GRP)", nameMl: "കോഴിക്കോട് റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0495-2703499", div: "PGT" },
  BDJ: { name: "Kozhikode Railway PS (GRP)", nameMl: "കോഴിക്കോട് റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0495-2703499", div: "PGT" },
  TLY: { name: "Kannur Railway PS (GRP)", nameMl: "കണ്ണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0497-2705018", div: "PGT" },
  CAN: { name: "Kannur Railway PS (GRP)", nameMl: "കണ്ണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0497-2705018", div: "PGT" },
  PAY: { name: "Kannur Railway PS (GRP)", nameMl: "കണ്ണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0497-2705018", div: "PGT" },
  KZE: { name: "Kannur Railway PS (GRP)", nameMl: "കണ്ണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0497-2705018", div: "PGT" },
  KGQ: { name: "Kannur Railway PS (GRP)", nameMl: "കണ്ണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0497-2705018", div: "PGT" },
  MAQ: { name: "Kannur Railway PS (GRP)", nameMl: "കണ്ണൂർ റെയിൽവേ പോലീസ് സ്റ്റേഷൻ", landline: "0497-2705018", div: "PGT" },
};

/**
 * Returns strictly official institutional Kerala Police GRP station & Southern Railway RPF
 * control room landlines for the train's nearest active station (zero personal mobile numbers).
 */
export function getKeralaRailSecurityInfo(stationCode: string): KeralaRailSecurityInfo {
  const hit = GRP_STATION_BY_CODE[stationCode] ?? GRP_STATION_BY_CODE.ERS!;
  const isPgt = hit.div === "PGT";
  return {
    grpStation: hit.name,
    grpStationMl: hit.nameMl,
    grpLandline: hit.landline,
    rpfDivision: isPgt ? "RPF Control Room · Palakkad Division" : "RPF Control Room · Thiruvananthapuram Division",
    rpfDivisionMl: isPgt ? "RPF കൺട്രോൾ റൂം · പാലക്കാട് ഡിവിഷൻ" : "RPF കൺട്രോൾ റൂം · തിരുവനന്തപുരം ഡിവിഷൻ",
    rpfControlLandline: isPgt ? "0491-2553636" : "0471-2330502",
    railAlertHelpline: "9846200100",
    railMadad: "139",
    rpfHelpline: "182",
  };
}
