import { NextResponse, connection } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import {
  cartItems,
  coupons,
  orderItems,
  orders,
  plants,
  plantVariants,
} from "@/lib/db/schema";
import { getSessionFromRequest } from "@/lib/auth";
import { escapeHtml, buildBrandedEmailHtml, sendPlaneriaEmail } from "@/lib/mailer";
import {
  checkSlidingRateLimit,
  logSecurityEvent,
  sentinelInspectRequest,
} from "@/lib/sentinel-ids";

export async function GET(request: Request) {
  await connection();
  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const userOrders = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.createdAt));

  const ids = userOrders.map((o) => o.id);
  const items =
    ids.length > 0
      ? await db.select().from(orderItems).where(inArray(orderItems.orderId, ids))
      : [];

  const itemsMap = new Map<string, typeof items>();
  for (const it of items) {
    const arr = itemsMap.get(it.orderId) || [];
    arr.push(it);
    itemsMap.set(it.orderId, arr);
  }

  return NextResponse.json({
    orders: userOrders.map((o) => ({
      ...o,
      address: JSON.parse(o.addressSnapshot),
      items: itemsMap.get(o.id) || [],
    })),
  });
}

const Contact = z.object({
    fullName: z.string().trim().min(2).max(80),
    phone: z.string().trim().regex(/^(?:\+?91[ -]?)?[6-9]\d{9}$/),
});
const DeliveryAddress = Contact.extend({
    line1: z.string().trim().min(4).max(160),
    line2: z.string().trim().max(160).optional(),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    pincode: z.string().trim().regex(/^[1-9]\d{5}$/),
});

const BaseOrder = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        qty: z.number().int().min(1).max(25),
      })
    )
    .min(1)
    .max(50),
  expectedTotal: z.number().int().nonnegative().optional(),
  couponCode: z.string().trim().max(32).optional(),
  notes: z.string().trim().max(300).optional(),
});

const PlaceOrderSchema = z.union([
  BaseOrder.extend({ paymentMethod: z.literal("NURSERY_PICKUP"), address: Contact }),
  BaseOrder.extend({ paymentMethod: z.literal("PAY_ON_DELIVERY").default("PAY_ON_DELIVERY"), address: DeliveryAddress }),
]);

export async function POST(request: Request) {
  await ensureSeeded();
  const rawBody = await request.text();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "checkout-order",
    maxRequests: 15,
    windowMs: 60_000,
    payloadText: rawBody,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to place your Planeria order." },
      { status: 401 }
    );
  }

  // Sentinel IDS Checkout Burst Anomaly Detection
  const burstCheck = checkSlidingRateLimit(
    `checkout-burst:${user.id}:${guard.ip}`,
    4,
    5 * 60_000
  );
  if (!burstCheck.allowed) {
    await logSecurityEvent({
      eventType: "CHECKOUT_ANOMALY",
      severity: "HIGH",
      ip: guard.ip,
      ua: guard.ua,
      path: "/api/orders",
      email: user.email,
      userId: user.id,
      ruleTriggered: "RAPID_ORDER_BURST_5MIN",
      payloadExcerpt: `${burstCheck.count} checkout attempts within 5 minutes`,
      blocked: true,
    });
    return NextResponse.json(
      {
        error:
          "Sentinel IDS paused checkout briefly due to rapid order submissions. Please try again in a few minutes.",
      },
      { status: 429 }
    );
  }

  let parsed: z.infer<typeof PlaceOrderSchema>;
  try {
    parsed = PlaceOrderSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json(
      { error: "Check the contact details, delivery information and items in your cart." },
      { status: 400 }
    );
  }

  // Validate stock & calculate server-side prices
  const variantIds = parsed.items.map((i) => i.variantId);
  if (new Set(variantIds).size !== variantIds.length) {
    return NextResponse.json({error:"Please combine duplicate cart items."},{status:400});
  }
  const dbVariants = await db
    .select({
      variantId: plantVariants.id,
      plantId: plantVariants.plantId,
      potSize: plantVariants.potSize,
      priceInr: plantVariants.priceInr,
      stock: plantVariants.stock,
      sku: plantVariants.sku,
      plantName: plants.name,
      scientificName: plants.scientificName,
    })
    .from(plantVariants)
    .innerJoin(plants, eq(plantVariants.plantId, plants.id))
    .where(and(inArray(plantVariants.id, variantIds),eq(plants.isActive,true)));

  const variantMap = new Map(dbVariants.map((v) => [v.variantId, v]));

  let subtotalInr = 0;
  const resolvedItems: Array<{
    plantId: string;
    variantId: string;
    plantName: string;
    scientificName: string;
    potSize: string;
    sku: string;
    unitPriceInr: number;
    qty: number;
    lineTotalInr: number;
  }> = [];

  for (const item of parsed.items) {
    const v = variantMap.get(item.variantId);
    if (!v) {
      return NextResponse.json(
        { error: "One of the selected plant variants is no longer available." },
        { status: 400 }
      );
    }
    if (v.stock < item.qty) {
      return NextResponse.json(
        {
          error: `Insufficient stock for ${v.plantName} (${v.potSize}). Only ${v.stock} left.`,
        },
        { status: 409 }
      );
    }
    const lineTotal = v.priceInr * item.qty;
    subtotalInr += lineTotal;
    resolvedItems.push({
      plantId: v.plantId,
      variantId: v.variantId,
      plantName: v.plantName,
      scientificName: v.scientificName,
      potSize: v.potSize,
      sku: v.sku,
      unitPriceInr: v.priceInr,
      qty: item.qty,
      lineTotalInr: lineTotal,
    });
  }

  let discountInr = 0;
  let appliedCoupon: string | null = null;
  if (parsed.couponCode) {
    const codeUpper = parsed.couponCode.toUpperCase();
    const couponRows = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, codeUpper), eq(coupons.isActive, true)))
      .limit(1);
    if (couponRows.length > 0 && subtotalInr >= couponRows[0].minOrderInr) {
      const c = couponRows[0];
      discountInr =
        c.discountType === "PERCENT"
          ? Math.round((subtotalInr * c.discountValue) / 100)
          : c.discountValue;
      if (c.maxDiscountInr && discountInr > c.maxDiscountInr) {
        discountInr = c.maxDiscountInr;
      }
      discountInr = Math.min(discountInr, subtotalInr);
      appliedCoupon = c.code;
    }
  }

  if (parsed.couponCode && !appliedCoupon) return NextResponse.json({error:"Coupon no longer applies. Update your cart."},{status:409});
  const shippingInr =
    parsed.paymentMethod === "NURSERY_PICKUP" || subtotalInr - discountInr >= 499
      ? 0
      : 49;
  const totalInr = Math.max(0, subtotalInr - discountInr + shippingInr);

  const now = new Date();
  const orderId = crypto.randomUUID();
  if (parsed.expectedTotal !== undefined && parsed.expectedTotal !== totalInr)
    return NextResponse.json({error:"Your total changed. Please refresh the cart."},{status:409});
  const orderNumber = "PLN-" + orderId.slice(0,13).toUpperCase();
  const conflict = new Error("Inventory changed");
  try {
    await db.transaction(async tx => {
      // Consistent lock order avoids deadlocks between multi-item checkouts.
      for (const item of [...resolvedItems].sort((a,b)=>a.variantId.localeCompare(b.variantId))) {
        const changed = await tx.update(plantVariants)
          .set({stock:sql`${plantVariants.stock} - ${item.qty}`})
          .where(and(eq(plantVariants.id,item.variantId),
            eq(plantVariants.priceInr,item.unitPriceInr),
            sql`${plantVariants.stock} >= ${item.qty}`))
          .returning({id:plantVariants.id});
        if (!changed.length) throw conflict;
      }
  await tx.insert(orders).values({
    id: orderId,
    orderNumber,
    userId: user.id,
    customerName: parsed.address.fullName,
    customerEmail: user.email,
    customerPhone: parsed.address.phone,
    addressSnapshot: JSON.stringify(parsed.address),
    status: "pending",
    paymentMethod: parsed.paymentMethod,
    paymentStatus:
      parsed.paymentMethod === "NURSERY_PICKUP"
        ? "pay_at_nursery"
        : "pay_on_delivery",
    subtotalInr,
    discountInr,
    shippingInr,
    totalInr,
    couponCode: appliedCoupon,
    notes: parsed.notes || null,
    createdAt: now,
    updatedAt: now,
  });

  for (const item of resolvedItems) {
    await tx.insert(orderItems).values({
      id: crypto.randomUUID(),
      orderId,
      ...item,
    });
  }

  // Clear user's synced database cart
  await tx.delete(cartItems).where(and(eq(cartItems.userId,user.id),inArray(cartItems.variantId,variantIds)));
    });
  } catch (error) {
    if (error !== conflict) throw error;
    return NextResponse.json({error:"Stock or price changed. Please refresh the cart."},{status:409});
  }

  const itemSummaryHtml = resolvedItems
    .map(
      (i) =>
        `<li><strong>${escapeHtml(i.plantName)}</strong> (${i.potSize}) × ${i.qty} — ₹${i.lineTotalInr}</li>`
    )
    .join("");

  await sendPlaneriaEmail({
    to: user.email,
    subject: `Planeria Order Confirmed · ${orderNumber}`,
    text: `Your Planeria order ${orderNumber} for ₹${totalInr} has been received!`,
    html: buildBrandedEmailHtml({
      eyebrow: "Planeria Order Confirmation",
      heading: `Order ${orderNumber} received`,
      bodyHtml: `<p>Hi ${escapeHtml(parsed.address.fullName)},</p>
        <p>We've reserved your botanicals and supplies in our nursery queue (${
          parsed.paymentMethod === "NURSERY_PICKUP"
            ? "Nursery Pickup"
            : "Pay on Delivery"
        }).</p>
        <ul>${itemSummaryHtml}</ul>
        <p><strong>Total Payable: ₹${totalInr}</strong></p>`,
      ctaLabel: "Track Your Order",
      ctaUrl: `${process.env.BETTER_AUTH_URL || new URL(request.url).origin}/account`,
    }),
    kind: "order_confirmation",
  });

  return NextResponse.json(
    {
      order: {
        id: orderId,
        orderNumber,
        status: "pending",
        paymentMethod: parsed.paymentMethod,
        subtotalInr,
        discountInr,
        shippingInr,
        totalInr,
        items: resolvedItems,
      },
    },
    { status: 201 }
  );
}
