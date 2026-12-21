import * as webpush from "web-push";
import { z } from "zod";
import { hash, requireThat, now, today, done, fail } from "./db.mjs";
import { sync } from "./farm.mjs";
const env = process.env;
const enabled = () =>
  Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);
function valid(endpoint) {
  try {
    const u = new URL(endpoint);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      !u.hash &&
      u.pathname.length > 1 &&
      ([
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
      ].includes(u.hostname) ||
        u.hostname.endsWith(".notify.windows.com"))
    );
  } catch {
    return false;
  }
}
export async function push({ op, b, user, list, query }) {
  if (op === "GET push")
    return {
      enabled: (await list("push", user.id)).length > 0,
      key: enabled() ? env.VAPID_PUBLIC_KEY : null,
    };
  if (op === "DELETE push") {
    await query("delete from items where kind='push' and owner=$1", user.id);
    return done;
  }
  if (op !== "POST push") fail(404, "Not found");
  const data = z
    .object({
      endpoint: z.string().max(2048).refine(valid),
      p256dh: z.string().regex(/^[\w-]{87}$/),
      auth: z.string().regex(/^[\w-]{22}$/),
      lang: z.enum(["en", "te"]),
    })
    .parse(b);
  requireThat(enabled(), 503, "Push unavailable");
  await query(
    "insert into items(kind,owner,unique_key,data,at) values('push',$1,$2,$3,$4) on conflict(unique_key) do update set owner=excluded.owner,data=excluded.data where items.kind='push'",
    user.id,
    hash(data.endpoint),
    JSON.stringify(data),
    now(),
  );
  return done;
}
export async function jobs(c) {
  const { query, one, add, edit, list } = c;
  if (
    !(await one("select pg_try_advisory_xact_lock(901728) as ok").then(
      (r) => r.ok,
    ))
  )
    return { busy: true };
  if (c.b.market && env.DATA_GOV_IN_API_KEY) await sync(c);
  await query("delete from tickets where expires<=extract(epoch from now())");
  const tomorrow = new Date(Date.parse(today()) + 86400000)
    .toISOString()
    .slice(0, 10);
  if (c.reminders !== false)
    for (const r of await query(
      "select * from items where kind='task' and state='open' and data->>'due' in ($1,$2) and (data->>'reminded') is distinct from data->>'due' for update",
      today(),
      tomorrow,
    )) {
      const d = r.data;
      await edit(r, { reminded: d.due });
      await add(
        "notice",
        r.owner,
        { en: d.title + " · " + d.due, te: (d.te || d.title) + " · " + d.due },
        "new",
      );
    }
  for (const r of await list("pricealert")) {
    if (r.state !== "on") continue;
    const d = r.data,
      p = await one(
        "select day,avg(modal_price) price from prices where commodity=$1 and ($2='' or lower(district)=lower($2)) and day>=($3::date-3)::text and day<=$3::text group by day order by day desc limit 1",
        d.commodity,
        d.district || "",
        today(),
      );
    if (
      p &&
      p.day !== d.last &&
      (d.direction === "above" ? p.price >= d.target : p.price <= d.target)
    ) {
      await edit(r, { last: p.day, hit: today() });
      await add(
        "notice",
        r.owner,
        {
          en:
            d.commodity +
            " · Rs " +
            Math.round(p.price) +
            " per quintal · " +
            p.day,
          te:
            d.commodity +
            " · క్వింటాల్‌కు రూ. " +
            Math.round(p.price) +
            " · " +
            p.day,
        },
        "new",
      );
    }
  }
  if (enabled()) {
    const queue =
      await query(`select d.uid,d.aid,null::int nid,null::json as message from deliveries d join items i on d.aid=i.id where d.pushed is null and i.state='approved' and (i.data->>'until')::timestamptz>now()
 union all select owner,null,id,data from items where kind='notice' and state='new' and data->>'pushed' is null and at::timestamptz>now()-interval '24 hours'`);
    for (const row of queue) {
      let ok = false;
      for (const sub of await list("push", row.uid)) {
        const { endpoint, auth, p256dh, lang } = sub.data;
        if (!valid(endpoint)) continue;
        try {
          await webpush.sendNotification(
            { endpoint, keys: { auth, p256dh } },
            JSON.stringify({
              id: row.aid || row.nid,
              text:
                row.message?.[lang] ||
                (lang === "te"
                  ? "మీ ప్రాంతానికి కొత్త సూచన"
                  : "New advisory for your area"),
            }),
            {
              timeout: 6000,
              vapidDetails: {
                subject: env.VAPID_SUBJECT,
                publicKey: env.VAPID_PUBLIC_KEY,
                privateKey: env.VAPID_PRIVATE_KEY,
              },
            },
          );
          ok = true;
        } catch (e) {
          if ([404, 410].includes(e.statusCode))
            await query(
              "delete from items where id=$1 and kind='push'",
              sub.id,
            );
        }
      }
      if (ok && row.aid)
        await query(
          "update deliveries set pushed=$1 where uid=$2 and aid=$3",
          now(),
          row.uid,
          row.aid,
        );
      if (ok && row.nid)
        await query(
          "update items set data=(data::jsonb||$1::jsonb)::json where id=$2",
          JSON.stringify({ pushed: now() }),
          row.nid,
        );
    }
  }
  return done;
}
