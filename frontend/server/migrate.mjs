import { database, transaction } from "./db.mjs";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import catalog from "./catalog.json" with { type: "json" };

const pool = database();
try {
  const apply = process.argv.includes("--apply");
  await transaction(pool, async ({ query, one, add }) => {
    const folder = "../supabase/migrations";
    if (apply) {
      for (const file of readdirSync(folder)
        .filter((f) => f.endsWith(".sql"))
        .sort()) {
        // The configured project already has its baseline and farmer API.
        if (
          file.startsWith("202612210000") &&
          (
            await one(
              "select to_regclass('public.accounts') is not null as present",
            )
          ).present
        )
          continue;
        if (
          file.startsWith("202612210001") &&
          (
            await one(
              "select to_regprocedure('vignan.farmer_api(text,text,jsonb,bigint)') is not null as present",
            )
          ).present
        )
          continue;
        await query(readFileSync(join(folder, file), "utf8"));
      }
      if (!(await one("select 1 from items where kind='scheme' limit 1")))
        for (const d of catalog.schemes) await add("scheme", null, d, "on");
      if (!(await one("select 1 from items where kind='promo' limit 1")))
        for (const d of catalog.promos) await add("promo", null, d, "on");
    }
    const ready = (
      await one("select to_regclass('vignan.photos') is not null as ready")
    ).ready;
    const counts = { linked: 0, missing: 0, existing: 0, imported: 0 };
    const checks = await query(
      "select id,data from items where kind='check' and owner in (select id from accounts)",
    );
    for (const row of checks)
      for (const name of row.data.photos || []) {
        if (!/^[\w-]+\.jpg$/.test(name)) throw Error();
        counts.linked++;
        if (
          ready &&
          (await one(
            "select 1 from vignan.photos where name=$1 and check_id=$2",
            name,
            row.id,
          ))
        ) {
          counts.existing++;
          continue;
        }
        const path = join("../data/artifacts/uploads", name);
        if (!existsSync(path)) {
          counts.missing++;
          continue;
        }
        if (apply) {
          const bytes = readFileSync(path);
          if (bytes.length > 8388608 || bytes.readUInt16BE(0) !== 65496)
            throw Error();
          await query(
            "insert into vignan.photos(name,check_id,jpeg) values($1,$2,$3)",
            name,
            row.id,
            bytes,
          );
          counts.imported++;
        }
      }
    const status = await query(
      "select relname,relrowsecurity from pg_class where relnamespace in ('public'::regnamespace,'vignan'::regnamespace) and relname in ('photos','prices','items','deliveries','accounts','tickets') and relkind='r'",
    );
    if (
      status.length !== (ready ? 6 : 5) ||
      status.some((r) => !r.relrowsecurity)
    )
      throw Error();
    if (ready)
      for (const role of ["anon", "authenticated"])
        if (
          (
            await one(
              "select bool_or(has_table_privilege($1,t,'SELECT,INSERT,UPDATE,DELETE')) allowed from unnest(array['public.accounts','public.tickets','public.items','public.prices','public.deliveries','vignan.photos']) t",
              role,
            )
          ).allowed
        )
          throw Error();
    console.log({ ready, counts, protectedTables: status.length });
  });
} catch (e) {
  console.error("Migration failed", e.code || "validation");
  process.exitCode = 1;
} finally {
  await pool.end();
}
