import * as argon2 from "@node-rs/argon2";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createRemoteJWKSet, jwtVerify } from "jose";
import nodemailer from "nodemailer";
import { z } from "zod";
import {
  random,
  hash,
  publicUser,
  requireThat,
  fail,
  now,
  show,
  done,
} from "./db.mjs";

const env = process.env,
  keys = createRemoteJWKSet(
    new URL("https://www.googleapis.com/oauth2/v3/certs"),
  );
const password = z.string().min(8).max(256);
export const encode = (secret) =>
  argon2.hash(password.parse(secret), {
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
async function verify(secret, saved) {
  const valid = saved
    ? await argon2.verify(saved, password.parse(secret)).catch(() => false)
    : await encode(secret).then(() => false);
  requireThat(valid, 401, "Check your email and password");
}
const attempts = new Map();
function supabaseAuth() {
  if (
    env.APP_ENV === "test" ||
    !env.NEXT_PUBLIC_SUPABASE_URL ||
    !env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
    return null;
  return createSupabaseClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export async function auth(c) {
  const {
    path,
    op,
    b,
    one,
    query,
    user,
    cookie,
    setCookie,
    params,
    list,
    origins,
    requestOrigin,
  } = c;
  const issue = async (uid, purpose, seconds, raw = random()) => {
    await query("delete from tickets where expires<=extract(epoch from now())");
    await query(
      "insert into tickets(token,uid,purpose,expires) values ($1,$2,$3,$4)",
      hash(raw),
      uid,
      purpose,
      Math.floor(Date.now() / 1000) + seconds,
    );
    return raw;
  };
  const consume = async (raw, purpose) =>
    requireThat(
      await one(
        "delete from tickets where token=$1 and purpose=$2 and expires>extract(epoch from now()) returning uid",
        hash(z.string().min(30).parse(raw)),
        purpose,
      ),
      400,
      "Expired or invalid link",
    ).uid;
  async function session(account) {
    setCookie("v2", await issue(account.id, "session", 604800), 604800);
    return publicUser(account);
  }
  async function remove(account) {
    if (account.role === "admin") {
      await query("lock table accounts in share row exclusive mode");
      requireThat(
        (await query("select id from accounts where role='admin'")).length > 1,
        409,
        "Assign another administrator first",
      );
    }
    const id = account.id;
    await query(
      "delete from items where kind='label' and data->>'check' in (select id::text from items where owner=$1 and kind='check')",
      id,
    );
    await query(
      "delete from items where owner=$1 and kind in ('check','ledger','ledgerset','task','pricealert','notice','prefs','feedback','request','push')",
      id,
    );
    await query("update items set owner=null where owner=$1", id);
    await query("delete from deliveries where uid=$1", id);
    await query("delete from tickets where uid=$1", id);
    await query("delete from accounts where id=$1", id);
    setCookie("v2", "", 0);
    return done;
  }
  if (op === "GET account/export") {
    const result = {
      account: {
        name: user.name,
        email: user.email,
        role: user.role,
        farm: user.farm,
      },
      exported: now(),
    };
    for (const kind of [
      "check",
      "ledger",
      "task",
      "pricealert",
      "prefs",
      "ledgerset",
    ])
      result[kind] = (await list(kind, user.id)).map((r) => {
        const row = show(r);
        delete row.photos;
        return row;
      });
    return result;
  }
  if (op === "POST account/delete" || op === "DELETE account") {
    requireThat(b.confirm === "DELETE");
    if (user.password) await verify(b.password, user.password);
    return remove(user);
  }
  const key = hash(path + ":" + String(b.email || "").toLowerCase());
  const minute = Math.floor(Date.now() / 60000);
  if (attempts.size > 5000)
    for (const [k, v] of attempts) if (v.minute !== minute) attempts.delete(k);
  const entry =
    attempts.get(key)?.minute === minute ? attempts.get(key) : { minute, n: 0 };
  attempts.set(key, entry);
  requireThat(++entry.n <= 30, 429, "Try again later");
  if (op === "POST reset") {
    const uid = await consume(b.token, "reset");
    await query(
      "update accounts set password=$1 where id=$2",
      await encode(b.password),
      uid,
    );
    await query("delete from tickets where uid=$1", uid);
    return done;
  }
  if (op === "POST delete-confirm")
    return remove(
      requireThat(
        await one(
          "select * from accounts where id=$1",
          await consume(b.token, "delete"),
        ),
        400,
        "Invalid link",
      ),
    );
  if (
    ["signup", "signin", "forgot", "delete-request"].includes(path) &&
    op.startsWith("POST ")
  ) {
    const email = z.email().max(254).parse(b.email).toLowerCase();
    const sb = supabaseAuth();
    if (path === "signup") {
      const name = z.string().trim().min(1).max(100).parse(b.name);
      const pwd = password.parse(b.password);
      if (sb) {
        if (await one("select 1 from accounts where email=$1", email))
          fail(409, "Already exists");
        const { data, error } = await sb.auth.signUp({
          email,
          password: pwd,
          options: { data: { name } },
        });
        if (error) {
          if (/already registered/i.test(error.message))
            fail(409, "Already exists");
          fail(422, error.message);
        }
        const account = await one(
          "insert into accounts(email,name,password,role,key) values($1,$2,$3,'farmer',$4) returning *",
          email,
          name,
          await encode(pwd),
          random(),
        );
        if (!data.session) return { confirmEmail: true, email };
        return session(account);
      }
      return session(
        await one(
          "insert into accounts(email,name,password,role,key) values($1,$2,$3,'farmer',$4) returning *",
          email,
          name,
          await encode(pwd),
          random(),
        ),
      );
    }
    const account = await one("select * from accounts where email=$1", email);
    if (path === "signin") {
      if (sb) {
        const pwd = password.parse(b.password);
        const { data, error } = await sb.auth.signInWithPassword({
          email,
          password: pwd,
        });
        if (!error && data.user?.email) {
          const synced =
            account ||
            (await one(
              "insert into accounts(email,name,password,role,key) values($1,$2,$3,'farmer',$4) returning *",
              email,
              String(data.user.user_metadata?.name || "").trim() ||
                email.split("@")[0],
              null,
              random(),
            ));
          return session(synced);
        }
        if (error && /email not confirmed/i.test(error.message))
          fail(401, "Confirm your email before signing in");
      }
      await verify(b.password, account?.password);
      return session(account);
    }
    requireThat(
      env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD,
      503,
      "Email unavailable",
    );
    if (account) {
      const reset = path === "forgot",
        token = await issue(account.id, reset ? "reset" : "delete", 1800);
      const port = Number(env.SMTP_PORT || 587);
      await nodemailer
        .createTransport({
          host: env.SMTP_HOST,
          port,
          secure: port === 465,
          requireTLS: true,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
        })
        .sendMail({
          from: env.SMTP_USER,
          to: email,
          subject: reset
            ? "Vignan AI | Reset password / పాస్‌వర్డ్ మార్చండి"
            : "Vignan AI | Delete account / ఖాతా తొలగింపు",
          text:
            origins[0] +
            (reset ? "/reset-password" : "/delete-account") +
            "#" +
            token,
        });
    }
    return done;
  }
  const client_id = env.GOOGLE_CLIENT_ID || env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    client_secret = env.GOOGLE_CLIENT_SECRET;
  requireThat(client_id, 503, "Google unavailable");
  const redirect_uri =
    env.GOOGLE_REDIRECT_URI ||
    (origins.includes(requestOrigin) ? requestOrigin : origins[0]) +
      "/api/google/callback";
  let destination = "/home";
  if (op === "POST challenge") {
    const nonce = await issue(null, "google", 900);
    setCookie("gflow", nonce, 900);
    return { nonce, client_id, oauth: !!client_secret };
  }
  if (op === "GET google/login") {
    requireThat(client_secret, 503, "Google OAuth unavailable");
    const next = params.get("next") || "";
    const redirectOrigin = new URL(redirect_uri).origin;
    if (requestOrigin && redirectOrigin !== requestOrigin) {
      return new Response(null, {
        status: 302,
        headers: {
          location:
            redirectOrigin +
            "/api/google/login" +
            (next ? "?next=" + encodeURIComponent(next) : ""),
        },
      });
    }
    const state = random(),
      nonce = random();
    const flow =
      state +
      ":" +
      nonce +
      ":" +
      (/^\/[a-z0-9][a-z0-9/-]*$/.test(next) ? next : "");
    await issue(null, "oauth", 900, flow);
    setCookie("goauth", flow, 900);
    return new Response(null, {
      status: 302,
      headers: {
        location:
          "https://accounts.google.com/o/oauth2/v2/auth?" +
          new URLSearchParams({
            client_id,
            redirect_uri,
            state,
            nonce,
            scope: "openid email profile",
            response_type: "code",
          }),
      },
    });
  }
  const callback = op === "GET google/callback";
  requireThat(callback || op === "POST google", 404, "Not found");
  let credential = b.credential,
    nonce = cookie("gflow");
  if (callback) {
    setCookie("goauth", "", 0);
    requireThat(!params.get("error"), 400, "Google sign-in cancelled");
    const raw = cookie("goauth"),
      parts = raw.split(":");
    requireThat(
      parts[0] && parts[0] === params.get("state") && params.get("code"),
      400,
      "Invalid OAuth state",
    );
    await consume(raw, "oauth");
    nonce = parts[1];
    destination = parts[2] || "/home";
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id,
        client_secret,
        redirect_uri,
        code: params.get("code"),
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(8000),
    });
    const tokenData = await r.json().catch(() => ({}));
    requireThat(
      r.ok && typeof tokenData.id_token === "string",
      401,
      "Google verification failed",
    );
    credential = tokenData.id_token;
  } else {
    setCookie("gflow", "", 0);
    await consume(nonce, "google");
  }
  const { payload: p } = await jwtVerify(credential, keys, {
    algorithms: ["RS256"],
    issuer: ["accounts.google.com", "https://accounts.google.com"],
    audience: client_id,
    requiredClaims: ["sub", "exp", "nonce"],
  }).catch(() => fail(401, "Google verification failed"));
  requireThat(
    p.email_verified === true && nonce && p.nonce === nonce,
    401,
    "Google verification failed",
  );
  const email = z.email().parse(p.email).toLowerCase();
  let account = await one("select * from accounts where google=$1", p.sub);
  if (!account) {
    const existing = await one(
      "select * from accounts where email=$1 for update",
      email,
    );
    if (existing) {
      requireThat(
        !existing.google && existing.id === user?.id,
        409,
        "Sign in with your password first",
      );
      account = await one(
        "update accounts set google=$1 where id=$2 returning *",
        p.sub,
        user.id,
      );
    } else
      account = await one(
        "insert into accounts(email,google,name,role,key) values($1,$2,$3,'farmer',$4) returning *",
        email,
        p.sub,
        p.name || email,
        random(),
      );
  }
  const out = await session(account);
  return callback
    ? new Response(null, {
        status: 302,
        headers: {
          location:
            out.role === "admin"
              ? "/admin"
              : out.role !== "farmer"
                ? "/officer"
                : out.farm
                  ? destination
                  : "/onboarding?next=" + encodeURIComponent(destination),
        },
      })
    : out;
}
