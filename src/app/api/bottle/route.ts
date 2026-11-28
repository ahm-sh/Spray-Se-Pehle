import { handleBottle } from "@/lib/flow";
import { parseImage } from "@/lib/image-input";
import { isProblemId } from "@/lib/knowledge";
import { clientIdFrom, takePhotoAllowance } from "@/lib/limits";
import { ERROR_REPLY, LIMIT_REACHED } from "@/lib/messages";
import { VisionError } from "@/lib/vision";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST { image, mediaType?, problemId?: "wheat_yellow_rust", sprayNeeded?: boolean }
 * -> { label, check: { status, matched? }, reply }
 * problemId is the problem diagnosed earlier in the chat; sprayNeeded=false when our verdict was "don't spray".
 */
export async function POST(request: Request): Promise<Response> {
  let body: { image?: string; mediaType?: string; problemId?: string; sprayNeeded?: boolean };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON: { image, problemId?, sprayNeeded? }", reply: ERROR_REPLY }, { status: 400 });
  }
  const img = parseImage(body.image, body.mediaType);
  if (!img.ok) return Response.json({ error: img.error, reply: img.reply }, { status: img.status });

  const problemId = body.problemId && isProblemId(body.problemId) ? body.problemId : null;
  const sprayNeeded = body.sprayNeeded !== false;

  const allowance = await takePhotoAllowance(clientIdFrom(request));
  if (!allowance.ok) {
    return Response.json({ error: `Photo limit reached (${allowance.reason})`, reply: LIMIT_REACHED }, { status: 429 });
  }

  try {
    return Response.json(await handleBottle(img.data, img.mediaType, problemId, sprayNeeded, "web"));
  } catch (error) {
    console.error("[bottle]", error);
    const message = error instanceof VisionError ? error.message : "Label check failed";
    return Response.json({ error: message, reply: ERROR_REPLY }, { status: 502 });
  }
}
