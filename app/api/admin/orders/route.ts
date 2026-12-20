import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { orderItems, orders, plantVariants } from "@/lib/db/schema";
import { requireAdminOrStaff } from "@/lib/admin-guard";
import { recordAuditLog } from "@/lib/sentinel-ids";

const OrderStatusSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum([
    "pending",
    "confirmed",
    "packed",
    "shipped",
    "delivered",
    "cancelled",
  ]),
});

export async function PATCH(request: Request) {
  const rawBody = await request.text();
  const authCheck = await requireAdminOrStaff(request, rawBody);
  if (!authCheck.ok) return authCheck.response;

  let parsed: z.infer<typeof OrderStatusSchema>;
  try {
    parsed = OrderStatusSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid order status update" }, { status: 400 });
  }

  const result = await db.transaction(async tx => {
    const [order] = await tx.select().from(orders).where(eq(orders.id,parsed.orderId)).for("update");
    if(!order) return {error:"Order not found",status:404} as const;
    if (order.paymentMethod === "NURSERY_PICKUP" && parsed.status === "shipped")
      return {error:"Pickup orders cannot be shipped",status:409} as const;
    if(["delivered","cancelled"].includes(order.status) && parsed.status!==order.status)
      return {error:"Completed orders cannot be reopened",status:409} as const;
    if(order.status!=="cancelled" && parsed.status==="cancelled"){
      const items=await tx.select().from(orderItems).where(eq(orderItems.orderId,order.id)).orderBy(orderItems.variantId);
      for(const item of items) await tx.update(plantVariants)
        .set({stock:sql`${plantVariants.stock} + ${item.qty}`}).where(eq(plantVariants.id,item.variantId));
    }
    await tx.update(orders).set({status:parsed.status,updatedAt:new Date(),
      paymentStatus:parsed.status==="delivered"?"collected":parsed.status==="cancelled"?"cancelled":order.paymentStatus
    }).where(eq(orders.id,order.id));
    return {order} as const;
  });
  if(result.error) return NextResponse.json({error:result.error},{status:result.status});
  const prevStatus = result.order.status;
  await recordAuditLog({
    actorId: authCheck.user.id,
    actorEmail: authCheck.user.email,
    actorRole: authCheck.user.role,
    action: "UPDATE_ORDER_STATUS",
    targetType: "order",
    targetId: result.order.orderNumber,
    summary: `Moved order ${result.order.orderNumber} from "${prevStatus}" to "${parsed.status}"`,
    ip: authCheck.ip,
  });

  return NextResponse.json({ ok: true });
}
