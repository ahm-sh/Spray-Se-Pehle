/**
 * Every message the farmer sees, in Urdu (sent) and English (for judges/logs).
 * Templates only: numbers are filled in from knowledge.ts, never generated.
 */
import { type CountBand, type Verdict } from "./decide";
import {
  HELPLINES,
  getProblem,
  isProblemId,
  type Chemical,
  type Crop,
  type Problem,
  type ProblemId,
} from "./knowledge";
import type { SprayWindow } from "./weather";

export interface ReplyOption {
  /** Opaque id the channel sends back when tapped (WhatsApp button id, max 256 chars). */
  id: string;
  /** Shown on the button. WhatsApp limit: 20 characters. */
  titleUr: string;
  titleEn: string;
}

export interface Reply {
  ur: string;
  en: string;
  options?: ReplyOption[];
  /** Ask the farmer to share a location so we can check the weather before spraying. */
  requestLocation?: boolean;
}

const HELPLINE_TEXT = HELPLINES.join(" / ");
/** In right-to-left Urdu text, "0800-15000" would display reversed; wrap it as a left-to-right island. */
const ltr = (s: string) => `⁦${s}⁩`;
const HELPLINE_TEXT_UR = HELPLINES.map(ltr).join(" / ");

export const FOOTER: Pick<Reply, "ur" | "en"> = {
  ur: "ہم کوئی زہر نہیں بیچتے۔ یہ مشورہ محکمہ زراعت پنجاب کی سرکاری حدوں پر مبنی ہے۔",
  en: "We sell no pesticide. This advice uses the Punjab Agriculture Department's official thresholds.",
};

const CROP_UR: Record<Crop, string> = { cotton: "کپاس", wheat: "گندم" };

// ---- Count buttons -------------------------------------------------------

const COUNT_PREFIX = "c";

export function encodeCountOption(problemId: ProblemId, band: CountBand): string {
  return `${COUNT_PREFIX}|${problemId}|${band}`;
}

export function decodeCountOption(id: string): { problemId: ProblemId; band: CountBand } | null {
  const [prefix, problemId, band] = id.split("|");
  if (prefix !== COUNT_PREFIX || !problemId || !band) return null;
  if (!["below", "at_or_above", "unsure"].includes(band)) return null;
  if (!isProblemId(problemId)) return null;
  return { problemId, band: band as CountBand };
}

export function countOptions(problemId: ProblemId): ReplyOption[] {
  const t = getProblem(problemId).threshold;
  if (!t) return [];
  const x = t.value;
  const below =
    x === 1
      ? { titleUr: "کوئی نہیں", titleEn: "None" }
      : { titleUr: `${x} سے کم`, titleEn: `Less than ${x}` };
  return [
    { id: encodeCountOption(problemId, "below"), ...below },
    { id: encodeCountOption(problemId, "at_or_above"), titleUr: `${x} یا زیادہ`, titleEn: `${x} or more` },
    { id: encodeCountOption(problemId, "unsure"), titleUr: "پتہ نہیں", titleEn: "Not sure" },
  ];
}

// ---- Diagnosis lines -----------------------------------------------------

export function diagnosisLine(problemId: ProblemId, confidence: "high" | "medium" | "low"): Pick<Reply, "ur" | "en"> {
  const p = getProblem(problemId);
  const sure = confidence === "high";
  return {
    ur: sure
      ? `یہ ${CROP_UR[p.crop]} پر ${p.nameUr} لگتا ہے۔`
      : `ہمارے اندازے میں یہ ${CROP_UR[p.crop]} پر ${p.nameUr} ہو سکتا ہے۔`,
    en: sure
      ? `This looks like ${p.nameEn} on ${p.crop}.`
      : `Our best guess: ${p.nameEn} on ${p.crop}.`,
  };
}

// ---- Verdicts ------------------------------------------------------------

function chemicalLines(v: Verdict): { ur: string; en: string } {
  const p = getProblem(v.problemId);
  if (v.chemicalsUnverified || v.chemicals.length === 0) {
    const kindUr = p.chemicalClass === "fungicide" ? "فنگس کش" : "کیڑے مار";
    return {
      ur: `محکمہ زراعت کی تازہ ہدایت کے مطابق کوئی رجسٹرڈ ${kindUr} زہر استعمال کریں۔ نام کی تصدیق زراعت افسر یا ہیلپ لائن ${HELPLINE_TEXT_UR} سے کریں۔`,
      en: `Use a registered ${p.chemicalClass ?? "pesticide"} as per the current Agriculture Department advisory; confirm the product with your agriculture officer or helpline ${HELPLINE_TEXT}.`,
    };
  }
  const item = (c: Chemical) => (c.doseEn ? `${c.activeIngredient} (${c.doseEn})` : c.activeIngredient);
  const hasDoses = v.chemicals.some((c) => c.doseEn);
  const insect = p.chemicalClass === "insecticide";
  return {
    ur:
      `سرکاری سفارش کردہ (ان میں سے کوئی ایک${hasDoses ? "، سرکاری مقدار کے ساتھ" : ""}):\n` +
      v.chemicals.map((c) => `• ${ltr(item(c))}`).join("\n") +
      `\nبوتل کا رجسٹرڈ لیبل ضرور پڑھیں۔${insect ? " ایک ہی گروپ کی دوا بار بار نہ ڈالیں۔" : ""}`,
    en:
      `Officially recommended (any one${hasDoses ? ", official dose" : ""}):\n` +
      v.chemicals.map((c) => `• ${item(c)}`).join("\n") +
      `\nAlways read the registered label.${insect ? " Don't repeat insecticides from the same group." : ""}`,
  };
}

function adviceLines(p: Problem): { ur: string; en: string } {
  return p.nonChemical ? { ur: `\n${p.nonChemical.ur}`, en: `\n${p.nonChemical.en}` } : { ur: "", en: "" };
}

export function renderVerdict(v: Verdict): Reply {
  const p = getProblem(v.problemId);
  const t = p.threshold;

  switch (v.action) {
    case "ask_count": {
      const q = getProblem(v.askAbout ?? v.problemId);
      const qt = q.threshold!;
      const howUr = v.explainCounting
        ? "گننے کا طریقہ: کھیت میں مختلف جگہوں سے کئی پودے چنیں، ہر پودے کے اوپر، درمیان اور نیچے کے پتے الٹ کر دیکھیں اور اوسط تعداد بتائیں۔\n"
        : "";
      const howEn = v.explainCounting
        ? "How to count: pick several plants from different parts of the field, turn over a top, middle and bottom leaf on each, and give the average.\n"
        : "";
      return {
        ur: `${howUr}${qt.questionUr}\n(سرکاری حد: ${qt.value} ${qt.unitUr})`,
        en: `${howEn}${qt.questionEn}\n(Official threshold: ${qt.value} ${qt.unitEn})`,
        options: countOptions(q.id),
      };
    }

    case "virus_check_vector": {
      const vec = getProblem(v.askAbout!);
      const vt = vec.threshold!;
      const adv = adviceLines(p);
      return {
        ur:
          `${p.nameUr} کا کوئی سپرے علاج نہیں۔ وائرس کے لیے زہر نہ خریدیں، پیسہ ضائع ہوگا۔${adv.ur}\n` +
          `یہ وائرس ${vec.nameUr} پھیلاتی ہے، اس لیے صرف ${vec.nameUr} کو دیکھیں۔\n${vt.questionUr}`,
        en:
          `There is no spray that cures ${p.nameEn}. Don't buy pesticide for the virus; it wastes money.${adv.en}\n` +
          `The virus is spread by ${vec.nameEn}, so only the ${vec.nameEn} count matters.\n${vt.questionEn}`,
        options: countOptions(vec.id),
      };
    }

    case "dont_spray": {
      const adv = adviceLines(p);
      return {
        ur:
          `✅ ابھی سپرے نہ کریں۔\n${p.nameUr} نقصان کی سرکاری حد (${t!.value} ${t!.unitUr}) سے کم ہے، اس لیے سپرے کا خرچہ بچائیں۔\n` +
          `${v.recheckDays} دن بعد دوبارہ گنیں۔${adv.ur}\n\n${FOOTER.ur}`,
        en:
          `✅ Don't spray yet.\n${p.nameEn} is below the official threshold (${t!.value} ${t!.unitEn}), so save the cost of a spray.\n` +
          `Count again in ${v.recheckDays} days.${adv.en}\n\n${FOOTER.en}`,
      };
    }

    case "spray": {
      const chem = chemicalLines(v);
      if (p.kind === "fungus") {
        return {
          ur:
            `⚠️ سپرے کی ضرورت ہے: ${p.nameUr} ایک پھپھوندی (فنگس) کی بیماری ہے۔\n` +
            `کیڑے مار زہر اس پر کام نہیں کرتا، صرف فنگس کش زہر لیں۔ متاثرہ حصوں پر سپرے کریں۔\n${chem.ur}\n` +
            `اگلے سال کنگی کے خلاف مزاحم قسم کاشت کریں۔\n\n${FOOTER.ur}`,
          en:
            `⚠️ Spray needed: ${p.nameEn} is a fungal disease.\n` +
            `Insecticide does not work on it; use a fungicide only, on the affected parts.\n${chem.en}\n` +
            `Next season, sow a rust-resistant variety.\n\n${FOOTER.en}`,
          requestLocation: true,
        };
      }
      const adv = adviceLines(p);
      const reason = t
        ? {
            ur: `${p.nameUr} نقصان کی سرکاری حد (${t.value} ${t.unitUr}) تک پہنچ چکی ہے۔`,
            en: `${p.nameEn} has reached the official threshold (${t.value} ${t.unitEn}).`,
          }
        : {
            ur: `${p.nameUr} کے لیے سرکاری ہدایت ہے کہ نظر آتے ہی کنٹرول کریں۔`,
            en: `The official rule for ${p.nameEn} is to control it as soon as it appears.`,
          };
      return {
        ur: `⚠️ سپرے کی ضرورت ہے۔\n${reason.ur}\n${chem.ur}${adv.ur}\n\n${FOOTER.ur}`,
        en: `⚠️ Spray is justified.\n${reason.en}\n${chem.en}${adv.en}\n\n${FOOTER.en}`,
        requestLocation: true,
      };
    }

    case "consult":
      return {
        ur:
          `${p.nameUr} کی سرکاری نقصان کی حد ابھی ہمارے نظام میں شامل نہیں، اس لیے ہم اندازے سے مشورہ نہیں دیں گے۔\n` +
          `اپنے زراعت افسر سے رابطہ کریں یا ہیلپ لائن ${HELPLINE_TEXT_UR} پر کال کریں (صبح 8 سے رات 8 بجے)۔`,
        en:
          `The official threshold for ${p.nameEn} is not in our system yet, so we won't guess.\n` +
          `Contact your agriculture officer or call ${HELPLINE_TEXT} (8am-8pm).`,
      };
  }
}

// ---- Weather -------------------------------------------------------------

function hourOf(time: string | null): string {
  if (!time) return "";
  const m = /T(\d{2}:\d{2})/.exec(time);
  return m ? m[1] : time;
}

export function renderWeather(w: SprayWindow): Reply {
  if (w.rainInHours !== null) {
    const when = w.rainInHours === 0 ? "ابھی" : `تقریباً ${w.rainInHours} گھنٹے میں (${hourOf(w.rainTime)} بجے)`;
    const whenEn = w.rainInHours === 0 ? "now" : `in about ${w.rainInHours} hours (${hourOf(w.rainTime)})`;
    return {
      ur: `🌧️ آج سپرے نہ کریں: بارش کا امکان ہے ${when}۔ بارش زہر کو دھو دے گی اور پیسہ ضائع ہوگا۔ بارش رکنے کے بعد سپرے کریں۔`,
      en: `🌧️ Don't spray now: rain is expected ${whenEn}. It would wash the spray off. Spray after the rain.`,
    };
  }
  if (w.windTooHigh) {
    return {
      ur: `💨 ابھی سپرے نہ کریں: ہوا تیز ہے (${w.maxWindKmh} کلومیٹر فی گھنٹہ)۔ سپرے اڑ کر ضائع ہوگا۔ ہوا تھمنے پر سپرے کریں۔`,
      en: `💨 Don't spray now: wind is strong (${w.maxWindKmh} km/h) and the spray would drift. Wait for calm air.`,
    };
  }
  return {
    ur: `☀️ اگلے 12 گھنٹے بارش کا امکان نہیں اور ہوا ہلکی ہے (${w.maxWindKmh} کلومیٹر فی گھنٹہ)۔ سپرے کے لیے موسم ٹھیک ہے۔ سرکاری مشورہ: سپرے شام کے وقت کریں۔`,
    en: `☀️ No rain expected in the next 12 hours and wind is light (${w.maxWindKmh} km/h). Weather is fine for spraying; official advice is to spray in the evening.`,
  };
}

export const LOCATION_REQUEST: Reply = {
  ur: "سپرے سے پہلے موسم چیک کرنے کے لیے اپنی لوکیشن بھیجیں۔",
  en: "Send your location so we can check the weather before you spray.",
};

export const TOO_LARGE: Reply = {
  ur: "تصویر بہت بڑی ہے یا اس قسم کی فائل نہیں پڑھ سکتے۔ براہ کرم عام تصویر بھیجیں۔",
  en: "The photo is too large or in a format we can't read. Please send a normal photo.",
};

export const VOICE_NOT_YET: Reply = {
  ur: "آواز کا پیغام ابھی سمجھ نہیں سکتے۔ براہ کرم متاثرہ پتے کی تصویر بھیجیں۔",
  en: "We can't understand voice notes yet. Please send a photo of the affected leaf.",
};

export const LIMIT_REACHED: Reply = {
  ur: `آج تصویروں کی حد پوری ہو گئی ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں، یا ہیلپ لائن ${HELPLINE_TEXT_UR} پر کال کریں۔`,
  en: `The photo limit has been reached for now. Please try again later, or call ${HELPLINE_TEXT}.`,
};

// ---- Other states ---------------------------------------------------------

export const WELCOME: Reply = {
  ur: "السلام علیکم! یہ \"سپرے سے پہلے\" ہے۔\nکپاس یا گندم کے متاثرہ پتے کی صاف تصویر بھیجیں۔ ہم بتائیں گے کہ سپرے کی ضرورت ہے یا نہیں۔",
  en: "Assalam-o-Alaikum! This is Spray Se Pehle.\nSend a clear photo of an affected cotton or wheat leaf and we'll tell you whether you need to spray.",
};

export const UNCLEAR: Reply = {
  ur: "تصویر سے یقین نہیں ہو سکا۔ دن کی روشنی میں پتے کی قریب سے صاف تصویر بھیجیں (اوپر اور نیچے دونوں طرف)۔\n" +
    `مسئلہ جاری رہے تو ہیلپ لائن ${HELPLINE_TEXT_UR} پر کال کریں۔`,
  en: "We couldn't tell from this photo. Send a close, sharp photo of the leaf in daylight (top and underside).\n" +
    `If it keeps happening, call ${HELPLINE_TEXT}.`,
};

export function renderHealthy(crop: Crop | null): Reply {
  const c = crop ? CROP_UR[crop] : "فصل";
  return {
    ur: `✅ ${c} صحت مند لگ رہی ہے۔ سپرے کی ضرورت نہیں۔ ہفتے میں دو بار معائنہ جاری رکھیں۔\n\n${FOOTER.ur}`,
    en: `✅ The ${crop ?? "crop"} looks healthy. No spray needed. Keep scouting twice a week.\n\n${FOOTER.en}`,
  };
}

export const OTHER_CROP: Reply = {
  ur: "ابھی ہم صرف کپاس اور گندم کے لیے مشورہ دیتے ہیں۔ کپاس یا گندم کے پتے کی تصویر بھیجیں۔",
  en: "For now we only advise on cotton and wheat. Please send a cotton or wheat leaf photo.",
};

export const OTHER_PROBLEM: Reply = {
  ur: `یہ مسئلہ ابھی ہماری فہرست میں نہیں۔ ہم اندازے سے مشورہ نہیں دیں گے۔ زراعت افسر یا ہیلپ لائن ${HELPLINE_TEXT_UR} سے رابطہ کریں۔`,
  en: `This problem isn't on our list yet, so we won't guess. Contact your agriculture officer or ${HELPLINE_TEXT}.`,
};

export const ERROR_REPLY: Reply = {
  ur: "معذرت، ابھی جواب نہیں دے سکے۔ چند منٹ بعد دوبارہ تصویر بھیجیں۔",
  en: "Sorry, we couldn't answer right now. Please send the photo again in a few minutes.",
};
