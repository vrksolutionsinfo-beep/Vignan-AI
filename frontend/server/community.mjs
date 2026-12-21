import { z } from "zod";
import {
  str,
  text,
  requireThat,
  fail,
  show,
  now,
  today,
  hash,
  csv,
  done,
} from "./db.mjs";
const words = z.string().trim().min(1).max(1200);
const group = (members, d) =>
  members.filter(
    ({ farm: f }) =>
      f.district.toLowerCase() === d.district.toLowerCase() &&
      d.mandals.some((m) => m.toLowerCase() === f.mandal.toLowerCase()),
  );
export async function community(c) {
  const { op, b, user, id, query, one, add, edit, get, list, audit, params } =
    c;
  if (op === "GET admin")
    return {
      users: await query("select id,email,name,role from accounts order by id"),
      logs: (await list("log")).slice(0, 100).map(show),
      sources: c.sources(),
    };
  if (op === "PUT roles/" + id) {
    const role = z
      .enum(["admin", "farmer", "agriculture_officer", "disaster_officer"])
      .parse(params.get("role"));
    requireThat(
      id !== user.id &&
        (await one(
          "update accounts set role=$1 where id=$2 returning id",
          role,
          id,
        )),
    );
    await audit(user, "User " + id + " assigned " + role);
    return done;
  }
  if (op === "POST review") {
    requireThat(user.farm, 409, "Set up your farm");
    const data = { ...user.farm };
    delete data.lat;
    delete data.lon;
    if (!(await list("request", user.id)).some((r) => r.state === "pending"))
      await add("request", user.id, data, "pending");
    return done;
  }
  if (op === "POST review/" + id) {
    requireThat(c.writer, 403, "Access denied");
    const r = await get("request", id);
    requireThat(r.state === "pending", 409, "Already reviewed");
    const d = z
      .object({
        crop: str,
        en: words,
        te: words,
        reason: words,
        risks: words,
        confidence: z.enum(["Low", "Medium", "High"]),
        source: str,
      })
      .parse(b);
    await query(
      "update items set data=$1,at=$2,state='approved' where id=$3",
      JSON.stringify(d),
      now(),
      id,
    );
    await audit(user, "Advice approved " + id);
    return done;
  }
  if (op === "GET advice")
    return (await list("request", user.id))
      .filter((r) => r.state === "approved")
      .map(show);
  if (op === "POST feedback/" + id) {
    requireThat(
      user.key &&
        user.key === b.key &&
        (await one(
          "select id from items where id=$1 and ((kind='request' and owner=$2 and state='approved') or exists(select from deliveries where uid=$2 and aid=$1))",
          id,
          user.id,
        )),
      403,
      "Access denied",
    );
    const data = {
      item: id,
      rating: z.enum(["useful", "incorrect", "unclear"]).parse(b.rating),
    };
    await query(
      "insert into items(kind,owner,unique_key,data,at) values('feedback',$1,$2,$3,$4) on conflict(unique_key) do update set data=excluded.data,at=excluded.at",
      user.id,
      hash("feedback:" + user.id + ":" + id),
      JSON.stringify(data),
      now(),
    );
    return done;
  }
  if (op === "GET alerts")
    return (
      await query(
        "select i.*,d.opened,d.acknowledged from items i join deliveries d on d.aid=i.id where d.uid=$1 and i.kind='alert' order by i.id desc",
        user.id,
      )
    ).map((r) => ({ ...show(r), opened: r.opened, ack: r.acknowledged }));
  if (/^POST alerts\/\d+\/(ack|read)$/.test(op)) {
    requireThat(
      await one(
        "update deliveries set opened=coalesce(opened,$1),acknowledged=case when $2 then coalesce(acknowledged,$1) else acknowledged end where uid=$3 and aid=$4 returning aid",
        now(),
        op.endsWith("/ack"),
        user.id,
        id,
      ),
      404,
      "Alert unavailable",
    );
    return done;
  }
  requireThat(c.staff, 403, "Access denied");
  const members = await query(
    "select id,farm from accounts where role='farmer' and farm->>'mandal' is not null",
  );
  if (op === "POST alerts") {
    const d = z
      .object({
        kind: z.enum([
          "heavy_rain",
          "flood",
          "cyclone",
          "heat",
          "dry_spell",
          "irrigation",
          "disease",
        ]),
        severity: z.enum(["Advisory", "Warning", "Danger"]),
        district: str,
        mandals: z.array(str).min(1).max(100),
        until: z.iso.datetime({ offset: true }),
        en: words,
        te: words,
        action: words,
        actionTe: words,
      })
      .parse(b);
    d.mandals = [...new Set(d.mandals)].sort();
    d.until = new Date(d.until).toISOString();
    d.source = "Officer advisory";
    requireThat(
      d.until > now() && group(members, d).length,
      422,
      "Check expiry and matching farms",
    );
    return show(
      await add("alert", user.id, d, "pending", hash(JSON.stringify(d))),
    );
  }
  if (op === "POST decide/" + id) {
    const r = await get("alert", id),
      { approve, note } = z
        .object({ approve: z.boolean(), note: text })
        .parse(b);
    requireThat(
      r.state === "pending" && Date.parse(r.data.until) > Date.now(),
      409,
      "Draft unavailable",
    );
    const state = approve ? "approved" : "rejected",
      targets = approve ? group(members, r.data) : [];
    await edit(r, { issued: now(), note, audience: targets.length }, state);
    if (approve)
      await query(
        "insert into deliveries(uid,aid) select unnest($1::int[]),$2",
        targets.map((t) => t.id),
        id,
      );
    await audit(user, "Alert " + id + " " + state);
    return { state };
  }
  if (op === "GET officer" || op === "GET export") {
    const areas = await query(
      "select farm->>'district' district,farm->>'mandal' mandal,count(*)::int count,round(avg((farm->>'lat')::numeric),2)::float lat,round(avg((farm->>'lon')::numeric),2)::float lon from accounts where role='farmer' and farm->>'mandal' is not null group by 1,2",
    );
    if (op === "GET export")
      return csv(
        [
          ["District", "Mandal", "Farmers"],
          ...areas.map((a) => [a.district, a.mandal, a.count]),
        ],
        "mandals",
      );
    const alerts = (await list("alert")).map((r) => ({
      ...show(r),
      target: group(members, r.data).length,
    }));
    const active = alerts.filter(
      (r) => r.state === "approved" && Date.parse(r.until) > Date.now(),
    );
    const totals = await one(
      'select count(*)::int delivered,count(pushed)::int "pushAccepted",count(distinct uid)::int affected,count(opened)::int opened,count(acknowledged)::int ack from deliveries where aid=any($1::int[])',
      active.map((r) => r.id),
    );
    return {
      areas,
      alerts,
      ...totals,
      target: active.reduce((s, r) => s + (r.audience ?? r.target), 0),
      reviews: (await list("request"))
        .filter((r) => r.state === "pending")
        .map(show),
      updated: now(),
    };
  }
  fail(404, "Not found");
}
const arr = z.array(words).max(12).default([]);
const kb = z.object({
  crop: str,
  label: str.regex(/^[a-z0-9_]+$/),
  name_en: str,
  name_te: text,
  part: text,
  cause: text,
  symptoms_en: words,
  symptoms_te: text,
  lookalikes: text,
  conditions: text,
  spread: text,
  damage: text,
  severity_notes: text,
  cultural_en: arr,
  cultural_te: arr,
  organic_en: arr,
  organic_te: arr,
  prevention_en: arr,
  prevention_te: arr,
  expert_when: text,
  humidity_min: z.number().min(0).max(100).nullish(),
  rain_mm: z.number().min(0).max(500).nullish(),
  sources: z
    .array(
      z.object({
        title: str.min(2),
        publisher: str.min(2),
        year: z.string().length(4),
      }),
    )
    .max(10)
    .default([]),
  chemical: z
    .array(
      z.object({
        active: str.min(2),
        product_class: text,
        dose: words,
        interval: text,
        phi_days: z.int().min(0).max(365).nullish(),
        source: words.min(3),
      }),
    )
    .max(8)
    .default([]),
});
const types = {
  "admin/promos": [
    "promo",
    z.object({
      title_en: str,
      title_te: str,
      body_en: words,
      body_te: words,
      cta_en: str,
      cta_te: str,
      url: z.string().regex(/^(?:\/(?!\/)[a-z0-9/-]*|https:\/\/[^\s]+)$/),
      theme: z.enum(["blue", "green", "aqua"]),
      sponsor: text,
      starts: z.iso.date().nullish(),
      ends: z.iso.date().nullish(),
      active: z.boolean().default(true),
      crop: text,
    }),
  ],
  "expert/kb": ["kb", kb],
  "expert/banned": ["banned", z.object({ name: str })],
  "expert/templates": [
    "template",
    z.object({
      crop: str,
      steps: z
        .array(
          z.object({
            day: z.int().min(0).max(400),
            en: str,
            te: str,
            sensitive: z.boolean().default(false),
          }),
        )
        .min(1)
        .max(60),
    }),
  ],
  "expert/schemes": [
    "scheme",
    z.object({
      name_en: str,
      name_te: str,
      summary_en: words,
      summary_te: words,
      tag: z.enum([
        "income",
        "insurance",
        "soil",
        "credit",
        "subsidy",
        "other",
      ]),
      url: z.string().regex(/^(https:\/\/[^\s]+)?$/),
      verified: text,
    }),
  ],
};
export async function content(c) {
  const { op, path, b, user, id, query, add, edit, get, list, audit, params } =
    c;
  if (op === "GET promos")
    return (await list("promo"))
      .reverse()
      .filter(
        (r) =>
          r.state === "on" &&
          (!r.data.starts || r.data.starts <= today()) &&
          (!r.data.ends || r.data.ends >= today()),
      )
      .map((r) => {
        const o = show(r);
        delete o.views;
        delete o.clicks;
        delete o.state;
        return o;
      });
  if (/^POST promos\/\d+\/(view|click)$/.test(op)) {
    const p = await get("promo", id),
      k = op.endsWith("view") ? "views" : "clicks";
    await edit(p, { [k]: (p.data[k] || 0) + 1 });
    return done;
  }
  if (op === "GET schemes") return (await list("scheme")).reverse().map(show);
  const base = path.split("/").slice(0, 2).join("/");
  requireThat(Object.hasOwn(types, base), 404, "Not found");
  const [kind, schema] = types[base];
  if (op === "GET " + base) return (await list(kind)).map(show);
  async function vet(data) {
    if (!data.chemical.length) return;
    const banned = (await list("banned")).map((r) => r.data.name.toLowerCase());
    requireThat(
      data.sources.length &&
        !data.chemical.some((x) => banned.includes(x.active.toLowerCase())),
      422,
      "Check sources and banned ingredients",
    );
  }
  if (/^POST expert\/kb\/\d+\/(submit|approve|retire)$/.test(op)) {
    const r = await get(kind, id),
      step = path.split("/").pop(),
      state = { submit: "review", approve: "approved", retire: "retired" }[
        step
      ];
    requireThat(
      {
        submit: ["draft"],
        approve: ["review"],
        retire: ["draft", "review", "approved"],
      }[step].includes(r.state),
      409,
      "Invalid transition",
    );
    if (step === "approve") {
      requireThat(user.id !== r.owner, 403, "A second person must approve");
      await vet(r.data);
    }
    await edit(
      r,
      {
        te_reviewed: step === "approve" && params.get("te_reviewed") === "true",
        history: [...r.data.history, { state, at: now(), by: user.name }],
      },
      state,
    );
    await audit(user, op);
    return done;
  }
  if (
    op === "DELETE " + base + "/" + id &&
    ["promo", "scheme", "banned"].includes(kind)
  ) {
    await query("delete from items where id=$1 and kind=$2", id, kind);
    await audit(user, op);
    return done;
  }
  requireThat(
    op === "POST " + base ||
      op === "PUT " + base + "/" + id ||
      op === "PUT expert/templates",
    404,
    "Not found",
  );
  const d = schema.parse(b);
  let row = id ? await get(kind, id) : null,
    state = "on";
  if (kind === "template")
    row = (await list(kind)).find(
      (r) => r.data.crop.toLowerCase() === d.crop.toLowerCase(),
    );
  if (kind === "promo") {
    state = d.active ? "on" : "off";
    if (!row) Object.assign(d, { views: 0, clicks: 0 });
  }
  if (kind === "kb") {
    await vet(d);
    state = "draft";
    d.author = user.name;
    d.te_reviewed = false;
    d.history = [
      ...(row?.data.history || []),
      { state, at: now(), by: user.name },
    ];
    if (row)
      await query("update items set owner=$1 where id=$2", user.id, row.id);
  }
  await audit(user, op);
  return show(
    row ? await edit(row, d, state) : await add(kind, user.id, d, state),
  );
}
