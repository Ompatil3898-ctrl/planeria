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
  X,
} from "lucide-react";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import { usePlaneriaAuth } from "./PlaneriaProvider";

export default function CartDrawer() {
  const isCartOpen = usePlaneriaStore((s) => s.isCartOpen);
  const setCartOpen = usePlaneriaStore((s) => s.setCartOpen);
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



  const subtotal = cart.reduce((acc, item) => acc + item.priceInr * item.qty, 0);
  const mrpTotal = cart.reduce((acc, item) => acc + item.mrpInr * item.qty, 0);
  const mrpSavings = Math.max(0, mrpTotal - subtotal);
  const freeDeliveryTarget = 499;
  const remainingForFree = Math.max(0, freeDeliveryTarget - subtotal + discountInr);
  const deliveryFee = subtotal === 0 || remainingForFree === 0 ? 0 : 49;
  const netTotal = Math.max(0, subtotal - discountInr + deliveryFee);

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
  if (!isCartOpen) return null;
  const handleQtyChange = async (variantId: string, nextQty: number) => {
    updateQty(variantId, nextQty);
    await syncCartItemToServer(variantId, Math.max(0, nextQty));
  };

  const handleMoveToWishlist = async (plantId: string, variantId: string) => {
    if(!usePlaneriaStore.getState().wishlistIds.includes(plantId)) await toggleWishlist(plantId);
    removeFromCart(variantId);
    await syncCartItemToServer(variantId, 0);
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
    showToast(`Applied ${data.code} — saved ₹${data.discountInr}!`);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#f5efe2]/15 bg-[#0a100c] text-[#f5efe2] shadow-2xl"
        role="dialog"
        aria-label="Shopping cart"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#f5efe2]/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#95d5b2]" />
            <h2 className="font-display text-2xl uppercase tracking-wide">
              Your Nursery Cart
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
            className="rounded-full border border-[#f5efe2]/15 p-2 text-[#f5efe2]/80 transition hover:bg-[#f5efe2]/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free Delivery Progress */}
        {cart.length > 0 && (
          <div className="border-b border-[#f5efe2]/10 bg-[#101a14] px-6 py-3 text-xs">
            <div className="flex items-center gap-2 text-[#d8f3dc]">
              <Truck className="h-4 w-4 shrink-0 text-[#52b788]" />
              {remainingForFree === 0 ? (
                <span>
                  Unlocked <strong>FREE Eco-Safe Plant Delivery</strong>!
                </span>
              ) : (
                <span>
                  Add <strong>₹{remainingForFree}</strong> more for{" "}
                  <strong>FREE Delivery</strong>
                </span>
              )}
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#f5efe2]/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#52b788] to-[#95d5b2] transition-all duration-300"
                style={{
                  width: `${Math.min(100, (subtotal / freeDeliveryTarget) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="mb-4 h-12 w-12 text-[#95d5b2]/35" />
              <p className="font-display text-2xl uppercase text-[#f5efe2]">
                Your cart is empty
              </p>
              <p className="mt-2 max-w-xs text-sm text-[#f5efe2]/60">
                Browse our 26 living plant species, ceramic planters, and organic mixes to start growing.
              </p>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="mt-6 rounded-full bg-[#f5efe2] px-6 py-2.5 text-xs font-semibold text-[#151510] transition hover:bg-[#d8f3dc]"
              >
                Explore Nursery
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-3.5 rounded-2xl border border-[#f5efe2]/10 bg-[#101813] p-3.5"
                >
                  <ProductPhoto
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-20 w-20 shrink-0 rounded-xl border border-[#f5efe2]/10 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/plants/${item.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="text-sm font-semibold text-[#f5efe2] hover:text-[#95d5b2]"
                        >
                          {item.name}
                        </Link>
                        <p className="text-[11px] italic text-[#95d5b2]/80">
                          {item.scientificName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#f5efe2]/60">
                          {item.label} · SKU: {item.sku}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-[#f5efe2]">
                        ₹{item.priceInr * item.qty}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center rounded-full border border-[#f5efe2]/15 bg-[#080d0a]">
                        <button
                          type="button"
                          onClick={() =>
                            handleQtyChange(item.variantId, item.qty - 1)
                          }
                          aria-label="Decrease quantity"
                          className="p-1.5 text-[#f5efe2]/75 hover:text-[#f5efe2]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-7 text-center text-xs font-semibold">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleQtyChange(item.variantId, item.qty + 1)
                          }
                          disabled={item.qty >= Math.min(25,item.stock)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-[#f5efe2]/75 hover:text-[#f5efe2] disabled:opacity-30"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            handleMoveToWishlist(item.plantId, item.variantId)
                          }
                          className="flex items-center gap-1 text-[#ffc2de]/80 hover:text-[#ff7fb0]"
                        >
                          <Heart className="h-3 w-3" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQtyChange(item.variantId, 0)}
                          className="flex items-center gap-1 text-[#f5efe2]/55 hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer & Checkout */}
        {cart.length > 0 && (
          <div className="border-t border-[#f5efe2]/10 bg-[#0e1511] p-6">
            <div className="mb-4 flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#95d5b2]" />
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (PLANERIA10)"
                  className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2 pl-9 pr-3 text-xs text-[#f5efe2] placeholder:text-[#f5efe2]/35 focus:border-[#95d5b2] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={applyCoupon}
                className="rounded-xl border border-[#95d5b2]/40 bg-[#14231a] px-3.5 text-xs font-semibold text-[#95d5b2] hover:bg-[#1b2f23]"
              >
                Apply
              </button>
            </div>
            {couponError && (
              <p className="mb-2 text-xs text-rose-400">{couponError}</p>
            )}

            <div className="space-y-1.5 text-xs text-[#f5efe2]/75">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{subtotal}</span>
              </div>
              {mrpSavings > 0 && (
                <div className="flex justify-between text-[#95d5b2]">
                  <span>Nursery MRP Savings</span>
                  <span>−₹{mrpSavings}</span>
                </div>
              )}
              {discountInr > 0 && (
                <div className="flex justify-between text-[#dcc8ff]">
                  <span>Coupon ({couponCode})</span>
                  <span>−₹{discountInr}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Eco-Safe Packaging &amp; Delivery</span>
                <span>{deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}</span>
              </div>
              <div className="flex justify-between border-t border-[#f5efe2]/10 pt-2 text-base font-bold text-[#f5efe2]">
                <span>Total</span>
                <span>₹{netTotal}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={() => setCartOpen(false)}
                className="flex items-center justify-center rounded-full border border-[#f5efe2]/20 py-2.5 text-xs font-semibold text-[#f5efe2] transition hover:bg-[#f5efe2]/10"
              >
                Full Cart
              </Link>
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[#f5efe2] py-2.5 text-xs font-bold text-[#151510] transition hover:bg-[#d8f3dc]"
              >
                <span>Checkout</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
