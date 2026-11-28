/** Claude provider for the photo step (Anthropic SDK, structured output). */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import {
  CLAUDE_MODEL,
  DiagnosisSchema,
  SYSTEM_PROMPT,
  USER_INSTRUCTION,
  VisionError,
  noAnswer,
  type Diagnosis,
  type ImageMediaType,
} from "./vision";

let client: Anthropic | null = null;
function getClient(): Anthropic {
  client ??= new Anthropic();
  return client;
}

export async function diagnoseWithClaude(imageBase64: string, mediaType: ImageMediaType): Promise<Diagnosis> {
  try {
    const response = await getClient().beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      // Classification task: low effort keeps it fast and cheap.
      output_config: { effort: "low", format: betaZodOutputFormat(DiagnosisSchema) },
      // If a safety classifier ever declines, the API retries on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
            { type: "text", text: USER_INSTRUCTION },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return noAnswer(`stop_reason: ${response.stop_reason}`);
    }
    return response.parsed_output;
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      throw new VisionError("ANTHROPIC_API_KEY is missing or invalid");
    } else if (error instanceof Anthropic.RateLimitError) {
      throw new VisionError("Claude rate limit hit; try again shortly");
    } else if (error instanceof Anthropic.BadRequestError) {
      throw new VisionError(`Claude rejected the request: ${error.message}`);
    } else if (error instanceof Anthropic.APIError) {
      throw new VisionError(`Claude API error ${error.status}: ${error.message}`);
    } else if (error instanceof Anthropic.AnthropicError) {
      // Raised before any request is sent, e.g. no credentials configured.
      throw new VisionError(`Claude client error (is ANTHROPIC_API_KEY set?): ${error.message}`);
    }
    throw error;
  }
}
