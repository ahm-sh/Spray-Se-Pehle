import { describe, expect, it } from "vitest";
import { checkBottle, effectiveClass } from "../src/lib/bottle";
import type { LabelReading } from "../src/lib/vision";

function label(overrides: Partial<LabelReading> = {}): LabelReading {
  return {
    is_pesticide_label: true,
    product_name: "TestBrand",
    active_ingredients: ["Pyriproxyfen"],
    concentration: "10.8% EC",
    chemical_class: "insecticide",
    registration_number_visible: true,
    registration_number: "123",
    confidence: "high",
    notes: "",
    ...overrides,
  };
}

describe("bottle check", () => {
  it("whitefly + an officially recommended insecticide -> match", () => {
    const r = checkBottle(label(), "cotton_whitefly");
    expect(r.status).toBe("match");
    expect(r.matched).toBe("Pyriproxyfen");
    expect(r.reply.en).toContain("right product");
  });

  it("adds the resistance note for flonicamid on whitefly", () => {
    const r = checkBottle(label({ active_ingredients: ["Flonicamid"] }), "cotton_whitefly");
    expect(r.status).toBe("match");
    expect(r.reply.en).toContain("resistance");
  });

  it("wheat rust + an insecticide -> wrong class, asks for a fungicide", () => {
    const r = checkBottle(label({ active_ingredients: ["Imidacloprid"] }), "wheat_yellow_rust");
    expect(r.status).toBe("wrong_class");
    expect(r.reply.en).toContain("fungal disease");
    expect(r.reply.en).toContain("Tebuconazole");
  });

  it("wheat rust + an official fungicide -> match, including combo products", () => {
    expect(checkBottle(label({ active_ingredients: ["Tebuconazole"], chemical_class: "fungicide" }), "wheat_brown_rust").status).toBe(
      "match",
    );
    const combo = checkBottle(
      label({ active_ingredients: ["Trifloxystrobin", "Tebuconazole"], chemical_class: "fungicide" }),
      "wheat_yellow_rust",
    );
    expect(combo.status).toBe("match");
  });

  it("whitefly + an insecticide not on the list -> not_on_list with the official list", () => {
    const r = checkBottle(label({ active_ingredients: ["Chlorpyrifos"] }), "cotton_whitefly");
    expect(r.status).toBe("not_on_list");
    expect(r.reply.en).toContain("Pyriproxyfen");
  });

  it("jassid + an insecticide not on the official jassid list -> not_on_list", () => {
    expect(checkBottle(label({ active_ingredients: ["Acetamiprid"] }), "cotton_jassid").status).toBe("not_on_list");
    expect(checkBottle(label({ active_ingredients: ["Flupyradifurone"] }), "cotton_jassid").status).toBe("match");
  });

  it("wheat aphid (no official product list) + insecticide -> right type but unverified", () => {
    expect(checkBottle(label({ active_ingredients: ["Imidacloprid"] }), "wheat_aphid").status).toBe("class_ok_unverified");
  });

  it("mealybug + an official product -> match", () => {
    expect(checkBottle(label({ active_ingredients: ["Profenofos"] }), "cotton_mealybug").status).toBe("match");
  });

  it("leaf curl virus: no spray cures it; a whitefly chemical is only useful above the whitefly threshold", () => {
    expect(checkBottle(label({ active_ingredients: ["Chlorpyrifos"] }), "cotton_leaf_curl_virus").status).toBe("virus_no_cure");
    const v = checkBottle(label(), "cotton_leaf_curl_virus");
    expect(v.status).toBe("virus_vector_chemical");
    expect(v.reply.en).toContain("5 or more");
  });

  it("our verdict was don't spray -> don't buy anything", () => {
    expect(checkBottle(label(), "cotton_whitefly", false).status).toBe("not_needed");
  });

  it("states the label-only disclaimer exactly once in every reply", () => {
    const cases = [
      checkBottle(label(), "cotton_whitefly", false),
      checkBottle(label(), "cotton_whitefly"),
      checkBottle(label({ active_ingredients: ["Imidacloprid"] }), "wheat_yellow_rust"),
      checkBottle(label(), "cotton_leaf_curl_virus"),
      checkBottle(label(), null),
    ];
    for (const c of cases) expect(c.reply.en.split("only a lab can test").length - 1).toBe(1);
  });

  it("no diagnosis yet -> describe and ask for a leaf photo", () => {
    const r = checkBottle(label(), null);
    expect(r.status).toBe("no_target");
    expect(r.reply.en).toContain("leaf first");
  });

  it("unreadable or not a label -> ask for a clearer photo", () => {
    expect(checkBottle(label({ is_pesticide_label: false }), "cotton_whitefly").status).toBe("unreadable");
    expect(checkBottle(label({ confidence: "low" }), "cotton_whitefly").status).toBe("unreadable");
    expect(checkBottle(label({ active_ingredients: [], chemical_class: "unknown" }), "cotton_whitefly").status).toBe("unreadable");
  });

  it("warns when no registration number is visible", () => {
    const r = checkBottle(label({ registration_number_visible: false }), "cotton_whitefly");
    expect(r.reply.en).toContain("No registration number");
  });

  it("always says we can't test the contents", () => {
    expect(checkBottle(label(), "cotton_whitefly").reply.en).toContain("only a lab can test");
  });

  it("infers the class from the official lists when the label doesn't say", () => {
    expect(effectiveClass(label({ chemical_class: "unknown", active_ingredients: ["Propiconazole"] }))).toBe("fungicide");
    expect(effectiveClass(label({ chemical_class: "unknown", active_ingredients: ["Flupyradifurone"] }))).toBe("insecticide");
    expect(effectiveClass(label({ chemical_class: "unknown", active_ingredients: ["Mystery"] }))).toBe("unknown");
  });
});
