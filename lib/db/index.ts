import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const globalDb = globalThis as typeof globalThis & { planeriaPool?: Pool };
const pool = globalDb.planeriaPool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 12000,
});
export const db = drizzle(pool, {schema});

export async function ensureSchema() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL and run npm run db:migrate");
}
