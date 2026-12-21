import { database, transaction, now, today, hash } from "./db.mjs";
import { jobs } from "./jobs.mjs";
import { weather } from "./providers.mjs";
import { sync } from "./farm.mjs";
const db = database();

async function screening() {
  const farms = (
    await db.query(
      "select distinct on (farm->>'district',farm->>'mandal',farm->>'crop') farm from accounts where role='farmer' and farm->>'crop' is not null order by farm->>'district',farm->>'mandal',farm->>'crop',id",
    )
  ).rows;
  const rules = (
    await db.query(
      "select data from items where kind='kb' and state='approved'",
    )
  ).rows.map((r) => r.data);
  for (const { farm: f } of farms) {
    const w = await weather(f).catch(() => null);
    if (!w) continue;
    const place = {
      district: f.district,
      mandals: [f.mandal],
      severity: "Advisory",
    };
    async function draft(key, days, content) {
      const expires = new Date(Date.now() + days * 86400000).toISOString();
      await db.query(
        "insert into items(kind,state,unique_key,data,at) values('alert','pending',$1,$2,$3) on conflict(unique_key) do nothing",
        [
          hash(JSON.stringify([key, f.district, f.mandal, today()])),
          JSON.stringify({ ...place, ...content, until: expires }),
          now(),
        ],
      );
    }
    if (w.score >= 90)
      await draft("flood", 1, {
        kind: "flood",
        source: "Risk engine",
        en: "Rainfall and modelled river flow need local verification.",
        te: "వర్షపాతం, నదీ ప్రవాహంపై స్థానిక నిర్ధారణ అవసరం.",
        action: "Check local conditions with your officer.",
        actionTe: "స్థానిక పరిస్థితులను అధికారిని అడగండి.",
      });
    for (const k of rules) {
      if (
        k.crop.toLowerCase() !== f.crop.toLowerCase() ||
        (k.humidity_min == null && k.rain_mm == null)
      )
        continue;
      const days = w.days.slice(0, 3),
        humidity = w.current.relative_humidity_2m;
      if (
        k.humidity_min != null &&
        (!Number.isFinite(humidity) || humidity < k.humidity_min)
      )
        continue;
      if (
        k.rain_mm != null &&
        (days.length !== 3 ||
          days.some((d) => !Number.isFinite(d.rain)) ||
          days.reduce((a, b) => a + b.rain, 0) < k.rain_mm)
      )
        continue;
      await draft("disease:" + k.crop + ":" + k.label, 2, {
        kind: "disease",
        source: "Disease risk rules",
        en: k.name_en + " risk is higher for " + k.crop + ".",
        te:
          k.crop +
          "కు " +
          ((k.te_reviewed && k.name_te) || k.name_en) +
          " ప్రమాదం ఎక్కువ.",
        action: "Check your field and see Crop Doctor if you notice symptoms.",
        actionTe: "మీ పొలం చూడండి, లక్షణాలు కనిపిస్తే Crop Doctor వాడండి.",
      });
    }
  }
}
let lastScreen = "",
  lastMarket = "";
async function tick() {
  const local = new Date(Date.now() + 19800000).toISOString(),
    hour = Number(local.slice(11, 13)),
    time = local.slice(11, 16);
  const slot = local.slice(0, 10) + "-" + Math.floor(hour / 6);
  const market =
    local.slice(0, 10) + "-" + (time >= "18:30" ? "evening" : "afternoon");
  try {
    await transaction(db, (c) => jobs({ ...c, b: {}, reminders: hour >= 7 }));
  } catch {
    console.error("Notification run failed");
  }
  if (
    time >= "12:30" &&
    lastMarket !== market &&
    process.env.DATA_GOV_IN_API_KEY
  ) {
    lastMarket = market;
    transaction(db, sync).catch(() => console.error("Market sync unavailable"));
  }
  if (slot !== lastScreen) {
    lastScreen = slot;
    screening().catch(() => console.error("Screening unavailable"));
  }
  setTimeout(tick, 60000);
}
await tick();
