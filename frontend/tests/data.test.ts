import { it, expect } from "vitest";
import { netLitres, need, active, Farm, Entry } from "../src/app/lib";
it("handles missing rainfall and unsupported crops", () => {
  const day = { date: "2026-01-01", rain: 2, et: 5 };
  const rice = { crop: "Rice", stage: "mid" } as Farm;
  expect(need(day, rice)).toBe(4);
  expect(need({ ...day, rain: null }, rice)).toBeNull();
  expect(need(day, { ...rice, crop: "other" })).toBeNull();
  expect(need({ ...day, rain: 20 }, rice)).toBe(0);
});
it("rejects expired alerts", () =>
  expect(active({ until: "2020-01-01" } as Entry)).toBe(false));

it("uses crop-specific coefficients in English and Telugu only at the confirmed stage", () => {
  const farm = { crop: " Groundnut ", stage: "Mid season" } as Farm;
  const day = { date: "2026-01-01", rain: 2, et: 4 };
  expect(need(day, farm)).toBe(2.6);
  expect(need(day, { crop: "వేరుశెనగ", stage: "మధ్య దశ" } as Farm)).toBe(2.6);
  expect(need(day, { ...farm, crop: "watermelon" })).toBe(2);
  expect(need(day, { ...farm, stage: "sowing" })).toBeNull();
  expect(need({ ...day, et: NaN }, farm)).toBeNull();
  expect(need({ ...day, rain: -1 }, farm)).toBeNull();
});

it("converts net depth to litres for a valid field area", () => {
  expect(netLitres(4, 0.5)).toBe(20000);
  expect(netLitres(0, 2)).toBe(0);
  expect(netLitres(1, 0)).toBeNull();
  expect(netLitres(-1, 2)).toBeNull();
  expect(netLitres(NaN, 2)).toBeNull();
});
