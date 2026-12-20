"use client";
import ProductPhoto from "@/components/ProductPhoto";

import Link from "next/link";
import {RecordView} from "./Garden";
import { useRouter,useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Droplets,
  Heart,
  MapPin,
  PawPrint,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import type { PlantDTO } from "@/lib/store-queries";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import { usePlaneriaAuth } from "./PlaneriaProvider";

interface ReviewItem {
  id: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string | Date;
}

export default function PlantDetailView({
  plant,
  initialReviews,
}: {
  plant: PlantDTO;
  initialReviews: ReviewItem[];
}) {
  const router = useRouter();
  const requested = useSearchParams().get("variant");
  const requestedIndex = plant.variants.findIndex(v => v.id === requested);
  const defaultIdx = requestedIndex >= 0 ? requestedIndex : Math.max(
    0,
    plant.variants.findIndex((v) => v.isDefault)
  );
  const [selectedIdx, setSelectedIdx] = useState(defaultIdx);
  const [qty, setQty] = useState(1);
  const [reviewsList, setReviewsList] = useState<ReviewItem[]>(initialReviews);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const wishlistIds = usePlaneriaStore((s) => s.wishlistIds);
  const addToCart = usePlaneriaStore((s) => s.addToCart);
  const showToast = usePlaneriaStore((s) => s.showToast);
  const { user, syncCartItemToServer, toggleWishlist } = usePlaneriaAuth();

  const variant = plant.variants[selectedIdx] || plant.variants[0];
  const isLiked = wishlistIds.includes(plant.id);
  const outOfStock = !variant || variant.stock <= 0;

  const handleAdd = async (goCheckout = false) => {
    if (!variant || outOfStock) return;
    addToCart(
      {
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
      },
      qty
    );
    const nextQty =
      (usePlaneriaStore
        .getState()
        .cart.find((c) => c.variantId === variant.id)?.qty) || qty;
    await syncCartItemToServer(variant.id, nextQty);
    if (goCheckout) {
      usePlaneriaStore.getState().setCartOpen(false);
      router.push("/checkout");
    } else {
      showToast(`Added ${qty} × ${plant.name} (${variant.potSize}) to cart`);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/login");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/catalog/${plant.slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, title, comment }),
      });
      const data = (await res.json()) as {
        review?: ReviewItem;
        error?: string;
      };
      if (!res.ok || !data.review) {
        showToast(data.error || "Could not submit review");
        return;
      }
      setReviewsList((prev) => [data.review!, ...prev]);
      setTitle("");
      setComment("");
      showToast("Thank you for sharing your review!");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-24 sm:px-8">
      <RecordView plantId={plant.id}/>
      <Link
        href="/#catalog"
        className="inline-flex items-center gap-2 text-xs font-medium text-[#95d5b2] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Planeria Nursery
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        {/* Left Botanical Showcase */}
        <div className="lg:col-span-5">
          <div className="relative overflow-hidden rounded-3xl border border-[#f5efe2]/15 bg-[#0a110d]">
            <ProductPhoto
              src={plant.imageUrl}
              alt={`${plant.name} (${plant.scientificName})`}
              className="aspect-square w-full object-cover"
            />
            <button
              type="button"
              onClick={() => toggleWishlist(plant.id)}
              aria-label="Toggle wishlist"
              className={`absolute right-4 top-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition ${
                isLiked
                  ? "border-[#ff7fb0] bg-[#ff7fb0]/20 text-[#ff7fb0]"
                  : "border-[#f5efe2]/25 bg-[#080d0a]/75 text-[#f5efe2]"
              }`}
            >
              <Heart className={`h-5 w-5 ${isLiked ? "fill-current" : ""}`} />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {plant.benefits.map((b) => (
              <span
                key={b}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#95d5b2]/25 bg-[#101c15] px-3 py-1 text-xs text-[#d8f3dc]"
              >
                <Check className="h-3.5 w-3.5 text-[#52b788]" />
                {b}
              </span>
            ))}
          </div>
        </div>

        {/* Right Specs & Cart Actions */}
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-[#95d5b2]/35 bg-[#13221a] px-3 py-1 font-semibold text-[#95d5b2]">
              {plant.categoryName}
            </span>
            <span className="rounded-full border border-[#f5efe2]/15 bg-[#111914] px-3 py-1 text-[#f5efe2]/80">
              {plant.difficulty} Care
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-medium ${
                plant.petSafe
                  ? "border-[#95d5b2]/40 bg-[#52b788]/15 text-[#95d5b2]"
                  : "border-amber-400/30 bg-amber-500/10 text-amber-200"
              }`}
            >
              <PawPrint className="h-3.5 w-3.5" />
              {plant.petSafe ? "Pet-Safe Specimen" : "Keep Away from Pets"}
            </span>
          </div>

          <h1 className="font-display mt-4 text-4xl uppercase tracking-tight text-[#f5efe2] sm:text-6xl">
            {plant.name}
          </h1>
          <p className="mt-1 text-base italic text-[#95d5b2]">
            {plant.scientificName}
          </p>

          <div className="mt-3 flex items-center gap-3 text-xs text-[#f5efe2]/75">
            <span className="inline-flex items-center gap-1 text-[#ffc48c]">
              <Star className="h-4 w-4 fill-current" />
              {reviewsList.length ? (reviewsList.reduce((sum,r)=>sum+r.rating,0)/reviewsList.length).toFixed(1) : "New"} ({reviewsList.length} reviews)
            </span>
            <span>·</span>
            <span>{plant.likesCount} likes</span>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-[#f5efe2]/85">
            {plant.description}
          </p>

          {/* Variant Selector */}
          <div className="mt-7 rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-3xl font-bold text-[#f5efe2]">
                  ₹{variant?.priceInr}
                </span>
                {variant && variant.mrpInr > variant.priceInr && (
                  <span className="ml-2.5 text-sm text-[#f5efe2]/45 line-through">
                    ₹{variant.mrpInr}
                  </span>
                )}
              </div>
              <span className="text-xs font-medium text-[#95d5b2]">
                {outOfStock
                  ? "Currently sold out"
                  : `${variant.stock} ready in nursery · SKU ${variant.sku}`}
              </span>
            </div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#f5efe2]/65">
              Select Pot / Pack Size
            </p>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
              {plant.variants.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setSelectedIdx(idx);
                    setQty(1);
                  }}
                  className={`cursor-pointer rounded-2xl border p-3 text-left transition ${
                    idx === selectedIdx
                      ? "border-[#95d5b2] bg-[#14241a]"
                      : "border-[#f5efe2]/15 bg-[#070b08] hover:border-[#f5efe2]/35"
                  }`}
                >
                  <p className="text-xs font-bold text-[#f5efe2]">{v.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#f5efe2]/55">
                    {v.dimensions}
                  </p>
                  <p className="mt-1.5 text-sm font-bold text-[#95d5b2]">
                    ₹{v.priceInr}
                  </p>
                </button>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 rounded-full border border-[#f5efe2]/20 bg-[#060907] px-3.5 py-2 text-xs">
                <span>Qty</span>
                <select
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  className="bg-transparent font-bold text-[#f5efe2] focus:outline-none"
                >
                  {Array.from(
                    { length: Math.min(10, Math.max(1, variant?.stock || 1)) },
                    (_, i) => i + 1
                  ).map((n) => (
                    <option key={n} value={n} className="bg-[#0a100c]">
                      {n}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => handleAdd(false)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#f5efe2] px-6 py-3 text-xs font-bold text-[#151510] transition hover:bg-[#d8f3dc] disabled:opacity-40"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{outOfStock ? "Out of Stock" : "Add to Cart"}</span>
              </button>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => handleAdd(true)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#95d5b2] bg-[#14251b] px-6 py-3 text-xs font-bold text-[#95d5b2] transition hover:bg-[#1b3224] disabled:opacity-40"
              >
                <Sparkles className="h-4 w-4" />
                <span>Order Now</span>
              </button>
            </div>
          </div>

          {/* Botanical Care Specifications Grid */}
          <div className="mt-8">
            <h2 className="font-display text-2xl uppercase tracking-wide text-[#f5efe2]">
              Botanical Care &amp; Specifications
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-[#f5efe2]/10 bg-[#0b120e] p-4">
                <Sun className="mt-0.5 h-4 w-4 shrink-0 text-[#ffc48c]" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#f5efe2]/55">
                    Light Exposure
                  </p>
                  <p className="mt-0.5 text-sm font-medium">{plant.light}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-[#f5efe2]/10 bg-[#0b120e] p-4">
                <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[#95d5b2]" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#f5efe2]/55">
                    Watering Cadence
                  </p>
                  <p className="mt-0.5 text-sm font-medium">{plant.water}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-[#f5efe2]/10 bg-[#0b120e] p-4">
                <Wind className="mt-0.5 h-4 w-4 shrink-0 text-[#dcc8ff]" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#f5efe2]/55">
                    Humidity &amp; Soil
                  </p>
                  <p className="mt-0.5 text-xs font-medium">
                    {plant.humidity} · {plant.soil}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-[#f5efe2]/10 bg-[#0b120e] p-4">
                <Thermometer className="mt-0.5 h-4 w-4 shrink-0 text-[#ff7fb0]" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#f5efe2]/55">
                    Climate &amp; Origin
                  </p>
                  <p className="mt-0.5 text-xs font-medium flex items-center gap-1">
                    {plant.temperature} · <MapPin className="h-3 w-3 inline" />{" "}
                    {plant.origin}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-[#95d5b2]/20 bg-[#0f1812] p-4 text-xs leading-relaxed text-[#f5efe2]/85">
              <strong className="text-[#95d5b2]">Nursery Grower Note: </strong>
              {plant.careGuide}
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 border-t border-[#f5efe2]/10 pt-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl uppercase">
              Customer Reviews ({reviewsList.length})
            </h2>
            <p className="mt-1 text-xs text-[#f5efe2]/65">
              Share how this specimen is growing in your home or balcony.
            </p>
            <form
              onSubmit={handleReviewSubmit}
              className="mt-5 space-y-3 rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5"
            >
              <label className="block text-xs text-[#f5efe2]/80">
                Rating
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs text-[#f5efe2]"
                >
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>
                      {r} Stars
                    </option>
                  ))}
                </select>
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Headline (e.g., Lush foliage on arrival)"
                className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
              />
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write your growing experience..."
                className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full cursor-pointer rounded-full bg-[#f5efe2] py-2.5 text-xs font-bold text-[#151510] transition hover:bg-[#d8f3dc]"
              >
                {user ? "Post Review" : "Sign In to Post Review"}
              </button>
            </form>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {reviewsList.length === 0 ? (
              <div className="rounded-3xl border border-[#f5efe2]/10 bg-[#0b120e] p-8 text-center text-xs text-[#f5efe2]/60">
                No reviews yet for {plant.name}. Be the first to review!
              </div>
            ) : (
              reviewsList.map((r) => (
                <div
                  key={r.id}
                  className="rounded-3xl border border-[#f5efe2]/10 bg-[#0b120e] p-5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#f5efe2]">
                      {r.authorName}
                    </span>
                    <span className="text-[#ffc48c]">
                      {"★".repeat(r.rating)}
                      {"☆".repeat(Math.max(0, 5 - r.rating))}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#f5efe2]">
                    {r.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#f5efe2]/75">
                    {r.comment}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
