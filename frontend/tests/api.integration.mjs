import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fixture } from "./preview.mjs";
import { handle } from "../server/api.mjs";
import { pilots } from "../server/inference.mjs";
import { farm, seasonFor } from "../server/farm.mjs";
import { jobs } from "../server/jobs.mjs";
import { transaction } from "../server/db.mjs";

test("PostgreSQL session, ownership, officer permissions, prices and deletion", async (t) => {
  const password = randomUUID(),
    db = await fixture(password);
  t.after(() => db.close());
  function browser() {
    let cookie = "";
    return async (method, path, data, status = 200) => {
      const form = data instanceof FormData;
      const req = new Request("http://localhost/api/" + path, {
        method,
        headers: { cookie, "x-vignan": "1" },
        body: form ? data : JSON.stringify(data),
      });
      const r = await handle(req, db);
      assert.equal(
        r.status,
        status,
        method + " " + path + " returned " + r.status,
      );
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      if (r.headers.get("content-type") === "image/jpeg")
        return (await r.arrayBuffer()).byteLength;
      return r.json();
    };
  }
  const a = browser(),
    b = browser(),
    admin = browser(),
    staff = browser();
  const farmer = await a("POST", "signup", {
    email: "a@example.com",
    password,
    name: "First",
  });
  await b("POST", "signup", {
    email: "b@example.com",
    password,
    name: "Second",
  });
  await admin("POST", "signin", { email: "admin@example.com", password });
  await staff("POST", "signin", {
    email: "disaster_officer@example.com",
    password,
  });
  await a("GET", "admin", undefined, 403);
  await a("GET", "expert/kb", undefined, 403);
  await staff("GET", "expert/queue", undefined, 403);
  await a("PUT", "roles/" + farmer.id + "?role=admin", {}, 403);
  await a("PUT", "farm", {
    district: "Krishna", mandal: "Test mandal", village: "Test village",
    crop: "Rice", soil: "Clay", water: "Canal", sowing: "2026-01-01",
    lat: 16.5, lon: 80.6,
  });
  const own = await a("POST", "ask", {lang: "en", text: "My farm"});
  assert.match(own.text, /Krishna/);
  assert.doesNotMatch(own.text, /80.6|16.5|example.com/);
  const other = await b("POST", "ask", {lang: "en", text: "My farm", id: farmer.id});
  assert.doesNotMatch(other.text, /Krishna|Test mandal/);
  const yieldAnswer = await a("POST", "ask", {lang: "te", text: "దిగుబడి చరిత్ర"});
  assert.match(yieldAnswer.text, /2017/);
  const entry = await a("POST", "ledger", {
    kind: "income",
    amount: 50,
    day: "2026-01-01",
  });
  const balance=await a("POST","ask",{text:"my profit",lang:"en"});
  assert.match(balance.text,/profit ₹50/);
  await b("DELETE", "ledger/" + entry.id);
  assert.equal((await a("GET", "ledger")).income, 50);
  assert.equal((await b("GET", "ledger")).entries.length, 0);
  const task = await a("POST", "calendar", {
    title: "Inspect",
    due: "2026-01-02",
  });
  await b("PUT", "calendar/" + task.id + "/done", {}, 404);
  const form = new FormData();
  form.set("crop", "Chilli");
  form.set(
    "images",
    new Blob([readFileSync("../docs/crop-examples/Chilli-cercospora.jpg")]),
    "leaf.jpg",
  );
  const check = await a("POST", "doctor/checks", form);
  const image = "doctor/images/" + check.photos[0];
  assert.ok((await a("GET", image)) > 100);
  await b("GET", image, undefined, 404);
  await admin("GET", image, undefined, 404);
  await a("POST", "doctor/checks/" + check.id + "/officer");
  await admin("GET", image);
  await staff("GET", image, undefined, 404);
  await admin("POST", "expert/checks/" + check.id + "/answer", {
    label: "unclear",
    severity: "Low",
    training: true,
  });
  assert.equal((await admin("GET", "admin/models")).labelled, 0);
  const csv = new FormData();
  csv.set(
    "sheet",
    new Blob([readFileSync("../docs/AP-market-HISTORICAL-July-2026.csv")]),
    "sheet.csv",
  );
  await b("POST", "market/import", csv, 403);
  const result = await admin("POST", "market/import", csv);
  assert.ok(result.rows > 0);
  const anonymous = browser();
  assert.deepEqual(await anonymous("GET", "public/prices"), []);
  await anonymous("GET", "market/commodities", undefined, 401);
  await anonymous("GET", "weather", undefined, 401);
  await anonymous("GET", "weather-map", undefined, 401);
  const markets = await a("GET", "market/commodities");
  assert.ok(markets.items.length);
  const q = "?commodity=" + encodeURIComponent(markets.items[0].name);
  await a("GET", "market/prices" + q);
  await a("GET", "market/trend" + q);
  await a("POST", "market/alerts", {
    commodity: markets.items[0].name,
    target: 10,
    direction: "above",
  });
  await transaction(db, (tx) => jobs({ ...tx, b: {} }));
  await a("POST", "logout");
  await a("GET", "me", undefined, 401);
  await a("POST", "signin", { email: "a@example.com", password });
  await a("POST", "account/delete", { confirm: "DELETE", password });
  await a("GET", "me", undefined, 401);
  await admin("GET", image, undefined, 404);
  assert.equal(
    (await db.query("select count(*)::int n from vignan.photos")).rows[0].n,
    0,
  );
});

test("Seasonal plan and assistant work without network, price keys or weather", async () => {
  const months = ["Rabi", "Rabi", "Zaid", "Zaid", "Zaid", "Kharif", "Kharif", "Kharif", "Kharif", "Kharif", "Rabi", "Rabi"];
  for (const [i, expected] of months.entries())
    assert.equal(seasonFor("2026-" + String(i+1).padStart(2, "0") + "-15")[0], expected);
  const context = {
    user: {farm: {district: "Krishna", crop: "Rice", water: "Canal", soil: "Clay"}},
    one: async () => ({}), query: async () => [],
    weather: async () => { throw Error("Offline"); },
  };
  for (const season of new Set(months)) {
    const result = await farm({...context, op:"GET crops/recommend", params:new URLSearchParams({season})});
    const crops = result.recommendations.map(x => x.crop);
    assert.equal(crops.includes("Cotton"), season === "Kharif");
    assert.equal(crops.includes("Bengal Gram"), season === "Rabi");
    assert.equal(result.weather.temp, null);
    assert.equal(result.recommendations.some(r => r.reason_en.includes("2014")), season !== "Zaid");
    const answer = await farm({...context, op:"POST ask", b: {lang:"en", text:"Which crop for " + season}});
    assert.ok(answer.text.includes(crops[0]));
    assert.equal(answer.href, "/crops");
  }
  const safe = await farm({...context,op:"POST ask",b:{lang:"en",text:"Which pesticide dose for my crop?"}});
  assert.match(safe.text, /Never guess/);
});

test("Google login creates an OAuth redirect and rejects a callback with no flow cookie", async (t) => {
  const db = await fixture(randomUUID());
  t.after(() => db.close());
  const previous = [process.env.GOOGLE_CLIENT_ID,process.env.GOOGLE_CLIENT_SECRET];
  try {
    process.env.GOOGLE_CLIENT_ID = "test.invalid";
    process.env.GOOGLE_CLIENT_SECRET = randomUUID();
    const login = await handle(new Request("http://localhost/api/google/login?next=/doctor"),db);
    assert.equal(login.status,302);
    const dest = new URL(login.headers.get("location"));
    assert.equal(dest.origin, "https://accounts.google.com");
    assert.ok(dest.searchParams.get("state"));
    assert.match(login.headers.get("set-cookie"),/goauth=/);
    const callback = await handle(new Request("http://localhost/api/google/callback?code=bad&state=bad"),db);
    assert.equal(callback.status, 302);
    assert.equal(callback.headers.get("location"),"/sign-in?oauth_error=Invalid%20OAuth%20state");
    assert.doesNotMatch(callback.headers.get("set-cookie") || "", /v2=[^;]/);
    assert.doesNotMatch(callback.headers.get("set-cookie") || "", /session=[^;]/);
  } finally {
    for (const [i,k] of ["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET"].entries()) {
      if (previous[i] === undefined) delete process.env[k];
      else process.env[k] = previous[i];
    }
  }
});

test("Every screening result returns its own guidance in both assistant languages", async () => {
  const failures = [];
  for (const [crop, pilot] of Object.entries(pilots)) {
    for (const [label, card] of Object.entries(pilot.cards)) {
      for (const lang of ["en","te"]) {
        const context = {
          user:{id:731, farm:{crop, district:"Krishna"}},
          op:"POST ask",
          list:async (kind, owner) => {
            assert.equal(kind, "check");
            assert.equal(owner, 731);
            return [{state:"result", at:"2026-01-01",data:{pilot:true,crop,label}}];
          },
        };
        const scan = await farm({...context, b:{lang,text:lang==="te"?"చివరి పరీక్ష":"my last scan"}});
        const action = card["cultural_"+lang][0];
        assert.ok(action && scan.text.includes(action), crop+" "+label+" "+lang);
        assert.equal(card.chemical.length, 0);
        if (label==="healthy") continue;
        assert.match(card.url,/^https?:/);
        const question = crop + " " + card["name_"+lang];
        const answer = await farm({...context, b:{lang,text:question}});
        if (!answer.text.includes(action)) failures.push(question);
      }
    }
  }
  assert.deepEqual(failures, []);
});
