import { bulletins } from "./bulletins.mjs";
import { ZodError } from "zod";
import {
  today,
  database,
  transaction,
  hash,
  fail,
  requireThat,
} from "./db.mjs";
import { auth } from "./auth.mjs";
import { community, content } from "./community.mjs";
import { doctor, models } from "./doctor.mjs";
import { operations, empty } from "./operations.mjs";
import { provider, weather, sources } from "./providers.mjs";
import { farm, commodityNameTe } from "./farm.mjs";
import { push, jobs } from "./jobs.mjs";
const login =
  /^(POST (signup|signin|forgot|reset|challenge|google|delete-request|delete-confirm)|GET google\/(login|callback))$/;
const external = /^GET public\/(intelligence|outlook)$/;
const promotion = /^(GET promos|POST promos\/\d+\/(click|view))$/;
const routes =
  /^(admin|roles|account|export|officer|alerts|feedback|decide|advice|review|expert|schemes|market|doctor|calendar|weather|weather-map|cyclones|crops|ask|layer|ledger|push|jobs)(\/|$)/;
async function dispatch(c) {
  const { op, path, method, id, one, token } = c;
  const match =
    /^(calendar|ledger|market\/alerts)\/([1-9]\d{0,9})(\/(?:open|done))?$/.exec(
      path,
    );
  const key = match ? method + " " + match[1] + (match[3] || "") : op;
  const schema = operations.get(key);
  if (
    schema &&
    Boolean(match) === (method === "DELETE" || key.startsWith("PUT calendar/"))
  ) {
    const body = schema.parse(schema === empty ? {} : c.b);
    const row = await one(
      "select vignan.farmer_api($1,$2,$3::jsonb,$4::bigint) as result",
      hash(token),
      key,
      JSON.stringify(body),
      match?.[2] ?? null,
    );
    if (op === "POST logout") c.setCookie("v2", "", 0);
    return row.result;
  }
  if (op === "POST jobs") {
    requireThat(
      process.env.CRON_SECRET &&
        c.authorization === "Bearer " + process.env.CRON_SECRET,
      403,
      "Access denied",
    );
    return jobs(c);
  }
  if (promotion.test(op)) return content(c);
  const user = token
    ? await one(
        "select a.* from accounts a join tickets t on a.id=t.uid where t.token=$1 and t.purpose='session' and t.expires>extract(epoch from clock_timestamp())",
        hash(token),
      )
    : null;
  c.user = user;
  if (login.test(op)) return auth(c);
  requireThat(user, 401, "Sign in");
  const admin = user.role === "admin";
  c.writer = admin || user.role === "agriculture_officer";
  c.staff = c.writer || user.role === "disaster_officer";
  if (
    /^(admin|roles)(\/|$)/.test(path) ||
    /^market\/(sync|sample|import)$/.test(path)
  )
    requireThat(admin, 403, "Access denied");
  if (/^expert\//.test(path)) requireThat(c.writer, 403, "Access denied");
  if (/^(officer|decide|export)(\/|$)/.test(path))
    requireThat(c.staff, 403, "Access denied");
  if (path.startsWith("account")) return auth(c);
  if (/^admin\/(models|dataset)/.test(path)) return models(c);
  if (/^(doctor\/|expert\/(queue|checks)|officer\/outbreaks)/.test(path))
    return doctor(c);
  if (/^(expert\/|admin\/promos|schemes)/.test(path)) return content(c);
  if (/^(weather|cyclones|layer)/.test(path)) return provider(c);
  if (/^(calendar|ledger|market|crops|ask|admin\/msp)/.test(path))
    return farm(c);
  if (path === "push") return push(c);
  if (id === 0) fail(404, "Not found");
  return community(c);
}
export async function handle(request, db) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  const url = new URL(request.url),
    path = url.pathname.replace(/^\/api\//, ""),
    method = request.method,
    op = method + " " + path;
  const origin = request.headers.get("origin"),
    forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      .trim(),
    forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      .trim(),
    host = forwardedHost || request.headers.get("host"),
    requestOrigin = host
      ? (forwardedProto || url.protocol.replace(":", "")) + "://" + host
      : url.origin,
    origins = (
      process.env.CORS_ORIGINS || "http://localhost:3000,http://127.0.0.1:3000"
    )
      .split(",")
      .map((s) => s.trim().replace(/\/$/, ""));
  if (
    process.env.APP_ENV !== "production" &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(requestOrigin) &&
    !origins.includes(requestOrigin)
  )
    origins.push(requestOrigin);
  for (const hostName of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    const vercelOrigin = hostName ? "https://" + hostName.replace(/^https?:\/\//, "") : "";
    if (vercelOrigin && !origins.includes(vercelOrigin))
      origins.push(vercelOrigin);
  }
  const cookies = (request.headers.get("cookie") || "").split(/;\s*/);
  const cookie = (name) =>
    cookies.find((v) => v.startsWith(name + "="))?.slice(name.length + 1) || "";
  const pending = [];
  const setCookie = (name, value, age) =>
    pending.push(
      name +
        "=" +
        value +
        "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
        age +
        (process.env.APP_ENV === "production" ? "; Secure" : ""),
    );
  try {
    requireThat(
      method === "GET" ||
        op === "POST jobs" ||
        (request.headers.get("x-vignan") === "1" &&
          (!origin || origins.includes(origin))),
      403,
      "Request refused",
    );
    const token = cookie("v2"),
      params = url.searchParams;
    const c = {
      op,
      path,
      method,
      params,
      id: Number(path.match(/\/(\d+)(?:\/|$)/)?.[1]),
      requestOrigin,
      origins,
      cookie,
      setCookie,
      token,
      authorization: request.headers.get("authorization"),
      weather,
      sources,
    };
    if (external.test(op)) {
      const data = await provider(c);
      return data instanceof Response ? data : Response.json(data, { headers });
    }
    if (op === "GET public/news") {
      return Response.json(await bulletins(params), { headers });
    }
    if (op === "GET public/prices") {
      // Expose only dated wholesale quotes imported from the public provider.
      const prices = await transaction(db || database(), ({ query }) =>
        query(
          `select distinct on (commodity) commodity, market, district, variety,
                     day, modal_price as modal
              from prices where state = 'Andhra Pradesh'
              and source = 'Agmarknet via data.gov.in'
              and day between $1 and $2 and modal_price > 0
              order by commodity, day desc, market, variety limit 60`,
          new Date(Date.now() + 19800000 - 6 * 86400000)
            .toISOString()
            .slice(0, 10),
          today(),
        ),
      );
      return Response.json(
        prices.map((r) => ({ ...r, te: commodityNameTe(r.commodity) })),
        { headers },
      );
    }
    const open =
      login.test(op) ||
      promotion.test(op) ||
      op === "POST logout" ||
      op === "POST jobs";
    if (!open && !token) fail(401, "Sign in");
    requireThat(
      open || operations.has(op) || routes.test(path),
      404,
      "Not found",
    );
    const form = request.headers
      .get("content-type")
      ?.startsWith("multipart/form-data");
    if (request.body) {
      const limit = form ? 26 * 1024 * 1024 : 128 * 1024;
      requireThat(
        Number(request.headers.get("content-length") || 0) <= limit,
        413,
        "Request too large",
      );
      const chunks = [];
      let total = 0;
      for await (const chunk of request.body) {
        total += chunk.length;
        requireThat(total <= limit, 413, "Request too large");
        chunks.push(chunk);
      }
      const body = new Response(Buffer.concat(chunks), {
        headers: { "content-type": request.headers.get("content-type") || "" },
      });
      c.b = total
        ? await (form ? body.formData() : body.json()).catch(() =>
            fail(422, "Invalid input"),
          )
        : {};
      requireThat(c.b && typeof c.b === "object");
    } else c.b = {};
    const validator = operations.get(op);
    if (validator && validator !== empty) validator.parse(c.b);
    const result = await transaction(db || database(), (tx) =>
      dispatch({ ...c, ...tx }),
    );
    const response =
      result instanceof Response ? result : Response.json(result);
    headers.forEach((v, k) => response.headers.set(k, v));
    for (const value of pending) response.headers.append("Set-Cookie", value);
    return response;
  } catch (e) {
    if (op === "GET google/callback") {
      const errorHeaders = new Headers({
        "Cache-Control": "no-store",
        location:
          "/sign-in?oauth_error=" +
          encodeURIComponent(
            e.publicError ? e.message : "Google verification failed",
          ),
      });
      for (const value of pending) errorHeaders.append("Set-Cookie", value);
      return new Response(null, {
        status: 302,
        headers: errorHeaders,
      });
    }
    const known = {
      VA401: [401, "Sign in"],
      VA404: [404, "Not found"],
      VA409: [409, "Limit reached"],
      23505: [409, "Already exists"],
      "22P02": [422, "Invalid input"],
      22003: [422, "Invalid input"],
    };
    const [status, detail] = e.publicError
      ? [e.status, e.message]
      : e instanceof ZodError
        ? [422, "Check all fields"]
        : known[e.code] || [503, "Data unavailable"];
    if (status === 503)
      console.error(
        "API unavailable",
        e.name,
        /^[A-Z0-9_]+$/.test(e.code) ? e.code : "",
      );
    return Response.json({ detail }, { status, headers });
  }
}
