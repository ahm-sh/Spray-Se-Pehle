import { describe, expect, it } from "vitest";
import { decide } from "../src/lib/decide";
import { PROBLEMS, PROBLEM_IDS } from "../src/lib/knowledge";

const insectsWithThreshold = PROBLEM_IDS.filter(
  (id) => PROBLEMS[id].kind === "insect" && PROBLEMS[id].threshold !== null,
);

describe("decide: official thresholds", () => {
  it("matches the official Punjab ETL table (checked 28 Nov 2026)", () => {
    expect(insectsWithThreshold.sort()).toEqual(
      ["cotton_jassid", "cotton_pink_bollworm", "cotton_thrips", "cotton_whitefly", "wheat_aphid"].sort(),
    );
    expect(PROBLEMS.cotton_whitefly.threshold?.value).toBe(5); // 5 adult or nymph or both per leaf
    expect(PROBLEMS.cotton_jassid.threshold?.value).toBe(1); // 1 adult or nymph per leaf
    expect(PROBLEMS.cotton_thrips.threshold?.value).toBe(8); // 8-10 per leaf, lower bound
    expect(PROBLEMS.cotton_pink_bollworm.threshold?.value).toBe(5); // 5 larvae / 100 bolls
    expect(PROBLEMS.wheat_aphid.threshold?.value).toBe(25); // 25 / tiller
  });

  for (const id of insectsWithThreshold) {
    it(`${id}: asks for a count first`, () => {
      const v = decide(id, null);
      expect(v.action).toBe("ask_count");
      expect(v.askAbout).toBe(id);
    });
    it(`${id}: below threshold -> don't spray, recheck in 3 days`, () => {
      const v = decide(id, "below");
      expect(v.action).toBe("dont_spray");
      expect(v.recheckDays).toBe(3);
      expect(v.chemicals).toEqual([]);
    });
    it(`${id}: at/above threshold -> spray`, () => {
      const v = decide(id, "at_or_above");
      expect(v.action).toBe("spray");
    });
    it(`${id}: unsure -> explain how to count`, () => {
      const v = decide(id, "unsure");
      expect(v.action).toBe("ask_count");
      expect(v.explainCounting).toBe(true);
    });
  }

  it("whitefly spray lists only the verified Pakistani actives", () => {
    const v = decide("cotton_whitefly", "at_or_above");
    expect(v.chemicalsUnverified).toBe(false);
    expect(v.chemicals.map((c) => c.activeIngredient)).toContain("Pyriproxyfen");
  });

  it("jassid/thrips/pink bollworm/wheat aphid spray is flagged unverified (no invented chemicals)", () => {
    for (const id of ["cotton_jassid", "cotton_thrips", "cotton_pink_bollworm", "wheat_aphid"] as const) {
      const v = decide(id, "at_or_above");
      expect(v.chemicals).toEqual([]);
      expect(v.chemicalsUnverified).toBe(true);
    }
  });
});

describe("decide: virus, fungus, missing data", () => {
  it("leaf curl virus never recommends a spray for the virus; asks about whitefly", () => {
    const v = decide("cotton_leaf_curl_virus", null);
    expect(v.action).toBe("virus_check_vector");
    expect(v.askAbout).toBe("cotton_whitefly");
    expect(v.chemicals).toEqual([]);
  });

  it("wheat rusts -> spray a fungicide, never an insecticide", () => {
    for (const id of ["wheat_yellow_rust", "wheat_brown_rust"] as const) {
      const v = decide(id, null);
      expect(v.action).toBe("spray");
      expect(PROBLEMS[id].chemicalClass).toBe("fungicide");
      expect(v.chemicals.length).toBeGreaterThan(0);
    }
  });

  it("wheat aphid uses the official 25 per tiller threshold", () => {
    expect(decide("wheat_aphid", null).action).toBe("ask_count");
    expect(decide("wheat_aphid", "below").action).toBe("dont_spray");
    expect(decide("wheat_aphid", "at_or_above").action).toBe("spray");
  });
});
