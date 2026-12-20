"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import { usePlaneriaAuth } from "@/components/PlaneriaProvider";

interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const cart = usePlaneriaStore((s) => s.cart);
  const couponCode = usePlaneriaStore((s) => s.couponCode);
  const clearCart = usePlaneriaStore((s) => s.clearCart);
  const showToast = usePlaneriaStore((s) => s.showToast);
  const { user, loading: authLoading } = usePlaneriaAuth();

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [saveAddress, setSaveAddress] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<
    "PAY_ON_DELIVERY" | "NURSERY_PICKUP"
  >("PAY_ON_DELIVERY");
  const [notes, setNotes] = useState("");
  const [discountInr, setDiscountInr] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pickup = paymentMethod === "NURSERY_PICKUP";
  const subtotal = cart.reduce((s, i) => s + i.priceInr * i.qty, 0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetch("/api/addresses")
      .then((r) => (r.ok ? r.json() : { addresses: [] }))
      .then((d: { addresses: SavedAddress[] }) => {
        if (!active) return;
        setSavedAddresses(d.addresses || []);
        const def = d.addresses?.[0];
        if (def) {
          setFullName(def.fullName);
          setPhone(def.phone);
          setLine1(def.line1);
          setLine2(def.line2 || "");
          setCity(def.city);
          setState(def.state);
          setPincode(def.pincode);
        } else {
          setFullName((prev) => prev || user.name);
          setPhone((prev) => prev || user.phone || "");
        }
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!couponCode || subtotal <= 0) return;
    let active = true;
    fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode, subtotalInr: subtotal }),
    })
      .then((r) => r.json())
      .then((d: { valid?: boolean; discountInr?: number }) => {
        if (active) { setDiscountInr(d.valid ? d.discountInr || 0 : 0); if(!d.valid) { usePlaneriaStore.getState().setCouponCode(""); showToast("Coupon no longer applies"); } }
      });
    return () => {
      active = false;
    };
  }, [couponCode, subtotal,showToast]);

  const effectiveDiscount = couponCode && subtotal > 0 ? discountInr : 0;
  const deliveryFee =
    paymentMethod === "NURSERY_PICKUP" ||
    subtotal === 0 ||
    subtotal - effectiveDiscount >= 499
      ? 0
      : 49;
  const total = Math.max(0, subtotal - effectiveDiscount + deliveryFee);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/login");
      return;
    }
    if ((!pickup && !/^[1-9]\d{5}$/.test(pincode.trim())) || !/^(?:\+?91[ -]?)?[6-9]\d{9}$/.test(phone.trim())) {
      setErrorMsg(pickup ? "Enter a 10-digit Indian mobile number." : "Enter a 10-digit Indian mobile number and a 6-digit PIN code.");return;
    }
    setErrorMsg(null);
    setPlacing(true);
    try {
      if (!pickup && saveAddress && savedAddresses.length === 0) {
        await fetch("/api/addresses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: "Home",
            fullName,
            phone,
            line1,
            line2,
            city,
            state,
            pincode,
            isDefault: true,
          }),
        });
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedTotal: total,
          items: cart.map((i) => ({ variantId: i.variantId, qty: i.qty })),
          address: pickup ? { fullName, phone } : { fullName, phone, line1, line2, city, state, pincode },
          paymentMethod,
          couponCode: couponCode || undefined,
          notes: notes || undefined,
        }),
      });
      const data = (await res.json()) as {
        order?: { orderNumber: string };
        error?: string;
      };
      if (!res.ok || !data.order) {
        setErrorMsg(data.error || "Could not place order");
        return;
      }
      clearCart();
      showToast(`Order ${data.order.orderNumber} placed!`);
      router.push(`/account?placed=${data.order.orderNumber}`);
    } catch { setErrorMsg("Connection interrupted. Check your orders before trying again."); } finally {
      setPlacing(false);
    }
  };

  if (cart.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-32 text-center">
        <h1 className="font-display text-4xl uppercase">No items to checkout</h1>
        <p className="mt-2 text-xs text-[#f5efe2]/65">
          Add plants or nursery supplies to your cart before proceeding to checkout.
        </p>
        <Link
          href="/#catalog"
          className="mt-6 inline-block rounded-full bg-[#f5efe2] px-6 py-3 text-xs font-bold text-[#151510]"
        >
          Browse Planeria Catalog
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 pb-24 pt-24 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#f5efe2]/10 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#95d5b2]">
            Zero-Upfront Order Reservation
          </p>
          <h1 className="font-display mt-1 text-4xl uppercase">
            Nursery Checkout
          </h1>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#95d5b2]/30 bg-[#101c15] px-4 py-1.5 text-xs text-[#95d5b2]">
          <ShieldCheck className="h-4 w-4" />
          Protected by Sentinel IDS
        </span>
      </div>

      {!authLoading && !user ? (
        <div className="mt-8 rounded-3xl border border-[#95d5b2]/35 bg-[#0e1912] p-8 text-center">
          <h2 className="font-display text-2xl uppercase">
            Sign In to Confirm Your Order
          </h2>
          <p className="mt-2 text-xs text-[#f5efe2]/75">
            Your cart items are preserved. Sign in with your email to save your delivery address and track your order live.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-full bg-[#f5efe2] px-6 py-2.5 text-xs font-bold text-[#151510]"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-full border border-[#f5efe2]/25 px-6 py-2.5 text-xs font-semibold text-[#f5efe2]"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handlePlaceOrder} className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {/* Fulfillment */}
            <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-6">
              <p className="text-sm font-semibold text-[#f5efe2]">
                Delivery or pickup
              </p>
              <p className="mt-1 text-xs text-[#f5efe2]/60">
                Pay when you receive your order. For pickup, confirm the location and collection time in the nursery chat.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={!pickup}
                  onClick={() => { setErrorMsg(null); setPaymentMethod("PAY_ON_DELIVERY"); }}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left ${
                    paymentMethod === "PAY_ON_DELIVERY"
                      ? "border-[#95d5b2] bg-[#132219]"
                      : "border-[#f5efe2]/15 bg-[#060907]"
                  }`}
                >
                  <Truck className="mt-0.5 h-5 w-5 text-[#95d5b2]" />
                  <div>
                    <p className="text-xs font-bold text-[#f5efe2]">
                      Pay on Delivery (COD / Doorstep UPI)
                    </p>
                    <p className="mt-1 text-[11px] text-[#f5efe2]/65">
                      Free delivery on orders of ₹499 or more after discounts.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={pickup}
                  onClick={() => { setErrorMsg(null); setPaymentMethod("NURSERY_PICKUP"); }}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left ${
                    paymentMethod === "NURSERY_PICKUP"
                      ? "border-[#95d5b2] bg-[#132219]"
                      : "border-[#f5efe2]/15 bg-[#060907]"
                  }`}
                >
                  <Store className="mt-0.5 h-5 w-5 text-[#ffc48c]" />
                  <div>
                    <p className="text-xs font-bold text-[#f5efe2]">
                      Nursery Station Pickup (Free)
                    </p>
                    <p className="mt-1 text-[11px] text-[#f5efe2]/65">
                      Reserve your plants &amp; collect directly from Planeria Station.
                    </p>
                  </div>
                </button>
              </div>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional care or delivery instructions (e.g., call before arrival)..."
                className="mt-4 w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
              />
            </div>

            {/* Saved Addresses */}
            {!pickup && savedAddresses.length > 0 && (
              <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#95d5b2]">
                  Saved Delivery Addresses
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setFullName(addr.fullName);
                        setPhone(addr.phone);
                        setLine1(addr.line1);
                        setLine2(addr.line2 || "");
                        setCity(addr.city);
                        setState(addr.state);
                        setPincode(addr.pincode);
                      }}
                      className="cursor-pointer rounded-2xl border border-[#f5efe2]/15 bg-[#060907] p-3.5 text-left text-xs hover:border-[#95d5b2]"
                    >
                      <p className="font-bold text-[#f5efe2]">
                        {addr.label} · {addr.fullName}
                      </p>
                      <p className="mt-1 text-[#f5efe2]/65">
                        {addr.line1}, {addr.city}, {addr.state} — {addr.pincode}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Address Form */}
            <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#f5efe2]">
                <MapPin className="h-4 w-4 text-[#95d5b2]" />
                <span>{pickup ? "Pickup contact" : "Delivery address"}</span>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
                />
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone Number (+91 ...)"
                  className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
                />
                {!pickup && <>
                <input
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House / Flat / Street Line 1"
                  className="sm:col-span-2 rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
                />
                <input
                  value={line2}
                  onChange={(e) => setLine2(e.target.value)}
                  placeholder="Landmark / Apartment (optional)"
                  className="sm:col-span-2 rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
                />
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="State"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
                  />
                  <input
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="PIN Code"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3.5 py-2.5 text-xs text-[#f5efe2]"
                  />
                </div>
                </>}
              </div>

              {!pickup && <label className="mt-4 flex items-center gap-2 text-xs text-[#f5efe2]/75">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="accent-[#95d5b2]"
                />
                Save this address to my Customer Portal
              </label>}
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-3xl border border-[#f5efe2]/15 bg-[#0b120e] p-6">
              <h2 className="font-display text-2xl uppercase">Order Review</h2>
              <div className="mt-4 max-h-60 space-y-3 overflow-y-auto pr-1 text-xs">
                {cart.map((item) => (
                  <div
                    key={item.variantId}
                    className="flex items-center justify-between gap-2 border-b border-[#f5efe2]/8 pb-2"
                  >
                    <div>
                      <p className="font-semibold text-[#f5efe2]">
                        {item.name} × {item.qty}
                      </p>
                      <p className="text-[11px] text-[#f5efe2]/55">
                        {item.potSize} pot
                      </p>
                    </div>
                    <span className="font-semibold">
                      ₹{item.priceInr * item.qty}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2 text-xs text-[#f5efe2]/80">
                <div className="flex justify-between">
                  <span>Items Subtotal</span>
                  <span>₹{subtotal}</span>
                </div>
                {effectiveDiscount > 0 && (
                  <div className="flex justify-between text-[#dcc8ff]">
                    <span>Coupon ({couponCode})</span>
                    <span>−₹{effectiveDiscount}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span>{deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}</span>
                </div>
                <div className="flex justify-between border-t border-[#f5efe2]/12 pt-3 text-lg font-bold text-[#f5efe2]">
                  <span>Total Payable</span>
                  <span>₹{total}</span>
                </div>
              </div>

              {errorMsg && (
                <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={placing}
                className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#f5efe2] py-3.5 text-xs font-bold text-[#151510] transition hover:bg-[#d8f3dc] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{placing ? "Confirming Order..." : "Confirm Nursery Order"}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}
