import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { coupons } from "@/lib/db/schema";
import { requireAdminOrStaff } from "@/lib/admin-guard";
import { recordAuditLog } from "@/lib/sentinel-ids";

const CreateCouponSchema = z.object({
  code: z.string().trim().min(3).max(24),
  description: z.string().trim().min(4).max(160),
  discountType: z.enum(["PERCENT", "FLAT"]),
  discountValue: z.number().int().min(1).max(10000),
  minOrderInr: z.number().int().min(0).default(0),
  maxDiscountInr: z.number().int().min(1).nullable().optional(),
});

export async function POST(request: Request) {
  const rawBody = await request.text();
  const authCheck = await requireAdminOrStaff(request, rawBody);
  if (!authCheck.ok) return authCheck.response;

  let parsed: z.infer<typeof CreateCouponSchema>;
  try {
    parsed = CreateCouponSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid coupon details" }, { status: 400 });
  }

  if(parsed.discountType==="PERCENT" && parsed.discountValue>100) return NextResponse.json({error:"Percentage must be at most 100"},{status:400});
  const code = parsed.code.toUpperCase();
  const id = `cpn-${crypto.randomUUID().slice(0, 8)}`;

  const saved = await db.insert(coupons).values({
    id,
    code,
    description: parsed.description,
    discountType: parsed.discountType,
    discountValue: parsed.discountValue,
    minOrderInr: parsed.minOrderInr,
    maxDiscountInr: parsed.maxDiscountInr ?? null,
    isActive: true,
    createdAt: new Date(),
  }).onConflictDoNothing().returning({id:coupons.id});
  if(!saved.length) return NextResponse.json({error:"Coupon already exists"},{status:409});

  await recordAuditLog({
    actorId: authCheck.user.id,
    actorEmail: authCheck.user.email,
    actorRole: authCheck.user.role,
    action: "CREATE_COUPON",
    targetType: "coupon",
    targetId: code,
    summary: `Created coupon ${code} (${parsed.discountType} ${parsed.discountValue})`,
    ip: authCheck.ip,
  });

  return NextResponse.json({ id, code }, { status: 201 });
}

export async function PATCH(request: Request) {
  const rawBody = await request.text();
  const authCheck = await requireAdminOrStaff(request, rawBody);
  if (!authCheck.ok) return authCheck.response;

  const { couponId, isActive } = JSON.parse(rawBody) as {
    couponId: string;
    isActive: boolean;
  };
  await db
    .update(coupons)
    .set({ isActive })
    .where(eq(coupons.id, couponId));

  await recordAuditLog({
    actorId: authCheck.user.id,
    actorEmail: authCheck.user.email,
    actorRole: authCheck.user.role,
    action: "TOGGLE_COUPON",
    targetType: "coupon",
    targetId: couponId,
    summary: `Set coupon ${couponId} active=${isActive}`,
    ip: authCheck.ip,
  });

  return NextResponse.json({ ok: true });
}
