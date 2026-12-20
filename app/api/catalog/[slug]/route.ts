import { NextResponse, connection } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { orders, orderItems, plants, reviews } from "@/lib/db/schema";
import { getSessionFromRequest } from "@/lib/auth";
import { getFullCatalog } from "@/lib/store-queries";
import { sentinelInspectRequest } from "@/lib/sentinel-ids";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  await connection();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "catalog-item",
    maxRequests: 120,
    windowMs: 60_000,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { slug } = await context.params;
  const user = await getSessionFromRequest(request.headers);
  const catalog = await getFullCatalog({ userId: user?.id });
  const item = catalog.plants.find((p) => p.slug === slug);
  if (!item) {
    return NextResponse.json({ error: "Plant not found" }, { status: 404 });
  }

  const plantReviews = await db
    .select()
    .from(reviews)
    .where(eq(reviews.plantId, item.id))
    .orderBy(desc(reviews.createdAt));

  return NextResponse.json({
    plant: item,
    reviews: plantReviews,
    liked: catalog.wishlistPlantIds.includes(item.id),
  });
}

const ReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  comment: z.string().trim().min(8).max(800),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  await ensureSeeded();
  const rawBody = await request.text();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "post-review",
    maxRequests: 15,
    windowMs: 60_000,
    payloadText: rawBody,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to leave a review." }, { status: 401 });
  }

  let parsed: z.infer<typeof ReviewSchema>;
  try {
    parsed = ReviewSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid review details." }, { status: 400 });
  }

  const { slug } = await context.params;
  const target = await db
    .select({ id: plants.id })
    .from(plants)
    .where(and(eq(plants.slug,slug),eq(plants.isActive,true)))
    .limit(1);

  if (target.length === 0) {
    return NextResponse.json({ error: "Plant not found." }, { status: 404 });
  }

  const [purchase] = await db.select({id:orders.id}).from(orders).innerJoin(orderItems,eq(orderItems.orderId,orders.id)).where(and(eq(orders.userId,user.id),eq(orders.status,"delivered"),eq(orderItems.plantId,target[0].id))).limit(1);
  const row = {
    id: crypto.randomUUID(),
    plantId: target[0].id,
    userId: user.id,
    authorName: user.name,
    rating: parsed.rating,
    title: parsed.title,
    comment: parsed.comment,
    verifiedPurchase: Boolean(purchase),
    createdAt: new Date(),
  };
  await db.insert(reviews).values(row);

  return NextResponse.json({ review: row }, { status: 201 });
}
