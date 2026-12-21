import { z } from "zod";
import {
  now,
  random,
  hash,
  requireThat,
  fail,
  done,
  show,
  str,
  text,
  csv,
} from "./db.mjs";
import { pilots, canonical, clean, classify, ready, modelPath } from "./inference.mjs";
const eligible = (crop) =>
  Object.hasOwn(pilots, crop) &&
  process.env.APP_ENV !== "production" &&
  process.env[crop === "Rice" ? "RICE_PILOT" : "FIELD_CROP_PILOT"] !== "0";
async function view(c, r) {
  const out = show(r),
    label =
      r.state === "answered"
        ? out.officer.label
        : r.state === "result"
          ? out.label
          : null;
  if (label) {
    if (out.pilot && r.state === "result")
      out.guidance = pilots[out.crop]?.cards[label];
    else {
      const kb = await c.one(
        "select * from items where kind='kb' and state='approved' and data->>'label'=$1 and data->>'crop'=$2 order by id desc limit 1",
        label,
        out.crop,
      );
      if (kb) {
        const g = {
          ...kb.data,
          id: kb.id,
          reviewed: kb.data.history.at(-1).at,
        };
        delete g.history;
        delete g.author;
        if (!g.te_reviewed)
          for (const k of Object.keys(g)) if (k.endsWith("_te")) g[k] = null;
        const banned = (await c.list("banned")).map((row) =>
          row.data.name.toLowerCase(),
        );
        g.chemical = (g.chemical || []).filter(
          (x) => !banned.includes(x.active.toLowerCase()),
        );
        out.guidance = g;
      }
    }
  }
  return out;
}
export async function doctor(c) {
  const { op, user, one, query, writer, add, edit, get, b, list, id, audit } =
    c;
  const mine = (r) =>
    requireThat(
      r &&
        (r.owner === user.id ||
          (writer && (r.data.asked || r.state === "answered"))),
      404,
      "Not found",
    );
  if (op === "GET doctor/coverage" || op === "POST doctor/checks") {
    const models = (await list("model")).map(show),
      available = Object.keys(pilots).filter(
        (k) => eligible(k) && ready(k) && !models.some((m) => canonical(m.crop) === k),
      );
    if (op === "GET doctor/coverage")
      return {
        pilots: available,
        rice_pilot: available.includes("Rice"),
        active: models.filter(m => m.state === "active" && ready(m.crop,m)).map(m => m.crop),
        unavailable: models.filter(m => m.state === "active" && !ready(m.crop,m)).map(m=>m.crop)
          .concat(Object.keys(pilots).filter(k=>eligible(k) && !ready(k) && !models.some(m=>canonical(m.crop)===k))),
      };
    const crop = canonical(str.max(40).parse(b.get("crop"))),
      files = b.getAll("images");
    requireThat(files.length >= 1 && files.length <= 3);
    const images = [];
    for (const file of files) images.push(await clean(file));
    const photos = images.map(() => random() + ".jpg"),
      farm = user.farm || {};
    const data = {
      crop,
      photos,
      notes: z
        .string()
        .max(500)
        .parse(b.get("notes") || ""),
      consent: ["true", "1", "on"].includes(b.get("consent")),
      stage: farm.stage,
      mandal: farm.mandal,
      district: farm.district,
      weather: null,
      top3: [],
      label: null,
      reason: models.some((m) => canonical(m.crop) === crop)
        ? "not_ready"
        : eligible(crop) && !ready(crop) ? "model_unavailable" : "no_model",
    };
    const model = models.find(
      (m) => canonical(m.crop) === crop && m.state === "active",
    );
    if (model || available.includes(crop)) {
      data.pilot = !model;
      data.model =
        model?.version ||
        (pilots[crop].prefix ? "plantvillage-mobile-1" : crop.toLowerCase() +
          (pilots[crop].mix ? "-dino-mobile-pilot-2" : "-mobilenet-pilot-1"));
      try {
        data.top3 = await classify(images, crop, model);
        data.label = data.top3[0]?.label || null;
        data.reason = data.label ? null : "low_confidence";
      } catch (e) {
        console.error("Doctor inference failed", e instanceof Error ? e.name : "Error");
        data.reason = "model_unavailable";
      }
    }
    const r = await add(
      "check",
      user.id,
      data,
      data.label ? "result" : "unsure",
    );
    for (const [i, name] of photos.entries())
      await query(
        "insert into vignan.photos(name,check_id,jpeg) values ($1,$2,$3)",
        name,
        r.id,
        images[i],
      );
    return view(c, r);
  }
  if (op === "GET doctor/checks")
    return (await list("check", user.id)).slice(0, 100).map(show);
  if (/^GET doctor\/images\/[\w-]+\.jpg$/.test(op)) {
    const r = await one(
      "select i.*,p.jpeg from vignan.photos p join items i on i.id=p.check_id where i.kind='check' and p.name=$1",
      op.split("/").pop(),
    );
    mine(r);
    return new Response(r.jpeg, { headers: { "Content-Type": "image/jpeg" } });
  }
  if (op === "GET expert/queue")
    return (
      await query(
        "select * from items where kind='check' and state='review' and data->>'asked' is not null order by id desc limit 100",
      )
    ).map(show);
  if (op === "GET officer/outbreaks") {
    const clusters = await query(`with cases as (
 select i.owner, i.data->>'crop' crop,i.data->>'mandal' mandal,i.data->>'district' district,
 case when i.state='answered' then i.data->'officer'->>'label' when i.state='result' and coalesce(i.data->>'pilot','false')='false' then i.data->>'label' end label,
 (a.farm->>'lat')::float lat,(a.farm->>'lon')::float lon
 from items i join accounts a on i.owner=a.id where i.kind='check' and i.at::timestamptz>now()-interval '14 days')
 select label,replace(label,'_',' ') as name,crop,district,mandal,count(*)::int reports,count(distinct owner)::int farmers,avg(lat) lat,avg(lon) lon from cases where label not in ('healthy','other','unclear','background') group by label,crop,district,mandal having count(distinct owner)>=3 order by reports desc`);
    return {
      clusters,
      reports: clusters.reduce((v, x) => v + x.reports, 0),
      most: clusters[0]?.name,
      mandal: clusters[0]?.mandal,
      updated: now(),
    };
  }
  if (!id) fail(404, "Not found");
  const row = await get("check", id);
  mine(row);
  if (op === "GET doctor/checks/" + id) return view(c, row);
  if (op === "POST expert/checks/" + id + "/answer") {
    requireThat(
      row.state === "review" && row.data.asked,
      409,
      "Already answered",
    );
    const d = z
      .object({
        label: str,
        severity: z.enum(["Low", "Moderate", "High"]),
        note_en: text,
        note_te: text,
        training: z.boolean().default(false),
      })
      .parse(b);
    await edit(
      row,
      { officer: { ...d, by: user.name, at: now() } },
      "answered",
    );
    if (d.training && row.data.consent)
      await add(
        "label",
        null,
        {
          check: id,
          crop: row.data.crop,
          label: d.label,
          photos: row.data.photos,
          group: hash(row.owner + ":" + row.data.mandal).slice(0, 10),
        },
        "verified",
      );
    await audit(user, "Photo check " + id + " answered");
    await add(
      "notice",
      row.owner,
      {
        en: "An agriculture officer replied to your crop photo.",
        te: "మీ పంట ఫోటోకు వ్యవసాయ అధికారి సమాధానం ఇచ్చారు.",
      },
      "new",
    );
    return done;
  }
  requireThat(row.owner === user.id, 403, "Access denied");
  if (op === "POST doctor/checks/" + id + "/feedback") {
    const feedback = z.object({ correct: z.boolean(), label: text }).parse(b);
    await edit(
      row,
      { feedback },
      !feedback.correct && row.state === "result" ? "unsure" : row.state,
    );
    return done;
  }
  if (op === "POST doctor/checks/" + id + "/officer") {
    requireThat(row.state !== "answered", 409, "Already answered");
    await edit(row, { asked: now() }, "review");
    return done;
  }
  if (op === "POST doctor/checks/" + id + "/evidence") {
    const coords = z
      .object({
        lat: z.number().min(-90).max(90).nullish(),
        lon: z.number().min(-180).max(180).nullish(),
      })
      .parse(b);
    const w = await c.weather(user.farm).catch(() => null);
    const days = w?.days.slice(0, 3);
    return view(
      c,
      await edit(row, {
        evidence: {
          ...coords,
          recorded: now(),
          weather: w
            ? {
                humidity: w.current.relative_humidity_2m,
                rain3:
                  days.length === 3 && days.every((d) => d.rain != null)
                    ? days.reduce((s, d) => s + d.rain, 0)
                    : null,
                updated: w.updated,
                source: w.source,
              }
            : null,
        },
      }),
    );
  }
  fail(404, "Not found");
}
const gate = { accuracy: 0.85, recall: 0.75, ece: 0.08, images: 100 };
function reasons(m) {
  const errors = [];
  if (!(m.top1 >= gate.accuracy)) errors.push("Accuracy below gate");
  if (!(m.ece < gate.ece)) errors.push("Confidence is not calibrated enough");
  for (const k of m.classes)
    if (
      !["healthy", "other", "unclear", "background"].includes(k) &&
      (!(m.test_counts[k] >= 100) || !(m.recall[k] >= 0.75))
    )
      errors.push("Insufficient validation for " + k);
  return errors;
}
export async function models(c) {
  const { op, user, query, add, edit, get, b, list, id, audit } = c;
  if (op === "GET admin/models") {
    const labels = await list("label"),
      per_label = {};
    for (const { data: d } of labels) {
      const k = d.crop + "|" + d.label;
      per_label[k] = (per_label[k] || 0) + 1;
    }
    return {
      gate,
      per_label,
      labelled: labels.length,
      queue: (
        await query(
          "select id from items where kind='check' and state='review'",
        )
      ).length,
      models: (await list("model")).map((r) => ({
        ...show(r),
        reasons: reasons(r.data),
      })),
    };
  }
  if (
    op === "POST admin/dataset/export" ||
    op === "GET admin/dataset/manifest"
  ) {
    const labels = await query(
      "select l.data from items l join items i on l.data->>'check'=i.id::text where l.kind='label' and l.state='verified' and i.kind='check' and i.data->>'consent'='true'",
    );
    const lines = labels.flatMap(({ data: d }) =>
      d.photos.map((p) => [
        "/api/doctor/images/" + p,
        d.crop,
        d.label,
        d.group,
        "consented, officer verified",
      ]),
    );
    return op.startsWith("GET")
      ? csv(
          [["path", "crop", "label", "group", "source"], ...lines],
          "manifest",
        )
      : { file: "/api/admin/dataset/manifest", rows: lines.length };
  }
  if (op === "POST admin/models") {
    const rate = z.number().min(0).max(1);
    const d = z
      .object({
        crop: str,
        version: str,
        file: str,
        classes: z.array(str).min(2).max(60),
        top1: rate,
        ece: rate,
        recall: z.record(str, rate),
        test_counts: z.record(str, z.int().nonnegative()),
        temperature: z.number().positive().max(10).default(1),
        size: z.int().min(64).max(640).default(224),
        dataset: text,
      })
      .parse(b);
    modelPath(d.file);
    await audit(user, "Model registered " + d.version);
    return show(await add("model", user.id, d, "registered"));
  }
  if (/^POST admin\/models\/\d+\/(de)?activate$/.test(op)) {
    await query("lock table items in share row exclusive mode");
    const m = await get("model", id),
      active = op.endsWith("/activate");
    if (active) {
      requireThat(!reasons(m.data).length, 409, "Model release checks failed");
      modelPath(m.data.file);
      for (const old of await list("model"))
        if (
          canonical(old.data.crop) === canonical(m.data.crop) &&
          old.state === "active"
        )
          await edit(old, {}, "registered");
    }
    await audit(user, op);
    return show(await edit(m, {}, active ? "active" : "registered"));
  }
  fail(404, "Not found");
}
