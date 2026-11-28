import { handlePhoto } from "@/lib/flow";
import { parseImage } from "@/lib/image-input";
import { clientIdFrom, takePhotoAllowance } from "@/lib/limits";
import { ERROR_REPLY, LIMIT_REACHED } from "@/lib/messages";
import { VisionError } from "@/lib/vision";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST { image: "<base64 or data URL>", mediaType?: "image/jpeg" }
 * -> { diagnosis, verdict, reply: { ur, en, options?, requestLocation? } }
 * Errors also include a farmer-facing `reply`.
 */
export async function POST(request: Request): Promise<Response> {
  let body: { image?: string; mediaType?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON: { image, mediaType }", reply: ERROR_REPLY }, { status: 400 });
  }
  const img = parseImage(body.image, body.mediaType);
  if (!img.ok) return Response.json({ error: img.error, reply: img.reply }, { status: img.status });

  const allowance = await takePhotoAllowance(clientIdFrom(request));
  if (!allowance.ok) {
    return Response.json({ error: `Photo limit reached (${allowance.reason})`, reply: LIMIT_REACHED }, { status: 429 });
  }

  try {
    const result = await handlePhoto(img.data, img.mediaType, "web");
    return Response.json(result);
  } catch (error) {
    console.error("[diagnose]", error);
    const message = error instanceof VisionError ? error.message : "Diagnosis failed";
    return Response.json({ error: message, reply: ERROR_REPLY }, { status: 502 });
  }
}
