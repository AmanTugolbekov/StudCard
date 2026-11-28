import { pool } from "./db";

export async function audit(params: {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ip?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO audit_log (actor_user_id, actor_role, action, entity_type, entity_id, ip, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [
        params.actorUserId ?? null,
        params.actorRole ?? null,
        params.action,
        params.entityType,
        params.entityId ?? null,
        params.ip ?? null,
        JSON.stringify(params.metadata ?? {}),
      ]
    );
  } catch (err) {
    // Audit must not break the main operation in MVP, but log to server console.
    console.error("audit_log insert failed", err);
  }
}
