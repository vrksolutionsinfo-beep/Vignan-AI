import { describe, expect, it } from "vitest";
import { buildCropGuide, CROP_CALENDARS, getCalendarTemplate } from "../server/crop-calendars.mjs";
import { farm } from "../server/farm.mjs";

describe("crop-specific calendar guide", () => {
  it("resolves supported crops and aliases with traceable sources", () => {
    for (const crop of ["Rice", "Tomato", "Chilli", "Cotton", "Groundnut", "Maize"]) {
      const spec = getCalendarTemplate(crop);
      expect(spec).toBeTruthy();
      expect(spec?.stages.length).toBeGreaterThanOrEqual(4);
      expect(spec?.tasks.length).toBeGreaterThanOrEqual(4);
      expect(spec?.source_url).toMatch(/^https:\/\//);
    }
    expect(getCalendarTemplate("Paddy")?.crop).toBe("Rice");
    expect(getCalendarTemplate("వరి")?.crop).toBe("Rice");
  });

  it("computes dated stages and current stage for a Day 50 Rice profile", () => {
    const guide = buildCropGuide(
      { crop: "Rice", sowing: "2026-07-01", water: "Canal" },
      "2026-08-20",
      ["Kharif · Monsoon", "ఖరీఫ్ · వర్షాకాలం"],
    );
    expect(guide?.supported).toBe(true);
    expect(guide?.day).toBe(50);
    expect(guide?.current_stage?.id).toBe("panicle_initiation");
    expect(guide?.stages[0].start_date).toBe("2026-07-01");
    expect(guide?.stages[0].status).toBe("done");
    expect(guide?.stages.at(-1)?.status).toBe("upcoming");
    expect(guide?.adaptation_en).toContain("Kharif");
    expect(guide?.adaptation_te).toContain("ఖరీఫ్");
    expect(guide?.assumptions_en).toMatch(/7–15 days/);
    expect(guide?.assumptions_te).toMatch(/7–15 రోజులు/);
  });

  it("adapts season and rainfed notes without inventing unsupported crop guides", () => {
    const rabi = buildCropGuide(
      { crop: "Maize", sowing: "2026-11-01", water: "Rainfed" },
      "2026-12-21",
      ["Rabi · Post-monsoon", "రబీ · శీతాకాలం"],
    );
    expect(rabi?.supported).toBe(true);
    expect(rabi?.adaptation_en).toContain("Rabi");
    expect(rabi?.adaptation_te).toContain("రబీ");

    const unsupported = buildCropGuide(
      { crop: "Dragonfruit", sowing: "2026-07-01", water: "Rainfed" },
      "2026-08-20",
      ["Kharif · Monsoon", "ఖరీఫ్ · వర్షాకాలం"],
    );
    expect(unsupported?.supported).toBe(false);
    expect(unsupported?.stages).toEqual([]);
    expect(unsupported?.current_stage).toBeNull();
    expect(unsupported?.source_name).toBeNull();
    expect(unsupported?.assumptions_en).toContain("No verified stage-by-stage calendar");
    expect(unsupported?.assumptions_te).toContain("నిర్ధారిత దశలవారీ క్యాలెండర్");
    expect(Object.keys(CROP_CALENDARS)).toHaveLength(6);
  });

  it("inserts past generated tasks as open (not done) and preserves existing user tasks", async () => {
    const fiftyDaysAgo = new Date(Date.now() - 50 * 86400000).toISOString().slice(0, 10);
    const rows: Array<{ id: number; kind: string; owner: number; state: string; data: Record<string, unknown>; unique_key?: string }> = [
      {
        id: 101,
        kind: "task",
        owner: 7,
        state: "done",
        data: { title: "User completed task", due: fiftyDaysAgo, plan: false, sensitive: false },
      },
    ];
    let nextId = 102;
    const res = await farm({
      op: "GET calendar",
      user: { id: 7, farm: { crop: "Rice", sowing: fiftyDaysAgo, water: "Canal", stage: "mid" } },
      list: async (kind: string) => (kind === "template" ? [] : rows.filter((r) => r.kind === kind)),
      query: async (_sql: string, owner: number, dataJson: string, _at: string, uniqueKey: string) => {
        if (rows.some((r) => r.unique_key === uniqueKey)) return [];
        const item = { id: nextId++, kind: "task", owner, state: "open", data: JSON.parse(dataJson), unique_key: uniqueKey };
        rows.push(item);
        return [{ id: item.id }];
      },
      weather: async () => null,
    });
    const generated = res.tasks.filter((t: { plan: boolean }) => t.plan);
    expect(generated.length).toBeGreaterThan(0);
    expect(generated.every((t: { state: string }) => t.state === "open")).toBe(true);
    const userTask = res.tasks.find((t: { title: string }) => t.title === "User completed task");
    expect(userTask?.state).toBe("done");
  });
});
