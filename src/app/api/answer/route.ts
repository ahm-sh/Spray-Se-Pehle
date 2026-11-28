import { handleCount } from "@/lib/flow";
import { decodeCountOption } from "@/lib/messages";

export const runtime = "nodejs";

/** POST { optionId: "c|cotton_whitefly|below" } -> { verdict, reply } */
export async function POST(request: Request): Promise<Response> {
  let body: { optionId?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON: { optionId }" }, { status: 400 });
  }
  const decoded = body.optionId ? decodeCountOption(body.optionId) : null;
  if (!decoded) return Response.json({ error: "Unknown optionId" }, { status: 400 });
  return Response.json(await handleCount(decoded.problemId, decoded.band, "web"));
}
