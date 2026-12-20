import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { plants, plantVariants } from "@/lib/db/schema";
import { requireAdminOrStaff } from "@/lib/admin-guard";
import { recordAuditLog } from "@/lib/sentinel-ids";

const CreatePlantSchema = z.object({
  name: z.string().trim().min(2).max(100),
  scientificName: z.string().trim().min(2).max(120),
  categoryId: z.string().min(1),
  shortTagline: z.string().trim().min(4).max(180),
  description: z.string().trim().min(10).max(1500),
  careGuide: z.string().trim().min(10).max(1500),
  light: z.string().trim().min(2).max(40),
  water: z.string().trim().min(2).max(80),
  humidity: z.string().trim().min(2).max(80).default("45–65%"),
  soil: z.string().trim().min(2).max(120).default("Well-draining organic mix"),
  temperature: z.string().trim().min(2).max(60).default("18°C – 32°C"),
  petSafe: z.boolean().default(false),
  difficulty: z.string().trim().default("Easy"),
  origin: z.string().trim().default("India"),
  accentColor: z.string().trim().regex(/^#[0-9a-f]{6}$/i).default("#52B788"),
  imageUrl: z.string().trim().max(1500).regex(/^($|https:\/\/|\/catalog\/)/).optional(),
  priceInr: z.number().int().min(10).max(100000),
  stock: z.number().int().min(0).max(10000).default(25),
});

export async function POST(request: Request) {
  const rawBody = await request.text();
  const authCheck = await requireAdminOrStaff(request, rawBody);
  if (!authCheck.ok) return authCheck.response;

  let parsed: z.infer<typeof CreatePlantSchema>;
  try {
    parsed = CreatePlantSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid plant data provided." }, { status: 400 });
  }

  const baseSlug = parsed.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const slug = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;
  const plantId = `plt-${slug}`;
  const now = new Date();
  const skuRoot = `PLN-${baseSlug.slice(0, 4).toUpperCase()}-${Math.floor(
    100 + Math.random() * 899
  )}`;

  await db.transaction(async tx=>{
  await tx.insert(plants).values({
    id: plantId,
    slug,
    categoryId: parsed.categoryId,
    name: parsed.name,
    scientificName: parsed.scientificName,
    shortTagline: parsed.shortTagline,
    description: parsed.description,
    careGuide: parsed.careGuide,
    light: parsed.light,
    water: parsed.water,
    humidity: parsed.humidity,
    soil: parsed.soil,
    temperature: parsed.temperature,
    petSafe: parsed.petSafe,
    difficulty: parsed.difficulty,
    origin: parsed.origin,
    benefits: JSON.stringify([parsed.shortTagline]),
    accentColor: parsed.accentColor,
    imageUrl: parsed.imageUrl || `/api/art/${slug}`,
    isFeatured: false,
    isActive: true,
    likesCount: 0,
    createdAt: now,
    updatedAt: now,
  });

  await tx.insert(plantVariants).values([
    {
      id: `var-${skuRoot.toLowerCase()}-sm`,
      plantId,
      potSize: "Small",
      label: "Small Grow Pot (4 in)",
      priceInr: parsed.priceInr,
      mrpInr: Math.round(parsed.priceInr * 1.2),
      stock: parsed.stock,
      sku: `${skuRoot}-SM`,
      dimensions: '4" Nursery Pot',
      isDefault: true,
    },
    {
      id: `var-${skuRoot.toLowerCase()}-md`,
      plantId,
      potSize: "Medium",
      label: "Medium Planter (6 in)",
      priceInr: parsed.priceInr + 160,
      mrpInr: Math.round((parsed.priceInr + 160) * 1.2),
      stock: Math.floor(parsed.stock * 0.6),
      sku: `${skuRoot}-MD`,
      dimensions: '6" Breathable Pot',
      isDefault: false,
    },
  ]);
  });

  await recordAuditLog({
    actorId: authCheck.user.id,
    actorEmail: authCheck.user.email,
    actorRole: authCheck.user.role,
    action: "CREATE_PLANT",
    targetType: "plant",
    targetId: plantId,
    summary: `Created catalog item "${parsed.name}" (${parsed.scientificName}) starting at ₹${parsed.priceInr}`,
    ip: authCheck.ip,
  });

  return NextResponse.json({ id: plantId, slug }, { status: 201 });
}

const UpdatePlantSchema = z.object({
  plantId: z.string().min(1),
  name: z.string().trim().min(2).max(100).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  variantUpdates: z
    .array(
      z.object({
        variantId: z.string().min(1),
        priceInr: z.number().int().min(1),
        stock: z.number().int().min(0),
      })
    )
    .optional(),
});

export async function PATCH(request: Request) {
  const rawBody = await request.text();
  const authCheck = await requireAdminOrStaff(request, rawBody);
  if (!authCheck.ok) return authCheck.response;

  let parsed: z.infer<typeof UpdatePlantSchema>;
  try {
    parsed = UpdatePlantSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const updateFields: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof parsed.name === "string") updateFields.name = parsed.name;
  if (typeof parsed.isActive === "boolean") updateFields.isActive = parsed.isActive;
  if (typeof parsed.isFeatured === "boolean")
    updateFields.isFeatured = parsed.isFeatured;

  await db
    .update(plants)
    .set(updateFields)
    .where(eq(plants.id, parsed.plantId));

  if (parsed.variantUpdates) {
    for (const v of parsed.variantUpdates) {
      await db
        .update(plantVariants)
        .set({ priceInr: v.priceInr, stock: v.stock })
        .where(and(eq(plantVariants.id, v.variantId),eq(plantVariants.plantId,parsed.plantId)));
    }
  }

  await recordAuditLog({
    actorId: authCheck.user.id,
    actorEmail: authCheck.user.email,
    actorRole: authCheck.user.role,
    action: "UPDATE_PLANT",
    targetType: "plant",
    targetId: parsed.plantId,
    summary: `Updated inventory/pricing for ${parsed.plantId}`,
    ip: authCheck.ip,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const authCheck = await requireAdminOrStaff(request);
  if (!authCheck.ok) return authCheck.response;

  const url = new URL(request.url);
  const plantId = url.searchParams.get("id");
  if (!plantId) {
    return NextResponse.json({ error: "Missing plant id" }, { status: 400 });
  }

  await db.delete(plants).where(eq(plants.id, plantId));

  await recordAuditLog({
    actorId: authCheck.user.id,
    actorEmail: authCheck.user.email,
    actorRole: authCheck.user.role,
    action: "DELETE_PLANT",
    targetType: "plant",
    targetId: plantId,
    summary: `Deleted catalog product ${plantId}`,
    ip: authCheck.ip,
  });

  return NextResponse.json({ ok: true });
}
