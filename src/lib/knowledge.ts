/**
 * The knowledge base. Every number the bot ever says comes from this file,
 * never from the AI model. Each entry names its source. A value that could not
 * be verified from a Pakistani official source is left null, and the bot then
 * tells the farmer to follow the official advisory instead of inventing one.
 */

export type Crop = "cotton" | "wheat";
export type ProblemKind = "insect" | "virus" | "fungus";
export type ChemicalClass = "insecticide" | "fungicide";

export const PROBLEM_IDS = [
  "cotton_whitefly",
  "cotton_jassid",
  "cotton_thrips",
  "cotton_pink_bollworm",
  "cotton_leaf_curl_virus",
  "wheat_yellow_rust",
  "wheat_brown_rust",
  "wheat_aphid",
] as const;
export type ProblemId = (typeof PROBLEM_IDS)[number];

export interface Threshold {
  /** Economic threshold level: at or above this count, spraying is justified. */
  value: number;
  unitEn: string;
  unitUr: string;
  /** The counting question we ask the farmer. */
  questionEn: string;
  questionUr: string;
  noteEn?: string;
  source: string;
}

export interface Chemical {
  activeIngredient: string;
  /** Dose exactly as published by the source; omitted when not published. */
  doseEn?: string;
}

export interface Problem {
  id: ProblemId;
  crop: Crop;
  kind: ProblemKind;
  nameEn: string;
  nameUr: string;
  /** null = no count threshold applies (virus, fungus) or none verified yet. */
  threshold: Threshold | null;
  thresholdStatus: "official" | "not_applicable" | "missing";
  /** What kind of chemical treats it, if any. Used by the bottle check. */
  chemicalClass: ChemicalClass | null;
  /** Recommended active ingredients from a Pakistani source. Empty = none verified. */
  chemicals: Chemical[];
  chemicalsSource?: string;
  /** For a virus: the insect that spreads it, which is what can be managed. */
  vector?: ProblemId;
  /** Short visual description used to steer the image model. */
  visualSigns: string;
}

/** Values checked against the live page on 28 Nov 2026 (cotton and wheat tables). */
const PUNJAB_ETL =
  "Agriculture Department Punjab, Pest Warning & Quality Control of Pesticides: Economic Threshold Levels (agripunjab.gov.pk/pw_economic), checked 28 Nov 2026";

export const PROBLEMS: Record<ProblemId, Problem> = {
  cotton_whitefly: {
    id: "cotton_whitefly",
    crop: "cotton",
    kind: "insect",
    nameEn: "Whitefly",
    nameUr: "سفید مکھی",
    threshold: {
      value: 5,
      unitEn: "adults or nymphs per leaf",
      unitUr: "بالغ یا بچے فی پتہ",
      questionEn: "Turn a few leaves over. How many whiteflies (adults or nymphs) under one leaf, on average?",
      questionUr: "چند پتے الٹ کر دیکھیں۔ ایک پتے کے نیچے اوسطاً کتنی سفید مکھیاں (بالغ یا بچے) ہیں؟",
      source: PUNJAB_ETL,
    },
    thresholdStatus: "official",
    chemicalClass: "insecticide",
    chemicals: [
      { activeIngredient: "Spirotetramat", doseEn: "125 ml per 100 L water" },
      { activeIngredient: "Pyriproxyfen", doseEn: "400 ml per 100 L water" },
      { activeIngredient: "Buprofezin", doseEn: "500-600 g per 100 L water" },
      { activeIngredient: "Diafenthiuron", doseEn: "200 ml per 100 L water" },
      { activeIngredient: "Flonicamid", doseEn: "80 g in 100 L water per acre" },
      { activeIngredient: "Pyrifluquinazon", doseEn: "200 g in 100 L water per acre" },
    ],
    chemicalsSource:
      "Cotton Research Institute Multan (AARI) FAQs; CCRI Multan director via APP (Aug 2026). Note: South Punjab whitefly shows resistance to flonicamid and spirotetramat.",
    visualSigns:
      "Tiny (1-2 mm) white, moth-like winged insects and flat oval pale nymphs on the UNDERSIDE of cotton leaves; sticky honeydew, black sooty mould on leaves.",
  },
  cotton_jassid: {
    id: "cotton_jassid",
    crop: "cotton",
    kind: "insect",
    nameEn: "Jassid (leafhopper)",
    nameUr: "سبز تیلا",
    threshold: {
      value: 1,
      unitEn: "adult or nymph per leaf",
      unitUr: "بالغ یا بچہ فی پتہ",
      questionEn: "Turn a few leaves over. Is there at least 1 jassid (small green hopper) per leaf, on average?",
      questionUr: "چند پتے الٹ کر دیکھیں۔ کیا اوسطاً ہر پتے پر کم از کم 1 سبز تیلا ہے؟",
      source: PUNJAB_ETL,
    },
    thresholdStatus: "official",
    chemicalClass: "insecticide",
    chemicals: [],
    visualSigns:
      "Small (2-3 mm) pale green wedge-shaped hoppers that walk sideways on leaf undersides; leaf edges turn yellow then reddish-brown and curl DOWNWARD ('hopper burn').",
  },
  cotton_thrips: {
    id: "cotton_thrips",
    crop: "cotton",
    kind: "insect",
    nameEn: "Thrips",
    nameUr: "تھرپس",
    threshold: {
      value: 8,
      unitEn: "per leaf (official range 8-10)",
      unitUr: "فی پتہ (سرکاری حد 8 سے 10)",
      questionEn: "Turn a few leaves over. How many thrips (tiny slender insects) per leaf, on average?",
      questionUr: "چند پتے الٹ کر دیکھیں۔ ایک پتے پر اوسطاً کتنے تھرپس (بہت چھوٹے، پتلے کیڑے) ہیں؟",
      noteEn: "Official threshold is 8-10 per leaf; we use the lower bound.",
      source: PUNJAB_ETL,
    },
    thresholdStatus: "official",
    chemicalClass: "insecticide",
    chemicals: [],
    visualSigns:
      "Very small (about 1 mm) slender yellowish or dark insects on leaf undersides; silvery or bronze shiny patches on the underside; leaves curl UPWARD and look crinkled.",
  },
  cotton_pink_bollworm: {
    id: "cotton_pink_bollworm",
    crop: "cotton",
    kind: "insect",
    nameEn: "Pink bollworm",
    nameUr: "گلابی سنڈی",
    threshold: {
      value: 5,
      unitEn: "larvae per 100 bolls",
      unitUr: "سنڈیاں فی 100 ٹینڈے",
      questionEn: "Open green bolls from different parts of the field. How many pink larvae per 100 bolls?",
      questionUr: "کھیت کے مختلف حصوں سے سبز ٹینڈے کھول کر دیکھیں۔ 100 ٹینڈوں میں کتنی گلابی سنڈیاں ہیں؟",
      source: PUNJAB_ETL,
    },
    thresholdStatus: "official",
    chemicalClass: "insecticide",
    chemicals: [],
    visualSigns:
      "Pinkish caterpillars (up to 1 cm) INSIDE opened green cotton bolls or seeds; small exit holes on bolls; 'rosette' flowers with petals stuck together.",
  },
  cotton_leaf_curl_virus: {
    id: "cotton_leaf_curl_virus",
    crop: "cotton",
    kind: "virus",
    nameEn: "Cotton leaf curl virus",
    nameUr: "پتہ مروڑ وائرس",
    threshold: null,
    thresholdStatus: "not_applicable",
    chemicalClass: null,
    chemicals: [],
    vector: "cotton_whitefly",
    visualSigns:
      "Cotton leaves curled upward or downward and cupped; thickened, darkened veins on the underside; small leaf-like outgrowths (enations) under the leaf; stunted plants. No insects need to be visible.",
  },
  wheat_yellow_rust: {
    id: "wheat_yellow_rust",
    crop: "wheat",
    kind: "fungus",
    nameEn: "Yellow (stripe) rust",
    nameUr: "زرد کنگی",
    threshold: null,
    thresholdStatus: "not_applicable",
    chemicalClass: "fungicide",
    chemicals: [
      { activeIngredient: "Tebuconazole" },
      { activeIngredient: "Propiconazole" },
      { activeIngredient: "Triadimefon" },
      { activeIngredient: "Trifloxystrobin + Tebuconazole" },
    ],
    chemicalsSource:
      "Agriculture Department Punjab advisory on wheat rust (Feb 2023): spray on disease-hit parts and consult agriculture officials.",
    visualSigns:
      "Bright yellow-orange powdery pustules arranged in STRIPES along the veins of wheat leaves; yellow powder rubs off on fingers.",
  },
  wheat_brown_rust: {
    id: "wheat_brown_rust",
    crop: "wheat",
    kind: "fungus",
    nameEn: "Brown (leaf) rust",
    nameUr: "بھوری کنگی",
    threshold: null,
    thresholdStatus: "not_applicable",
    chemicalClass: "fungicide",
    chemicals: [
      { activeIngredient: "Tebuconazole" },
      { activeIngredient: "Propiconazole" },
      { activeIngredient: "Triadimefon" },
      { activeIngredient: "Trifloxystrobin + Tebuconazole" },
    ],
    chemicalsSource:
      "Agriculture Department Punjab advisory on wheat rust (Feb 2023): spray on disease-hit parts and consult agriculture officials.",
    visualSigns:
      "Small round orange-brown powdery pustules SCATTERED randomly (not in stripes) on the upper surface of wheat leaves.",
  },
  wheat_aphid: {
    id: "wheat_aphid",
    crop: "wheat",
    kind: "insect",
    nameEn: "Wheat aphid",
    nameUr: "سست تیلا",
    threshold: {
      value: 25,
      unitEn: "aphids per tiller",
      unitUr: "تیلے فی شاخ (ٹلر)",
      questionEn: "Check shoots (tillers) in different parts of the field. How many aphids per tiller, on average?",
      questionUr: "کھیت کے مختلف حصوں میں گندم کی شاخیں (ٹلر) دیکھیں۔ ایک شاخ پر اوسطاً کتنے سست تیلے ہیں؟",
      source: PUNJAB_ETL,
    },
    thresholdStatus: "official",
    chemicalClass: "insecticide",
    chemicals: [],
    visualSigns:
      "Clusters of small soft-bodied green, yellowish or black insects on wheat leaves, stems or ears; sticky honeydew.",
  },
};

/** Days until the farmer should check again. Punjab advisory: scout at least twice a week. */
export const RECHECK_DAYS = 3;
export const RECHECK_SOURCE = "Agriculture Department Punjab advisory (Jun 2026): scout fields at least twice a week.";

/** Agriculture Department Punjab toll-free helplines (agripunjab.gov.pk/node/690), 8am-8pm. */
export const HELPLINES = ["0800-15000", "0800-29000"];

export function getProblem(id: ProblemId): Problem {
  return PROBLEMS[id];
}

export function isProblemId(value: string): value is ProblemId {
  return (PROBLEM_IDS as readonly string[]).includes(value);
}
