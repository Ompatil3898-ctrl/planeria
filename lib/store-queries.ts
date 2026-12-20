import { asc, desc, eq } from "drizzle-orm";
import { db } from "./db";
import { ensureSeeded } from "./db/seed";
import {
  categories,
  plants,
  plantVariants,
  reviews,
  wishlist,
} from "./db/schema";

export interface PlantVariantDTO {
  id: string;
  plantId: string;
  potSize: string;
  label: string;
  priceInr: number;
  mrpInr: number;
  stock: number;
  sku: string;
  dimensions: string;
  isDefault: boolean;
}

export interface PlantDTO {
  id: string;
  slug: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  categoryKind: "plant" | "supply";
  name: string;
  scientificName: string;
  shortTagline: string;
  description: string;
  careGuide: string;
  light: string;
  water: string;
  humidity: string;
  soil: string;
  temperature: string;
  petSafe: boolean;
  difficulty: string;
  origin: string;
  benefits: string[];
  accentColor: string;
  imageUrl: string;
  isFeatured: boolean;
  isActive: boolean;
  likesCount: number;
  avgRating: number;
  reviewCount: number;
  variants: PlantVariantDTO[];
}

export async function getFullCatalog(opts?: {
  includeInactive?: boolean;
  userId?: string | null;
}) {
  await ensureSeeded();

  const [catRows, plantRows, variantRows, reviewRows, wishRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.displayOrder)),
    opts?.includeInactive
      ? db.select().from(plants).orderBy(desc(plants.isFeatured), asc(plants.name))
      : db
          .select()
          .from(plants)
          .where(eq(plants.isActive, true))
          .orderBy(desc(plants.isFeatured), asc(plants.name)),
    db.select().from(plantVariants).orderBy(asc(plantVariants.priceInr)),
    db.select().from(reviews),
    opts?.userId
      ? db
          .select({ plantId: wishlist.plantId })
          .from(wishlist)
          .where(eq(wishlist.userId, opts.userId))
      : Promise.resolve([]),
  ]);

  const catMap = new Map(catRows.map((c) => [c.id, c]));
  const variantsByPlant = new Map<string, PlantVariantDTO[]>();
  for (const v of variantRows) {
    const arr = variantsByPlant.get(v.plantId) || [];
    arr.push({
      id: v.id,
      plantId: v.plantId,
      potSize: v.potSize,
      label: v.label,
      priceInr: v.priceInr,
      mrpInr: v.mrpInr,
      stock: v.stock,
      sku: v.sku,
      dimensions: v.dimensions,
      isDefault: v.isDefault,
    });
    variantsByPlant.set(v.plantId, arr);
  }

  const reviewStats = new Map<string, { sum: number; count: number }>();
  for (const r of reviewRows) {
    const curr = reviewStats.get(r.plantId) || { sum: 0, count: 0 };
    curr.sum += r.rating;
    curr.count += 1;
    reviewStats.set(r.plantId, curr);
  }

  const catalog: PlantDTO[] = plantRows.map((p) => {
    const cat = catMap.get(p.categoryId);
    const rStat = reviewStats.get(p.id);
    let parsedBenefits: string[] = [];
    try {
      parsedBenefits = JSON.parse(p.benefits) as string[];
    } catch {
      parsedBenefits = [];
    }
    return {
      id: p.id,
      slug: p.slug,
      categoryId: p.categoryId,
      categorySlug: cat?.slug || "indoor-foliage",
      categoryName: cat?.name || "Indoor Foliage",
      categoryKind: (cat?.kind as "plant" | "supply") || "plant",
      name: p.name,
      scientificName: p.scientificName,
      shortTagline: p.shortTagline,
      description: p.description,
      careGuide: p.careGuide,
      light: p.light,
      water: p.water,
      humidity: p.humidity,
      soil: p.soil,
      temperature: p.temperature,
      petSafe: p.petSafe,
      difficulty: p.difficulty,
      origin: p.origin,
      benefits: parsedBenefits,
      accentColor: p.accentColor,
      imageUrl: p.imageUrl,
      isFeatured: p.isFeatured,
      isActive: p.isActive,
      likesCount: p.likesCount,
      avgRating: rStat ? Number((rStat.sum / rStat.count).toFixed(1)) : 0,
      reviewCount: rStat ? rStat.count : 0,
      variants: variantsByPlant.get(p.id) || [],
    };
  });

  return {
    categories: catRows,
    plants: catalog,
    wishlistPlantIds: wishRows.map((w) => w.plantId),
  };
}
