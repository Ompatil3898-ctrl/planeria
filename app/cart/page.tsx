"use client";
import ProductPhoto from "@/components/ProductPhoto";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import { usePlaneriaAuth } from "@/components/PlaneriaProvider";

export default function CartPage() {
  const cart = usePlaneriaStore((s) => s.cart);
  const updateQty = usePlaneriaStore((s) => s.updateQty);
  const removeFromCart = usePlaneriaStore((s) => s.removeFromCart);
  const couponCode = usePlaneriaStore((s) => s.couponCode);
  const setCouponCode = usePlaneriaStore((s) => s.setCouponCode);
  const showToast = usePlaneriaStore((s) => s.showToast);

  const { syncCartItemToServer, toggleWishlist } = usePlaneriaAuth();
  const [couponInput, setCouponInput] = useState(couponCode || "");
  const [discountInr, setDiscountInr] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);

  const subtotal = cart.reduce((s, i) => s + i.priceInr * i.qty, 0);
  const mrpTotal = cart.reduce((s, i) => s + i.mrpInr * i.qty, 0);
  const savings = Math.max(0, mrpTotal - subtotal);
  const deliveryFee = subtotal === 0 || subtotal - discountInr >= 499 ? 0 : 49;
  const total = Math.max(0, subtotal - discountInr + deliveryFee);

  useEffect(()=>{
    let active=true;
    async function refresh(){
      if(!couponCode || !subtotal) {setDiscountInr(0);return;}
      const res=await fetch("/api/coupons/validate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:couponCode,subtotalInr:subtotal})});
      const data=await res.json();
      if(active) {
        setDiscountInr(data.discountInr||0);
        if(!data.valid){setCouponCode("");setCouponError(data.error);}
      }
    }
    void refresh().catch(()=>{if(active)setCouponError("Could not update offer");});
    return ()=>{active=false};
  },[couponCode,subtotal,setCouponCode]);
  const handleQty = async (variantId: string, qty: number) => {
    updateQty(variantId, qty);
    await syncCartItemToServer(variantId, Math.max(0, qty));
  };

  const applyCoupon = async () => {
    setCouponError(null);
    if (!couponInput.trim()) return;
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponInput.trim(), subtotalInr: subtotal }),
    });
    const data = (await res.json()) as {
      valid?: boolean;
      code?: string;
      discountInr?: number;
      error?: string;
    };
    if (!res.ok || !data.valid) {
      setCouponCode(""); setDiscountInr(0);
      setCouponError(data.error || "Invalid coupon code");
      return;
    }
    setCouponCode(data.code || couponInput.trim().toUpperCase());
    setDiscountInr(data.discountInr || 0);
    showToast(`Applied ${data.code}!`);
  };

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 pb-24 pt-24 sm:px-8">
      <h1 className="font-display text-4xl uppercase sm:text-5xl">
        Shopping Cart ({cart.reduce((s, i) => s + i.qty, 0)} items)
      </h1>

      {cart.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-14 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-[#95d5b2]/45" />
          <p className="mt-4 font-display text-2xl uppercase">
            Your Planeria Cart is Empty
          </p>
          <p className="mt-2 text-xs text-[#f5efe2]/65">
            Explore our living plants, ceramic pots, cocopeat mixes, and tools.
          </p>
          <Link
            href="/#catalog"
            className="mt-6 inline-block rounded-full bg-[#f5efe2] px-6 py-3 text-xs font-bold text-[#151510]"
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left Cart Items */}
          <div className="space-y-4 lg:col-span-8">
            <div className="flex items-center gap-2 rounded-2xl border border-[#95d5b2]/25 bg-[#0e1912] px-4 py-3 text-xs text-[#d8f3dc]">
              <Truck className="h-4 w-4 text-[#52b788]" />
              {subtotal - discountInr >= 499 ? (
                <span>
                  Your order qualifies for <strong>FREE Nursery Delivery</strong>.
                </span>
              ) : (
                <span>
                  Add <strong>₹{499 - subtotal}</strong> more to unlock{" "}
                  <strong>FREE Delivery</strong> (try code <strong>WELCOME50</strong>).
                </span>
              )}
            </div>

            {cart.map((item) => (
              <div
                key={item.variantId}
                className="flex flex-col gap-4 rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5 sm:flex-row"
              >
                <ProductPhoto
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-28 w-28 shrink-0 rounded-2xl border border-[#f5efe2]/10 object-cover"
                />
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link
                        href={`/plants/${item.slug}`}
                        className="text-lg font-semibold text-[#f5efe2] hover:text-[#95d5b2]"
                      >
                        {item.name}
                      </Link>
                      <p className="text-xs italic text-[#95d5b2]">
                        {item.scientificName}
                      </p>
                      <p className="mt-1 text-xs text-[#f5efe2]/65">
                        Variant: {item.label} · SKU: {item.sku} · In stock:{" "}
                        {item.stock}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-[#f5efe2]">
                        ₹{item.priceInr * item.qty}
                      </p>
                      <p className="text-xs text-[#f5efe2]/45 line-through">
                        ₹{item.mrpInr * item.qty}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center rounded-full border border-[#f5efe2]/20 bg-[#060907]">
                      <button
                        type="button"
                        onClick={() => handleQty(item.variantId, item.qty - 1)}
                        className="px-3 py-2 text-[#f5efe2]/80 hover:text-[#f5efe2]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-8 text-center text-xs font-bold">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQty(item.variantId, item.qty + 1)}
                        disabled={item.qty >= Math.min(25,item.stock)}
                        className="px-3 py-2 text-[#f5efe2]/80 hover:text-[#f5efe2] disabled:opacity-30"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={async () => {
                          if(!usePlaneriaStore.getState().wishlistIds.includes(item.plantId)) await toggleWishlist(item.plantId);
                          removeFromCart(item.variantId);
                          await syncCartItemToServer(item.variantId, 0);
                        }}
                        className="inline-flex items-center gap-1.5 text-[#ffc2de] hover:underline"
                      >
                        <Heart className="h-3.5 w-3.5" />
                        Save to Wishlist
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQty(item.variantId, 0)}
                        className="inline-flex items-center gap-1 text-[#f5efe2]/60 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Right Order Summary */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-3xl border border-[#f5efe2]/15 bg-[#0b120e] p-6">
              <h2 className="font-display text-2xl uppercase">Order Summary</h2>

              <div className="mt-4 flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-[#95d5b2]" />
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="PLANERIA10 / WELCOME50"
                    className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-9 pr-3 text-xs text-[#f5efe2]"
                  />
                </div>
                <button
                  type="button"
                  onClick={applyCoupon}
                  className="rounded-xl border border-[#95d5b2]/45 bg-[#122018] px-4 text-xs font-semibold text-[#95d5b2]"
                >
                  Apply
                </button>
              </div>
              {couponError && (
                <p className="mt-2 text-xs text-rose-400">{couponError}</p>
              )}

              <div className="mt-5 space-y-2.5 text-xs text-[#f5efe2]/80">
                <div className="flex justify-between">
                  <span>MRP Total</span>
                  <span>₹{mrpTotal}</span>
                </div>
                <div className="flex justify-between text-[#95d5b2]">
                  <span>Nursery Discount</span>
                  <span>−₹{savings}</span>
                </div>
                {discountInr > 0 && (
                  <div className="flex justify-between text-[#dcc8ff]">
                    <span>Promo ({couponCode})</span>
                    <span>−₹{discountInr}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span>{deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}</span>
                </div>
                <div className="flex justify-between border-t border-[#f5efe2]/12 pt-3 text-lg font-bold text-[#f5efe2]">
                  <span>Payable Total</span>
                  <span>₹{total}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#f5efe2] py-3.5 text-xs font-bold text-[#151510] transition hover:bg-[#d8f3dc]"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
