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

// JSON Schema for the response, generated from the same Zod schema Claude uses.
const { $schema: _ignored, ...RESPONSE_JSON_SCHEMA } = z.toJSONSchema(DiagnosisSchema) as Record<string, unknown>;

export async function diagnoseWithGemini(
  imageBase64: string,
  mediaType: ImageMediaType,
  model: string,
): Promise<Diagnosis> {
  try {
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
  } catch (error) {
    if (error instanceof VisionError) throw error;
    if (error instanceof ApiError) {
      if (error.status === 429) throw new VisionError("Gemini rate limit / free quota reached; try again shortly");
      if (error.status === 400 || error.status === 401 || error.status === 403) {
        throw new VisionError(`Gemini rejected the request (${error.status}): ${error.message}`);
      }
      if (error.status === 404) throw new VisionError(`Gemini model "${model}" not found; set GEMINI_MODEL`);
      throw new VisionError(`Gemini API error ${error.status}: ${error.message}`);
    }
    throw error;
  }
}
