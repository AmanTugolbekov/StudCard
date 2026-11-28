import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const user = await requireUser(req);
    const { rows } = await pool.query(`SELECT id, channel, type, payload, status, created_at, read_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100`, [user.id]);
    return { notifications: rows };
  });
}
