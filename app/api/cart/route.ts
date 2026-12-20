import { NextResponse, connection } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { cartItems, plants, plantVariants } from "@/lib/db/schema";
import { getSessionFromRequest } from "@/lib/auth";
import { sentinelInspectRequest } from "@/lib/sentinel-ids";

async function loadUserCart(userId: string) {
  const rows = await db
    .select({
      cartItemId: cartItems.id,
      variantId: plantVariants.id,
      plantId: plants.id,
      slug: plants.slug,
      name: plants.name,
      scientificName: plants.scientificName,
      imageUrl: plants.imageUrl,
      potSize: plantVariants.potSize,
      label: plantVariants.label,
      priceInr: plantVariants.priceInr,
      mrpInr: plantVariants.mrpInr,
      stock: plantVariants.stock,
      sku: plantVariants.sku,
      qty: cartItems.qty,
    })
    .from(cartItems)
    .innerJoin(plantVariants, eq(cartItems.variantId, plantVariants.id))
    .innerJoin(plants, eq(plantVariants.plantId, plants.id))
    .where(and(eq(cartItems.userId, userId),eq(plants.isActive,true)));

  return rows.filter(r=>r.stock>0).map(r=>({...r,qty:Math.min(r.qty,r.stock,25)}));
}

export async function GET(request: Request) {
  await connection();
  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ items: [], authenticated: false });
  }
  const items = await loadUserCart(user.id);
  return NextResponse.json({ items, authenticated: true });
}

const MergeCartSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        qty: z.number().int().min(1).max(25),
      })
    )
    .max(50),
});

export async function POST(request: Request) {
  await ensureSeeded();
  const rawBody = await request.text();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "cart-sync",
    maxRequests: 60,
    windowMs: 60_000,
    payloadText: rawBody,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  let parsed: z.infer<typeof MergeCartSchema>;
  try {
    parsed = MergeCartSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid cart items payload" }, { status: 400 });
  }

  const now = new Date();
  for (const incoming of parsed.items) {
    const variantRows = await db
      .select({ stock: plantVariants.stock })
      .from(plantVariants)
      .where(eq(plantVariants.id, incoming.variantId))
      .limit(1);

    if (variantRows.length === 0 || variantRows[0].stock <= 0) continue;
    const clampedQty = Math.min(incoming.qty, variantRows[0].stock);

    const existing = await db
      .select({ id: cartItems.id, qty: cartItems.qty })
      .from(cartItems)
      .where(
        and(
          eq(cartItems.userId, user.id),
          eq(cartItems.variantId, incoming.variantId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const mergedQty = Math.min(
        Math.max(existing[0].qty, clampedQty),
        variantRows[0].stock
      );
      await db
        .update(cartItems)
        .set({ qty: mergedQty, updatedAt: now })
        .where(eq(cartItems.id, existing[0].id));
    } else {
      await db.insert(cartItems).values({
        id: crypto.randomUUID(),
        userId: user.id,
        variantId: incoming.variantId,
        qty: clampedQty,
        updatedAt: now,
      });
    }
  }

  const items = await loadUserCart(user.id);
  return NextResponse.json({ items });
}

const UpdateItemSchema = z.object({
  variantId: z.string().min(1),
  qty: z.number().int().min(0).max(25),
});

export async function PUT(request: Request) {
  await ensureSeeded();
  const rawBody = await request.text();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "cart-put",
    maxRequests: 90,
    windowMs: 60_000,
    payloadText: rawBody,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  let parsed: z.infer<typeof UpdateItemSchema>;
  try {
    parsed = UpdateItemSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid cart update" }, { status: 400 });
  }

  if (parsed.qty === 0) {
    await db
      .delete(cartItems)
      .where(
        and(
          eq(cartItems.userId, user.id),
          eq(cartItems.variantId, parsed.variantId)
        )
      );
  } else {
    const variantRows = await db
      .select({ stock: plantVariants.stock })
      .from(plantVariants)
      .where(eq(plantVariants.id, parsed.variantId))
      .limit(1);
    if (variantRows.length === 0) {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }
    const maxStock = variantRows[0].stock;
    if (parsed.qty > maxStock) {
      return NextResponse.json(
        { error: `Only ${maxStock} units currently in stock.` },
        { status: 409 }
      );
    }

    const existing = await db
      .select({ id: cartItems.id })
      .from(cartItems)
      .where(
        and(
          eq(cartItems.userId, user.id),
          eq(cartItems.variantId, parsed.variantId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(cartItems)
        .set({ qty: parsed.qty, updatedAt: new Date() })
        .where(eq(cartItems.id, existing[0].id));
    } else {
      await db.insert(cartItems).values({
        id: crypto.randomUUID(),
        userId: user.id,
        variantId: parsed.variantId,
        qty: parsed.qty,
        updatedAt: new Date(),
      });
    }
  }

  const items = await loadUserCart(user.id);
  return NextResponse.json({ items });
}
