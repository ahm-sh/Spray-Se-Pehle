import { handlePhoto } from "@/lib/flow";
import { MAX_IMAGE_BYTES, SUPPORTED_MEDIA_TYPES, VisionError, type ImageMediaType } from "@/lib/vision";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST { image: "<base64 or data URL>", mediaType?: "image/jpeg" }
 * -> { diagnosis, verdict, reply: { ur, en, options?, requestLocation? } }
 */
export async function POST(request: Request): Promise<Response> {
  let body: { image?: string; mediaType?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON: { image, mediaType }" }, { status: 400 });
  }
  if (!body.image) return Response.json({ error: "Missing image" }, { status: 400 });

  let data = body.image;
  let mediaType = body.mediaType;
  const dataUrl = /^data:([^;]+);base64,(.*)$/s.exec(data);
  if (dataUrl) {
    mediaType = dataUrl[1];
    data = dataUrl[2];
  }
  if (!mediaType || !(SUPPORTED_MEDIA_TYPES as readonly string[]).includes(mediaType)) {
    return Response.json({ error: `Unsupported image type. Use one of ${SUPPORTED_MEDIA_TYPES.join(", ")}` }, { status: 415 });
  }
  const bytes = Math.floor((data.length * 3) / 4);
  if (bytes > MAX_IMAGE_BYTES) {
    return Response.json({ error: "Image too large; send under ~3.5 MB" }, { status: 413 });
  }

  try {
    const result = await handlePhoto(data, mediaType as ImageMediaType, "web");
    return Response.json(result);
  } catch (error) {
    console.error("[diagnose]", error);
    const message = error instanceof VisionError ? error.message : "Diagnosis failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
