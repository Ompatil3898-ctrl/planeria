"use client";
import ProductPhoto from "@/components/ProductPhoto";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import type { PlantDTO } from "@/lib/store-queries";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import { usePlaneriaAuth } from "@/components/PlaneriaProvider";

export default function WishlistPage() {
  const wishlistIds = usePlaneriaStore((s) => s.wishlistIds);
  const addToCart = usePlaneriaStore((s) => s.addToCart);
  const showToast = usePlaneriaStore((s) => s.showToast);
  const { toggleWishlist, syncCartItemToServer } = usePlaneriaAuth();
  const [plants, setPlants] = useState<PlantDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((d: { plants: PlantDTO[] }) => setPlants(d.plants || []))
      .finally(() => setLoading(false));
  }, []);

  const likedPlants = plants.filter((p) => wishlistIds.includes(p.id));

  const moveToCart = async (p: PlantDTO) => {
    const v = p.variants.find((x) => x.isDefault) || p.variants[0];
    if (!v || v.stock <= 0) return;
    addToCart({
      variantId: v.id,
      plantId: p.id,
      slug: p.slug,
      name: p.name,
      scientificName: p.scientificName,
      imageUrl: p.imageUrl,
      potSize: v.potSize,
      label: v.label,
      priceInr: v.priceInr,
      mrpInr: v.mrpInr,
      stock: v.stock,
      sku: v.sku,
    });
    const nextQty =
      usePlaneriaStore.getState().cart.find((c) => c.variantId === v.id)?.qty ||
      1;
    await syncCartItemToServer(v.id, nextQty);
    showToast(`Added ${p.name} to your cart`);
  };

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 pb-24 pt-24 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#f5efe2]/10 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#ff7fb0]">
            Liked Specimens
          </p>
          <h1 className="font-display mt-2 text-4xl uppercase sm:text-5xl">
            Your Planeria Wishlist ({likedPlants.length})
          </h1>
        </div>
        <Link
          href="/#catalog"
          className="rounded-full border border-[#f5efe2]/20 px-5 py-2 text-xs font-semibold text-[#f5efe2] hover:bg-[#f5efe2]/10"
        >
          Browse All Plants
        </Link>
      </div>

      {loading ? (
        <p className="py-20 text-center text-sm text-[#95d5b2]">
          Loading your liked plants...
        </p>
      ) : likedPlants.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-14 text-center">
          <Heart className="mx-auto h-12 w-12 text-[#ff7fb0]/45" />
          <h2 className="font-display mt-4 text-3xl uppercase">
            No liked plants yet
          </h2>
          <p className="mt-2 text-xs text-[#f5efe2]/65">
            Tap the heart icon on any plant or pot to curate your wishlist here.
          </p>
          <Link
            href="/#catalog"
            className="mt-6 inline-block rounded-full bg-[#f5efe2] px-6 py-2.5 text-xs font-bold text-[#151510]"
          >
            Discover Plants
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {likedPlants.map((p) => {
            const v = p.variants[0];
            return (
              <div
                key={p.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e]"
              >
                <Link href={`/plants/${p.slug}`}>
                  <ProductPhoto
                    src={p.imageUrl}
                    alt={p.name}
                    className="aspect-square w-full object-cover"
                  />
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <Link
                    href={`/plants/${p.slug}`}
                    className="text-lg font-semibold text-[#f5efe2] hover:text-[#95d5b2]"
                  >
                    {p.name}
                  </Link>
                  <p className="text-xs italic text-[#95d5b2]/80">
                    {p.scientificName}
                  </p>
                  <p className="mt-2 text-xs text-[#f5efe2]/70">
                    {p.shortTagline}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-5">
                    <span className="text-base font-bold text-[#f5efe2]">
                      From ₹{v?.priceInr}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleWishlist(p.id)}
                        aria-label="Remove from wishlist"
                        className="rounded-full border border-[#f5efe2]/20 p-2 text-[#ff7fb0] hover:bg-[#ff7fb0]/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveToCart(p)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f5efe2] px-4 py-2 text-xs font-bold text-[#151510] hover:bg-[#d8f3dc]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Add to Cart
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
