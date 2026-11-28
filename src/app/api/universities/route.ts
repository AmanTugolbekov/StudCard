import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const { rows } = await pool.query(`SELECT id, name, city, country FROM universities WHERE active=true ORDER BY name ASC`);
    return { universities: rows };
  });
}
