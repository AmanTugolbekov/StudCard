import { readFile, readdir } from "node:fs/promises";
import { pool } from "../src/lib/db";

async function main() {
  const dir = new URL("../migrations/", import.meta.url);
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    const sql = await readFile(new URL(file, dir), "utf8");
    await pool.query(sql);
    console.log(`Migration applied: ${file}`);
  }
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
