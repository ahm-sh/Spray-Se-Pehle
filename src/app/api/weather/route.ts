import { handleLocation } from "@/lib/flow";
import { recordQuery } from "@/lib/store";
import { WeatherUnavailableError } from "@/lib/weather";

export const runtime = "nodejs";

/** GET /api/weather?lat=30.19&lon=71.47 -> { window, reply } */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  try {
    const result = await handleLocation(lat, lon);
    await recordQuery({
      ts: new Date().toISOString(),
      channel: "web",
      crop: "unknown",
      problem: "weather_check",
      action: result.window.ok ? "weather_ok" : "weather_wait",
      lat,
      lon,
    });
    return Response.json(result);
  } catch (error) {
    const status = error instanceof WeatherUnavailableError ? 400 : 502;
    return Response.json({ error: error instanceof Error ? error.message : "Weather failed" }, { status });
  }
}
