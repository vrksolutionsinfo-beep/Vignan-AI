import { test, expect, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import titles from "../src/app/titles.json";

const origin = "http://127.0.0.1:"+Number(process.env.PLAYWRIGHT_PORT || 3119);

test("farmer, officer and admin journeys", async ({ browser, request }) => {
  test.setTimeout(600000);
  const password = randomUUID();
  const server = spawn(
    process.execPath,
    ["tests/preview.mjs"],
    {
      env: { ...process.env, DATABASE_URL: "", APP_ENV: "test", CORS_ORIGINS: origin, VIGNAN_TEST_PASS: password },
      windowsHide: true,
      stdio: "inherit",
    },
  );
  try {
    await expect
      .poll(
        async () => {
          try {
            return (await request.get("http://127.0.0.1:8012/health")).status();
          } catch {
            return 0;
          }
        },
        { timeout: 120000 },
      )
      .toBe(200);
    async function open() {
      const page = await browser.newPage({
        serviceWorkers: "block",
        viewport: { width: 1440, height: 900 },
      });
      page.on("response", res => {
        if (res.url().includes("/doctor/checks")) console.log("Photo API", res.status());
      });
      page.on("pageerror", (e) => console.log("Page error", e.name));
      await page.route("**/api/**", async (route) => {
        const r = route.request();
        const url = new URL(r.url());
        if (url.pathname === "/api/weather") {
          await route.fulfill({ json: {
            updated: new Date().toISOString(), source: "Open-Meteo", score: null,
            current: {}, hourly: [], past: [], forecast: [], factors: [], anomaly: null,
            days: [{ date: "2026-10-12", rain: 2, et: 5 }],
          } });
          return;
        }
        if (url.pathname.startsWith("/api/tiles/")) {
          await route.abort();
          return;
        }
        url.port = "8012";
        // Chromium omits disk-backed file bytes when Playwright reconstructs a form.
        if (r.headers()["content-type"]?.startsWith("multipart/")) {
          await route.continue({url: url.href});
          return;
        }
        try {
          const upstream = await route.fetch({ url: url.href, timeout: 60000 });
          await route.fulfill({ response: upstream });
        } catch {
          await route.abort("failed").catch(()=>{});
        }
      });
      return page;
    }
    const farmer = await open(),
      staff = await open(),
      admin = await open();
    const visit = async (p: Page, route: string) => {
      await p.goto(origin + route, {
        waitUntil: "domcontentloaded",
      });
      await p.waitForSelector("h1", { timeout: 30000 });
      await p.evaluate(() => document.fonts.ready);
    };
    const fill = async (p: Page, fields: Record<string, string>) => {
      for (const [k, v] of Object.entries(fields))
        await p
          .locator('[name="' + k + '"]')
          .first()
          .fill(v);
    };
    async function sign(p: Page, name: string) {
      await visit(p, "/sign-in");
      await fill(p, { email: name + "@example.com", password });
      await p.locator("form button").first().click();
      await p.waitForURL(name === "admin" ? "**/admin" : "**/officer");
    }
    await visit(farmer, "/sign-up");
    await fill(farmer, {
      name: "Test farmer",
      email: "farmer@example.com",
      password,
    });
    await farmer.locator("form button").first().click();
    await farmer.waitForURL("**/onboarding");
    await fill(farmer, {
      district: "Krishna",
      mandal: "Vijayawada Rural",
      village: "Test village",
      crop: "Rice",
      stage: "mid",
      soil: "Clay",
      water: "Canal",
      sowing: "2026-10-10",
    });
    await farmer.getByLabel("lat", { exact: true }).fill("16.506");
    await farmer.getByLabel("lon", { exact: true }).fill("80.648");
    await farmer.locator("form button").click();
    await farmer.waitForURL("**/home");
    await expect(farmer.getByText(/Open-Meteo/).first()).toBeVisible({
      timeout: 40000,
    });
    await farmer.setViewportSize({width: 390, height: 844});
    await visit(farmer, "/assistant");
    await farmer.getByRole("button", {name:"My farm", exact:true}).click();
    await expect(farmer.getByText(/Krishna.*Vijayawada Rural.*Rice.*Clay.*Canal/)).toBeVisible();
    await farmer.getByRole("button", {name:"What should I plant?"}).click();
    await farmer.getByRole("link", {name:/Compare seasonal crops/}).click();
    await farmer.getByLabel("Planning season").selectOption("Rabi");
    await expect(farmer.locator(".crop-rec-btn").filter({hasText:"Bengal Gram"})).toBeVisible();
    await farmer.getByLabel("Planning season").selectOption("Kharif");
    await expect(farmer.locator(".crop-rec-btn").filter({hasText:"Cotton"})).toBeVisible();
    await expect(farmer.locator(".crop-rec-btn").filter({hasText:"Bengal Gram"})).toHaveCount(0);
    await visit(farmer, "/water");
    await farmer.getByLabel("Field area in hectares").fill("0.5");
    await expect(farmer.getByText(/20,000 L net deficit/)).toBeVisible();
    await visit(farmer, "/doctor");
    await farmer.locator('input[name=crop]').fill("Mango");
    await farmer.locator('input[type=file]').setInputFiles("../docs/crop-examples/Chilli-cercospora.jpg");
    await farmer.getByRole("button", { name: "Check my crop" }).click();
    await expect(farmer.getByText("No confirmed diagnosis")).toBeVisible({timeout: 30000});
    await expect(farmer.getByText(/Other symptoms or crops/)).toBeVisible();
    await expect(farmer.getByText(/Check both sides of leaves/)).toBeVisible();
    await expect(farmer.getByText("Review requested")).toHaveCount(0);
    if (process.env.VILLAGE_TEST_PHOTO) {
      await visit(farmer, "/doctor");
      await farmer.getByRole("button", { name: "Apple", exact: true }).click();
      await farmer.locator('input[type=file]').setInputFiles(process.env.VILLAGE_TEST_PHOTO);
      await farmer.getByRole("button", {name: "Check my crop"}).click();
      await expect(farmer.getByText("Possible match · Apple", {exact:true})).toBeVisible({timeout:30000});
      await expect(farmer.getByText(/Gather fallen leaves/)).toBeVisible();
      await expect(farmer.getByText("Review requested")).toHaveCount(0);
      await visit(farmer, "/assistant");
      await farmer.getByRole("button", {name:"My last scan", exact:true}).click();
      await expect(farmer.getByText(/Apple scab.*Gather fallen leaves/)).toBeVisible();
    }
    if (process.env.RICE_TEST_PHOTO) {
      await visit(farmer, "/doctor");
      await farmer.locator('input[type=file]').setInputFiles(process.env.RICE_TEST_PHOTO);
      await farmer.getByRole("button", { name: "Check my crop" }).click();
      await expect(farmer.getByText(/Possible match · Rice/)).toBeVisible({timeout: 30000});
      await expect(farmer.getByText("Brown spot", {exact: true}).first()).toBeVisible();
      await expect(farmer.getByText(/Check the root zone/)).toBeVisible();
    }
    const examples: Record<string, {image:string; name:string}> = JSON.parse(
      readFileSync("../docs/crop-examples/examples.json", "utf8")
    );
    for (const [crop, example] of Object.entries(examples)) {
      await visit(farmer, "/doctor");
      await farmer.locator('input[name=crop]').fill(crop);
      await farmer.locator('input[type=file]').setInputFiles("../docs/crop-examples/" + example.image);
      await farmer.getByRole("button", { name: "Check my crop" }).click();
      await expect(farmer.getByText("Possible match · " + crop, {exact:true})).toBeVisible({timeout:30000});
      await expect(farmer.getByText(example.name, {exact:true}).first()).toBeVisible();
      await expect(farmer.getByText("Plan a follow-up check")).toBeVisible();
      if (crop==="Chilli") {
        await expect(farmer.locator(".jr-model")).toContainText("chilli-dino-mobile-pilot-2");
        await farmer.screenshot({path:"../docs/screens/jalaraksha/chilli.png",animations:"disabled"});
        await visit(farmer,"/assistant");
        await farmer.getByRole("button",{name:"My last scan"}).click();
        await expect(farmer.getByText(/Possible match on your last check/)).toBeVisible();
        await farmer.evaluate(()=>window.scrollTo(0,0));
        await farmer.screenshot({path:"../docs/screens/jalaraksha/chat.png",animations:"disabled"});
      }
      console.log("Validated", crop, example.name);
    }
    await farmer.setViewportSize({width: 1440, height: 900});
    await visit(farmer, "/calendar");
    await farmer.getByRole("button", {name:"Schedule three field checks"}).click();
    await expect(farmer.getByText(/Inspect leaves and photograph visible damage/).first()).toBeVisible({timeout: 45000});
    await visit(farmer, "/assistant");
    await farmer.getByRole("button", {name:"Open tasks"}).click();
    await expect(farmer.getByText(/Earliest open task/)).toBeVisible();
    await farmer.getByRole("button", {name:"My last scan"}).click();
    await expect(farmer.getByText(/Possible match on your last check/)).toBeVisible();
    await expect(farmer.getByRole("link", {name:/Open Crop Doctor/})).toBeVisible();
    console.log("Crop uploads, water, local assistant and calendar checks passed");
    await sign(staff, "disaster_officer");
    await sign(admin, "admin");
    await visit(staff, "/officer/compose");
    await staff
      .locator("select[name=mandals]")
      .selectOption("Vijayawada Rural");
    await fill(staff, {
      until: "2099-02-02T12:00",
      en: "Test advisory",
      te: "పరీక్ష",
      action: "Test only",
      actionTe: "పరీక్ష మాత్రమే",
    });
    await staff.locator("form button").click();
    await staff.waitForURL("**/officer/approvals");
    await expect(
      staff.getByText("Test advisory", { exact: true }),
    ).toBeVisible();
    const routes = Object.keys(titles).filter(url => url !== "/");
    for (const [i, url] of routes.entries()) {
      const p =
        url.startsWith("/admin") || url.startsWith("/expert/") || url === "/officer/photos" ? admin : url.startsWith("/officer") ? staff : farmer;
      if (url === "/home") {
        await staff.getByRole("button", { name: "Approve and send" }).click();
        await expect(staff.getByText("Approved and sent")).toBeVisible();
      }
      if (url === "/officer/approvals") {
        await visit(staff, "/officer/compose");
        await staff
          .locator("select[name=mandals]")
          .selectOption("Vijayawada Rural");
        await fill(staff, {
          until: "2099-02-02T12:00",
          en: "Second test",
          te: "పరీక్ష",
          action: "Test only",
          actionTe: "పరీక్ష మాత్రమే",
        });
        await staff.locator("form button").click();
        await staff.waitForURL("**/officer/approvals");
      }
      await visit(p, url);
      await p
        .locator(".skeleton")
        .first()
        .waitFor({ state: "hidden", timeout: 30000 })
        .catch(() => {});
      if (process.env.TEST_GOOGLE && ["/sign-in", "/sign-up", "/settings"].includes(url))
        await p
          .locator('iframe[src*="accounts.google.com/gsi/button"]')
          .first()
          .waitFor({ timeout: 6500 })
          .catch(() => {});
      await p.waitForTimeout(450);
      for (const width of [1440, 390, 360]) {
        await p.setViewportSize({ width, height: 900 });
        await p.waitForTimeout(200);
        expect
          .soft(
            await p.evaluate(() => document.documentElement.scrollWidth),
            url + " at " + width,
          )
          .toBeLessThanOrEqual(width);
        if (width !== 360)
          await p.screenshot({
            path:
              "../docs/screens/" +
              String(i + 1).padStart(2, "0") +
              "-" +
              width +
              ".png",
            fullPage: true,
            animations: "disabled",
          });
      }
      if (url === "/alerts") {
        await p.context().setOffline(true);
        await p.getByLabel("Feedback").first().selectOption("useful");
        await expect(p.getByText("Queued offline")).toBeVisible();
        const sent = p.waitForResponse(r => r.url().includes("/api/feedback/") && r.request().method() === "POST");
        await p.context().setOffline(false);
        const response = await sent;
        expect(response.status()).toBe(200);
        expect(response.request().postDataJSON().rating).toBe("useful");
        await p.getByRole("button", { name: "Acknowledge alert" }).click();
        await expect(p.getByText(/Acknowledged/).first()).toBeVisible();
      }
      if (url === "/officer")
        await expect(p.getByText("100%").last()).toBeVisible();
      if (url === "/admin")
        await expect(p.locator("select").first()).toBeVisible();
      if (url === "/officer/approvals") {
        await p.getByRole("button", { name: "Reject draft" }).click();
        await expect(p.getByText("Rejected", { exact: true })).toBeVisible();
      }
      await p.getByRole("button", { name: "తెలుగు", exact: true }).click();
      await expect(p.locator("html")).toHaveAttribute("lang", "te");
      expect
        .soft(
          await p.evaluate(() => document.documentElement.scrollWidth),
          url + " Telugu",
        )
        .toBeLessThanOrEqual(360);
      await p.getByRole("button", { name: "EN", exact: true }).click();
      await p.setViewportSize({ width: 1440, height: 900 });
      console.log(url);
    }
  } finally {
    server.kill();
  }
});
