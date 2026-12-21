import { afterEach, expect, it, vi } from "vitest";
import { provider, sources } from "../server/providers.mjs";

const request = {
  op: "GET layer/fires",
  path: "layer/fires",
  params: new URLSearchParams(),
  user: { farm: { lat: 16.51, lon: 80.65 } },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("rejects a stale regional feed instead of reporting zero fires", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-21T09:00:00Z"));
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(
        "latitude,longitude,acq_date,acq_time\n16.51,80.65,2026-12-20,0859\n",
      ),
  );
  await expect(provider(request)).rejects.toMatchObject({ status: 503 });
  expect(sources().find((x) => x.source === "NASA FIRMS")).toMatchObject({
    error: "Unavailable or stale",
  });
});

it("filters remote and future detections and preserves the provider timestamp", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-21T09:00:00Z"));
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(
        "latitude,longitude,acq_date,acq_time\n16.51,80.65,2026-12-21,0830\n27,85,2026-12-21,0815\n16.51,80.65,2026-12-21,0901\n",
      ),
  );
  await expect(provider(request)).resolves.toMatchObject({
    updated: "2026-12-21T08:30:00.000Z",
    points: [{ lat: 16.51, lon: 80.65 }],
  });
});

it("rejects farms outside the service area before calling the provider", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await expect(
    provider({ ...request, user: { farm: { lat: 0, lon: 0 } } }),
  ).rejects.toMatchObject({ status: 503 });
  expect(fetch).not.toHaveBeenCalled();
});

it("uses dated MODIS data when the NOAA-20 file contains only a header", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-21T09:00:00Z"));
  vi.stubGlobal("fetch", async (url: string) => new Response(
    "latitude,longitude,acq_date,acq_time\n" +
    (url.includes("MODIS") ? "16.51,80.65,2026-12-21,0830\n" : "")
  ));
  await expect(provider(request)).resolves.toMatchObject({
    source: "NASA FIRMS MODIS", updated: "2026-12-21T08:30:00.000Z",
    points: [{ lat: 16.51, lon: 80.65 }],
  });
});
