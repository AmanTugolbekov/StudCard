import { pool } from "../src/lib/db";
import { encryptString, hashLookup, hashPassword } from "../src/lib/crypto";

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@studcard.local").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "change-me-admin-password";
  if (process.env.NODE_ENV === "production" && adminPassword === "change-me-admin-password") {
    throw new Error("ADMIN_PASSWORD must be set in production");
  }

  await pool.query(
    `INSERT INTO users (role, status, language, email_hash, email_encrypted, password_hash)
     VALUES ('admin','active','ru',$1,$2,$3)
     ON CONFLICT (email_hash) DO NOTHING`,
    [hashLookup(adminEmail), encryptString(adminEmail), await hashPassword(adminPassword)]
  );

  const universities = [
    ["Кыргызский национальный университет имени Жусупа Баласагына", "Бишкек", "Кыргызстан"],
    ["Кыргызско-Российский Славянский университет", "Бишкек", "Кыргызстан"],
    ["Кыргызский государственный технический университет имени И. Раззакова", "Бишкек", "Кыргызстан"],
    ["Moscow State University", "Moscow", "Russia"],
    ["Other", null, null],
  ] as const;

  for (const [name, city, country] of universities) {
    await pool.query(
      `INSERT INTO universities (name, city, country, active)
       SELECT $1,$2,$3,true
       WHERE NOT EXISTS (SELECT 1 FROM universities WHERE name=$1)`,
      [name, city, country]
    );
  }

  console.log(`Seeded admin user: ${adminEmail}`);
  console.log("Admin password read from ADMIN_PASSWORD or default 'change-me-admin-password' (change in production).");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
