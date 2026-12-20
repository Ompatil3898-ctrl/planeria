import { Suspense } from "react";
import { connection } from "next/server";
import CanopyHero from "@/components/CanopyHero";
import CatalogExplorer from "@/components/CatalogExplorer";
import { getFullCatalog } from "@/lib/store-queries";

async function LiveCatalogSection() {
  await connection();
  const data = await getFullCatalog();
  return <CatalogExplorer categories={data.categories} plants={data.plants} />;
}

export default function HomePage() {
  return (
    <main className="min-h-screen w-full bg-[#060907]">
      <CanopyHero />
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-6 py-24 text-center text-sm text-[#95d5b2]">
            Awakening Planeria nursery inventory...
          </div>
        }
      >
        <LiveCatalogSection />
      </Suspense>
    </main>
  );
}
