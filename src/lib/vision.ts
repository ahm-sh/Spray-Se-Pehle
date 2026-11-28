/**
 * Image understanding. The model only names WHAT it sees (crop, problem,
 * confidence). It never produces thresholds, doses or the spray decision;
 * those come from knowledge.ts and decide.ts.
 *
 * Two interchangeable providers, chosen with VISION_PROVIDER:
 *   claude: Anthropic Claude (paid, ~US$0.015-0.04 per photo)
 *   gemini: Google Gemini (free tier available)
 * If VISION_PROVIDER is unset, whichever API key is present is used (Claude first).
 */
import { z } from "zod";
import { PROBLEMS, PROBLEM_IDS } from "./knowledge";

export const SUPPORTED_MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type ImageMediaType = (typeof SUPPORTED_MEDIA_TYPES)[number];
/** Per-image limit ~5 MB after base64 (+33%), so cap raw bytes at ~3.7 MB. */
export const MAX_IMAGE_BYTES = 3_700_000;

export const DiagnosisSchema = z.object({
  is_plant_photo: z.boolean().describe("True if the photo shows a plant, leaf, boll or ear."),
  crop: z.enum(["cotton", "wheat", "other", "unknown"]),
  problem: z
    .enum([...PROBLEM_IDS, "healthy", "other_problem", "unclear"])
    .describe("Exactly one id. Use 'unclear' when the photo is too blurry, dark or far to judge."),
  confidence: z.enum(["high", "medium", "low"]),
  visible_evidence: z.string().describe("One short English sentence on what you actually see."),
});
export type Diagnosis = z.infer<typeof DiagnosisSchema>;

export const USER_INSTRUCTION = "Classify this farmer's photo.";

function buildSystemPrompt(): string {
  const catalogue = PROBLEM_IDS.map((id) => `- ${id}: ${PROBLEMS[id].visualSigns}`).join("\n");
  return [
    "You identify crop problems in photos sent by smallholder farmers in Pakistan, for an advisory service.",
    "Classify the photo into exactly one problem id from this catalogue, or 'healthy', 'other_problem' or 'unclear':",
    catalogue,
    "",
    "Rules:",
    "- Name only what is visible. If the photo is blurry, dark, too far away, or could be several problems, answer 'unclear' with low confidence; a wrong answer can make a farmer skip a needed spray or waste money on a useless one.",
    "- Use 'other_problem' for a visible cotton/wheat problem not in the catalogue (e.g. nutrient deficiency, mealybug, other diseases).",
    "- Use 'healthy' only when the cotton or wheat plant shows no visible pest or disease.",
    "- If the crop is neither cotton nor wheat, set crop to 'other'.",
    "- Leaf-curl virus vs jassid: virus = cupped leaves with thickened dark veins and enations underneath; jassid = yellow-to-red leaf edges curling downward.",
    "- Yellow rust = pustules in stripes along veins; brown rust = scattered round orange-brown pustules.",
    "- Farmers' photos may include hands, soil or other leaves; focus on the affected leaf.",
    "- Only real camera photographs count. Drawings, illustrations, cartoons, diagrams, screenshots of text or computer-generated images are NOT plant photos: set is_plant_photo false and problem 'unclear'.",
  ].join("\n");
}

export const SYSTEM_PROMPT = buildSystemPrompt();

export class VisionError extends Error {}

/** Returned when the model gives no usable answer; the bot then asks for a clearer photo. */
export function noAnswer(reason: string): Diagnosis {
  return {
    is_plant_photo: false,
    crop: "unknown",
    problem: "unclear",
    confidence: "low",
    visible_evidence: `No usable answer (${reason}).`,
  };
}

// ---- Provider selection ------------------------------------------------------

export const VISION_PROVIDERS = ["claude", "gemini"] as const;
export type VisionProvider = (typeof VISION_PROVIDERS)[number];

export const CLAUDE_MODEL = "claude-opus-5-5";
// Measured on Nov 28: 3.6-flash answered while 3.8/3.7/3.5 were overloaded. Override with GEMINI_MODEL.
export const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";

export function isVisionProvider(value: string | undefined): value is VisionProvider {
  return (VISION_PROVIDERS as readonly string[]).includes(String(value));
}

type Env = Record<string, string | undefined>;

export function activeProvider(env: Env = process.env): VisionProvider {
  const chosen = env.VISION_PROVIDER?.trim().toLowerCase();
  if (isVisionProvider(chosen)) return chosen;
  if (env.ANTHROPIC_API_KEY) return "claude";
  if (env.GEMINI_API_KEY) return "gemini";
  return "claude";
}

export function modelFor(provider: VisionProvider, env: Env = process.env): string {
  return provider === "claude" ? CLAUDE_MODEL : env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

/** Tried in order when the main Gemini model is overloaded (503) or rate-limited (429). */
export const DEFAULT_GEMINI_FALLBACKS = ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.7-flash"];

export function geminiModelChain(env: Env = process.env): string[] {
  const fallbacks = env.GEMINI_FALLBACK_MODELS?.trim()
    ? env.GEMINI_FALLBACK_MODELS.split(",").map((m) => m.trim()).filter(Boolean)
    : DEFAULT_GEMINI_FALLBACKS;
  return [...new Set([modelFor("gemini", env), ...fallbacks])];
}

export function visionInfo(provider: VisionProvider = activeProvider()): {
  provider: VisionProvider;
  model: string;
  fallbacks?: string[];
} {
  return provider === "gemini"
    ? { provider, model: modelFor(provider), fallbacks: geminiModelChain().slice(1) }
    : { provider, model: modelFor(provider) };
}

export async function diagnoseImage(
  imageBase64: string,
  mediaType: ImageMediaType,
  provider: VisionProvider = activeProvider(),
): Promise<Diagnosis> {
  if (provider === "gemini") {
    const { diagnoseWithGemini } = await import("./vision-gemini");
    return diagnoseWithGemini(imageBase64, mediaType, geminiModelChain());
  }
  const { diagnoseWithClaude } = await import("./vision-claude");
  return diagnoseWithClaude(imageBase64, mediaType);
}
