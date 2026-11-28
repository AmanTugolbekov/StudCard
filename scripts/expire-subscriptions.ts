import { pool } from "../src/lib/db";

async function main() {
  const { rowCount } = await pool.query(
    `UPDATE subscriptions SET status='expired', updated_at=now()
     WHERE status='active' AND expires_at IS NOT NULL AND expires_at <= now()`
  );
  console.log(`Expired subscriptions: ${rowCount}`);
  await pool.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
