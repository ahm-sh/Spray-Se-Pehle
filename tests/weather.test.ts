import { describe, expect, it } from "vitest";
import { evaluateSprayWindow, type HourlyForecast } from "../src/lib/weather";

function forecast(overrides: Partial<HourlyForecast> = {}): HourlyForecast {
  const n = 12;
  return {
    time: Array.from({ length: n }, (_, i) => `2026-11-28T${String(6 + i).padStart(2, "0")}:00`),
    precipitation: Array(n).fill(0),
    precipitation_probability: Array(n).fill(5),
    wind_speed_10m: Array(n).fill(6),
    temperature_2m: Array(n).fill(18),
    ...overrides,
  };
}

describe("evaluateSprayWindow", () => {
  it("calm and dry -> ok", () => {
    const w = evaluateSprayWindow(forecast());
    expect(w.ok).toBe(true);
    expect(w.rainInHours).toBeNull();
    expect(w.windTooHigh).toBe(false);
  });

  it("rain amount in 4 hours -> not ok, reports when", () => {
    const precipitation = Array(12).fill(0);
    precipitation[4] = 1.2;
    const w = evaluateSprayWindow(forecast({ precipitation }));
    expect(w.ok).toBe(false);
    expect(w.rainInHours).toBe(4);
    expect(w.rainTime).toBe("2026-11-28T10:00");
  });

  it("high rain probability counts as rain", () => {
    const precipitation_probability = Array(12).fill(5);
    precipitation_probability[2] = 70;
    expect(evaluateSprayWindow(forecast({ precipitation_probability })).rainInHours).toBe(2);
  });

  it("wind above 15 km/h in the next 3 hours -> not ok", () => {
    const wind_speed_10m = Array(12).fill(6);
    wind_speed_10m[1] = 22;
    const w = evaluateSprayWindow(forecast({ wind_speed_10m }));
    expect(w.ok).toBe(false);
    expect(w.windTooHigh).toBe(true);
    expect(w.maxWindKmh).toBe(22);
  });

  it("strong wind later in the day doesn't block spraying now", () => {
    const wind_speed_10m = Array(12).fill(6);
    wind_speed_10m[8] = 30;
    expect(evaluateSprayWindow(forecast({ wind_speed_10m })).ok).toBe(true);
  });

  it("null probabilities are treated as no rain", () => {
    const w = evaluateSprayWindow(forecast({ precipitation_probability: Array(12).fill(null) }));
    expect(w.ok).toBe(true);
  });
});
