import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { plants } from "@/lib/db/schema";
import { CATALOG_SEED } from "@/lib/catalog-data";
import { getPlantSvg } from "@/lib/plant-art";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const seedMatch = CATALOG_SEED.find((p) => p.slug === slug);

  if (seedMatch) {
    const svg = getPlantSvg(
      seedMatch.motif,
      seedMatch.accentColor,
      seedMatch.name,
      seedMatch.scientificName
    );
    return new NextResponse(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  const dbRows = await db
    .select()
    .from(plants)
    .where(eq(plants.slug, slug))
    .limit(1);

  const p = dbRows[0];
  const svg = getPlantSvg(
    "vine",
    p?.accentColor || "#52B788",
    p?.name || "Planeria Botanical",
    p?.scientificName || "Botanical specimen"
  );
  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
