import { test, expect } from "@playwright/test";
const origin = "http://127.0.0.1:"+Number(process.env.PLAYWRIGHT_PORT || 3119);

test("offline fallback, reconnect", async ({ page, context }) => {
  test.setTimeout(180000);
  await page.route("**/api/me", route => route.fulfill({status: 401, json: {detail: "Sign in"}}));
  await page.goto(origin+"/terms", {waitUntil: "domcontentloaded"});
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload({waitUntil: "domcontentloaded"});
  await context.unroute("**/_next/static/synthetic-asset.js");
  await context.setOffline(true);
  await page.goto(origin+"/weather");
  await expect(page).toHaveURL(/\/offline$/);
  await expect(
    page.getByRole("heading", { name: "You are offline" }),
  ).toBeVisible();
  await expect(
    page.getByText("Offline · Saved data may be stale"),
  ).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(
    page.locator(".conditions h1"),
  ).toBeVisible();
});

test("updated service worker evicts old shell cache and fetches fresh local static assets on normal reload", async ({ page, context }) => {
  await page.route("**/api/me", route => route.fulfill({ status: 401, json: { detail: "Sign in" } }));
  await context.route("**/_next/static/synthetic-asset.js", route =>
    route.fulfill({ status: 200, contentType: "application/javascript", body: "fresh-online-v9" }),
  );
  await page.goto(origin + "/terms", { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => {
    const oldCache = await caches.open("vignan-shell-8");
    await oldCache.put("/_next/static/stale-test.js", new Response("stale-v8"));
    const userCache = await caches.open("vignan-user-data");
    await userCache.put("/api/me", new Response("{}"));
    const reg = await navigator.serviceWorker.ready;
    await reg.update();
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const shellCache = await caches.open("vignan-shell-9");
    await shellCache.put(
      "/_next/static/synthetic-asset.js",
      new Response("cached-synthetic", { headers: { "content-type": "application/javascript" } }),
    );
  });
  const cacheKeys = await page.evaluate(() => caches.keys());
  expect(cacheKeys).not.toContain("vignan-shell-8");
  expect(cacheKeys).toContain("vignan-shell-9");
  expect(cacheKeys).toContain("vignan-user-data");

  const onlineBody = await page.evaluate(() =>
    fetch("/_next/static/synthetic-asset.js").then((r) => r.text()),
  );
  expect(onlineBody).toBe("fresh-online-v9");

  await context.unroute("**/_next/static/synthetic-asset.js");
  await context.setOffline(true);
  const offlineBody = await page.evaluate(() =>
    fetch("/_next/static/synthetic-asset.js").then((r) => r.text()),
  );
  expect(offlineBody).toBe("cached-synthetic");
  await page.goto(origin + "/weather");
  await expect(page).toHaveURL(/\/offline$/);
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  await context.setOffline(false);
});
