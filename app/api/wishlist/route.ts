import { NextResponse, connection } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { plants, wishlist } from "@/lib/db/schema";
import { getSessionFromRequest } from "@/lib/auth";
import { sentinelInspectRequest } from "@/lib/sentinel-ids";

export async function GET(request: Request) {
  await connection();
  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ plantIds: [] });
  }
  const rows = await db
    .select({ plantId: wishlist.plantId })
    .from(wishlist)
    .where(eq(wishlist.userId, user.id));
  return NextResponse.json({ plantIds: rows.map((r) => r.plantId) });
}

const ToggleSchema = z.object({
  liked:z.boolean().optional(),
  plantId: z.string().min(1),
});

export async function POST(request: Request) {
  await ensureSeeded();
  const rawBody = await request.text();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "wishlist",
    maxRequests: 60,
    windowMs: 60_000,
    payloadText: rawBody,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  let parsed: z.infer<typeof ToggleSchema>;
  try {
    parsed = ToggleSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid plantId." }, { status: 400 });
  }

  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    // Allow guest local toggle while also incrementing/returning clear guest flag
    return NextResponse.json({ syncedToDb: false, guestOnly: true });
  }

  const existing = await db
    .select({ id: wishlist.id })
    .from(wishlist)
    .where(and(eq(wishlist.userId, user.id), eq(wishlist.plantId, parsed.plantId)))
    .limit(1);

  if(parsed.liked === Boolean(existing.length)) return NextResponse.json({liked:parsed.liked,syncedToDb:true});
  if (existing.length > 0) {
    await db.delete(wishlist).where(eq(wishlist.id, existing[0].id));
    await db
      .update(plants)
      .set({ likesCount: sql`GREATEST(0, ${plants.likesCount} - 1)` })
      .where(eq(plants.id, parsed.plantId));
    return NextResponse.json({ liked: false, syncedToDb: true });
  }

  await db.insert(wishlist).values({
    id: crypto.randomUUID(),
    userId: user.id,
    plantId: parsed.plantId,
    createdAt: new Date(),
  });
  await db
    .update(plants)
    .set({ likesCount: sql`${plants.likesCount} + 1` })
    .where(eq(plants.id, parsed.plantId));

  return NextResponse.json({ liked: true, syncedToDb: true });
}
