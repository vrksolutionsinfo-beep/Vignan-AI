import { test, expect } from "@playwright/test";
test("offline fallback, reconnect", async ({ page, context }) => {
  test.setTimeout(90000);
  await page.goto("http://127.0.0.1:3000/sign-in");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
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
    page.getByRole("heading", { name: "Good morning" }),
  ).toBeVisible();
});
