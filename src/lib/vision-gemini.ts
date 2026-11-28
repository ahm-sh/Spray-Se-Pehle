/** Gemini provider for the photo step (Google Gen AI SDK, JSON-schema output). */
import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  DiagnosisSchema,
  SYSTEM_PROMPT,
  USER_INSTRUCTION,
  VisionError,
  noAnswer,
  type Diagnosis,
  type ImageMediaType,
} from "./vision";

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new VisionError("GEMINI_API_KEY is not set (get one free at aistudio.google.com)");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

// JSON Schema for the response, generated from the same Zod schema the other provider uses.
const { $schema: _ignored, ...RESPONSE_JSON_SCHEMA } = z.toJSONSchema(DiagnosisSchema) as Record<string, unknown>;

/** Overloaded / rate-limited / transient server errors: worth retrying or switching model. */
const TRANSIENT = new Set([429, 500, 502, 503, 504]);
/** One retry per model, then move to the next model. */
const BACKOFF_MS = [800];
/** A single attempt that takes longer than this is abandoned (busy servers can be slow to say so). */
const PER_CALL_TIMEOUT_MS = 12_000;
/** Keep well inside the 60 s serverless limit. */
const TOTAL_BUDGET_MS = 45_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

async function callOnce(
  model: string,
  imageBase64: string,
  mediaType: ImageMediaType,
  timeoutMs: number,
): Promise<Diagnosis> {
  const response = await getClient().models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { mimeType: mediaType, data: imageBase64 } }, { text: USER_INSTRUCTION }],
      },
    ],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseJsonSchema: RESPONSE_JSON_SCHEMA,
      abortSignal: AbortSignal.timeout(timeoutMs),
    },
  });

  if (response.promptFeedback?.blockReason) {
    return noAnswer(`blocked: ${response.promptFeedback.blockReason}`);
  }
  const text = response.text;
  if (!text) return noAnswer(`empty response (finish: ${response.candidates?.[0]?.finishReason ?? "unknown"})`);

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return noAnswer("response was not valid JSON");
  }
  const parsed = DiagnosisSchema.safeParse(json);
  return parsed.success ? parsed.data : noAnswer("response did not match the schema");
}

/**
 * Tries each model in order. A busy model (503/429/5xx) is retried with a short
 * backoff, then the next model is used. Auth/request errors fail immediately.
 */
export async function diagnoseWithGemini(
  imageBase64: string,
  mediaType: ImageMediaType,
  models: string[],
): Promise<Diagnosis> {
  const started = Date.now();
  let lastTransient: ApiError | null = null;
  let timedOut = false;

  for (const model of models) {
    for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt++) {
      const remaining = TOTAL_BUDGET_MS - (Date.now() - started);
      if (remaining < 3_000) break;
      try {
        return await callOnce(model, imageBase64, mediaType, Math.min(PER_CALL_TIMEOUT_MS, remaining));
      } catch (error) {
        if (error instanceof VisionError) throw error;
        if (isTimeout(error)) {
          timedOut = true;
          console.warn(`[gemini] ${model} timed out, attempt ${attempt + 1}`);
          break; // a slow model rarely recovers within seconds: try the next one
        }
        if (!(error instanceof ApiError)) throw error;
        if (error.status === 404) {
          console.warn(`[gemini] model ${model} not available, trying next`);
          break; // next model
        }
        if (!TRANSIENT.has(error.status)) {
          throw new VisionError(`Gemini rejected the request (${error.status}): ${error.message}`);
        }
        lastTransient = error;
        console.warn(`[gemini] ${model} busy (${error.status}), attempt ${attempt + 1}`);
        if (attempt < BACKOFF_MS.length) await sleep(BACKOFF_MS[attempt]);
      }
    }
  }

  if (lastTransient?.status === 429) {
    throw new VisionError("Gemini free quota / rate limit reached on all models; try again shortly");
  }
  throw new VisionError(
    `Gemini busy on all models (${models.join(", ")})${lastTransient ? `: ${lastTransient.status}` : ""}${timedOut ? " (timeouts)" : ""}`,
  );
}
