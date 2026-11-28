import { afterEach, describe, expect, it } from "vitest";
import { limits, takePhotoAllowance } from "../src/lib/limits";

describe("photo usage cap (in-memory)", () => {
  afterEach(() => {
    delete process.env.PHOTO_LIMIT_PER_CLIENT_HOURLY;
    delete process.env.PHOTO_LIMIT_DAILY;
  });

  it("has sane defaults and reads overrides", () => {
    expect(limits({})).toEqual({ perClientHourly: 30, globalDaily: 400 });
    expect(limits({ PHOTO_LIMIT_PER_CLIENT_HOURLY: "5", PHOTO_LIMIT_DAILY: "50" })).toEqual({ perClientHourly: 5, globalDaily: 50 });
    expect(limits({ PHOTO_LIMIT_DAILY: "abc" }).globalDaily).toBe(400);
  });

  it("blocks one client after its hourly limit, but not others", async () => {
    process.env.PHOTO_LIMIT_PER_CLIENT_HOURLY = "2";
    const now = new Date("2026-11-28T10:00:00Z");
    expect(await takePhotoAllowance("client-a", now)).toEqual({ ok: true });
    expect(await takePhotoAllowance("client-a", now)).toEqual({ ok: true });
    expect(await takePhotoAllowance("client-a", now)).toEqual({ ok: false, reason: "client" });
    expect(await takePhotoAllowance("client-b", now)).toEqual({ ok: true });
    // next hour resets the client counter
    expect(await takePhotoAllowance("client-a", new Date("2026-11-28T11:00:00Z"))).toEqual({ ok: true });
  });

  it("enforces the global daily total", async () => {
    process.env.PHOTO_LIMIT_DAILY = "2";
    const day = new Date("2026-12-01T09:00:00Z");
    expect((await takePhotoAllowance("g1", day)).ok).toBe(true);
    expect((await takePhotoAllowance("g2", day)).ok).toBe(true);
    expect(await takePhotoAllowance("g3", day)).toEqual({ ok: false, reason: "global" });
  });
});
