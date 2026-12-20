"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, Mail, ShieldCheck, Sprout } from "lucide-react";
import { signIn } from "@/lib/auth-client";
import { usePlaneriaAuth } from "@/components/PlaneriaProvider";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import DevMailPreviewBox from "@/components/DevMailPreviewBox";

export default function LoginPage() {
  const router = useRouter();
  const { googleOAuthEnabled, refreshSession,mailMode } = usePlaneriaAuth();
  const showToast = usePlaneriaStore((s) => s.showToast);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signIn.email({ email, password });
      if (res.error) {
        setError(res.error.message || "Invalid email or password");
        return;
      }
      await refreshSession();
      showToast("Signed in to Planeria");
      router.push(["admin","staff"].includes((res.data.user as {role?:string}).role || "") ? "/admin" : "/account");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!googleOAuthEnabled) {
      setError(
        "Google Sign-In activates as soon as you paste free GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET into .env.local (zero billing required)."
      );
      return;
    }
    await signIn.social({
      provider: "google",
      callbackURL: "/account",
    });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 pb-16 pt-24">
      <div className="rounded-3xl border border-[#f5efe2]/15 bg-[#0b120e] p-7 shadow-2xl">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#95d5b2]">
          <Sprout className="h-4 w-4" />
          <span>Customer &amp; Admin Portal</span>
        </div>
        <h1 className="font-display mt-2 text-4xl uppercase text-[#f5efe2]">
          Sign In to Planeria
        </h1>
        <p className="mt-1 text-xs text-[#f5efe2]/65">
          Access your orders, wishlist, synced cart, and live botanist chat.
        </p>

        {googleOAuthEnabled && <>
        <button
          type="button"
          onClick={handleGoogleLogin}
          className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-[#f5efe2]/25 bg-[#121c16] py-2.5 text-xs font-semibold text-[#f5efe2] transition hover:bg-[#1a2820]"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[#151510]">
            G
          </span>
          <span>Continue with Gmail / Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] text-[#f5efe2]/40">
          <span className="h-px flex-1 bg-[#f5efe2]/12" />
          <span>OR EMAIL &amp; PASSWORD</span>
          <span className="h-px flex-1 bg-[#f5efe2]/12" />
        </div>

        </>}
        <form onSubmit={handleEmailLogin} className="mt-5 space-y-4">
          <label className="block text-xs text-[#f5efe2]/80">
            Email / Gmail ID
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-3 text-xs text-[#f5efe2] focus:border-[#95d5b2] focus:outline-none"
              />
            </div>
          </label>

          <label className="block text-xs text-[#f5efe2]/80">
            <div className="flex justify-between">
              <span>Password</span>
              {mailMode !== "disabled" && <Link
                href="/forgot-password"
                className="text-[#95d5b2] hover:underline"
              >
                Forgot password?
              </Link>}
            </div>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-3 text-xs text-[#f5efe2] focus:border-[#95d5b2] focus:outline-none"
              />
            </div>
          </label>

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-full bg-[#f5efe2] py-3 text-xs font-bold text-[#151510] transition hover:bg-[#d8f3dc] disabled:opacity-50"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#f5efe2]/65">
          New to Planeria?{" "}
          <Link href="/signup" className="font-semibold text-[#95d5b2] hover:underline">
            Create an account
          </Link>
        </p>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-[#f5efe2]/45">
          <ShieldCheck className="h-3.5 w-3.5 text-[#95d5b2]" />
          <span>Sentinel IDS monitors brute-force attempts (5-attempt lockout)</span>
        </div>

        <DevMailPreviewBox filterEmail={email || undefined} />
      </div>
    </main>
  );
}
