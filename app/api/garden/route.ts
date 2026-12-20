import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getSessionFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import { gardenPreferences } from "@/lib/db/schema";
import { lightChoices } from "@/lib/garden";

const validate = z
  .object({
    light: z.enum(lightChoices),
    easy: z.boolean(),
    petSafe: z.boolean(),
    budget: z.number().int().min(0).max(100000),
  })
  .strict();

// Keep personalization available during rolling deploys with the original schema.
// This capability check is read only. Migrations are always applied separately.
async function canSync() {
  const result = await db.execute(
    sql`select to_regclass('public.garden_preferences') is not null as ready`,
  );
  return result.rows[0]?.ready === true;
}
export async function GET(request: Request) {
  const user = await getSessionFromRequest(request.headers);
  if (!user)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  if (!(await canSync()))
    return Response.json(
      { garden: null, deviceOnly: true },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  const { light, easy, petSafe, budget } = gardenPreferences;
  const [garden] = await db
    .select({ light, easy, petSafe, budget })
    .from(gardenPreferences)
    .where(eq(gardenPreferences.userId, user.id));
  return Response.json(
    { garden: garden ?? null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PUT(request: Request) {
  const user = await getSessionFromRequest(request.headers);
  if (!user)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  const input = validate.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return Response.json({ error: "Check your preferences" }, { status: 400 });
  if (!(await canSync()))
    return Response.json(
      { error: "Account sync is unavailable." },
      { status: 409 },
    );
  await db
    .insert(gardenPreferences)
    .values({ userId: user.id, ...input.data })
    .onConflictDoUpdate({ target: gardenPreferences.userId, set: input.data });
  return Response.json({ garden: input.data });
}
