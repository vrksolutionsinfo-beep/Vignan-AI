import { it, expect, vi, afterEach } from "vitest";
import { headlines } from "../server/bulletins.mjs";
import { provider } from "../server/providers.mjs";
import cities from "../src/app/cities.json";
import model from "../src/app/ap-planner.json";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("only shows fresh, dated article links and removes duplicates", () => {
  const now = Date.parse("2026-12-21T03:00Z");
  const item = (time: number, site = "news.google.com") =>
    "<item><title>Test &amp; update</title><link>https://" +
    site +
    "/rss/articles/abc</link><pubDate>" +
    new Date(time).toUTCString() +
    "</pubDate></item>";
  expect(
    headlines(
      item(now - 8 * 86400000) +
        item(now + 86400000) +
        item(now, "invalid.test"),
      now,
    ),
  ).toEqual([]);
  expect(headlines(item(now) + item(now), now)).toEqual([
    {
      title: "Test & update",
      link: "https://news.google.com/rss/articles/abc",
      published: now,
    },
  ]);
});

it("rejects stale and future readings and makes a single batch call for all cities", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-21T03:30:00Z"));
  const fetch = vi.fn(async () =>
    Response.json(
      cities.map((_, i) => ({
        current: {
          temperature_2m: 23,
          time:
            i === 0
              ? "2026-12-20T09:00"
              : i === 1
                ? "2026-12-22T09:00"
                : "2026-12-21T09:00",
        },
      })),
    ),
  );
  vi.stubGlobal("fetch", fetch);
  const query = {
    op: "GET public/outlook",
    params: new URLSearchParams(),
    user: null,
    path: "public/outlook",
  };
  const [a, b] = await Promise.all([provider(query), provider(query)]);
  expect(a).toHaveLength(6);
  expect(a).toEqual(b);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("includes both seasons for every historical district with ranked area shares", () => {
  expect(Object.keys(model)).toHaveLength(13);
  for (const district of Object.values(model)) {
    for (const season of [district.Kharif, district.Rabi]) {
      expect(season).toHaveLength(3);
      const shares = season.map((item) => Number(item[1]));
      expect(shares).toEqual([...shares].sort((a, b) => b - a));
      expect(
        shares.reduce((total, value) => total + value, 0),
      ).toBeLessThanOrEqual(100.2);
    }
  }
});
