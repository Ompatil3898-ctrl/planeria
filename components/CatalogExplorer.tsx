"use client";

import { useMemo, useState } from "react";
import {
  Leaf,

  PawPrint,
  Search,

  Sparkles,

} from "lucide-react";
import type { PlantDTO } from "@/lib/store-queries";
import {GardenFinder} from "./Garden";
import PlantCard from "./PlantCard";

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: string;
}

export default function CatalogExplorer({
  categories,
  plants,
}: {
  categories: CategoryRow[];
  plants: PlantDTO[];
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [lightFilter, setLightFilter] = useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [petSafeOnly, setPetSafeOnly] = useState(false);
  const ceiling=Math.max(2000,...plants.map(p=>p.variants[0]?.priceInr || 0));
  const [maxPrice, setMaxPrice] = useState<number>(ceiling);
  const [sortBy, setSortBy] = useState<
    "featured" | "price-asc" | "price-desc" | "likes"
  >("featured");

  const plantCategories = categories.filter((c) => c.kind === "plant");
  const supplyCategories = categories.filter((c) => c.kind === "supply");

  const filteredPlants = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = plants.filter((p) => {
      const basePrice = p.variants[0]?.priceInr ?? 0;
      if (selectedCategory !== "all" && p.categorySlug !== selectedCategory) {
        return false;
      }
      if (lightFilter !== "all" && p.light !== lightFilter) {
        return false;
      }
      if (difficultyFilter !== "all" && p.difficulty !== difficultyFilter) {
        return false;
      }
      if (petSafeOnly && (!p.petSafe || p.categoryKind!=="plant")) return false;
      if (basePrice > maxPrice) return false;
      if (q) {
        const hay = `${p.name} ${p.scientificName} ${p.shortTagline} ${p.categoryName} ${p.careGuide}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const pa = a.variants[0]?.priceInr ?? 0;
      const pb = b.variants[0]?.priceInr ?? 0;
      if (sortBy === "price-asc") return pa - pb;
      if (sortBy === "price-desc") return pb - pa;
      if (sortBy === "likes") return b.likesCount - a.likesCount;
      return Number(b.isFeatured) - Number(a.isFeatured);
    });
  }, [
    plants,
    search,
    selectedCategory,
    lightFilter,
    difficultyFilter,
    petSafeOnly,
    maxPrice,
    sortBy,
  ]);

  const livePlantsOnly = plants.filter((p) => p.categoryKind === "plant");
  const supplyItemsOnly = plants.filter((p) => p.categoryKind === "supply");

  return (
    <div className="bg-[#060907] text-[#f5efe2]">
      <section className="collection-links" aria-label="Browse collections">
        {[
          ["group","Indoor foliage","indoor-foliage"],
          ["greenhouse","Garden blooms","flowering-climbers"],
          ["bench","Pots & planters","pots"]
        ].map(([key,title,category])=><a href="#catalog" key={key} onClick={()=>{
          setSearch(""); setSelectedCategory(category); setLightFilter("all");setDifficultyFilter("all");setMaxPrice(ceiling);setPetSafeOnly(false);
        }}>
          <div style={{backgroundImage:"url(/catalog/"+key+".webp)"}}/>
          <span>{title} ↗︎</span>
        </a>)}
      </section>
      <GardenFinder plants={plants}/>
      {/* Main Filterable Catalog Section */}
      <section id="catalog" className="mx-auto max-w-7xl px-4 py-16 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#95d5b2]">
              Living Collection &amp; Supplies
            </p>
            <h2 className="font-display mt-2 text-4xl uppercase tracking-tight sm:text-6xl">
              Explore the Nursery
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[#f5efe2]/70 sm:text-sm">
            Filter across {livePlantsOnly.length} live botanical species and{" "}
            {supplyItemsOnly.length} nursery essentials. Save favourites with the heart. Product images are AI illustrations. Actual plants and finishes may vary.
          </p>
        </div>

        {/* Search & Faceted Filters */}
        <div className="mt-8 rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="relative lg:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#95d5b2]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search plant, species (e.g. Monstera deliciosa, Tulsi)..."
                className="w-full rounded-2xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-4 text-sm text-[#f5efe2] placeholder:text-[#f5efe2]/40 focus:border-[#95d5b2] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter by light requirement"
                value={lightFilter}
                onChange={(e) => setLightFilter(e.target.value)}
                className="w-full rounded-2xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2] focus:border-[#95d5b2] focus:outline-none"
              >
                <option value="all">All Light Levels</option>
                <option value="Low Light">Low Light</option>
                <option value="Bright Indirect">Bright Indirect</option>
                <option value="Full Sun">Full Sun</option>
                <option value="Partial Sun">Partial Sun</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter by difficulty"
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="w-full rounded-2xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2] focus:border-[#95d5b2] focus:outline-none"
              >
                <option value="all">Any Care Level</option>
                <option value="Very Easy">Very Easy</option>
                <option value="Easy">Easy</option>
                <option value="Moderate">Moderate</option>
              </select>
            </div>

            <div className="lg:col-span-3 flex items-center gap-2">
              <select
                aria-label="Sort catalog"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as
                      | "featured"
                      | "price-asc"
                      | "price-desc"
                      | "likes"
                  )
                }
                className="flex-1 rounded-2xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2] focus:border-[#95d5b2] focus:outline-none"
              >
                <option value="featured">Sort: Curated First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="likes">Most Liked</option>
              </select>
            </div>
          </div>

          {/* Category Pills & Pet Safe / Max Price */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#f5efe2]/10 pt-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  selectedCategory === "all"
                    ? "border-[#f5efe2] bg-[#f5efe2] text-[#151510]"
                    : "border-[#f5efe2]/15 text-[#f5efe2]/75 hover:border-[#f5efe2]/35"
                }`}
              >
                All ({plants.length})
              </button>
              {plantCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCategory(c.slug)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    selectedCategory === c.slug
                      ? "border-[#95d5b2] bg-[#95d5b2]/20 text-[#95d5b2]"
                      : "border-[#f5efe2]/15 text-[#f5efe2]/75 hover:border-[#f5efe2]/35"
                  }`}
                >
                  {c.name}
                </button>
              ))}
              {supplyCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCategory(c.slug)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    selectedCategory === c.slug
                      ? "border-[#dcc8ff] bg-[#9c7be0]/20 text-[#dcc8ff]"
                      : "border-[#f5efe2]/15 text-[#f5efe2]/75 hover:border-[#f5efe2]/35"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setPetSafeOnly(!petSafeOnly)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  petSafeOnly
                    ? "border-[#95d5b2] bg-[#52b788]/25 text-[#95d5b2]"
                    : "border-[#f5efe2]/15 text-[#f5efe2]/70 hover:border-[#f5efe2]/35"
                }`}
              >
                <PawPrint className="h-3.5 w-3.5" />
                <span>Pet-Safe Only</span>
              </button>

              <label className="flex items-center gap-2 text-xs text-[#f5efe2]/75">
                <span>Max ₹{maxPrice}</span>
                <input
                  type="range"
                  min={100}
                  max={ceiling}
                  step={50}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="accent-[#95d5b2]"
                />
              </label>
            </div>
          </div>
        </div>

        <p aria-live="polite" className="mt-6 text-xs text-[#cadbb4]">{filteredPlants.length} results</p>
        {filteredPlants.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-[#f5efe2]/10 bg-[#0b120e] p-12 text-center">
            <Leaf className="mx-auto h-10 w-10 text-[#95d5b2]/45" />
            <p className="mt-3 font-display text-2xl uppercase">
              No plants match your current filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedCategory("all");
                setLightFilter("all");
                setDifficultyFilter("all");
                setPetSafeOnly(false);
                setMaxPrice(ceiling);
              }}
              className="mt-4 rounded-full bg-[#f5efe2] px-5 py-2 text-xs font-semibold text-[#151510]"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPlants.map((plant) => (
              <PlantCard key={plant.id} plant={plant} />
            ))}
          </div>
        )}
      </section>

      {/* Dedicated Nursery Supplies Showcase */}
      <section
        id="supplies"
        className="border-t border-[#f5efe2]/10 bg-[#080d0a] py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#dcc8ff]">
                Planters, Substrate &amp; Tools
              </p>
              <h2 className="font-display mt-2 text-4xl uppercase tracking-tight">
                Nursery Care Station
              </h2>
            </div>
            <p className="max-w-md text-xs text-[#f5efe2]/70">
              Pots (plastic, ceramic, terracotta), washed cocopeat &amp; potting soil mixes, vermicompost &amp; NPK fertilizers, heirloom seeds, and precision sprayers &amp; pruners.
            </p>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {supplyItemsOnly.map((item) => (
              <PlantCard key={`supply-${item.id}`} plant={item} />
            ))}
          </div>
        </div>
      </section>

      {/* Complete 26-Plant Botanical Directory Table */}
      <section className="border-t border-[#f5efe2]/10 bg-[#060907] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#95d5b2]">
            <Sparkles className="h-4 w-4" />
            <span>Complete Reference Index</span>
          </div>
          <h2 className="font-display mt-2 text-3xl uppercase sm:text-4xl">
            All {livePlantsOnly.length} Planeria Botanicals at a Glance
          </h2>
          <div className="mt-6 overflow-x-auto rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#f5efe2]/10 bg-[#101914] text-[11px] uppercase tracking-wider text-[#95d5b2]">
                <tr>
                  <th className="px-4 py-3.5">#</th>
                  <th className="px-4 py-3.5">Plant</th>
                  <th className="px-4 py-3.5">Species</th>
                  <th className="px-4 py-3.5">Starting Price</th>
                  <th className="px-4 py-3.5">Light &amp; Water</th>
                  <th className="px-4 py-3.5">Pet-Safe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f5efe2]/8">
                {livePlantsOnly.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-[#121d17]/60">
                    <td className="px-4 py-3 text-[#f5efe2]/50">{idx + 1}</td>
                    <td className="px-4 py-3 font-semibold text-[#f5efe2]">
                      <a
                        href={`/plants/${p.slug}`}
                        className="hover:text-[#95d5b2] hover:underline"
                      >
                        {p.name}
                      </a>
                    </td>
                    <td className="px-4 py-3 italic text-[#f5efe2]/75">
                      {p.scientificName}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#95d5b2]">
                      ₹{p.variants[0]?.priceInr}
                    </td>
                    <td className="px-4 py-3 text-[#f5efe2]/70">
                      {p.light} · {p.water}
                    </td>
                    <td className="px-4 py-3">
                      {p.petSafe ? (
                        <span className="rounded-full bg-[#52b788]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#95d5b2]">
                          Pet-Safe
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#f5efe2]/10 px-2.5 py-0.5 text-[10px] text-[#f5efe2]/55">
                          Keep out of reach
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#f5efe2]/10 bg-[#050806] py-10 text-xs text-[#f5efe2]/55">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-8">
          <p>
            © {new Date().getFullYear()} Planeria Botanical Nursery &amp; Plants Station
          </p>
          <div className="flex gap-5">
            <a href="/wishlist" className="hover:text-[#f5efe2]">
              Wishlist
            </a>
            <a href="/cart" className="hover:text-[#f5efe2]">
              Cart
            </a>
            <a href="/account" className="hover:text-[#f5efe2]">
              Customer Portal
            </a>
            <a href="/admin" className="hover:text-[#dcc8ff]">
              Admin Portal
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
