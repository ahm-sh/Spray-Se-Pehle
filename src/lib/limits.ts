/**
 * Usage cap for photo checks, so a public link can't drain the AI quota.
 * Two limits: per client (hashed IP) per hour, and a global daily total.
 * Counts live in Upstash Redis when configured, otherwise in memory (per server instance).
 */
import { createHash } from "node:crypto";
import { command, redisConfigured } from "./store";

const memory = new Map<string, { count: number; expires: number }>();

export function limits(env: Record<string, string | undefined> = process.env): { perClientHourly: number; globalDaily: number } {
  const num = (v: string | undefined, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  };
  return {
    perClientHourly: num(env.PHOTO_LIMIT_PER_CLIENT_HOURLY, 30),
    globalDaily: num(env.PHOTO_LIMIT_DAILY, 400),
  };
}

async function increment(key: string, ttlSeconds: number): Promise<number> {
  if (redisConfigured()) {
    const n = Number(await command(["INCR", key]));
    if (n === 1) await command(["EXPIRE", key, ttlSeconds]);
    return n;
  }
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.expires < now) {
    memory.set(key, { count: 1, expires: now + ttlSeconds * 1000 });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

export function clientIdFrom(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 24);
}

export type Allowance = { ok: true } | { ok: false; reason: "client" | "global" };

/** Counts one photo check and says whether it's allowed. Fails open if the counter store errors. */
export async function takePhotoAllowance(clientId: string, now = new Date()): Promise<Allowance> {
  const { perClientHourly, globalDaily } = limits();
  const day = now.toISOString().slice(0, 10);
  const hour = now.toISOString().slice(0, 13);
  try {
    const clientCount = await increment(`sprayse:cap:client:${clientId}:${hour}`, 3600);
    if (clientCount > perClientHourly) return { ok: false, reason: "client" };
    const globalCount = await increment(`sprayse:cap:global:${day}`, 86400);
    if (globalCount > globalDaily) return { ok: false, reason: "global" };
    return { ok: true };
  } catch (error) {
    console.error("[limits] counter failed; allowing request", error);
    return { ok: true };
  }
}
