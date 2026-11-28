/**
 * Spray-window check from the free Open-Meteo forecast (no API key).
 * The thresholds are general spraying good practice (avoid rain wash-off and
 * wind drift), not crop-specific official values, and are kept here so they
 * are easy to change.
 */

export const RAIN_LOOKAHEAD_HOURS = 12;
export const RAIN_MM_PER_HOUR = 0.5;
export const RAIN_PROBABILITY_PCT = 60;
export const WIND_LOOKAHEAD_HOURS = 3;
export const WIND_MAX_KMH = 15;

export interface HourlyForecast {
  time: string[];
  precipitation: number[];
  precipitation_probability: (number | null)[];
  wind_speed_10m: number[];
  temperature_2m?: number[];
}

export interface SprayWindow {
  ok: boolean;
  /** Hours from now until the first rainy hour, if rain is expected in the lookahead. */
  rainInHours: number | null;
  rainTime: string | null;
  maxWindKmh: number;
  windTooHigh: boolean;
  temperatureC: number | null;
}

/** Pure function: decide whether the next hours are suitable for spraying. */
export function evaluateSprayWindow(hourly: HourlyForecast): SprayWindow {
  const hours = hourly.time.length;
  let rainIndex: number | null = null;
  for (let i = 0; i < Math.min(RAIN_LOOKAHEAD_HOURS, hours); i++) {
    const mm = hourly.precipitation[i] ?? 0;
    const pct = hourly.precipitation_probability[i] ?? 0;
    if (mm >= RAIN_MM_PER_HOUR || pct >= RAIN_PROBABILITY_PCT) {
      rainIndex = i;
      break;
    }
  }
  const windSlice = hourly.wind_speed_10m.slice(0, Math.min(WIND_LOOKAHEAD_HOURS, hours));
  const maxWindKmh = windSlice.length ? Math.max(...windSlice) : 0;
  const windTooHigh = maxWindKmh > WIND_MAX_KMH;
  return {
    ok: rainIndex === null && !windTooHigh,
    rainInHours: rainIndex,
    rainTime: rainIndex === null ? null : hourly.time[rainIndex] ?? null,
    maxWindKmh: Math.round(maxWindKmh),
    windTooHigh,
    temperatureC: hourly.temperature_2m?.[0] ?? null,
  };
}

export class WeatherUnavailableError extends Error {}

export async function fetchSprayWindow(lat: number, lon: number): Promise<SprayWindow> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new WeatherUnavailableError("Invalid coordinates");
  }
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("hourly", "precipitation,precipitation_probability,wind_speed_10m,temperature_2m");
  url.searchParams.set("forecast_hours", String(Math.max(RAIN_LOOKAHEAD_HOURS, WIND_LOOKAHEAD_HOURS)));
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("timezone", "Asia/Karachi");

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new WeatherUnavailableError(`Open-Meteo returned ${res.status}`);
  const body = (await res.json()) as { hourly?: HourlyForecast };
  if (!body.hourly?.time?.length) throw new WeatherUnavailableError("Open-Meteo returned no hourly data");
  return evaluateSprayWindow(body.hourly);
}
