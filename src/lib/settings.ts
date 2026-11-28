import { pool } from "./db";

export async function getSetting(key: string, fallback?: string): Promise<string> {
  const { rows } = await pool.query(`SELECT value FROM app_settings WHERE key=$1 LIMIT 1`, [key]);
  return rows[0]?.value ?? fallback ?? "";
}

export async function setSetting(key: string, value: string): Promise<void> {
  await pool.query(
    `INSERT INTO app_settings (key, value, updated_at) VALUES ($1,$2,now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [key, value]
  );
}
