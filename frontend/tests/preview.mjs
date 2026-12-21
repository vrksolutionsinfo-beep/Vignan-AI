import { createServer } from "node:http";
import { Readable } from "node:stream";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { handle } from "../server/api.mjs";
import { encode } from "../server/auth.mjs";

export async function fixture(password) {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated;");
  for (const file of readdirSync("../supabase/migrations").sort())
    await db.exec(
      "begin;" +
        readFileSync("../supabase/migrations/" + file, "utf8") +
        ";commit;",
    );
  for (const role of ["admin", "disaster_officer"])
    await db.query(
      "insert into accounts(name,email,password,role,key) values ($1,$2,$3,$4,$5)",
      [
        "Test " + role,
        role + "@example.com",
        await encode(password),
        role,
        role,
      ],
    );
  return db;
}
if (process.env.VIGNAN_TEST_PASS) {
  process.env.GOOGLE_CLIENT_ID = "test.invalid";
  const db = await fixture(process.env.VIGNAN_TEST_PASS);
  createServer(async (req, res) => {
    try {
      const request = new Request("http://127.0.0.1:8012" + req.url, {
        method: req.method,
        headers: req.headers,
        ...(req.method === "GET"
          ? {}
          : { body: Readable.toWeb(req), duplex: "half" }),
      });
      const response =
        req.url === "/health"
          ? new Response("ready")
          : await handle(request, db);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (e) {
      console.error(e.name);
      res.writeHead(500);
      res.end();
    }
  }).listen(8012, "127.0.0.1");
}
