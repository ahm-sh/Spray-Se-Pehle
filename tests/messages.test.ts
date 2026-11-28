import { describe, expect, it } from "vitest";
import { decide, type CountBand } from "../src/lib/decide";
import { replyForDiagnosis } from "../src/lib/flow";
import { PROBLEM_IDS } from "../src/lib/knowledge";
import {
  countOptions,
  decodeCountOption,
  encodeCountOption,
  renderVerdict,
  renderWeather,
  type Reply,
} from "../src/lib/messages";

// WhatsApp Cloud API limits
const BUTTON_TITLE_MAX = 20;
const BUTTON_ID_MAX = 256;
const INTERACTIVE_BODY_MAX = 1024;
const TEXT_BODY_MAX = 4096;

function allReplies(): Reply[] {
  const replies: Reply[] = [];
  for (const id of PROBLEM_IDS) {
    for (const band of [null, "below", "at_or_above", "unsure"] as (CountBand | null)[]) {
      replies.push(renderVerdict(decide(id, band)));
    }
  }
  return replies;
}

describe("messages", () => {
  it("every verdict renders non-empty Urdu and English", () => {
    for (const r of allReplies()) {
      expect(r.ur.trim().length).toBeGreaterThan(10);
      expect(r.en.trim().length).toBeGreaterThan(10);
      expect(r.ur).not.toContain("undefined");
      expect(r.en).not.toContain("undefined");
    }
  });

  it("fits WhatsApp limits", () => {
    for (const r of allReplies()) {
      if (r.options?.length) {
        expect(r.options.length).toBeLessThanOrEqual(3);
        expect(r.ur.length).toBeLessThanOrEqual(INTERACTIVE_BODY_MAX);
        for (const o of r.options) {
          expect(o.titleUr.length).toBeLessThanOrEqual(BUTTON_TITLE_MAX);
          expect(o.id.length).toBeLessThanOrEqual(BUTTON_ID_MAX);
        }
      } else {
        expect(r.ur.length).toBeLessThanOrEqual(TEXT_BODY_MAX);
      }
    }
  });

  it("count option ids round-trip and reject junk", () => {
    const id = encodeCountOption("cotton_whitefly", "below");
    expect(decodeCountOption(id)).toEqual({ problemId: "cotton_whitefly", band: "below" });
    expect(decodeCountOption("c|not_a_pest|below")).toBeNull();
    expect(decodeCountOption("c|cotton_whitefly|lots")).toBeNull();
    expect(decodeCountOption("hello")).toBeNull();
  });

  it("whitefly buttons use the official threshold of 5", () => {
    expect(countOptions("cotton_whitefly").map((o) => o.titleEn)).toEqual(["Less than 5", "5 or more", "Not sure"]);
  });

  it("weather replies cover rain, wind and ok", () => {
    const base = { rainTime: null, maxWindKmh: 5, windTooHigh: false, temperatureC: 20 };
    expect(renderWeather({ ...base, ok: true, rainInHours: null }).en).toContain("fine for spraying");
    expect(renderWeather({ ...base, ok: false, rainInHours: 3, rainTime: "2026-11-28T14:00" }).en).toContain("14:00");
    expect(renderWeather({ ...base, ok: false, rainInHours: null, windTooHigh: true, maxWindKmh: 25 }).en).toContain("25 km/h");
  });
});

describe("replyForDiagnosis", () => {
  const base = { is_plant_photo: true, crop: "cotton" as const, visible_evidence: "x" };

  it("low confidence -> ask for a better photo, no verdict", () => {
    const r = replyForDiagnosis({ ...base, problem: "cotton_whitefly", confidence: "low" });
    expect(r.verdict).toBeNull();
    expect(r.reply.en).toContain("couldn't tell");
  });

  it("whitefly -> counting question with 3 buttons", () => {
    const r = replyForDiagnosis({ ...base, problem: "cotton_whitefly", confidence: "high" });
    expect(r.verdict?.action).toBe("ask_count");
    expect(r.reply.options).toHaveLength(3);
    expect(r.reply.en).toContain("Whitefly");
  });

  it("leaf curl virus -> 'no spray cures it' + whitefly buttons", () => {
    const r = replyForDiagnosis({ ...base, problem: "cotton_leaf_curl_virus", confidence: "medium" });
    expect(r.reply.en).toContain("no spray that cures");
    expect(r.reply.options?.[0].id).toContain("cotton_whitefly");
  });

  it("wheat rust -> fungicide spray + location request", () => {
    const r = replyForDiagnosis({ ...base, crop: "wheat", problem: "wheat_yellow_rust", confidence: "high" });
    expect(r.verdict?.action).toBe("spray");
    expect(r.reply.en).toContain("fungicide");
    expect(r.reply.requestLocation).toBe(true);
  });

  it("other crop / not a plant", () => {
    expect(replyForDiagnosis({ ...base, crop: "other", problem: "other_problem", confidence: "high" }).reply.en).toContain(
      "only advise on cotton and wheat",
    );
    expect(replyForDiagnosis({ ...base, is_plant_photo: false, problem: "unclear", confidence: "low" }).verdict).toBeNull();
  });
});
