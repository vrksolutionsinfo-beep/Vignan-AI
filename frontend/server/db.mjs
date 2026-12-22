import { Pool } from "pg";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
export const now = () => new Date().toISOString(),
  today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const hash = (x) => createHash("sha256").update(x).digest("hex"),
  random = () => randomBytes(36).toString("base64url");
export function fail(status, message) {
  throw Object.assign(new Error(message), { status, publicError: true });
}
export function requireThat(value, status = 422, message = "Check all fields") {
  if (!value) fail(status, message);
  return value;
}
export const str = z.string().trim().min(1).max(160),
  text = z.string().trim().max(1200).default(""),
  done = { done: true };
export const show = (r) => ({ ...r.data, id: r.id, at: r.at, state: r.state });
export const publicUser = ({ id, email, role, name, farm, key }) => ({
  id,
  email,
  role,
  name,
  farm,
  key,
});
let pool;
export function database() {
  if (!pool) {
    const raw = process.env.DATABASE_URL?.replace(
      /^postgresql\+psycopg:/,
      "postgresql:",
    );
    if (!raw) fail(503, "Database unavailable");
    const url = new URL(raw);
    requireThat(
      /\.supabase\.(co|com)$/.test(url.hostname),
      503,
      "Database unavailable",
    );
    pool = new Pool({
      host: url.hostname,
      port: Number(url.port || 5432),
      database: decodeURIComponent(url.pathname.slice(1)),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      ssl: {
        ca: readFileSync(
          existsSync("supabase-ca.crt")
            ? "supabase-ca.crt"
            : new URL("../supabase-ca.crt", import.meta.url),
          "utf8",
        ),
        rejectUnauthorized: true,
      },
      max: 6,
      connectionTimeoutMillis: 9000,
      idleTimeoutMillis: 15000,
    });
    pool.on("error", () => console.error("Database connection lost"));
  }
  return pool;
}
export function store(client) {
  const query = async (sql, ...args) => (await client.query(sql, args)).rows;
  const one = async (...args) => (await query(...args))[0];
  const list = (kind, owner = null) =>
    query(
      "select * from items where kind=$1 and ($2::integer is null or owner=$2) order by id desc",
      kind,
      owner,
    );
  const get = async (kind, id) =>
    requireThat(
      await one(
        "select * from items where kind=$1 and id=$2 for update",
        kind,
        id,
      ),
      404,
      "Not found",
    );
  const add = (kind, owner, data, state = null, key = null) =>
    one(
      "insert into items(kind,owner,data,state,unique_key,at) values($1,$2,$3,$4,$5,$6) returning *",
      kind,
      owner,
      JSON.stringify(data),
      state,
      key,
      now(),
    );
  const edit = (r, values, state = r.state) =>
    one(
      "update items set data=$2,state=$3 where id=$1 returning *",
      r.id,
      JSON.stringify({ ...r.data, ...values }),
      state,
    );
  const audit = (user, event) => add("log", user.id, { event });
  return { query, one, list, get, add, edit, audit };
}
export async function transaction(db, fn) {
  if (db.transaction) return db.transaction((tx) => fn(store(tx)));
  const conn = await db.connect();
  try {
    await conn.query("begin");
    const result = await fn(store(conn));
    await conn.query("commit");
    return result;
  } catch (err) {
    await conn.query("rollback");
    throw err;
  } finally {
    conn.release();
  }
}
export function csv(rows, name) {
  const body = rows
    .map((row) =>
      row
        .map((v) => {
          const s = String(v ?? "");
          return (
            '"' +
            (/^\s*[=+@-]/.test(s) ? "'" : "") +
            s.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": "attachment; filename=" + name + ".csv",
    },
  });
}
