import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { Client } from "pg";

const email = "admin@planeria.invalid";

// Run only after a successful production build. No request handler or older
// running deployment can write an obsolete secret back to the database.
export async function syncAdmin(env) {
  if (env.VERCEL !== "1" || env.VERCEL_ENV !== "production") return "skipped";
  if (env.VERCEL_PROJECT_PRODUCTION_URL !== "planeria.vercel.app")
    return "skipped for another project";

  const password = env.PLANERIA_ADMIN_PASSWORD;
  if (
    !password ||
    password.length < 8 ||
    password.length > 128 ||
    !password.trim() ||
    /[\r\n]/.test(password)
  ) {
    return "skipped (set an 8–128 character single-line password)";
  }

  const connectionString = env.DATABASE_URL;
  if (!connectionString) throw new Error("Missing database configuration");
  const db = new Client({ connectionString, connectionTimeoutMillis: 15000 });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SET LOCAL lock_timeout = '5s'");
    const result = await db.query(
      `SELECT u.id, u.role, u.email_verified, a.id AS credential, a.password
         FROM "user" u JOIN account a ON a.user_id = u.id
        WHERE u.email = $1 AND a.provider_id = 'credential' AND a.account_id = u.id
        FOR UPDATE OF u, a`,
      [email],
    );
    // First-time provisioning stays in the seed. Never create or promote
    // a user just because an email matches.
    if (!result.rowCount) {
      await db.query("ROLLBACK");
      return "skipped (no existing credential)";
    }
    const admin = result.rows[0];
    if (
      result.rowCount !== 1 ||
      admin.role !== "admin" ||
      !admin.email_verified ||
      !admin.password
    )
      throw new Error("Expected a single verified nursery administrator");
    if (await verifyPassword({ hash: admin.password, password })) {
      await db.query("COMMIT");
      return "already current";
    }

    const digest = await hashPassword(password);
    const saved = await db.query(
      `UPDATE account SET password = $1, updated_at = now()
        WHERE id = $2 AND user_id = $3 AND provider_id = 'credential'
        RETURNING password`,
      [digest, admin.credential, admin.id],
    );
    if (
      saved.rowCount !== 1 ||
      !(await verifyPassword({ hash: saved.rows[0].password, password }))
    )
      throw new Error("Credential verification failed");

    await db.query(
      `UPDATE "user" SET failed_login_count = 0, locked_until = NULL, updated_at = now()
        WHERE id = $1`,
      [admin.id],
    );
    await db.query(
      `UPDATE session SET expires_at = now(), updated_at = now()
        WHERE user_id = $1 AND expires_at > now()`,
      [admin.id],
    );
    await db.query(
      `INSERT INTO audit_logs
        (id, actor_id, actor_email, actor_role, action, target_type,
         target_id, summary, ip_address, created_at)
       VALUES ($1, 'production-build', $2, 'system', 'ADMIN_PASSWORD_ROTATED',
         'user', $3, 'Rotated nursery admin credential and expired prior sessions.',
         'deployment', now())`,
      [randomUUID(), email, admin.id],
    );
    await db.query("COMMIT");
    return "rotated and verified";
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    console.log("Nursery admin credential sync", await syncAdmin(process.env));
  } catch {
    // Database exceptions can include query parameters. Keep build logs clean.
    console.error(
      "Nursery admin credential sync failed. Check the account and database configuration.",
    );
    process.exitCode = 1;
  }
}
