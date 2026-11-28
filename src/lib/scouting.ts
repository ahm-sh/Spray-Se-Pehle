/**
 * Official pest scouting data for the outbreak map.
 *
 * Source: Directorate General Pest Warning & Quality Control of Pesticides Punjab,
 * "Weekly Pest Scouting Report of Cotton Crop, 1st week Oct 2026", summary table:
 * % of scouted spots ABOVE the economic threshold (ETL) per tehsil, and CLCV % spots.
 *
 * Coordinates are approximate tehsil-town centres (for display only).
 */

export const SCOUTING_SOURCE =
  "Punjab Pest Warning & Quality Control of Pesticides: Weekly Pest Scouting Report, cotton, 1st week Oct 2026 (% of scouted spots above ETL)";
export const SCOUTING_WEEK = "1st week Oct 2026";

export const MAP_PESTS = ["whitefly", "jassid", "mealybug", "pinkBollworm", "clcv"] as const;
export type MapPest = (typeof MAP_PESTS)[number];

export const MAP_PEST_LABELS: Record<MapPest, { en: string; ur: string }> = {
  whitefly: { en: "Whitefly", ur: "سفید مکھی" },
  jassid: { en: "Jassid", ur: "سبز تیلا" },
  mealybug: { en: "Mealybug", ur: "ملی بگ" },
  pinkBollworm: { en: "Pink bollworm", ur: "گلابی سنڈی" },
  clcv: { en: "Leaf curl virus", ur: "پتہ مروڑ وائرس" },
};

export interface TehsilReport {
  tehsil: string;
  lat: number;
  lon: number;
  spotsVisited: number;
  /** % of spots above ETL (CLCV: % spots with incidence). */
  whitefly: number;
  jassid: number;
  mealybug: number;
  pinkBollworm: number;
  clcv: number;
}

// [tehsil, lat, lon, spots, whitefly, jassid, mealybug, pinkBollworm, clcv]
type Row = [string, number, number, number, number, number, number, number, number];

const ROWS: Row[] = [
  ["Multan", 30.1575, 71.5249, 78, 0, 0, 5.1, 11.5, 0],
  ["Shujabad", 29.8803, 71.2939, 87, 0, 0, 8.0, 5.7, 0],
  ["Jalalpur Pirwala", 29.5051, 71.2224, 101, 0, 0, 5.9, 5.9, 0],
  ["Khanewal", 30.3017, 71.9321, 61, 0, 0, 1.6, 0, 0],
  ["Jahanian", 30.0337, 71.8164, 59, 0, 0, 0, 0, 0],
  ["Kabirwala", 30.404, 71.866, 30, 0, 0, 0, 3.3, 0],
  ["Mian Channu", 30.4405, 72.3549, 59, 0, 0, 3.4, 1.7, 1.7],
  ["Vehari", 30.0445, 72.3556, 77, 0, 0, 1.3, 1.3, 0],
  ["Mailsi", 29.8, 72.175, 70, 0, 0, 2.9, 2.9, 0],
  ["Burewala", 30.158, 72.6817, 50, 0, 0, 2.0, 0, 0],
  ["Lodhran", 29.5339, 71.6324, 189, 0, 0, 3.2, 2.1, 0],
  ["Dunyapur", 29.8019, 71.7436, 116, 0, 0, 6.0, 1.7, 0],
  ["Kahror Pacca", 29.623, 71.9157, 58, 0, 0, 0, 1.7, 0],
  ["Sahiwal", 30.6682, 73.1114, 70, 0, 0, 1.4, 0, 0],
  ["Chichawatni", 30.53, 72.6917, 28, 0, 0, 0, 0, 0],
  ["Pakpattan", 30.3436, 73.3889, 29, 0, 0, 6.9, 0, 3.4],
  ["Arifwala", 30.2906, 73.0653, 58, 0, 0, 1.7, 0, 0],
  ["Okara", 30.8081, 73.4458, 22, 0, 0, 0, 0, 0],
  ["Renala Khurd", 30.879, 73.598, 30, 0, 3.3, 0, 0, 0],
  ["Depalpur", 30.67, 73.65, 19, 0, 0, 0, 0, 0],
  ["Bahawalpur", 29.3956, 71.6836, 137, 0, 0, 13.1, 1.5, 0],
  ["Ahmadpur East", 29.1432, 71.2577, 132, 0, 0, 15.9, 0, 1.5],
  ["Yazman", 29.1212, 71.7446, 100, 2.0, 0, 17.0, 3.0, 0],
  ["Hasilpur", 29.6922, 72.5465, 120, 1.7, 0, 5.8, 0.8, 0.8],
  ["Bahawalnagar", 29.9987, 73.2527, 110, 0, 0, 0, 0, 0],
  ["Haroonabad", 29.61, 73.136, 105, 0, 0, 1.9, 0, 0],
  ["Fort Abbas", 29.1925, 72.8541, 115, 0.9, 0, 4.3, 1.7, 0],
  ["Minchinabad", 30.13, 73.57, 30, 0, 0, 0, 0, 0],
  ["Chishtian", 29.7969, 72.8575, 72, 0, 0, 2.8, 0, 0],
  ["Rahim Yar Khan", 28.4202, 70.2952, 80, 0, 0, 6.3, 2.5, 0],
  ["Khanpur", 28.6461, 70.6567, 112, 4.5, 0, 8.0, 2.7, 0],
  ["Liaquatpur", 28.931, 70.9512, 120, 0.8, 0, 4.2, 0.8, 0],
  ["Sadiqabad", 28.3007, 70.1302, 138, 3.6, 0, 4.3, 1.4, 0],
  ["D.G. Khan", 30.0561, 70.6348, 135, 0.7, 0, 5.2, 0, 0],
  ["Taunsa", 30.7048, 70.6505, 120, 0, 0, 3.3, 0, 0],
  ["Kot Chutta", 29.8945, 70.656, 105, 0, 0, 4.8, 0, 0],
  ["Muzaffargarh", 30.0703, 71.1933, 120, 0, 0, 4.2, 1.7, 0.8],
  ["Kot Addu", 30.47, 70.967, 120, 0, 0, 2.5, 1.7, 0],
  ["Alipur", 29.382, 70.911, 120, 0, 0, 3.3, 1.7, 0],
  ["Jatoi", 29.519, 70.844, 120, 0, 0, 4.2, 0.8, 0],
  ["Layyah", 30.9693, 70.9428, 55, 3.6, 0, 3.6, 0, 0],
  ["Chaubara", 31.133, 71.487, 90, 0, 0, 1.1, 1.1, 1.1],
  ["Karor Lal Esan", 31.2246, 70.9511, 133, 0, 0, 2.3, 2.3, 0],
  ["Rajanpur", 29.1044, 70.3301, 78, 0, 0, 0, 0, 0],
  ["Jampur", 29.642, 70.595, 35, 0, 0, 0, 0, 0],
  ["Rojhan", 28.687, 69.953, 10, 0, 0, 0, 0, 0],
  ["Jhang", 31.2681, 72.3181, 15, 0, 0, 6.7, 0, 0],
  ["Athara Hazari", 31.45, 72.12, 13, 0, 0, 7.7, 0, 0],
  ["Ahmadpur Sial", 30.678, 71.746, 11, 0, 0, 0, 0, 0],
  ["Shorkot", 30.835, 72.075, 2, 0, 0, 0, 0, 0],
  ["Toba Tek Singh", 30.9709, 72.4826, 38, 0, 0, 2.6, 0, 0],
  ["Gojra", 31.149, 72.6866, 6, 0, 0, 0, 0, 0],
  ["Pir Mahal", 30.766, 72.437, 24, 0, 0, 0, 0, 0],
  ["Samundri", 31.064, 72.958, 21, 0, 0, 0, 0, 0],
  ["Tandlianwala", 31.033, 73.133, 16, 0, 0, 0, 0, 0],
  ["Mianwali", 32.5839, 71.537, 107, 0.9, 0, 1.9, 0, 0],
  ["Piplan", 32.286, 71.357, 95, 0, 0, 2.1, 1.1, 1.1],
  ["Bhakkar", 31.6253, 71.0657, 42, 0, 0, 2.4, 2.4, 2.4],
  ["Mankera", 31.387, 71.444, 35, 0, 0, 0, 5.7, 2.9],
  ["Kallur Kot", 32.155, 71.265, 39, 0, 0, 2.6, 7.7, 5.1],
  ["Darya Khan", 31.784, 71.105, 40, 0, 0, 2.5, 2.5, 2.5],
];

export const OFFICIAL_SCOUTING: TehsilReport[] = ROWS.map(
  ([tehsil, lat, lon, spotsVisited, whitefly, jassid, mealybug, pinkBollworm, clcv]) => ({
    tehsil,
    lat,
    lon,
    spotsVisited,
    whitefly,
    jassid,
    mealybug,
    pinkBollworm,
    clcv,
  }),
);

/** Tehsils ranked by hot-spot % for one pest (highest first), excluding zeros. */
export function hotspots(pest: MapPest, limit = 5): TehsilReport[] {
  return OFFICIAL_SCOUTING.filter((t) => t[pest] > 0)
    .sort((a, b) => b[pest] - a[pest])
    .slice(0, limit);
}
