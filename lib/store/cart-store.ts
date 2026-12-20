"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItemLocal {
  variantId: string;
  plantId: string;
  slug: string;
  name: string;
  scientificName: string;
  imageUrl: string;
  potSize: string;
  label: string;
  priceInr: number;
  mrpInr: number;
  stock: number;
  sku: string;
  qty: number;
}

interface StoreState {
  owner: string | null;
  cart: CartItemLocal[];
  wishlistIds: string[];
  isCartOpen: boolean;
  isChatOpen: boolean;
  couponCode: string;
  toastMessage: string | null;
  setCartOpen: (open: boolean) => void;
  setChatOpen: (open: boolean) => void;
  setCouponCode: (code: string) => void;
  showToast: (msg: string) => void;
  addToCart: (item: Omit<CartItemLocal, "qty">, qty?: number) => void;
  updateQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  setCartFromServer: (items: CartItemLocal[]) => void;
  setWishlistFromServer: (ids: string[]) => void;
  toggleWishlistLocal: (plantId: string) => boolean;
}

export const usePlaneriaStore = create<StoreState>()(
  persist(
    (set, get) => ({
      owner:null,
      cart: [],
      wishlistIds: [],
      isCartOpen: false,
      isChatOpen: false,
      couponCode: "",
      toastMessage: null,

      setCartOpen: (open) => set({ isCartOpen: open }),
      setChatOpen: (open) => set({ isChatOpen: open }),
      setCouponCode: (code) => set({ couponCode: code }),
      showToast: (msg) => {
        set({ toastMessage: msg });
        setTimeout(() => {
          if (get().toastMessage === msg) {
            set({ toastMessage: null });
          }
        }, 3200);
      },

      addToCart: (item, qty = 1) => {
        const curr = get().cart;
        const idx = curr.findIndex((c) => c.variantId === item.variantId);
        let next: CartItemLocal[];
        if (idx >= 0) {
          const updatedQty = Math.min(curr[idx].qty + qty, item.stock,25);
          next = curr.map((c, i) =>
            i === idx ? { ...c, ...item, qty: updatedQty } : c
          );
        } else {
          next = [...curr, { ...item, qty: Math.min(qty, item.stock,25) }];
        }
        set({ cart: next, isCartOpen: true });
      },

      updateQty: (variantId, qty) => {
        if (qty <= 0) {
          set({ cart: get().cart.filter((c) => c.variantId !== variantId) });
          return;
        }
        set({
          cart: get().cart.map((c) =>
            c.variantId === variantId
              ? { ...c, qty: Math.min(qty, c.stock,25) }
              : c
          ),
        });
      },

      removeFromCart: (variantId) =>
        set({ cart: get().cart.filter((c) => c.variantId !== variantId) }),

      clearCart: () => set({ cart: [], couponCode: "" }),

      setCartFromServer: (items) => set({ cart: items }),

      setWishlistFromServer: (ids) => set({ wishlistIds: ids }),

      toggleWishlistLocal: (plantId) => {
        const curr = get().wishlistIds;
        const exists = curr.includes(plantId);
        const next = exists
          ? curr.filter((id) => id !== plantId)
          : [...curr, plantId];
        set({ wishlistIds: next });
        return !exists;
      },
    }),
    {
      name: "planeria-store-v1",
      partialize: (state) => ({
        owner:state.owner,
        cart: state.cart,
        wishlistIds: state.wishlistIds,
        couponCode: state.couponCode,
      }),
    }
  )
);
