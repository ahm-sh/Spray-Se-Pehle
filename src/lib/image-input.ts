/** Shared parsing/validation for photo uploads to the web API (base64 or data URL). */
import { ERROR_REPLY, TOO_LARGE, type Reply } from "./messages";
import { MAX_IMAGE_BYTES, SUPPORTED_MEDIA_TYPES, type ImageMediaType } from "./vision";

export type ParsedImage =
  | { ok: true; data: string; mediaType: ImageMediaType }
  | { ok: false; status: number; error: string; reply: Reply };

export function parseImage(image: string | undefined, mediaTypeHint?: string): ParsedImage {
  if (!image) return { ok: false, status: 400, error: "Missing image", reply: ERROR_REPLY };
  let data = image;
  let mediaType = mediaTypeHint;
  const dataUrl = /^data:([^;]+);base64,(.*)$/s.exec(data);
  if (dataUrl) {
    mediaType = dataUrl[1];
    data = dataUrl[2];
  }
  if (!mediaType || !(SUPPORTED_MEDIA_TYPES as readonly string[]).includes(mediaType)) {
    return {
      ok: false,
      status: 415,
      error: `Unsupported image type. Use one of ${SUPPORTED_MEDIA_TYPES.join(", ")}`,
      reply: TOO_LARGE,
    };
  }
  if (Math.floor((data.length * 3) / 4) > MAX_IMAGE_BYTES) {
    return { ok: false, status: 413, error: "Image too large; send under ~3.5 MB", reply: TOO_LARGE };
  }
  return { ok: true, data, mediaType: mediaType as ImageMediaType };
}
