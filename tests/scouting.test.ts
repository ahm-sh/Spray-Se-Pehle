import { describe, expect, it } from "vitest";
import { OFFICIAL_SCOUTING, hotspots } from "../src/lib/scouting";

describe("official scouting data (Pest Warning, 1st week Oct 2026)", () => {
  it("covers every tehsil in the report", () => {
    expect(OFFICIAL_SCOUTING).toHaveLength(61);
    expect(OFFICIAL_SCOUTING.reduce((s, t) => s + t.spotsVisited, 0)).toBe(4407); // report total
  });

  it("matches the report's tehsil hot-spot tables", () => {
    expect(hotspots("mealybug", 3).map((t) => [t.tehsil, t.mealybug])).toEqual([
      ["Yazman", 17.0],
      ["Ahmadpur East", 15.9],
      ["Bahawalpur", 13.1],
    ]);
    expect(hotspots("pinkBollworm", 2).map((t) => [t.tehsil, t.pinkBollworm])).toEqual([
      ["Multan", 11.5],
      ["Kallur Kot", 7.7],
    ]);
    expect(hotspots("whitefly", 1)[0]).toMatchObject({ tehsil: "Khanpur", whitefly: 4.5 });
    expect(hotspots("clcv", 1)[0]).toMatchObject({ tehsil: "Kallur Kot", clcv: 5.1 });
    expect(hotspots("jassid")).toEqual([expect.objectContaining({ tehsil: "Renala Khurd", jassid: 3.3 })]);
  });

  it("every coordinate is inside Punjab's bounding box", () => {
    for (const t of OFFICIAL_SCOUTING) {
      expect(t.lat).toBeGreaterThan(27.5);
      expect(t.lat).toBeLessThan(33.5);
      expect(t.lon).toBeGreaterThan(69.3);
      expect(t.lon).toBeLessThan(75.5);
    }
  });
});
