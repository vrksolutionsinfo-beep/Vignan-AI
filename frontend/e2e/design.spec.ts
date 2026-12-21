import { expect, test } from "@playwright/test";

const base = "http://127.0.0.1:" + Number(process.env.PLAYWRIGHT_PORT || 3119);

test.use({ serviceWorkers: "block", reducedMotion: "reduce" });
test("farm navigation, missing flood data, chart and form safeguards", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const updated = new Date().toISOString();
  const fixtures: Record<string, unknown> = {
    me: {
      id: 1,
      key: "fixture",
      role: "farmer",
      name: "Test Farmer",
      email: "test@example.invalid",
      farm: {
        village: "Test field",
        district: "Test district",
        crop: "Rice",
        stage: "Vegetative",
        soil: "Loam",
        water: "Canal",
        mandal: "Test",
        lat: 16.9,
        lon: 82.2,
        sowing: "2026-06-01",
        updated,
      },
    },
    weather: {
      updated,
      source: "Fixture",
      score: null,
      factors: [],
      current: { temperature_2m: 27, weather_code: 1 },
      hourly: [],
      forecast: [],
      past: [],
      days: [{ date: "2026-06-01", rain: 4, et: 2 }],
    },
    ledger: {
      entries: [],
      months: [
        { month: "2026-06", amount: 100 },
        { month: "2026-07", amount: 200 },
      ],
      income: 0,
      expense: 300,
      profit: -300,
      per_acre: null,
      acres: null,
    },
    "doctor/checks/1": {
      id: 1,
      at: updated,
      state: "unsupported",
      crop: "Hosta",
      photos: [],
      asked: false,
    },
    prefs: { unit: "quintal", pinned: [] },
    "market/prices": {
      sample: true,
      stale: true,
      day: "2026-06-03",
      rows: [
        {
          market: "Test mandi",
          district: "Test district",
          variety: "Test",
          min: 100,
          max: 300,
          modal: 200,
          nearby: false,
        },
      ],
    },
    "market/trend": {
      series: [
        { day: "2026-06-01", modal: 190 },
        { day: "2026-06-02", modal: 195 },
        { day: "2026-06-03", modal: 200 },
      ],
      position: null,
      msp: [],
    },
    alerts: [],
    notices: { unread: 0, items: [] },
    advice: [],
  };
  const writes: string[] = [];
  await page.route("**/*", (r) => {
    const url = new URL(r.request().url());
    if (url.origin !== base) return r.abort();
    if (!url.pathname.startsWith("/api/")) return r.continue();
    if (r.request().method() !== "GET" && !url.pathname.includes("challenge"))
      writes.push(url.pathname);
    const value = fixtures[url.pathname.slice(5)];
    return value
      ? r.fulfill({ json: value })
      : r.fulfill({ status: 503, json: { detail: "Unavailable" } });
  });
  const capture = async (name: string) => {
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      return document.fonts.ready;
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: info.outputPath(name + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/home");
  await expect(page.locator(".jr-svc-card")).toHaveCount(6);
  await expect(page.locator(".jr-greeting")).toContainText("Test");
  for (const link of await page
    .locator(".jr-svc-card,.jr-hero-cta,.bottom a,.lang button")
    .all()) {
    const box = await link.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
  const contrast = await page.locator(".jr-hero-cta").evaluate((el) => {
    const luminance = (rgb: string) => {
      const values = rgb
        .match(/\d+/g)!
        .map((x) => Number(x) / 255)
        .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
    };
    const css = getComputedStyle(el);
    const stops = css.backgroundImage.match(/rgb\([^)]+\)/g) || [
      css.backgroundColor,
    ];
    return Math.min(
      ...stops.map(
        (color) => (luminance(color) + 0.05) / (luminance(css.color) + 0.05),
      ),
    );
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await capture("home");
  const menu = page.getByRole("button", { name: "Services" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await capture("services");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await page.getByRole("button", { name: "తెలుగు" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "te");
  await page.setViewportSize({ width: 320, height: 760 });
  await capture("telugu");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await capture("desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/flood-risk");
  await expect(page.locator(".intel-gauge")).toContainText("Unavailable");
  await expect(page.locator(".intel-factors")).toContainText("River discharge");
  await capture("flood");
  await page.goto(base + "/weather");
  await page.getByText("Data table", { exact: true }).click();
  await expect(page.getByText("4 mm", { exact: true }).first()).toBeVisible();
  await expect(
    page.locator("section:has(details) canvas").first(),
  ).toBeVisible();
  await capture("weather");
  await page.locator(".wx-studio").scrollIntoViewIfNeeded();
  await page.locator(".wx-studio").hover();
  const top = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 250);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top);
  await page.goto(base + "/sign-up");
  await expect(page.locator("form:invalid")).toBeVisible();
  await page.locator("input[name=password]").fill("short");
  await expect(page.locator("input[name=password]:invalid")).toBeVisible();
  await capture("signup");
  await page.goto(base + "/market/item?c=Rice");
  await expect(page.getByText(/Sample prices only/)).toBeVisible();
  await expect(page.getByText(/older than 3 days/)).toBeVisible();
  await page.getByText("Data table", { exact: true }).click();
  await expect(page.locator(".tbl")).toContainText("195");
  await expect(page.locator("canvas").first()).toBeVisible();
  await capture("market");
  await page.goto(base + "/ledger");
  await expect(page.locator(".jr-spending i").first()).toHaveCSS(
    "height",
    "50px",
  );
  await page.locator(".jr-spending + details summary").click();
  await expect(page.locator(".tbl")).toContainText("2026-07");
  await capture("ledger");
  await page.goto(base + "/doctor/result?id=1");
  await expect(page.getByText("No confirmed diagnosis")).toBeVisible();
  await expect(
    page.getByText(/Optional review shares your photos/),
  ).toBeVisible();
  await capture("unsupported");
  await page.goto(base + "/settings");
  await page.locator("summary").filter({ hasText: "Delete account" }).click();
  const confirm = page.locator("input[name=confirm]");
  await confirm.fill("delete");
  await expect(page.locator("input[name=confirm]:invalid")).toBeVisible();
  await capture("deletion");
  await page.goto(base + "/terms?splash", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".jr-splash")).toBeVisible();
  await expect(page.locator(".jr-splash-title")).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
  await page.screenshot({ path: info.outputPath("splash.png") });
  await expect(page.locator(".jr-splash")).toHaveCount(0);
  expect(writes).toEqual([]);
});
