/**
 * Bottle check: compares what's printed on the pesticide the dealer offers with
 * what the diagnosed problem actually needs. Pure rules (no AI): the AI only
 * reads the label; knowledge.ts decides what is right.
 *
 * We check the LABEL, not the contents. Counterfeits can carry a correct label;
 * only a lab can test what's inside, and the reply always says so.
 */
import { HELPLINES, PROBLEMS, getProblem, type ChemicalClass, type ProblemId } from "./knowledge";
import type { Reply } from "./messages";
import type { LabelReading } from "./vision";

export type BottleStatus =
  /** Right class and an officially recommended active ingredient. */
  | "match"
  /** Right class, but we have no official list for this pest to confirm the product. */
  | "class_ok_unverified"
  /** Right class (or unknown), but the active ingredient isn't on the official list. */
  | "not_on_list"
  /** Wrong kind of chemical, e.g. an insecticide for a fungal rust. */
  | "wrong_class"
  /** Leaf curl virus: no spray cures it. */
  | "virus_no_cure"
  /** Leaf curl virus, but the bottle is a whitefly insecticide (useful only above the whitefly threshold). */
  | "virus_vector_chemical"
  /** Our verdict was "don't spray": no product is needed right now. */
  | "not_needed"
  /** We don't know what the crop problem is yet. */
  | "no_target"
  /** Couldn't read the label. */
  | "unreadable";

export interface BottleCheck {
  status: BottleStatus;
  /** Name of the official active ingredient the label matched, if any. */
  matched?: string;
  reply: Reply;
}

const CLASS_UR: Record<ChemicalClass | "herbicide" | "other" | "unknown", string> = {
  insecticide: "کیڑے مار زہر",
  fungicide: "فنگس کش زہر",
  herbicide: "جڑی بوٹی مار زہر",
  other: "دوسری قسم کی دوا",
  unknown: "نامعلوم قسم کی دوا",
};
const CLASS_EN: Record<ChemicalClass | "herbicide" | "other" | "unknown", string> = {
  insecticide: "an insecticide",
  fungicide: "a fungicide",
  herbicide: "a herbicide (weed killer)",
  other: "another kind of product",
  unknown: "a product of unknown type",
};

const ltr = (s: string) => `⁦${s}⁩`;
const HELPLINE_UR = HELPLINES.map(ltr).join(" / ");
const HELPLINE_EN = HELPLINES.join(" / ");

/** Pests whose whitefly in South Punjab has shown resistance to these actives (CRI/APP note in knowledge.ts). */
const RESISTANCE_NOTED = ["flonicamid", "spirotetramat"];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function labelHas(label: LabelReading, component: string): boolean {
  const c = norm(component);
  if (c.length < 4) return false;
  return label.active_ingredients.some((a) => {
    const x = norm(a);
    return x.length >= 4 && (x.includes(c) || c.includes(x));
  });
}

/** A listed chemical matches when every component of it (e.g. "A + B") is on the label. */
function matchesChemical(label: LabelReading, activeIngredient: string): boolean {
  return activeIngredient
    .split("+")
    .map((s) => s.trim())
    .filter(Boolean)
    .every((part) => labelHas(label, part));
}

/** The label's class, or one inferred from our official lists when the label doesn't say. */
export function effectiveClass(label: LabelReading): LabelReading["chemical_class"] {
  if (label.chemical_class !== "unknown") return label.chemical_class;
  for (const p of Object.values(PROBLEMS)) {
    if (p.chemicalClass && p.chemicals.some((c) => matchesChemical(label, c.activeIngredient))) return p.chemicalClass;
  }
  return "unknown";
}

function describe(label: LabelReading): { ur: string; en: string } {
  const actives = label.active_ingredients.length ? label.active_ingredients.join(" + ") : "?";
  const name = label.product_name ? `${label.product_name}, ` : "";
  return { ur: ltr(`${name}${actives}`), en: `${name}${actives}` };
}

const FOOTER: Pick<Reply, "ur" | "en"> = {
  ur: "ہم صرف لیبل پڑھتے ہیں؛ بوتل کے اندر کیا ہے یہ صرف لیبارٹری بتا سکتی ہے۔ ہم کوئی زہر نہیں بیچتے۔",
  en: "We only read the label; only a lab can test what's inside the bottle. We sell no pesticide.",
};

function registrationLine(label: LabelReading): { ur: string; en: string } | null {
  if (label.registration_number_visible) return null;
  return {
    ur: "⚠️ بوتل پر رجسٹریشن نمبر نظر نہیں آیا۔ جعلی زہر عام ہے: رجسٹرڈ اور سیل بند بوتل لیں اور رسید ضرور لیں۔",
    en: "⚠️ No registration number visible. Fake pesticides are common: buy a registered, sealed product and keep the receipt.",
  };
}

function compose(status: BottleStatus, lines: { ur: string; en: string }[], label: LabelReading | null, matched?: string): BottleCheck {
  const all = [...lines];
  if (label && status !== "unreadable" && status !== "not_needed") {
    const reg = registrationLine(label);
    if (reg) all.push(reg);
  }
  if (status !== "unreadable") all.push(FOOTER); // exactly once per reply
  return {
    status,
    matched,
    reply: { ur: all.map((l) => l.ur).join("\n"), en: all.map((l) => l.en).join("\n") },
  };
}

/**
 * @param problemId the problem diagnosed earlier in the conversation (null if none yet)
 * @param sprayNeeded false when our verdict for that problem was "don't spray"
 */
export function checkBottle(label: LabelReading, problemId: ProblemId | null, sprayNeeded = true): BottleCheck {
  if (!label.is_pesticide_label || label.confidence === "low" || (!label.active_ingredients.length && label.chemical_class === "unknown")) {
    return compose(
      "unreadable",
      [
        {
          ur: "لیبل پڑھا نہیں جا سکا۔ بوتل کے سامنے والے حصے کی قریب سے صاف تصویر بھیجیں جہاں دوا کا نام اور اجزاء لکھے ہوں۔",
          en: "We couldn't read the label. Send a close, sharp photo of the front of the bottle where the name and active ingredient are printed.",
        },
      ],
      label,
    );
  }

  const what = describe(label);
  const cls = effectiveClass(label);

  if (!problemId) {
    return compose(
      "no_target",
      [
        {
          ur: `یہ ${CLASS_UR[cls]} ہے: ${what.ur}۔\nپہلے متاثرہ پتے کی تصویر بھیجیں تاکہ ہم بتا سکیں کہ یہ صحیح دوا ہے یا نہیں۔`,
          en: `This is ${CLASS_EN[cls]}: ${what.en}.\nSend a photo of the affected leaf first, so we can tell whether it's the right product.`,
        },
      ],
      label,
    );
  }

  const p = getProblem(problemId);

  if (!sprayNeeded) {
    return compose(
      "not_needed",
      [
        {
          ur: `⛔ ابھی کوئی زہر نہ خریدیں۔ ${p.nameUr} نقصان کی سرکاری حد سے کم ہے، اس لیے یہ بوتل (${what.ur}) ابھی پیسے کا ضیاع ہے۔ چند دن بعد دوبارہ گنیں۔`,
          en: `⛔ Don't buy anything yet. ${p.nameEn} is below the official threshold, so this product (${what.en}) would be wasted money right now. Count again in a few days.`,
        },
      ],
      null,
    );
  }

  if (p.kind === "virus") {
    const vector = p.vector ? getProblem(p.vector) : null;
    const vectorMatch = vector?.chemicals.find((c) => matchesChemical(label, c.activeIngredient));
    if (vector && vectorMatch) {
      return compose(
        "virus_vector_chemical",
        [
          {
            ur: `⚠️ یہ بوتل (${what.ur}) وائرس کا علاج نہیں کرتی۔ یہ ${vector.nameUr} کا زہر ہے: صرف تب استعمال کریں جب ایک پتے پر ${vector.threshold?.value} یا زیادہ ${vector.nameUr} ہوں۔`,
            en: `⚠️ This product (${what.en}) does not cure the virus. It's a ${vector.nameEn} insecticide: use it only if there are ${vector.threshold?.value} or more ${vector.nameEn} per leaf.`,
          },
        ],
        label,
        vectorMatch.activeIngredient,
      );
    }
    return compose(
      "virus_no_cure",
      [
        {
          ur: `❌ ${p.nameUr} کا کوئی سپرے علاج نہیں۔ یہ بوتل (${what.ur}) وائرس ختم نہیں کرے گی، پیسے بچائیں۔`,
          en: `❌ No spray cures ${p.nameEn}. This product (${what.en}) won't remove the virus; save your money.`,
        },
      ],
      label,
    );
  }

  const expected = p.chemicalClass;
  if (expected && cls !== "unknown" && cls !== expected) {
    const fix =
      expected === "fungicide"
        ? {
            ur: `${p.nameUr} ایک فنگس (پھپھوندی) کی بیماری ہے، اس پر کیڑے مار یا کوئی اور زہر کام نہیں کرتا۔ دکاندار سے فنگس کش زہر مانگیں${p.chemicals.length ? `: ${ltr(p.chemicals.map((c) => c.activeIngredient).join(", "))}` : ""}۔`,
            en: `${p.nameEn} is a fungal disease; an insecticide or other product won't work. Ask the dealer for a fungicide${p.chemicals.length ? `: ${p.chemicals.map((c) => c.activeIngredient).join(", ")}` : ""}.`,
          }
        : {
            ur: `${p.nameUr} ایک کیڑا ہے، اس کے لیے کیڑے مار زہر چاہیے۔`,
            en: `${p.nameEn} is an insect pest; it needs an insecticide.`,
          };
    return compose(
      "wrong_class",
      [
        {
          ur: `❌ یہ غلط دوا ہے! یہ ${CLASS_UR[cls]} ہے (${what.ur})۔`,
          en: `❌ Wrong product! This is ${CLASS_EN[cls]} (${what.en}).`,
        },
        fix,
      ],
      label,
    );
  }

  if (p.chemicals.length) {
    const matched = p.chemicals.find((c) => matchesChemical(label, c.activeIngredient));
    if (matched) {
      const lines = [
        {
          ur: `✅ یہ صحیح دوا لگتی ہے: ${ltr(matched.activeIngredient)} ${p.nameUr} کے لیے سرکاری سفارش میں شامل ہے۔\nمقدار بوتل کے رجسٹرڈ لیبل کے مطابق رکھیں۔`,
          en: `✅ This looks like the right product: ${matched.activeIngredient} is officially recommended for ${p.nameEn}.\nUse the dose on the registered label.`,
        },
      ];
      if (p.id === "cotton_whitefly" && RESISTANCE_NOTED.includes(norm(matched.activeIngredient))) {
        lines.push({
          ur: "نوٹ: جنوبی پنجاب میں سفید مکھی میں اس دوا کے خلاف مزاحمت دیکھی گئی ہے۔ اگر اثر نہ ہو تو یہی دوا دوبارہ نہ ڈالیں، دوسری سفارش کردہ دوا لیں۔",
          en: "Note: whitefly in South Punjab has shown resistance to this chemical. If it doesn't work, don't repeat it; switch to another recommended one.",
        });
      }
      return compose("match", lines, label, matched.activeIngredient);
    }
    return compose(
      "not_on_list",
      [
        {
          ur: `⚠️ یہ ${CLASS_UR[cls]} ہے (${what.ur})، مگر یہ ${p.nameUr} کی سرکاری سفارش کردہ فہرست میں نہیں۔\nسرکاری فہرست: ${ltr(p.chemicals.map((c) => c.activeIngredient).join(", "))}۔\nخریدنے سے پہلے زراعت افسر یا ہیلپ لائن ${HELPLINE_UR} سے تصدیق کریں۔`,
          en: `⚠️ This is ${CLASS_EN[cls]} (${what.en}), but it isn't on the official recommended list for ${p.nameEn}.\nOfficial list: ${p.chemicals.map((c) => c.activeIngredient).join(", ")}.\nCheck with your agriculture officer or ${HELPLINE_EN} before buying.`,
        },
      ],
      label,
    );
  }

  return compose(
    "class_ok_unverified",
    [
      {
        ur: `🟡 قسم درست ہے (${CLASS_UR[expected ?? "unknown"]}): ${what.ur}۔\nمگر ${p.nameUr} کے لیے ہمارے پاس سرکاری فہرست نہیں، اس لیے یہ خاص دوا تصدیق شدہ نہیں۔ زراعت افسر یا ہیلپ لائن ${HELPLINE_UR} سے پوچھیں۔`,
        en: `🟡 Right type (${CLASS_EN[expected ?? "unknown"]}): ${what.en}.\nWe don't have an official product list for ${p.nameEn}, so this specific product isn't confirmed. Ask your agriculture officer or ${HELPLINE_EN}.`,
      },
    ],
    label,
  );
}
