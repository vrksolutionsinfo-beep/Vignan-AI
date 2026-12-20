import { test, expect } from "@playwright/test";
test("offline fallback, reconnect", async ({ page, context }) => {
  test.setTimeout(180000);
  await page.route("**/api/me", route => route.fulfill({status: 401, json: {detail: "Sign in"}}));
  await page.goto("http://127.0.0.1:3000/terms", {waitUntil: "domcontentloaded"});
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload({waitUntil: "domcontentloaded"});
  await context.setOffline(true);
  await page.goto("http://127.0.0.1:3000/weather");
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
    page.locator(".pitch h1"),
  ).toBeVisible();
});
