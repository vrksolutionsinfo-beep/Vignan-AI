import { test, expect } from "@playwright/test";
import cities from "../src/app/cities.json";

const origin =
  "http://127.0.0.1:" + Number(process.env.PLAYWRIGHT_PORT || 3119);

test("public city forecasts, planning, language and protected routes", async ({
  page,
}) => {
  test.setTimeout(240000);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/weather")) requests.push(r.url());
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: {
        clearWatch: () => {},
        watchPosition: (_success: unknown, denied: () => void) => {
          document.body.dataset.gps = "requested";
          denied();
          return 1;
        },
      },
    }),
  );
  await page.route("**/api/me", (route) =>
    route.fulfill({ status: 401, json: { detail: "Sign in" } }),
  );
  await page.route("**/api/google/**", (route) => route.abort());
  await page.route("**/api/public/news?*", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/api/public/prices", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/api/public/outlook", (route) =>
    route.fulfill({
      json: cities.map(({ id }, i) => ({
        id,
        updated: new Date().toISOString(),
        current: {
          temperature_2m: 26 + i,
          relative_humidity_2m: 52,
          wind_speed_10m: 9,
          weather_code: 1,
        },
        days: [
          {
            date: new Date().toISOString().slice(0, 10),
            temp_max: 32,
            temp_min: 22,
            prob: 28,
            rain: 4,
          },
        ],
      })),
    }),
  );
  await page.goto(origin);
  await expect(page.locator(".reading")).toContainText("26°C");
  await expect(page.locator("h1")).toContainText("Vijayawada");
  await expect(page.locator(".app-tabs")).toBeHidden();
  await expect(page.locator("body")).toHaveAttribute("data-gps", "requested");
  for (const width of [1440, 1024, 921, 768, 390, 375, 320]) {
    await page.setViewportSize({ width, height: width === 768 ? 420 : 900 });
    await expect(page.locator(".app-tabs")).toBeVisible({
      visible: width <= 920,
    });
    await expect(page.locator(".site-head nav")).toBeVisible({
      visible: width > 920,
    });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if ([1440, 390, 320].includes(width))
      await page.screenshot({
        path: "../docs/screens/portal-" + width + ".png",
        animations: "disabled",
      });
  }
  await page.locator(".yield-history summary").click();
  await expect(page.locator(".yield-history tbody tr")).toHaveCount(3);
  await page.getByLabel("Yield crop").selectOption("Bengal Gram");
  await expect(page.locator(".yield-history")).toContainText("previous year");
  await page.locator(".point-kurnool").click();
  await expect(page.locator("h1")).toContainText("Kurnool");
  await expect(page.locator(".planner-controls select")).toHaveValue("Kurnool");
  await page.getByLabel("Select city").selectOption("guntur");
  await expect(page.locator(".reading")).toContainText("28°C");
  await page.getByRole("button", { name: "Wind", exact: true }).click();
  await expect(page.locator(".point-guntur")).toContainText("km/h");
  await page.getByRole("button", { name: "7-day forecast" }).click();
  await expect(page.locator(".week")).toContainText("4 mm");
  await page.locator(".language-switch").click();
  await expect(page.locator("h1")).toContainText("గుంటూరు");
  await expect(page.locator(".planner-controls select")).toHaveValue("Guntur");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator(".language-switch").click();
  await page.getByRole("button", { name: "Rabi" }).click();
  await expect(page.locator(".crop-share")).toHaveCount(3);
  await page.locator('.fast-actions a[href="/doctor"]').click();
  await expect(page).toHaveURL(/sign-in\?next=\/doctor/);
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await expect(page.locator('a[href^="/sign-up"]')).toHaveAttribute(
    "href",
    "/sign-up?next=/doctor",
  );
  await page.goto(origin + "/home");
  await expect(page.locator(".region-map")).toBeVisible();
  await page.locator('footer a[href="/weather"]').click();
  await expect(page).toHaveURL(/sign-in\?next=\/weather/);
  expect(requests).toEqual([]);
});
test("failed feeds keep the city selector, planner and official sources usable", async ({
  page,
}) => {
  await page.route("**/api/public/**", (r) =>
    r.fulfill({ status: 503, json: {} }),
  );
  await page.goto(origin);
  await expect(page.getByText("Forecast unavailable")).toBeVisible();
  await expect(page.locator(".map-point b")).toHaveCount(0);
  await expect(page.locator(".market-sources a")).toHaveCount(2);
  await expect(page.locator(".crop-share")).toHaveCount(3);
});

test("GPS automatically centers the hero, follows movement and stops on manual selection", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 16.51, longitude: 80.65 });
  await page.route("**/api/public/**", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/public/intelligence?*", (r) =>
    r.fulfill({
      json: {
        updated: new Date().toISOString(),
        current: { temperature_2m: 28 },
        days: [],
      },
    }),
  );
  await page.goto(origin);
  const marker = page.locator(".gps-marker");
  await expect(marker).toContainText("28°C");
  await expect(marker).toContainText("Vijayawada");
  await expect(page.locator("h1")).toContainText("Vijayawada");
  const start = await page.locator(".gps-relief").getAttribute("style");
  await context.setGeolocation({ latitude: 16.31, longitude: 80.44 });
  await expect(page.locator("h1")).toContainText("Guntur", { timeout: 10000 });
  await expect(marker).toContainText("Guntur");
  await page.locator(".language-switch").click();
  await expect(marker).toContainText("గుంటూరు");
  await page.locator(".language-switch").click();
  await expect(page.locator(".gps-relief")).not.toHaveAttribute(
    "style",
    start!,
  );
  await page.getByLabel("Select city").selectOption("kurnool");
  await context.setGeolocation({ latitude: 16.51, longitude: 80.65 });
  await expect(page.locator("h1")).toContainText("Kurnool");
  await expect(marker).toHaveCount(0);
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(marker).toBeVisible();
  await page.getByRole("button", { name: "Stop tracking" }).click();
  await expect(marker).toHaveCount(0);
});

test("GPS terrain survives tile failure and an unavailable weather service", async ({page, context}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({latitude:28.6139,longitude:77.209});
  await page.setViewportSize({width:360,height:800});
  await page.route("**/api/public/**", route=>route.fulfill({status:503,json:{detail:"Unavailable"}}));
  await page.route("https://tiles.openfreemap.org/**", route=>route.abort());
  await page.goto(origin);
  const surface = page.locator(".gps-national");
  await expect(surface).toBeVisible();
  const checkMap = async () => {
    const covered = await surface.evaluate(async el => {
      const box = el.getBoundingClientRect();
      const frame = el.parentElement!.getBoundingClientRect();
      const image = new Image();
      image.src = getComputedStyle(el).backgroundImage.split('"')[1];
      await image.decode();
      return image.naturalWidth > 0 && frame.width > 250 && frame.height > 180 &&
        box.left < frame.left && box.right > frame.right && box.top < frame.top && box.bottom > frame.bottom;
    });
    expect(covered).toBe(true);
    await expect(page.locator(".gps-marker")).toBeVisible();
  };
  await checkMap();
  await page.getByRole("button",{name:"Street map"}).click();
  await expect(page.locator(".gps-wait")).toBeVisible();
  await checkMap();
  await page.getByRole("button",{name:"Terrain", exact:true}).click();
  await context.setGeolocation({latitude:16.51,longitude:80.65});
  await expect(page.locator(".gps-marker")).toContainText("Vijayawada");
  await expect(surface).toHaveCount(0);
});
