import { count, eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db, ensureSchema } from "./index";
import {
  user,
  account,
  categories,
  plants,
  plantVariants,
  coupons,
} from "./schema";
import { CATEGORIES_SEED, CATALOG_SEED } from "../catalog-data";

const globalForSeed = globalThis as unknown as {
  planeriaSeeded?: Promise<void>;
};

export async function ensureSeeded(): Promise<void> {
  await ensureSchema();
  if (!globalForSeed.planeriaSeeded) {
    globalForSeed.planeriaSeeded = runSeedIfEmpty().catch(error => { globalForSeed.planeriaSeeded = undefined; throw error; });
  }
  await globalForSeed.planeriaSeeded;
}

export async function runSeedIfEmpty(): Promise<void> {
  const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
  const now = new Date();

  if (catCount === 0) {
    await db.transaction(async (tx) => {
    for (const c of CATEGORIES_SEED) {
      await tx
        .insert(categories)
        .values({
          id: c.id,
          slug: c.slug,
          name: c.name,
          description: c.description,
          kind: c.kind,
          displayOrder: c.displayOrder,
        })
        .onConflictDoNothing();
    }

    const catBySlug = new Map(CATEGORIES_SEED.map((c) => [c.slug, c.id]));

    for (const item of CATALOG_SEED) {
      const plantId = `plt-${item.slug}`;
      const categoryId = catBySlug.get(item.categorySlug) || "cat-indoor";
      await tx
        .insert(plants)
        .values({
          id: plantId,
          slug: item.slug,
          categoryId,
          name: item.name,
          scientificName: item.scientificName,
          shortTagline: item.shortTagline,
          description: item.description,
          careGuide: item.careGuide,
          light: item.light,
          water: item.water,
          humidity: item.humidity,
          soil: item.soil,
          temperature: item.temperature,
          petSafe: item.petSafe,
          difficulty: item.difficulty,
          origin: item.origin,
          benefits: JSON.stringify(item.benefits),
          accentColor: item.accentColor,
          imageUrl: `/catalog/${item.slug}.webp`,
          isFeatured: Boolean(item.isFeatured),
          isActive: true,
          likesCount: 0,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();

      for (const v of item.variants) {
        await tx
          .insert(plantVariants)
          .values({
            id: `var-${v.sku.toLowerCase()}`,
            plantId,
            potSize: v.potSize,
            label: v.label,
            priceInr: v.priceInr,
            mrpInr: v.mrpInr,
            stock: v.stock,
            sku: v.sku,
            dimensions: v.dimensions,
            isDefault: Boolean(v.isDefault),
          })
          .onConflictDoNothing();
      }
    }
    });
  }

  // Seed default promo coupons
  const [{ value: couponCount }] = await db.select({ value: count() }).from(coupons);
  if (couponCount === 0) {
    await db
      .insert(coupons)
      .values([
        {
          id: "cpn-planeria10",
          code: "PLANERIA10",
          description: "10% off on orders above ₹499 (up to ₹250)",
          discountType: "PERCENT",
          discountValue: 10,
          minOrderInr: 499,
          maxDiscountInr: 250,
          isActive: true,
          createdAt: now,
        },
        {
          id: "cpn-welcome50",
          code: "WELCOME50",
          description: "Flat ₹50 off on orders of ₹299 or more",
          discountType: "FLAT",
          discountValue: 50,
          minOrderInr: 299,
          maxDiscountInr: 50,
          isActive: true,
          createdAt: now,
        },
        {
          id: "cpn-green20",
          code: "GREEN20",
          description: "20% Conservatory Festival off on orders above ₹1,299 (up to ₹450)",
          discountType: "PERCENT",
          discountValue: 20,
          minOrderInr: 1299,
          maxDiscountInr: 450,
          isActive: true,
          createdAt: now,
        },
      ])
      .onConflictDoNothing();
  }

  const password = process.env.PLANERIA_ADMIN_PASSWORD;
  if (!password || password.length < 16) return;
  const email = "admin@planeria.invalid";
  const [existing] = await db.select({id:user.id}).from(user).where(eq(user.email,email));
  if (existing) return;
  const digest = await hashPassword(password);
  await db.transaction(async tx => {
    const id = crypto.randomUUID();
    const created = await tx.insert(user).values({
      id, name: "Nursery Admin", email, role: "admin", emailVerified: true,
      createdAt: now, updatedAt: now
    }).onConflictDoNothing().returning({id:user.id});
    if (created.length) await tx.insert(account).values({
      id:crypto.randomUUID(), userId:id, accountId:id, providerId:"credential",
      password:digest, createdAt:now, updatedAt:now
    });
  });
}
