import {agent} from "./agent.mjs";
import { z } from "zod";
import { parse } from "csv-parse/sync";
import { readFile } from "node:fs/promises";
import {
  now,
  today,
  show,
  hash,
  str,
  requireThat,
  fail,
  csv,
  done,
} from "./db.mjs";
import { canonical, pilots } from "./inference.mjs";
import { buildCropGuide, getCalendarTemplate } from "./crop-calendars.mjs";
import catalog from "./catalog.json" with { type: "json" };
import yields from "../src/app/ap-yield.json" with { type: "json" };
import plan from "../src/app/ap-planner.json" with { type: "json" };
import { feed } from "./providers.mjs";
const datePlus = (date, n) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
const env = process.env;
const te = (name) =>
  Object.entries(catalog.telugu).find(([k]) =>
    name.toLowerCase().includes(k),
  )?.[1] || null;
export {te as commodityNameTe};
const steps = [
  {
    day: 0,
    en: "Inspect leaves and photograph visible damage",
    te: "ఆకులను పరిశీలించి నష్టం కనిపిస్తే ఫోటో తీయండి",
  },
  {
    day: 2,
    en: "Check soil moisture and record rainfall",
    te: "నేల తేమ చూసి వర్షపాతం నమోదు చేయండి",
  },
  {
    day: 7,
    en: "Compare leaf photos and record changes",
    te: "ఆకు ఫోటోలు పోల్చి మార్పులు నమోదు చేయండి",
  },
];
async function calendar({ user, op, list, query, weather }) {
  const f = user.farm,
    manual = op === "POST calendar/field-checks";
  if (manual) requireThat(f, 409, "Set up your farm");
  const customPlan = manual
    ? null
    : (await list("template")).find(
        (r) => r.data.crop.toLowerCase() === f?.crop.toLowerCase(),
      )?.data.steps;
  const plan = manual
    ? steps
    : customPlan || getCalendarTemplate(f?.crop)?.tasks || [];
  let added = 0;
  const before = await list("task", user.id);
  for (const s of plan) {
    const due = datePlus(manual ? today() : f.sowing, s.day),
      key = hash(
        [
          manual ? "field-checks" : "plan",
          user.id,
          f.crop,
          manual ? today() : f.sowing,
          s.day,
          manual ? "" : s.en,
        ].join(":"),
      );
    const prefix = manual ? f.crop + " · " : "";
    const data = {
      due,
      title: prefix + s.en,
      te: prefix + s.te,
      plan: !manual,
      sensitive: !!s.sensitive,
    };
    if (before.some((r) => r.data.title === data.title && r.data.due === due))
      continue;
    if (before.length + added >= 300) {
      if (manual) fail(409, "Too many tasks");
      break;
    }
    added += (
      await query(
        "insert into items(kind,owner,state,data,at,unique_key) values('task',$1,'open',$2,$3,$4) on conflict(unique_key) do nothing returning id",
        user.id,
        JSON.stringify(data),
        now(),
        key,
      )
    ).length;
  }
  if (manual) return { added };
  const tasks = (added ? await list("task", user.id) : before)
    .map(show)
    .sort((x, y) => x.due.localeCompare(y.due));
  const days =
    f && tasks.some((t) => t.sensitive)
      ? (await weather(f).catch(() => null))?.days.slice(0, 2)
      : null;
  const season = seasonFor(today());
  return {
    tasks,
    season,
    day: f ? Math.floor((Date.parse(today()) - Date.parse(f.sowing)) / 86400000) : null,
    crop: f?.crop,
    stage: f?.stage,
    rain_soon:
      days?.length === 2 && days.every((d) => Number.isFinite(d.rain))
        ? days[0].rain + days[1].rain
        : null,
    has_plan: tasks.some((x) => x.plan),
    guide: buildCropGuide(f, today(), season),
  };
}
async function ask(context) {
  const { user, b, list, weather } = context;
  const { lang, text } = z
    .object({ lang: z.enum(["te", "en"]), text: z.string().min(1).max(500) })
    .parse(b);
  const q = text.toLowerCase(),
    tel = lang === "te",
    reply = (en, te, href) => ({ text: tel ? te : en, href });
  const fallback = reply(
    "No verified answer. Check symptoms in Crop Doctor or rainfall and ET₀ in Water management. Never guess a chemical dose.",
    "నిర్ధారిత సమాధానం లేదు. లక్షణాలకు పంట వైద్యుడు, నీటి అంచనాకు నీటి నిర్వహణ చూడండి. మందుల మోతాదు ఊహించవద్దు.",
  );
  if (
    !user.farm ||
    /pesticide|dose|chemical|fungicide|spray|insecticide|మందు|మోతాదు|పిచికారీ/.test(q)
  )
    return fallback;
  const f = user.farm;
  if (/yield|దిగుబడి/.test(q)) {
    const district = Object.keys(yields).find(d => d.toLowerCase() === f.district.toLowerCase());
    const crop = catalog.profiles.find(p => q.includes(p.crop.toLowerCase()) || q.includes(p.te))?.crop || canonical(f.crop);
    const result = district && Object.hasOwn(yields[district], crop) && yields[district][crop]["2017"];
    return result ? reply(
      district + " · " + crop + " · 2017 recorded district yield " + result.actual + " kg/ha. Historical estimate " + result.estimate + " kg/ha. Current farm yield is unknown.",
      district + " · " + crop + " · 2017 జిల్లా దిగుబడి " + result.actual + " కిలోలు/హెక్టారు. అప్పటి అంచనా " + result.estimate + " కిలోలు/హెక్టారు. ప్రస్తుత పొలం దిగుబడి తెలియదు.",
      "/crops") : reply("No verified yield history for this crop and district.", "ఈ జిల్లా, పంటకు దిగుబడి చరిత్ర లేదు.", "/crops");
  }
  if (/what (should|can|to) (i |we )?(plant|grow|sow)|crop (plan|recommend|choice)|which crop|best crop|season|kharif|rabi|zaid|ఖరీఫ్|రబీ|వేసవి|recommend.*crop|ఏ పంట|పంటల సూచన|సీజన్|కాలానికి/.test(q)) {
    const params = new URLSearchParams();
    if (/kharif|ఖరీఫ్/.test(q)) params.set("season", "Kharif");
    if (/rabi|రబీ/.test(q)) params.set("season", "Rabi");
    if (/zaid|వేసవి/.test(q)) params.set("season", "Zaid");
    const result = await farm({ ...context, op: "GET crops/recommend", params });
    const choices = result.recommendations.slice(0, 3);
    const first = choices[0];
    return {
      text: [
        f.district, result.season[lang], f.soil, f.water,
        choices.map(x => tel ? x.te : x.crop).join(", "),
        first?.["reason_" + lang], first?.["risks_" + lang],
        tel ? "విత్తే ముందు స్థానిక విత్తే సమయం, నీటి లభ్యత చూడండి." :
          "Check the local sowing window and available water before planting.",
      ].filter(Boolean).join(" · "),
      href: "/crops",
    };
  }
  if (/^(show (me )?)?(my (farm|profile|field|crop|soil)|నా (పొలం|పంట వివరాలు|ప్రొఫైల్))[?.! ]*$/.test(q.trim()))
    return { text: [tel ? "మీ పొలం" : "Your farm", f.district, f.mandal, f.crop, f.stage, f.soil, f.water].filter(Boolean).join(" · ") };
  if (
    /last (scan|check|result)|my (scan|result|diagnosis)|last diagnosis|చివరి (ఫోటో|పరీక్ష)|నా పరీక్ష/.test(q)
  ) {
    const r = (await list("check", user.id))[0],
      d = r?.data,
      card = d?.pilot && r.state === "result" && pilots[d.crop]?.cards[d.label];
    if (!r) return reply("No saved checks yet. Upload a leaf photo to start.", "ఇంకా పరీక్షలు లేవు. ఆకు ఫోటో పంపండి.", "/doctor");
    if (r.state==="unsure" || d.feedback?.correct===false) return reply(
      d.crop+" · No confirmed diagnosis. Check the affected leaves and try a clearer photo.",
      d.crop+" · వ్యాధి నిర్ధారణ కాలేదు. స్పష్టమైన ఫోటోతో మళ్లీ ప్రయత్నించండి.", "/doctor");
    if (r.state==="answered" && d.officer) return {text:[d.crop,d.officer.label,(tel && d.officer.note_te)||d.officer.note_en,r.at].filter(Boolean).join(" · "),href:"/doctor"};
    if (!card && r.state==="result" && d.label) return {text:[tel?"సాధ్యమైన పోలిక":"Possible match",d.crop,d.label,r.at].join(" · "),href:"/doctor"};
    return card
      ? {
          text: [
            tel ? "చివరి పరీక్షలో సాధ్యమైన పోలిక" : "Possible match on your last check",
            d.crop,
            card["name_" + lang],
            r.at,
            card["symptoms_" + lang],
            card["cultural_" + lang][0],
          ].join(" · "),
          href: "/doctor",
        }
      : reply(
          "Open your check history to see the latest status.",
          "తాజా స్థితి కోసం పరీక్షల చరిత్ర చూడండి.",
          "/doctor",
        );
  }
  if (/calendar|tasks?|remind|పనులు|పనుల|క్యాలెండ/.test(q)) {
    const t = (await list("task", user.id))
      .filter((r) => r.state === "open")
      .map(show)
      .sort((a, b) => a.due.localeCompare(b.due))[0];
    return t
      ? {
          text:
            (tel ? "గడువు · " : "Earliest open task · ") +
            t.due +
            " · " +
            ((tel && t.te) || t.title),
          href: "/calendar",
        }
      : reply(
          "No open tasks. Add a field inspection in Calendar.",
          "పెండింగ్ పనులు లేవు. క్యాలెండరులో పొలం తనిఖీ నమోదు చేయండి.",
          "/calendar",
        );
  }
  if (/market|mandi|price|ధర|మార్కెట్/.test(q)) {
    const requested = catalog.profiles.find(p => q.includes(p.crop.toLowerCase()) || q.includes(p.te));
    const crop = requested || catalog.profiles.find(p => p.crop === canonical(f.crop));
    const key = crop?.market_key || f.crop;
    const row = await context.one(
      "select day,market,commodity,modal_price from prices where lower(district)=lower($1) and lower(commodity) in (lower($2),lower($3)) and day between $4 and $5 and source='Agmarknet via data.gov.in' order by day desc,market,variety limit 1",
      f.district, key, crop?.crop || f.crop, datePlus(today(), -3), today());
    return row ? {
      text: [row.commodity, f.district, row.market, row.day, "₹" + row.modal_price,
        tel ? "క్వింటాల్‌కు మోడల్ ధర" : "modal price per quintal", "Agmarknet"].join(" · "),
      href: "/market",
    } : reply(
      "No recent verified price for " + key + " in " + f.district + ". Check variety and date before comparing markets.",
      f.district + " · " + key + "కు తాజా ధృవీకరించిన ధర లేదు. రకం, తేదీ చూడండి.",
      "/market");
  }
  if (/irrigat|watering|water need|నీట|నీరు/.test(q)) {
    const w = await weather(f).catch(() => null);
    const target = /tomorrow|రేపు/.test(q) ? datePlus(today(),1) : today();
    const day = w?.days?.find(d => d.date === target);
    const prefix = [f.crop, f.stage, f.water, f.soil, target,
      !Number.isFinite(day?.rain) && (tel ? "వర్ష సూచన అందుబాటులో లేదు" : "Forecast unavailable"),
      Number.isFinite(day?.rain) && (tel ? "వర్ష సూచన " : "Rain forecast ") + day.rain + " mm",
      Number.isFinite(day?.et) && "ET₀ " + day.et + " mm"].filter(Boolean).join(" · ");
    return reply(
      prefix + " · Check soil moisture before irrigating. Enter field size in Water for a volume estimate.",
      prefix + " · నీరు పెట్టే ముందు నేల తేమ చూడండి. నీటి అంచనాకు పొలం విస్తీర్ణం నమోదు చేయండి.",
      "/water");
  }
  const matches = Object.keys(pilots).filter((k) =>
    [k.toLowerCase(), ...pilots[k].aliases].some((n) => q.includes(n)),
  );
  if (matches.length > 1)
    return reply(
      "Ask about one crop at a time.",
      "ఒక్కసారి ఒక పంట గురించి అడగండి.",
      "/doctor",
    );
  const crop = matches[0] || canonical(user.farm.crop);
  // Prefer the most specific matching name, e.g. narrow brown spot over brown spot.
  const specificity = ([key,card]) => Math.max(0,...[key.replaceAll("_"," "),card.name_en,card.name_te]
    .filter(n=>n && q.includes(n.toLowerCase())).map(n=>n.length));
  for (const [k, d] of Object.entries(pilots[crop]?.cards || {}).sort((a,b)=>specificity(b)-specificity(a)))
    if (
      k !== "healthy" &&
      [k.replaceAll("_", " "), d.name_en.toLowerCase(), d.name_te].some(
        (n) => n && q.includes(n),
      )
    )
      return {
        text: [
          crop,
          d["name_" + lang],
          d["symptoms_" + lang],
          d["cultural_" + lang][0],
          d.publisher,
        ].join(" · "),
        href: "/doctor",
      };
  if (/disease|leaf|leaves|spot|blight|rust|mildew|తెగులు|మచ్చ|ఆకు/.test(q))
    return reply(
      "Photograph an affected leaf in daylight. A photo alone cannot confirm the cause.",
      "పగటి వెలుతురులో దెబ్బతిన్న ఆకు ఫోటో తీయండి. ఒక్క ఫోటోతో కారణం నిర్ధారించలేం.",
      "/doctor",
    );
  if (/rain|weather|forecast|వర్ష|వాతావరణ/.test(q)) {
    const w = await weather(user.farm).catch(() => null),
      rain = w?.days
        .filter(d=>d.date>=today() && d.date<=datePlus(today(),1) && (!/tomorrow|రేపు/.test(q)||d.date===datePlus(today(),1)))
        .filter((d) => Number.isFinite(d.rain))
        .map((d) => d.date + " " + d.rain + " mm")
        .join(" · ");
    if (rain)
      return {
        text:
          (tel ? "వర్ష సూచన " : "Rain forecast ") +
          rain +
          " · " + w.source + " · " + w.updated,
          href:"/weather",
      };
    return reply("No fresh rain forecast for this date. Refresh Weather.", "ఈ తేదీకి తాజా వర్ష సూచన లేదు.", "/weather");
  }

  return fallback;
}
export async function savePrices(c, records, source) {
  const seen = new Set(),
    rows = [];
  for (const raw of records) {
    const r = Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [
        k.toLowerCase().trim().replaceAll(" ", "_"),
        String(v ?? "").trim(),
      ]),
    );
    const day = r.arrival_date?.replace(
      /^(\d\d)[/-](\d\d)[/-](\d{4})$/,
      "$3-$2-$1",
    );
    const [min, modal, max] = [r.min_price, r.modal_price, r.max_price].map(
      Number,
    );
    const key = JSON.stringify([day, r.market, r.commodity, r.variety || ""]);
    if (
      !z.iso.date().safeParse(day).success ||
      day > today() ||
      !r.district ||
      !r.state ||
      !r.market ||
      !r.commodity ||
      !(min > 0 && min <= modal && modal <= max && Number.isFinite(max)) ||
      seen.has(key) ||
      Object.values(r).some((v) => v.length > 200)
    ) {
      if (source === "Admin CSV")
        fail(422, "Invalid or duplicate price on row " + (rows.length + 2));
      continue;
    }
    seen.add(key);
    rows.push({
      day,
      market: r.market,
      state: r.state,
      district: r.district,
      commodity: r.commodity,
      variety: r.variety || "",
      min_price: min,
      max_price: max,
      modal_price: modal,
      source,
      fetched: now(),
    });
  }
  if (!rows.length) return 0;
  await c.query(
    `insert into prices(day,state,district,market,commodity,variety,min_price,max_price,modal_price,source,fetched)
 select day,state,district,market,commodity,variety,min_price,max_price,modal_price,source,fetched from json_populate_recordset(null::prices,$1::json)
 on conflict(day,market,commodity,variety) do update set min_price=excluded.min_price,max_price=excluded.max_price,modal_price=excluded.modal_price,fetched=excluded.fetched,source=excluded.source`,
    JSON.stringify(rows),
  );
  return rows.length;
}
export async function sync(c) {
  requireThat(env.DATA_GOV_IN_API_KEY, 503, "Market feed unavailable");
  let added = 0;
  for (const state of (env.MARKET_STATES || "Andhra Pradesh").split(","))
    for (let i = 0; i < 10; i++) {
      const { records } = await feed(
        "Agmarknet",
        "https://api.data.gov.in/resource/" +
          (env.MARKET_RESOURCE_ID || "9ef84268-d588-465a-a308-a864a43d0070"),
        {
          "api-key": env.DATA_GOV_IN_API_KEY,
          format: "json",
          limit: 500,
          offset: i * 500,
          "filters[state.keyword]": state.trim(),
        },
      );
      added += await savePrices(c, records, "Agmarknet via data.gov.in");
      if (records.length < 500) break;
    }
  return { added };
}
const seasons = { Kharif: ["Kharif", "ఖరీఫ్"], Rabi: ["Rabi", "రబీ"], Zaid: ["Zaid", "వేసవి (జైద్)"] };
export function seasonFor(date) {
  const m = Number(date.slice(5, 7));
  return m >= 6 && m <= 10 ? seasons.Kharif
    : m >= 11 || m <= 2 ? seasons.Rabi : seasons.Zaid;
}

export async function farm(c) {
  const { op, user, params, b, list, query, one, add, audit, weather } = c;
  if (op === "GET calendar" || op === "POST calendar/field-checks")
    return calendar(c);
  if (op === "POST ask") return agent(c,ask);
  if (op === "GET ledger/export")
    return csv(
      [
        ["Day", "Type", "Category", "Amount", "Note"],
        ...(await list("ledger", user.id)).map(({ data: d }) => [
          d.day,
          d.kind,
          d.category,
          d.amount,
          d.note,
        ]),
      ],
      "ledger",
    );
  if (op === "POST admin/msp") {
    const d = z
      .object({
        crop: str,
        season: str,
        price: z.number().positive(),
        year: str.min(4),
        source: str.min(3),
      })
      .parse(b);
    const key = hash("msp" + d.crop.toLowerCase() + d.season);
    await query("delete from items where kind='msp' and unique_key=$1", key);
    await add("msp", user.id, d, null, key);
    await audit(user, op);
    return done;
  }
  if (op === "POST market/sync") return sync(c);
  if (op === "POST market/import") {
    const f = b.get("sheet");
    requireThat(f?.size <= 2000000);
    let records;
    try {
      records = parse(await f.text(), {
        bom: true,
        skip_empty_lines: true,
        columns: (cols) => {
          requireThat(
            new Set(cols.map((v) => v.toLowerCase().trim())).size ===
              cols.length,
          );
          return cols;
        },
      });
    } catch {
      fail(422, "Invalid CSV");
    }
    requireThat(records.length > 0 && records.length <= 2000);
    const added = await savePrices(c, records, "Admin CSV");
    await audit(user, "Imported " + added + " prices");
    return { added, rows: added };
  }
  if (op === "POST market/sample") {
    requireThat(env.APP_ENV !== "production", 403, "Access denied");
    requireThat(
      !(await one(
        "select 1 from prices where source is distinct from 'Sample data' limit 1",
      )),
      409,
      "Cannot mix sample and real prices",
    );
    const historical = await readFile(
      "../docs/AP-market-HISTORICAL-July-2026.csv",
      "utf8",
    );
    const records = parse(historical, {
      bom: true,
      skip_empty_lines: true,
      columns: true,
    });
    return { added: await savePrices(c, records, "Sample data") };
  }
  const meta = await one(
    "select max(day) as day,max(fetched) updated,coalesce(bool_or(source='Sample data'),false) sample from prices",
  );
  Object.assign(meta, {
    configured: !!(meta.day || env.DATA_GOV_IN_API_KEY),
    unit: "Rs per quintal",
    note: "Wholesale mandi prices. Your selling price can differ.",
  });
  const commodity = params.get("commodity"),
    district = params.get("district") || "";
  if (op === "GET market/commodities" || op === "GET crops/recommend") {
    const items = await query(
      "select commodity name,max(day) as day,count(distinct market)::int markets,round(avg(modal_price)::numeric,1)::float modal from prices where day>=$1 and commodity ilike $2 group by commodity order by commodity",
      meta.day ? datePlus(meta.day, -6) : today(),
      "%" + (params.get("q") || "").replaceAll("%", "") + "%",
    );
    if (op === "GET market/commodities")
      return { ...meta, items: items.map((x) => ({ ...x, te: te(x.name) })) };
    const chosen = z.enum(["Kharif", "Rabi", "Zaid"]).nullable().parse(params.get("season"));
    const current = seasonFor(today());
    const [en, tel] = chosen ? seasons[chosen] : current;
    const preview = en !== current[0];
    const f = user.farm || {},
      w = preview ? {days: [], current: {temperature_2m: null}, source: "Seasonal comparison"} : await weather({
        lat: Number(params.get("lat") ?? f.lat),
        lon: Number(params.get("lon") ?? f.lon),
      }).catch(() => ({ days: [], current: {temperature_2m: null}, source: "Forecast unavailable" }));
    const districtKey = f.district?.trim().toLowerCase();
    const district = !params.has("lat") && Object.keys(plan).find(
      d => d.toLowerCase() === districtKey || (d === "SPSR Nellore" && districtKey === "nellore")
    );
    const history = district && plan[district][en];
    const total = (k) =>
      w.days.length === 7 && w.days.every((d) => Number.isFinite(d[k]))
        ? w.days.reduce((s, d) => s + d[k], 0)
        : null;
    const temp = w.current.temperature_2m,
      rain = total("rain"),
      soil = (params.get("soil") || f.soil || "").toLowerCase();
    const recommendations = catalog.profiles
      .filter(p => p.seasons.includes(en))
      .map((p) => {
        const share = history && history.find(([name]) => name === p.crop)?.[1];
        const price = items.find(
          (x) =>
            !preview && x.day <= today() && x.day >= datePlus(today(), -3) &&
            !meta.sample &&
            x.name.toLowerCase().includes(p.market_key.toLowerCase()),
        );
        const irrigated = /canal|bore|drip|కాలువ|బోరు|డ్రిప్/i.test(f.water),
          dry = /rainfed|వర్షాధార/i.test(f.water);
        let score =
          68 + Math.min(10, (share || 0) / 5) +
          (temp == null
            ? 0
            : temp >= p.temp_min && temp <= p.temp_max
              ? 14
              : -8) +
          (p.soils.some((s) => soil.includes(s)) ? 10 : 0) +
          (price ? 4 : 0) +
          (f.crop === p.crop ? 2 : 0);
        if (p.water_need === "High")
          score += irrigated || rain >= 25 ? 6 : dry ? -16 : 0;
        if (p.water_need === "Low" && (dry || (rain != null && rain < 10)))
          score += 8;
        score = Math.max(35, Math.min(Math.round(score), 98));
        return {
          crop: p.crop,
          te: p.te,
          score,
          fit: score >= 80 ? "High" : score >= 62 ? "Medium" : "Low",
          water_need: p.water_need,
          kc: p.kc,
          market_modal: price?.modal ?? null,
          market_mandis: price?.markets || 0,
          reason_en: p.en_note + (share ? " Historical area share among modeled crops in " + district + " (" + en + ", through 2014) " + share + "%." : ""),
          reason_te: p.te_note + (share ? " " + district + " (" + tel + ") లో 2014 వరకు పరిశీలించిన పంటల్లో సాగు విస్తీర్ణం వాటా " + share + "%." : ""),
          risks_en: p.risk_en,
          risks_te: p.risk_te,
          source: "FAO 56 + " + w.source + (price ? " + Agmarknet" : ""),
        };
      })
      .sort((a, b) => b.score - a.score);
    return {
      season: { en, te: tel },
      weather: { temp, rain_7d: rain, et0_7d: total("et"), source: w.source },
      recommendations,
    };
  }
  if (op === "GET market/prices") {
    const rows = await query(
      "select day,market,district,variety,min_price min,max_price max,modal_price modal,lower(district)=lower($2) nearby from prices where commodity=$1 and day=(select max(day) from prices where commodity=$1) order by nearby desc,modal limit 60",
      commodity,
      district || user.farm?.district || "",
    );
    const day = rows[0]?.day || null;
    return { ...meta, day, rows, stale: !day || day < datePlus(today(), -3) };
  }
  if (op === "GET market/trend") {
    const days = Math.max(7, Math.min(90, Number(params.get("days")) || 30));
    const series = await query(
      "select day,avg(modal_price)::float modal from prices where commodity=$1 and day>=$2 and ($3='' or lower(district)=lower($3)) group by day order by day",
      commodity,
      datePlus(today(), -days),
      district,
    );
    const avg = series.reduce((s, r) => s + r.modal, 0) / series.length,
      ratio = series.at(-1)?.modal / avg;
    return {
      ...meta,
      series,
      position:
        series.length < 5
          ? null
          : ratio > 1.05
            ? "higher"
            : ratio < 0.95
              ? "lower"
              : "near",
      msp: (await list("msp"))
        .filter((r) =>
          commodity?.toLowerCase().includes(r.data.crop.toLowerCase()),
        )
        .slice(0, 1)
        .map(show),
    };
  }
  fail(404, "Not found");
}
