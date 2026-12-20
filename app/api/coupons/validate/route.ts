import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { coupons } from "@/lib/db/schema";
import { sentinelInspectRequest } from "@/lib/sentinel-ids";

const CouponSchema = z.object({
  code: z.string().trim().min(2).max(32),
  subtotalInr: z.number().min(0),
});

export async function POST(request: Request) {
  await ensureSeeded();
  const rawBody = await request.text();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "coupon-validate",
    maxRequests: 40,
    windowMs: 60_000,
    payloadText: rawBody,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  let parsed: z.infer<typeof CouponSchema>;
  try {
    parsed = CouponSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid coupon request." }, { status: 400 });
  }

  const codeUpper = parsed.code.toUpperCase();
  const rows = await db
    .select()
    .from(coupons)
    .where(and(eq(coupons.code, codeUpper), eq(coupons.isActive, true)))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "Coupon code is invalid or expired." },
      { status: 404 }
    );
  }

  const c = rows[0];
  if (parsed.subtotalInr < c.minOrderInr) {
    return NextResponse.json(
      {
        error: `Add ₹${c.minOrderInr - parsed.subtotalInr} more to unlock ${c.code}.`,
      },
      { status: 400 }
    );
  }

  let discountInr =
    c.discountType === "PERCENT"
      ? Math.round((parsed.subtotalInr * c.discountValue) / 100)
      : c.discountValue;

  if (c.maxDiscountInr && discountInr > c.maxDiscountInr) {
    discountInr = c.maxDiscountInr;
  }
  discountInr = Math.min(discountInr, parsed.subtotalInr);

  return NextResponse.json({
    valid: true,
    code: c.code,
    description: c.description,
    discountInr,
  });
}
