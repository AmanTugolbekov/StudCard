import { readFile } from "node:fs/promises";
import { pool } from "../src/lib/db";

async function main() {
  const sql = await readFile(new URL("../migrations/001_init.sql", import.meta.url), "utf8");
  await pool.query(sql);
  console.log("Migrations applied: 001_init.sql");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
