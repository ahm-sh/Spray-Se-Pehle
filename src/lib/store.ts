/**
 * Saves anonymised query records for the outbreak map. No phone numbers or
 * photos are stored. Uses Upstash Redis over REST when configured; otherwise
 * records are only logged.
 */

export interface QueryRecord {
  ts: string;
  channel: "whatsapp" | "web" | "cli";
  crop: string;
  problem: string;
  confidence?: string;
  band?: string;
  action?: string;
  /** Rounded to ~1 km so a dot can't pinpoint a household. */
  lat?: number;
  lon?: number;
}

const KEY = "sprayse:queries";
const MAX_RECORDS = 5000;

/** Upstash Redis REST credentials. Vercel's Upstash integration may name them KV_REST_API_*. */
function upstash(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

export function redisConfigured(): boolean {
  return upstash() !== null;
}

/** Runs one Redis command over Upstash REST. Returns null when Redis isn't configured. */
export async function command(args: (string | number)[]): Promise<unknown> {
  const cfg = upstash();
  if (!cfg) return null;
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  return ((await res.json()) as { result?: unknown }).result;
}

export function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function recordQuery(record: QueryRecord): Promise<void> {
  const safe: QueryRecord = {
    ...record,
    lat: record.lat === undefined ? undefined : roundCoord(record.lat),
    lon: record.lon === undefined ? undefined : roundCoord(record.lon),
  };
  try {
    if (!upstash()) {
      console.log("[query]", JSON.stringify(safe));
      return;
    }
    await command(["LPUSH", KEY, JSON.stringify(safe)]);
    await command(["LTRIM", KEY, 0, MAX_RECORDS - 1]);
  } catch (error) {
    // Never let storage problems break the farmer's answer.
    console.error("[query] failed to store", error);
  }
}

export async function listQueries(limit = 1000): Promise<QueryRecord[]> {
  const result = await command(["LRANGE", KEY, 0, limit - 1]);
  if (!Array.isArray(result)) return [];
  return result.flatMap((item) => {
    try {
      return [JSON.parse(String(item)) as QueryRecord];
    } catch {
      return [];
    }
  });
}
