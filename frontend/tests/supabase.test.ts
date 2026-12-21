import { NextRequest } from "next/server";
import { expect, it } from "vitest";
import { GET, POST } from "../src/app/api/[...path]/route";

function request(path: string, method = "GET", body?: unknown, headers = {}) {
  const req = new NextRequest("https://example.invalid/api/" + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  return (method === "POST" ? POST : GET)(req);
}

it("rejects anonymous access and refuses writes without the app header", async () => {
  expect((await request("me")).status).toBe(401);
  expect((await request("ledger", "POST")).status).toBe(403);
  expect((await request("admin")).status).toBe(401);
});

it("rejects forged ownership and cross-origin requests", async () => {
  const headers = { "x-vignan": "1", cookie: "v2=invalid" };
  const entry = { owner: 1, amount: 50, kind: "expense", day: "2026-01-01" };
  expect((await request("ledger", "POST", entry, headers)).status).toBe(422);
  expect(
    (
      await request("ledger", "POST", entry, {
        ...headers,
        origin: "https://example.invalid",
      })
    ).status,
  ).toBe(403);
});

it.runIf(process.env.VIGNAN_LIVE_CHECK === "1")(
  "checks the installed session function",
  async () => {
    const response = await request("me", "GET", undefined, {
      cookie: "v2=invalid-session",
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
  },
  15000,
);
