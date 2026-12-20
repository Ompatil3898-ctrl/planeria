import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { syncAdmin } from "../scripts/sync-admin.mjs";

const base = process.env.TEST_ORIGIN || "http://127.0.0.1:3100";
const database = process.env.DATABASE_URL;
for (const url of [base, database]) {
  assert(
    ["localhost", "127.0.0.1"].includes(new URL(url).hostname),
    "Local disposable app and database required",
  );
}
const email = "admin@planeria.invalid";
const oldPassword = process.env.PLANERIA_ADMIN_PASSWORD;
const newPassword = randomUUID();
const config = {
  DATABASE_URL: database,
  VERCEL: "1",
  VERCEL_ENV: "production",
  VERCEL_PROJECT_PRODUCTION_URL: "planeria.vercel.app",
  PLANERIA_ADMIN_PASSWORD: newPassword,
};
async function signIn(password, status = 200) {
  const r = await fetch(base + "/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(r.status, status);
  return r.headers
    .getSetCookie()
    .find((v) => v.includes("session_token="))
    ?.split(";")[0];
}
async function overview(cookie) {
  return (await fetch(base + "/api/admin/overview", { headers: { cookie } }))
    .status;
}
const db = new Client({ connectionString: database });
await db.connect();
const check = async () =>
  (
    await db.query(
      `SELECT failed_login_count AS attempts, locked_until IS NOT NULL AS locked
   FROM "user" WHERE email=$1`,
      [email],
    )
  ).rows[0];
try {
  const oldSession = await signIn(oldPassword);
  assert.equal(await overview(oldSession), 200);
  const others = async () =>
    (
      await db.query(
        `SELECT a.id,a.updated_at FROM account a JOIN "user" u ON u.id=a.user_id WHERE u.email<>$1 ORDER BY a.id`,
        [email],
      )
    ).rows;
  const before = await others();
  await db.query(
    `UPDATE "user" SET failed_login_count=5, locked_until=now()+interval '30 minutes'
    WHERE email=$1`,
    [email],
  );
  assert.equal(
    await syncAdmin({ ...config, VERCEL_ENV: "preview" }),
    "skipped",
  );
  assert.match(
    await syncAdmin({ ...config, PLANERIA_ADMIN_PASSWORD: "short" }),
    /^skipped/,
  );
  assert.equal(
    await syncAdmin({ ...config, PLANERIA_ADMIN_PASSWORD: oldPassword }),
    "already current",
  );
  assert.deepEqual(await check(), { attempts: 5, locked: true });
  assert.equal(await syncAdmin(config), "rotated and verified");
  assert.deepEqual(await check(), { attempts: 0, locked: false });
  assert.equal(await overview(oldSession), 401);
  await signIn(oldPassword, 401);
  const active = await signIn(newPassword);
  assert.equal(await overview(active), 200);
  assert.equal(await syncAdmin(config), "already current");
  assert.equal(await overview(active), 200);
  assert.deepEqual(await others(), before);
  console.log(
    "PASS rotation, login, old password rejection, expiry, lock handling, preview isolation, idempotence, customer isolation",
  );
} finally {
  await syncAdmin({ ...config, PLANERIA_ADMIN_PASSWORD: oldPassword });
  await db.end();
}
