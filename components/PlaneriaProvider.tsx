"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { usePlaneriaStore, type CartItemLocal } from "@/lib/store/cart-store";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: "customer" | "admin" | "staff";
  phone: string | null;
}

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  googleOAuthEnabled: boolean;
  mailMode: string;
  refreshSession: () => Promise<void>;
  syncCartItemToServer: (variantId: string, qty: number) => Promise<void>;
  toggleWishlist: (plantId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  googleOAuthEnabled: false,
  mailMode: "local-preview-outbox",
  refreshSession: async () => {},
  syncCartItemToServer: async () => {},
  toggleWishlist: async () => {},
});

export function usePlaneriaAuth() {
  return useContext(AuthContext);
}

export default function PlaneriaProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);
  const [mailMode, setMailMode] = useState("local-preview-outbox");

  const toastMessage = usePlaneriaStore((s) => s.toastMessage);
  const setCartFromServer = usePlaneriaStore((s) => s.setCartFromServer);
  const setWishlistFromServer = usePlaneriaStore((s) => s.setWishlistFromServer);
  const toggleWishlistLocal = usePlaneriaStore((s) => s.toggleWishlistLocal);
  const showToast = usePlaneriaStore((s) => s.showToast);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = (await res.json()) as {
        user: SessionUser | null;
        googleOAuthEnabled: boolean;
        mailMode: string;
      };
      if(!res.ok) throw new Error("Could not load your session");
      const prior=usePlaneriaStore.getState().owner;
      if(prior && prior!==data.user?.id) usePlaneriaStore.setState({owner:null,cart:[],wishlistIds:[],couponCode:"",isChatOpen:false});
      setUser(data.user);
      setGoogleOAuthEnabled(Boolean(data.googleOAuthEnabled));
      setMailMode(data.mailMode || "local-preview-outbox");

      if (data.user) {
        // Merge local cart into DB cart and load synced server cart
        const localCart = prior ? [] : usePlaneriaStore.getState().cart;
        const guestLikes=prior ? [] : usePlaneriaStore.getState().wishlistIds;
        usePlaneriaStore.setState({owner:data.user.id});
        if (localCart.length > 0) {
          const syncRes = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: localCart.map((i) => ({
                variantId: i.variantId,
                qty: i.qty,
              })),
            }),
          });
          if (syncRes.ok) {
            const syncData = (await syncRes.json()) as { items: CartItemLocal[] };
            setCartFromServer(syncData.items);
          }
        } else {
          const cartRes = await fetch("/api/cart", { cache: "no-store" });
          if (cartRes.ok) {
            const cartData = (await cartRes.json()) as { items: CartItemLocal[] };
            setCartFromServer(cartData.items);
          }
        }

        const wishRes = await fetch("/api/wishlist", { cache: "no-store" });
        if (wishRes.ok) {
          const wishData = (await wishRes.json()) as { plantIds: string[] };
          const ids=wishData.plantIds || [];
          for(const plantId of guestLikes) if(!ids.includes(plantId)){
            const saved=await fetch("/api/wishlist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({plantId,liked:true})});
            if(saved.ok) ids.push(plantId);
          }
          setWishlistFromServer(ids);
        }
      }
    } catch {
      // Ignore network hiccup on initial check
    } finally {
      setLoading(false);
    }
  }, [setCartFromServer, setWishlistFromServer]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshSession();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshSession]);

  const syncCartItemToServer = useCallback(
    async (variantId: string, qty: number) => {
      if (!user) return;
      try {
        const res = await fetch("/api/cart", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId, qty: Math.min(qty,25) }),
        });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          if (err.error) showToast(err.error);
        }
      } catch {
        // Local cart remains accurate
      }
    },
    [user, showToast]
  );

  const toggleWishlist = useCallback(
    async (plantId: string) => {
      const nowLiked = toggleWishlistLocal(plantId);
      showToast(nowLiked ? "Added to your Planeria Wishlist" : "Removed from Wishlist");
      if (!user) return;
      try {
        await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plantId, liked:nowLiked }),
        });
      } catch {
        // Ignore network error
      }
    },
    [toggleWishlistLocal, showToast, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        googleOAuthEnabled,
        mailMode,
        refreshSession,
        syncCartItemToServer,
        toggleWishlist,
      }}
    >
      {children}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-[#95d5b2]/40 bg-[#101813]/95 px-5 py-2.5 text-xs font-medium tracking-wide text-[#f5efe2] shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}
    </AuthContext.Provider>
  );
}
