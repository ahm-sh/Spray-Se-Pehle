import { listQueries, redisConfigured } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Anonymised counts of photo checks made in the app (no locations, no phone numbers). */
export async function GET(): Promise<Response> {
  if (!redisConfigured()) return Response.json({ configured: false, total: 0, byProblem: {} });
  try {
    const records = await listQueries(2000);
    const photoChecks = records.filter(
      (r) => r.problem !== "weather_check" && !r.action?.startsWith("bottle_") && r.band === undefined,
    );
    const byProblem: Record<string, number> = {};
    for (const r of photoChecks) {
      if (r.problem === "unclear" || r.problem === "unknown") continue;
      byProblem[r.problem] = (byProblem[r.problem] ?? 0) + 1;
    }
    return Response.json({ configured: true, total: photoChecks.length, byProblem });
  } catch (error) {
    console.error("[reports]", error);
    return Response.json({ configured: true, total: 0, byProblem: {}, error: "Report store unavailable" });
  }
}
