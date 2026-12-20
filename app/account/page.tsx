"use client";

import { AccountGarden,BuyAgain } from "@/components/Garden";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  CheckCircle2,
  Heart,
  LogOut,
  MailCheck,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { sendVerificationEmail, signOut } from "@/lib/auth-client";
import { usePlaneriaAuth } from "@/components/PlaneriaProvider";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import DevMailPreviewBox from "@/components/DevMailPreviewBox";

interface OrderItemRow {
  variantId:string;
  id: string;
  plantName: string;
  scientificName: string;
  potSize: string;
  qty: number;
  lineTotalInr: number;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  totalInr: number;
  createdAt: string | number;
  address: {
    fullName: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
  };
  items: OrderItemRow[];
}

interface AddressRow {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
}

const STEPS = ["pending", "confirmed", "packed", "shipped", "delivered"];

function AccountPortalContent() {
  const router = useRouter();
  const params = useSearchParams();
  const placedOrder = params.get("placed");

  const { user, loading, refreshSession,mailMode } = usePlaneriaAuth();
  const setChatOpen = usePlaneriaStore((s) => s.setChatOpen);
  const showToast = usePlaneriaStore((s) => s.showToast);

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [addresses, setAddresses] = useState<AddressRow[]>([]);
  const [newLabel, setNewLabel] = useState("Home");
  const [newLine1, setNewLine1] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newState, setNewState] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [resending, setResending] = useState(false);

  const loadAccountData = async () => {
    const [oRes, aRes] = await Promise.all([
      fetch("/api/orders", { cache: "no-store" }),
      fetch("/api/addresses", { cache: "no-store" }),
    ]);
    if (oRes.ok) {
      const oData = (await oRes.json()) as { orders: OrderRow[] };
      setOrders(oData.orders || []);
    }
    if (aRes.ok) {
      const aData = (await aRes.json()) as { addresses: AddressRow[] };
      setAddresses(aData.addresses || []);
    }
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      fetch("/api/orders", { cache: "no-store" }),
      fetch("/api/addresses", { cache: "no-store" }),
    ]).then(async ([oRes, aRes]) => {
      if (!active) return;
      if (oRes.ok) {
        const oData = (await oRes.json()) as { orders: OrderRow[] };
        if (active) setOrders(oData.orders || []);
      }
      if (aRes.ok) {
        const aData = (await aRes.json()) as { addresses: AddressRow[] };
        if (active) setAddresses(aData.addresses || []);
      }
    });
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return (
      <div className="py-32 text-center text-sm text-[#95d5b2]">
        Loading your Planeria Customer Portal...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg py-32 text-center">
        <h1 className="font-display text-4xl uppercase">Customer Portal</h1>
        <p className="mt-2 text-xs text-[#f5efe2]/70">
          Sign in to inspect your plant orders, saved delivery addresses, wishlist, and real-time botanist support.
        </p>
        <div className="mt-6 flex justify-center gap-3">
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
    );
  }

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: newLabel,
        fullName: user.name,
        phone: newPhone || user.phone,
        line1: newLine1,
        city: newCity,
        state: newState,
        pincode: newPin,
      }),
    });
    if (res.ok) {
      setNewLine1("");
      setNewCity("");
      setNewState("");
      setNewPin("");
      showToast("Delivery address saved");
      loadAccountData();
    }else showToast("Check the address, Indian mobile number and PIN code.");
  };

  const handleDeleteAddress = async (id: string) => {
    await fetch(`/api/addresses?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    loadAccountData();
  };

  const handleResendVerify = async () => {
    setResending(true);
    try {
      await sendVerificationEmail({
        email: user.email,
        callbackURL: "/account",
      });
      showToast("Verification email dispatched!");
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    usePlaneriaStore.setState({owner:null,cart:[],wishlistIds:[],couponCode:"",isChatOpen:false});
    await refreshSession();
    router.push("/");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-24 sm:px-8">
      {placedOrder && (
        <div className="mb-8 flex items-center gap-3 rounded-3xl border border-[#52b788]/50 bg-[#112419] p-5 text-sm text-[#d8f3dc]">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-[#52b788]" />
          <div>
            <p className="font-bold">
              Order {placedOrder} confirmed!
            </p>
            <p className="text-xs text-[#d8f3dc]/80">
              Our nursery team has reserved your specimens. Track progress below.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#f5efe2]/10 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#95d5b2]">
            My Planeria · {user.role.toUpperCase()}
          </p>
          <h1 className="font-display mt-1 text-4xl uppercase sm:text-5xl">
            Welcome, {user.name}
          </h1>
          <p className="mt-1 text-xs text-[#f5efe2]/65">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(user.role === "admin" || user.role === "staff") && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#9c7be0]/45 bg-[#9c7be0]/15 px-4 py-2 text-xs font-semibold text-[#dcc8ff]"
            >
              <ShieldAlert className="h-4 w-4" />
              Open Admin + IDS
            </Link>
          )}
          <Link
            href="/wishlist"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#f5efe2]/20 px-4 py-2 text-xs font-semibold text-[#f5efe2] hover:bg-[#f5efe2]/10"
          >
            <Heart className="h-3.5 w-3.5 text-[#ff7fb0]" />
            Wishlist
          </Link>
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#95d5b2]/35 bg-[#122018] px-4 py-2 text-xs font-semibold text-[#95d5b2]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Live Botanist Chat
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f5efe2]/20 px-4 py-2 text-xs font-semibold text-[#f5efe2]/80 hover:border-rose-400 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Email Verification Alert */}
      <AccountGarden/>
      {mailMode !== "disabled" && !user.emailVerified && (
        <div className="mt-6 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MailCheck className="h-4 w-4 text-amber-300" />
              <span>
                Your email address is pending verification. Verify your account email.
              </span>
            </div>
            <button
              type="button"
              disabled={resending}
              onClick={handleResendVerify}
              className="cursor-pointer rounded-full bg-amber-200 px-4 py-1.5 font-bold text-[#151510]"
            >
              {resending ? "Sending..." : "Send Verification Email"}
            </button>
          </div>
          <DevMailPreviewBox filterEmail={user.email} />
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Orders & Live Tracking */}
        <section className="space-y-4 lg:col-span-8">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-[#95d5b2]" />
            <h2 className="font-display text-2xl uppercase">
              Your Orders ({orders.length})
            </h2>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-10 text-center text-xs text-[#f5efe2]/65">
              No orders placed yet. Explore our nursery catalog to start your collection.
            </div>
          ) : (
            orders.map((ord) => {
              const pickup=ord.paymentMethod==="NURSERY_PICKUP";
              const steps=pickup?STEPS.filter(s=>s!=="shipped"):STEPS;
              const activeIdx = steps.indexOf(ord.status);
              const label=(s:string)=>pickup&&s==="delivered"?"collected":s;
              return (
                <div
                  key={ord.id}
                  className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f5efe2]/10 pb-3">
                    <div>
                      <p className="text-sm font-bold text-[#f5efe2]">
                        {ord.orderNumber}
                      </p>
                      <p className="text-[11px] text-[#f5efe2]/55">
                        {new Date(ord.createdAt).toLocaleString()} ·{" "}
                        {ord.paymentMethod === "NURSERY_PICKUP"
                          ? "Nursery Pickup"
                          : "Pay on Delivery"}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="rounded-full border border-[#95d5b2]/35 bg-[#13221a] px-3 py-1 text-[11px] font-semibold uppercase text-[#95d5b2]">
                        {label(ord.status)}
                      </span>
                      <p className="mt-1 text-base font-bold text-[#f5efe2]">
                        ₹{ord.totalInr}
                      </p>
                    </div>
                  </div>

                  {/* Tracking Bar */}
                  {ord.status !== "cancelled" && (
                    <div className="mt-4 grid gap-1.5 text-center text-[9px] sm:text-[10px]" style={{gridTemplateColumns:"repeat("+steps.length+", minmax(0,1fr))"}}>
                      {steps.map((st, idx) => (
                        <div key={st}>
                          <div
                            className={`h-1.5 rounded-full ${
                              idx <= activeIdx
                                ? "bg-[#52b788]"
                                : "bg-[#f5efe2]/12"
                            }`}
                          />
                          <p
                            className={`mt-1 ${
                              idx <= activeIdx
                                ? "text-[#95d5b2]"
                                : "text-[#f5efe2]/35"
                            }`}
                          >
                            {label(st)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <ul className="mt-4 space-y-1.5 text-xs text-[#f5efe2]/80">
                    {ord.items.map((it) => (
                      <li key={it.id} className="flex justify-between">
                        <span>
                          {it.plantName} ({it.potSize}) × {it.qty}
                        </span>
                        <span>₹{it.lineTotalInr}</span>
                      </li>
                    ))}
                  </ul>
                  <BuyAgain items={ord.items}/>
                  <p className="mt-3 text-[11px] text-[#f5efe2]/55">
                    {ord.paymentMethod === "NURSERY_PICKUP"
                      ? "Nursery pickup · Use chat for pickup details."
                      : [ord.address.line1, ord.address.city, ord.address.state, ord.address.pincode].join(", ")}
                  </p>
                </div>
              );
            })
          )}
        </section>

        {/* Saved Addresses */}
        <section className="space-y-4 lg:col-span-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#ffc48c]" />
            <h2 className="font-display text-2xl uppercase">Saved Addresses</h2>
          </div>

          <div className="space-y-3">
            {addresses.map((a) => (
              <div
                key={a.id}
                className="flex items-start justify-between gap-2 rounded-2xl border border-[#f5efe2]/12 bg-[#0b120e] p-4 text-xs"
              >
                <div>
                  <p className="font-bold text-[#95d5b2]">{a.label}</p>
                  <p className="mt-0.5 text-[#f5efe2]">
                    {a.line1}, {a.city}
                  </p>
                  <p className="text-[#f5efe2]/60">
                    {a.state} — {a.pincode} · {a.phone}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(a.id)}
                  className="text-[#f5efe2]/45 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="space-y-2.5 rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5 text-xs"
          >
            <p className="font-semibold text-[#f5efe2]">Add Delivery Address</p>
            <input
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label (Home / Studio)"
              className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
            />
            <input
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Phone (+91...)"
              className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
            />
            <input
              required
              value={newLine1}
              onChange={(e) => setNewLine1(e.target.value)}
              placeholder="Street / Flat"
              className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder="City"
                className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
              />
              <input
                required
                value={newState}
                onChange={(e) => setNewState(e.target.value)}
                placeholder="State"
                className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
              />
            </div>
            <input
              required
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="PIN Code"
              className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
            />
            <button
              type="submit"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#f5efe2] py-2.5 font-bold text-[#151510]"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Address
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <main className="min-h-screen bg-[#060907]">
      <Suspense fallback={<div className="py-32 text-center text-xs">Loading...</div>}>
        <AccountPortalContent />
      </Suspense>
    </main>
  );
}
