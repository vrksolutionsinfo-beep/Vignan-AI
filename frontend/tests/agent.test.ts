import { expect, it } from "vitest";
import { farm } from "../server/farm.mjs";
import { today } from "../server/db.mjs";
import { canonical, ready } from "../server/inference.mjs";
const tomorrow = new Date(Date.parse(today()) + 86400000)
  .toISOString()
  .slice(0, 10);
const send = (
  text: string,
  previous?: string,
  updated = new Date().toISOString(),
) =>
  farm({
    user: { id: 88, farm: { crop: "Rice", district: "Krishna" } },
    op: "POST ask",
    b: { lang: "en", text, previous },
    list: async (kind: string, id: number) => {
      expect(id).toBe(88);
      return kind === "task"
        ? [{ state: "open", data: { title: "Inspect", due: tomorrow } }]
        : [];
    },
    weather: async () => ({
      source: "Fixture",
      updated,
      days: [
        { date: today(), rain: 4 },
        { date: tomorrow, rain: 9 },
      ],
    }),
  });
it("combines owned tasks and fresh forecasts", async () => {
  const out = await send("What tasks and rain are due?");
  expect(out.text).toContain("Inspect");
  expect(out.text).toContain("4 mm");
  expect(out.links).toEqual(["/calendar", "/weather"]);
});
it("resolves follow-ups without treating stale data as fresh", async () => {
  const out = await send("What about tomorrow?", "weather");
  expect(out.text).toContain("9 mm");
  expect(out.text).not.toContain("4 mm");
  expect((await send("rain", undefined, "2020-01-01")).text).toContain(
    "No fresh",
  );
});
it("matches bilingual crop names and checks model files", () => {
  expect(ready(canonical("వరి"))).toBe(true);
  expect(ready("Hosta")).toBe(false);
  expect(ready("Rice", { file: "missing.onnx" })).toBe(false);
});
