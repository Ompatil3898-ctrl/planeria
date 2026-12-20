"use client";
import ProductPhoto from "@/components/ProductPhoto";

import Link from "next/link";
import { useState } from "react";
import { Heart, PawPrint, ShoppingBag, Sparkles, Sun, Droplets } from "lucide-react";
import type { PlantDTO } from "@/lib/store-queries";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import { usePlaneriaAuth } from "./PlaneriaProvider";

export default function PlantCard({ plant }: { plant: PlantDTO }) {
  const defaultIdx = Math.max(
    0,
    plant.variants.findIndex((v) => v.isDefault)
  );
  const [selectedIdx, setSelectedIdx] = useState(defaultIdx);
  const variant = plant.variants[selectedIdx] || plant.variants[0];

  const wishlistIds = usePlaneriaStore((s) => s.wishlistIds);
  const addToCart = usePlaneriaStore((s) => s.addToCart);
  const showToast = usePlaneriaStore((s) => s.showToast);
  const { syncCartItemToServer, toggleWishlist } = usePlaneriaAuth();

  const isLiked = wishlistIds.includes(plant.id);
  const outOfStock = !variant || variant.stock <= 0;

  const handleAdd = async () => {
    if (!variant || outOfStock) return;
    addToCart({
      variantId: variant.id,
      plantId: plant.id,
      slug: plant.slug,
      name: plant.name,
      scientificName: plant.scientificName,
      imageUrl: plant.imageUrl,
      potSize: variant.potSize,
      label: variant.label,
      priceInr: variant.priceInr,
      mrpInr: variant.mrpInr,
      stock: variant.stock,
      sku: variant.sku,
    });
    const nextQty =
      (usePlaneriaStore
        .getState()
        .cart.find((c) => c.variantId === variant.id)?.qty) || 1;
    await syncCartItemToServer(variant.id, nextQty);
    showToast(`Added ${plant.name} (${variant.potSize}) to cart`);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-[#f5efe2]/12 bg-[#0c130f] transition duration-300 hover:-translate-y-1 hover:border-[#95d5b2]/35 hover:shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
      {/* Artwork Stage */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#070b09]">
        <Link href={`/plants/${plant.slug}`} className="block h-full w-full">
          <ProductPhoto
            src={plant.imageUrl}
            alt={`${plant.name} (${plant.scientificName})`}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Top Badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {plant.categoryKind==="plant" && plant.petSafe && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#95d5b2]/35 bg-[#08120c]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#95d5b2] backdrop-blur-md">
              <PawPrint className="h-2.5 w-2.5" />
              Pet-Safe
            </span>
          )}
          {plant.isFeatured && !plant.petSafe && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#ffc48c]/35 bg-[#1a130b]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#ffc48c] backdrop-blur-md">
              <Sparkles className="h-2.5 w-2.5" />
              Curated
            </span>
          )}
        </div>

        {/* Heart / Like Wishlist Button */}
        <button
          type="button"
          onClick={() => toggleWishlist(plant.id)}
          aria-label={isLiked ? `Remove ${plant.name} from wishlist` : `Like ${plant.name}`}
          className={`absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition ${
            isLiked
              ? "border-[#ff7fb0] bg-[#ff7fb0]/20 text-[#ff7fb0]"
              : "border-[#f5efe2]/20 bg-[#080d0a]/75 text-[#f5efe2]/80 hover:border-[#ff7fb0]/60 hover:text-[#ffc2de]"
          }`}
        >
          <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#95d5b2]/80">
              {plant.categoryName}
            </p>
            <Link
              href={`/plants/${plant.slug}`}
              className="mt-0.5 block text-lg font-semibold leading-snug text-[#f5efe2] transition hover:text-[#95d5b2]"
            >
              {plant.name}
            </Link>
            <p className="text-xs italic text-[#f5efe2]/60">
              {plant.scientificName}
            </p>
          </div>

          {variant && (
            <div className="text-right">
              <p className="text-lg font-bold text-[#f5efe2]">
                ₹{variant.priceInr}
              </p>
              {variant.mrpInr > variant.priceInr && (
                <p className="text-[11px] text-[#f5efe2]/40 line-through">
                  ₹{variant.mrpInr}
                </p>
              )}
            </div>
          )}
        </div>

        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#f5efe2]/70">
          {plant.shortTagline}
        </p>

        {/* Micro Specs */}
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#f5efe2]/75">
          {plant.light !== "Supply" && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#141f18] px-2 py-1">
              <Sun className="h-3 w-3 text-[#ffc48c]" />
              {plant.light}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#141f18] px-2 py-1">
            <Droplets className="h-3 w-3 text-[#95d5b2]" />
            {plant.water}
          </span>
        </div>

        {/* Variant Pot Size Selector */}
        {plant.variants.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {plant.variants.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  idx === selectedIdx
                    ? "border-[#95d5b2] bg-[#95d5b2]/15 text-[#95d5b2]"
                    : "border-[#f5efe2]/15 text-[#f5efe2]/65 hover:border-[#f5efe2]/35"
                }`}
              >
                {v.potSize} · ₹{v.priceInr}
              </button>
            ))}
          </div>
        )}

        {/* Action Row */}
        <div className="mt-5 flex items-center justify-between gap-2.5 pt-2">
          <span className="text-[11px] text-[#f5efe2]/55">
            {outOfStock
              ? "Out of stock"
              : variant.stock <= 8
              ? `Only ${variant.stock} left`
              : `${variant.stock} in nursery`}
          </span>

          <div className="flex items-center gap-2">
            <Link
              href={`/plants/${plant.slug}`}
              className="rounded-full border border-[#f5efe2]/20 px-3.5 py-2 text-xs font-medium text-[#f5efe2] transition hover:bg-[#f5efe2]/10"
            >
              Details
            </Link>
            <button
              type="button"
              onClick={handleAdd}
              disabled={outOfStock}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f5efe2] px-4 py-2 text-xs font-bold text-[#151510] transition hover:bg-[#d8f3dc] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{outOfStock ? "Sold Out" : "Add"}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
