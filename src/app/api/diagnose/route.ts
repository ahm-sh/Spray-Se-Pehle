import { handlePhoto } from "@/lib/flow";
import { clientIdFrom, takePhotoAllowance } from "@/lib/limits";
import { ERROR_REPLY, LIMIT_REACHED, TOO_LARGE } from "@/lib/messages";
import { MAX_IMAGE_BYTES, SUPPORTED_MEDIA_TYPES, VisionError, type ImageMediaType } from "@/lib/vision";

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
  if (!body.image) return Response.json({ error: "Missing image", reply: ERROR_REPLY }, { status: 400 });

  let data = body.image;
  let mediaType = body.mediaType;
  const dataUrl = /^data:([^;]+);base64,(.*)$/s.exec(data);
  if (dataUrl) {
    mediaType = dataUrl[1];
    data = dataUrl[2];
  }
  if (!mediaType || !(SUPPORTED_MEDIA_TYPES as readonly string[]).includes(mediaType)) {
    return Response.json(
      { error: `Unsupported image type. Use one of ${SUPPORTED_MEDIA_TYPES.join(", ")}`, reply: TOO_LARGE },
      { status: 415 },
    );
  }
  const bytes = Math.floor((data.length * 3) / 4);
  if (bytes > MAX_IMAGE_BYTES) {
    return Response.json({ error: "Image too large; send under ~3.5 MB", reply: TOO_LARGE }, { status: 413 });
  }

  const allowance = await takePhotoAllowance(clientIdFrom(request));
  if (!allowance.ok) {
    return Response.json({ error: `Photo limit reached (${allowance.reason})`, reply: LIMIT_REACHED }, { status: 429 });
  }

  try {
    const result = await handlePhoto(data, mediaType as ImageMediaType, "web");
    return Response.json(result);
  } catch (error) {
    console.error("[diagnose]", error);
    const message = error instanceof VisionError ? error.message : "Diagnosis failed";
    return Response.json({ error: message, reply: ERROR_REPLY }, { status: 502 });
  }
}
