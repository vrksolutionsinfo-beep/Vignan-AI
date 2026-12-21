import { z } from "zod";
import { database, transaction, random } from "./db.mjs";
import { encode } from "./auth.mjs";

// Run as a database operator. Never upgrade a farmer account by email alone.
const input = z
  .object({
    ADMIN_EMAIL: z.email().max(254),
    ADMIN_NAME: z.string().trim().min(1).max(100),
    ADMIN_PASSWORD: z.string().min(16).max(256),
  })
  .safeParse(process.env);
if (!input.success) {
  console.error(
    "Provide ADMIN_EMAIL, ADMIN_NAME and a 16–256 character ADMIN_PASSWORD in the operator environment.",
  );
  process.exitCode = 1;
} else {
  const pool = database();
  try {
    const { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD } = input.data;
    const password = await encode(ADMIN_PASSWORD);
    await transaction(pool, async ({ one, query, audit }) => {
      await query("lock table accounts in share row exclusive mode");
      if (await one("select 1 from accounts where role='admin' limit 1"))
        throw Error();
      const admin = await one(
        "insert into accounts(name,email,password,key,role) values ($1,$2,$3,$4,'admin') returning id",
        ADMIN_NAME,
        ADMIN_EMAIL.toLowerCase(),
        password,
        random(),
      );
      await audit(admin, "Initial administrator created");
    });
    console.log("Administrator created.");
  } catch {
    console.error(
      "Bootstrap failed. Check the connection, existing administrator and email uniqueness.",
    );
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
