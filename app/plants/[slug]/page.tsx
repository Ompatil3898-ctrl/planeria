import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { reviews } from "@/lib/db/schema";
import { getFullCatalog } from "@/lib/store-queries";
import PlantDetailView from "@/components/PlantDetailView";

async function PlantDetailLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const catalog = await getFullCatalog();
  const plant = catalog.plants.find((p) => p.slug === slug);
  if (!plant) notFound();

  const plantReviews = await db
    .select()
    .from(reviews)
    .where(eq(reviews.plantId, plant.id))
    .orderBy(desc(reviews.createdAt));

  return <PlantDetailView plant={plant} initialReviews={plantReviews} />;
}

export default function PlantDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="min-h-screen bg-[#060907]">
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-6 py-32 text-center text-sm text-[#95d5b2]">
            Loading botanical specimen...
          </div>
        }
      >
        <PlantDetailLoader params={params} />
      </Suspense>
    </main>
  );
}
