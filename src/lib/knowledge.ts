/**
 * The knowledge base. Every number the bot ever says comes from this file,
 * never from the AI model. Each entry names its source. A value that could not
 * be verified from a Pakistani official source is left empty, and the bot then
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
  "cotton_mealybug",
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

export interface Advice {
  en: string;
  ur: string;
}

export interface Problem {
  id: ProblemId;
  crop: Crop;
  kind: ProblemKind;
  nameEn: string;
  nameUr: string;
  /** null = no count threshold applies (virus, fungus, "on appearance") or none verified yet. */
  threshold: Threshold | null;
  /**
   * official: count-based threshold above.
   * on_appearance: official rule is to control as soon as it is seen (no count).
   * not_applicable: virus / disease handled by its own logic. missing: not verified.
   */
  thresholdStatus: "official" | "on_appearance" | "not_applicable" | "missing";
  /** What kind of chemical treats it, if any. Used by the bottle check. */
  chemicalClass: ChemicalClass | null;
  /** Recommended active ingredients from a Pakistani source. Empty = none verified. */
  chemicals: Chemical[];
  chemicalsSource?: string;
  /** Official non-chemical measures (traps, biological control, crop care). */
  nonChemical?: Advice;
  /** For a virus: the insect that spreads it, which is what can be managed. */
  vector?: ProblemId;
  /** Short visual description used to steer the image model. */
  visualSigns: string;
}

/** Values checked against the live page on 28 Nov 2026 (cotton and wheat tables). */
const PUNJAB_ETL =
  "Agriculture Department Punjab, Pest Warning & Quality Control of Pesticides: Economic Threshold Levels (agripunjab.gov.pk/pw_economic), checked 28 Nov 2026";

/**
 * Directorate General Pest Warning & Quality Control of Pesticides Punjab, Lahore:
 * Weekly Pest Scouting Report of Cotton Crop, 1st week Oct 2026, "Cotton Pest Management Advisory".
 * Active-ingredient names are spelled correctly here (the PDF has typos such as
 * "Diofenthuran", "Profenofox") so that bottle labels can be matched.
 */
const PW_COTTON_ADVISORY_OCT_2026 =
  "Punjab Pest Warning & Quality Control of Pesticides, Weekly Pest Scouting Report (cotton), 1st week Oct 2026: Cotton Pest Management Advisory, doses per acre";

const SUCKING_PEST_ADVICE: Advice = {
  en: "Official advice: scout twice a week; yellow sticky traps, 15-20 per acre, replaced every 15 days; Chrysoperla (lacewing) cards, 20 per acre; avoid excess nitrogen fertiliser; light, more frequent irrigation.",
  ur: "سرکاری مشورہ: ہفتے میں دو بار معائنہ کریں؛ پیلے چپکنے والے کارڈ 15 سے 20 فی ایکڑ لگائیں اور ہر 15 دن بعد بدلیں؛ کرائیسوپرلا (فائدہ مند کیڑے) کے 20 کارڈ فی ایکڑ؛ نائٹروجن کھاد زیادہ نہ ڈالیں؛ ہلکا اور جلدی جلدی پانی دیں۔",
};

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
      { activeIngredient: "Pyrifluquinazon", doseEn: "20% WG, 200 g per acre" },
      { activeIngredient: "Spirotetramat", doseEn: "240 SC, 125 ml per acre (with adjuvant)" },
      { activeIngredient: "Flonicamid", doseEn: "50% DF, 80 g per acre" },
      { activeIngredient: "Flonicamid + Spirotetramat", doseEn: "18 WP, 200 g per acre" },
      { activeIngredient: "Dinotefuran + Spirotetramat", doseEn: "20% SC, 250 ml per acre" },
      { activeIngredient: "Abamectin + Flonicamid", doseEn: "15.6% WG, 350 g per acre" },
      { activeIngredient: "Pyriproxyfen + Spirotetramat", doseEn: "24% SC, 200 ml per acre" },
      { activeIngredient: "Pyriproxyfen", doseEn: "10.8 EC, 500 ml per acre" },
      { activeIngredient: "Diafenthiuron", doseEn: "500 SC, 200 ml per acre" },
      { activeIngredient: "Cyantraniliprole + Diafenthiuron", doseEn: "48 SC, 300 ml per acre" },
    ],
    chemicalsSource: `${PW_COTTON_ADVISORY_OCT_2026}. Research note: South Punjab whitefly shows resistance to flonicamid and spirotetramat.`,
    nonChemical: SUCKING_PEST_ADVICE,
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
    chemicals: [
      { activeIngredient: "Dinotefuran", doseEn: "20% SG, 100 g per acre" },
      { activeIngredient: "Flonicamid", doseEn: "50% WDG, 60 g per acre" },
      { activeIngredient: "Flupyradifurone", doseEn: "200 SL, 300 ml per acre" },
      { activeIngredient: "Pymetrozine + Dinotefuran", doseEn: "60% WG, 100 g per acre" },
    ],
    chemicalsSource: PW_COTTON_ADVISORY_OCT_2026,
    nonChemical: SUCKING_PEST_ADVICE,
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
    chemicals: [
      { activeIngredient: "Spinetoram", doseEn: "120 SC, 60 ml per acre" },
      { activeIngredient: "Chlorfenapyr", doseEn: "360 SC, 75 ml per acre" },
      { activeIngredient: "Isocycloseram", doseEn: "100 DC, 280 ml per acre" },
      { activeIngredient: "Abamectin + Thiamethoxam", doseEn: "108 SC, 500 ml per acre" },
      { activeIngredient: "Spinosad + Chlorfenapyr", doseEn: "37.5% SC, 125 ml per acre" },
    ],
    chemicalsSource: PW_COTTON_ADVISORY_OCT_2026,
    nonChemical: SUCKING_PEST_ADVICE,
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
    chemicals: [
      { activeIngredient: "Spinetoram", doseEn: "120 SC, 100-120 ml per acre" },
      { activeIngredient: "Gamma-cyhalothrin", doseEn: "60 CS, 100 ml per acre" },
      { activeIngredient: "Chlorantraniliprole + Lambda-cyhalothrin", doseEn: "150 ZC, 160 ml per acre" },
      { activeIngredient: "Lambda-cyhalothrin", doseEn: "2.5 EC, 330 ml per acre" },
      { activeIngredient: "Triazophos", doseEn: "40 EC, 1000 ml per acre" },
      { activeIngredient: "Deltamethrin + Triazophos", doseEn: "36 EC, 500-600 ml per acre" },
      { activeIngredient: "Bifenthrin", doseEn: "10 EC, 250 ml per acre" },
      { activeIngredient: "Beta-cyhalothrin + Triazophos", doseEn: "41.7% EC, 400 ml per acre" },
      { activeIngredient: "Lufenuron + Indoxacarb + Triazophos", doseEn: "43.6% EC, 750-1000 ml per acre" },
      { activeIngredient: "Cyantraniliprole + Lufenuron", doseEn: "40 SC, 80 ml per acre" },
    ],
    chemicalsSource: PW_COTTON_ADVISORY_OCT_2026,
    nonChemical: {
      en: "Official advice: scout twice a week; pheromone traps, 1-2 per acre to monitor or 9-12 per acre to control, capsules replaced every 15 days; at first infestation, Trichogramma cards, 20 per acre, every 15 days.",
      ur: "سرکاری مشورہ: ہفتے میں دو بار معائنہ کریں؛ جنسی پھندے (فیرومون ٹریپ) نگرانی کے لیے 1 سے 2 فی ایکڑ اور کنٹرول کے لیے 9 سے 12 فی ایکڑ، کیپسول ہر 15 دن بعد بدلیں؛ حملے کے شروع میں ٹرائیکوگراما کے 20 کارڈ فی ایکڑ، ہر 15 دن بعد۔",
    },
    visualSigns:
      "Pinkish caterpillars (up to 1 cm) INSIDE opened green cotton bolls or seeds; small exit holes on bolls; 'rosette' flowers with petals stuck together.",
  },
  cotton_mealybug: {
    id: "cotton_mealybug",
    crop: "cotton",
    kind: "insect",
    nameEn: "Cotton mealybug",
    nameUr: "سفید جوں (ملی بگ)",
    // Official ETL: "On Appearance"
    threshold: null,
    thresholdStatus: "on_appearance",
    chemicalClass: "insecticide",
    chemicals: [
      { activeIngredient: "Profenofos", doseEn: "50 EC, 800 ml per acre" },
      { activeIngredient: "Malathion", doseEn: "57% EC, 500 ml per acre" },
      { activeIngredient: "Sulfoxaflor", doseEn: "50% WG 40-50 g or 240 SC 80-100 ml per acre" },
      { activeIngredient: "Cypermethrin + Profenofos", doseEn: "440 EC, 500 ml per acre" },
    ],
    chemicalsSource: PW_COTTON_ADVISORY_OCT_2026,
    visualSigns:
      "White, cottony, waxy, oval soft-bodied insects clustered on stems, shoots, leaf undersides or bolls; white powdery wax, sticky honeydew and black sooty mould; plants may be stunted.",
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
    nonChemical: {
      en: "Official advice: remove weeds along field bunds and water channels (they host whitefly and the virus); for crop health, foliar spray of 250 g zinc sulphate (33%), 250 g borax and 300 g magnesium sulphate in 100 litres of water.",
      ur: "سرکاری مشورہ: کھیت کے بنوں اور کھالوں کے ساتھ جڑی بوٹیاں تلف کریں (یہ سفید مکھی اور وائرس کو پناہ دیتی ہیں)؛ فصل کی صحت کے لیے 100 لیٹر پانی میں 250 گرام زنک سلفیٹ (33%)، 250 گرام بوریکس اور 300 گرام میگنیشیم سلفیٹ کا سپرے کریں۔",
    },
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
export const RECHECK_SOURCE = "Agriculture Department Punjab advisory: regular pest scouting twice a week.";

/** Agriculture Department Punjab toll-free helplines (agripunjab.gov.pk/node/690), 8am-8pm. */
export const HELPLINES = ["0800-15000", "0800-29000"];

export function getProblem(id: ProblemId): Problem {
  return PROBLEMS[id];
}

export function isProblemId(value: string): value is ProblemId {
  return (PROBLEM_IDS as readonly string[]).includes(value);
}
