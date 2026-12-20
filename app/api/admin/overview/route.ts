import { NextResponse, connection } from "next/server";
import { desc, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  coupons,
  orderItems,
  orders,
  user as userTable,
} from "@/lib/db/schema";
import { requireAdminOrStaff } from "@/lib/admin-guard";
import { getFullCatalog } from "@/lib/store-queries";
import { getSentinelSnapshot } from "@/lib/sentinel-ids";

export async function GET(request: Request) {
  await connection();
  const authCheck = await requireAdminOrStaff(request);
  if (!authCheck.ok) return authCheck.response;

  const [catalog, allOrders, allUsers, allCoupons, sentinel] = await Promise.all([
    getFullCatalog({ includeInactive: true, userId: authCheck.user.id }),
    db.select().from(orders).orderBy(desc(orders.createdAt)),
    db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        role: userTable.role,
        phone: userTable.phone,
        emailVerified: userTable.emailVerified,
        failedLoginCount: userTable.failedLoginCount,
        lockedUntil: userTable.lockedUntil,
        createdAt: userTable.createdAt,
      })
      .from(userTable)
      .orderBy(desc(userTable.createdAt)),
    db.select().from(coupons).orderBy(desc(coupons.createdAt)),
    getSentinelSnapshot(),
  ]);

  const orderIds = allOrders.map((o) => o.id);
  const allOrderItems =
    orderIds.length > 0
      ? await db
          .select()
          .from(orderItems)
          .where(inArray(orderItems.orderId, orderIds))
      : [];

  const itemsMap = new Map<string, typeof allOrderItems>();
  for (const it of allOrderItems) {
    const arr = itemsMap.get(it.orderId) || [];
    arr.push(it);
    itemsMap.set(it.orderId, arr);
  }

  const lowStockVariants = catalog.plants.flatMap((p) =>
    p.variants
      .filter((v) => v.stock <= 10)
      .map((v) => ({
        plantName: p.name,
        potSize: v.potSize,
        sku: v.sku,
        stock: v.stock,
      }))
  );

  const revenueInr = allOrders
    .filter((o) => o.status === "delivered" && o.paymentStatus === "collected")
    .reduce((acc, o) => acc + o.totalInr, 0);

  return NextResponse.json({
    metrics: {
      totalRevenueInr: revenueInr,
      totalOrders: allOrders.length,
      pendingOrders: allOrders.filter((o) => o.status === "pending").length,
      totalCatalogItems: catalog.plants.length,
      totalCustomers: allUsers.filter((u) => u.role === "customer").length,
      lowStockCount: lowStockVariants.length,
      activeThreatAlerts: sentinel.events.filter((e) => !e.resolved).length,
      blockedIpCount: sentinel.blockedIps.length,
    },
    lowStockVariants,
    categories: catalog.categories,
    plants: catalog.plants,
    orders: allOrders.map((o) => ({
      ...o,
      address: JSON.parse(o.addressSnapshot),
      items: itemsMap.get(o.id) || [],
    })),
    customers: allUsers,
    coupons: allCoupons,
    sentinel,
  });
}
