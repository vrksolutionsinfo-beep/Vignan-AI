import {test, expect} from "@playwright/test";

test("public pages, bilingual banners and protected services", async ({page}) => {
  test.setTimeout(540000);
  page.setDefaultTimeout(60000);
  await page.route("**/api/me", route => route.fulfill({status: 401, json: {detail: "Sign in"}}));
  await page.route("**/api/google/**", route => route.abort());
  const origin = "http://127.0.0.1:3000";
  const requests:string[] = [];
  page.on("request", r => { if (r.url().includes("/api/weather")) requests.push(r.url()); });
  await page.goto(origin, {waitUntil:"domcontentloaded",timeout:120000});
  await expect(page.locator(".pitch h1")).toBeVisible({timeout:120000});
  await expect(page.locator(".pitch h1")).toContainText("Weather & flood");
  await expect(page.locator(".map")).toHaveCount(0);
  for (const width of [1440,1024,768,390,320]) {
    await page.setViewportSize({width,height:900});
    await expect(page.locator(".app-tabs")).toBeVisible({visible:width<=920});
    await expect(page.locator(".site-head nav")).toBeVisible({visible:width>920});
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).filter(i=>i.loading!=="lazy").map(i=>i.decode())); });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (process.env.PREVIEW && [1440,390].includes(width)) await page.screenshot({path:"../preview-"+width+".png",timeout:90000});
  }
  await page.getByRole("button",{name:"Next banner"}).click();
  await expect(page.locator(".pitch h1")).toContainText("Track rivers");
  await page.locator(".language-switch").click();
  await expect(page.locator(".pitch h1")).toContainText("నదులు");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator(".language-switch").click();
  await page.getByRole("button",{name:"View all"}).click();
  await expect(page.locator(".service-list a:visible")).toHaveCount(12);
  expect(requests).toEqual([]);
  await page.locator('.service-list a[href="/doctor"]').click();
  await expect(page).toHaveURL(/sign-in\?next=\/doctor/,{timeout:60000});
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await expect(page.locator('a[href^="/sign-up"]')).toHaveAttribute("href","/sign-up?next=/doctor");
  await page.goto(origin+"/home",{timeout:60000});
  await expect(page.locator(".pitch")).toBeVisible({timeout:30000});
  await page.locator('.service-list a[href="/weather"]').click();
  await expect(page).toHaveURL(/sign-in\?next=\/weather/,{timeout:60000});
  expect(requests).toEqual([]);
});
