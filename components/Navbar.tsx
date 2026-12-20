"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Heart,
  Menu,
  ShieldAlert,
  ShoppingBag,

  User,
  X,
} from "lucide-react";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import { usePlaneriaAuth } from "./PlaneriaProvider";

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const cart = usePlaneriaStore((s) => s.cart);
  const wishlistIds = usePlaneriaStore((s) => s.wishlistIds);
  const setCartOpen = usePlaneriaStore((s) => s.setCartOpen);
  const { user } = usePlaneriaAuth();

  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);

  return (
    <header className="site-header fixed inset-x-0 top-0 z-40 border-b border-[#f5efe2]/10 bg-[#060907]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#f5efe2] transition hover:opacity-85"
        >
          <svg width="36" height="40" viewBox="0 0 40 44" fill="none" stroke="#d8edac" strokeWidth="1.55" strokeLinecap="round" aria-hidden="true">
            <path d="M19 41Q18 24 28 11M19 30Q4 30 4 13Q20 15 19 30ZM20 23C15 10 26 5 36 3Q36 22 20 23ZM11 21L19 31M20 36Q21 28 34 26Q31 38 20 36Z"/>
          </svg>
          <span className="wordmark">Planeria</span>
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 text-xs font-medium uppercase tracking-[0.16em] text-[#f5efe2]/80 lg:flex"
        >
          <Link href="/#catalog" className="transition hover:text-[#95d5b2]">
            Plants
          </Link>
          <Link href="/#supplies" className="transition hover:text-[#95d5b2]">
            Supplies
          </Link>
          <Link href="/#finder">Plant finder</Link>
          <Link
            href="/wishlist"
            className="flex items-center gap-1.5 transition hover:text-[#ff7fb0]"
          >
            <Heart className="h-3.5 w-3.5" />
            <span>Wishlist</span>
            {wishlistIds.length > 0 && (
              <span className="rounded-full bg-[#ff7fb0]/20 px-1.5 py-0.5 text-[10px] text-[#ffc2de]">
                {wishlistIds.length}
              </span>
            )}
          </Link>
          <Link href="/account" className="transition hover:text-[#95d5b2]">
            Orders
          </Link>
          {user && (user.role === "admin" || user.role === "staff") && (
            <Link
              href="/admin"
              className="flex items-center gap-1.5 rounded-full border border-[#9c7be0]/45 bg-[#9c7be0]/15 px-3 py-1 text-[#dcc8ff] transition hover:bg-[#9c7be0]/25"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Admin + IDS</span>
            </Link>
          )}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5">
          {user ? (
            <Link
              href="/account"
              className="hidden items-center gap-2 rounded-full border border-[#f5efe2]/20 bg-[#f5efe2]/10 px-3.5 py-1.5 text-xs font-medium text-[#f5efe2] transition hover:bg-[#f5efe2]/20 sm:flex"
            >
              <User className="h-3.5 w-3.5 text-[#95d5b2]" />
              <span className="max-w-[110px] truncate">
                {user.name.split(" ")[0]}
              </span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-full bg-[#f5efe2] px-4 py-1.5 text-xs font-semibold text-[#151510] transition hover:-translate-y-0.5 hover:bg-[#d8f3dc] sm:inline-flex"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label="Open shopping cart"
            className="relative flex cursor-pointer items-center gap-2 rounded-full border border-[#95d5b2]/35 bg-[#122018] px-3.5 py-1.5 text-xs font-semibold text-[#f5efe2] transition hover:border-[#95d5b2] hover:bg-[#192e22]"
          >
            <ShoppingBag className="h-4 w-4 text-[#95d5b2]" />
            <span className="hidden sm:inline">Cart</span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#95d5b2] px-1 text-[11px] font-bold text-[#0c140f]">
              {totalItems}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f5efe2]/20 text-[#f5efe2] lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#f5efe2]/10 bg-[#080d0a] px-5 py-4 lg:hidden">
          <div className="flex flex-col gap-3 text-sm text-[#f5efe2]">
            <Link
              href="/#catalog"
              onClick={() => setMobileOpen(false)}
              className="py-1.5"
            >
              Plants Catalog
            </Link>
            <Link href="/#finder" onClick={()=>setMobileOpen(false)}>Plant finder</Link>
            <Link
              href="/#supplies"
              onClick={() => setMobileOpen(false)}
              className="py-1.5"
            >
              Pots, Soil &amp; Supplies
            </Link>
            <Link
              href="/wishlist"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between py-1.5"
            >
              <span>Wishlist</span>
              <span className="text-xs text-[#ffc2de]">
                {wishlistIds.length} liked
              </span>
            </Link>
            <Link
              href="/cart"
              onClick={() => setMobileOpen(false)}
              className="py-1.5"
            >
              Cart ({totalItems})
            </Link>
            <Link
              href={user ? "/account" : "/login"}
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-[#95d5b2]"
            >
              {user ? `Customer Portal (${user.name})` : "Sign In / Sign Up"}
            </Link>
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-[#dcc8ff]"
            >
              Admin Portal + Sentinel IDS
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
