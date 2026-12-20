"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, Mail, Phone, Sprout, User } from "lucide-react";
import { signIn, signUp } from "@/lib/auth-client";
import { usePlaneriaAuth } from "@/components/PlaneriaProvider";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import DevMailPreviewBox from "@/components/DevMailPreviewBox";

export default function SignupPage() {
  const router = useRouter();
  const { googleOAuthEnabled, refreshSession } = usePlaneriaAuth();
  const showToast = usePlaneriaStore((s) => s.showToast);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signUp.email({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        callbackURL: "/account",
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      } as Parameters<typeof signUp.email>[0]);
      if (res.error) {
        setError(res.error.message || "Could not create account");
        return;
      }
      await refreshSession();
      setCreatedEmail(email.trim().toLowerCase());
      showToast("Your account is ready.");
      router.push("/account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 pb-16 pt-24">
      <div className="rounded-3xl border border-[#f5efe2]/15 bg-[#0b120e] p-7 shadow-2xl">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#95d5b2]">
          <Sprout className="h-4 w-4" />
          <span>Create Free Account</span>
        </div>
        <h1 className="font-display mt-2 text-4xl uppercase text-[#f5efe2]">
          Join Planeria Nursery
        </h1>
        <p className="mt-1 text-xs text-[#f5efe2]/65">
          Sign up with your Gmail ID or email to track orders, save wishlists, and chat with botanists.
        </p>

        {googleOAuthEnabled && <>
        <button
          type="button"
          onClick={async () => {
            if (!googleOAuthEnabled) {
              setError(
                "Add free GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in .env.local to enable one-tap Google OAuth."
              );
              return;
            }
            await signIn.social({ provider: "google", callbackURL: "/account" });
          }}
          className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-[#f5efe2]/25 bg-[#121c16] py-2.5 text-xs font-semibold text-[#f5efe2] transition hover:bg-[#1a2820]"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[#151510]">
            G
          </span>
          <span>Sign Up with Gmail / Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] text-[#f5efe2]/40">
          <span className="h-px flex-1 bg-[#f5efe2]/12" />
          <span>OR REGISTER WITH EMAIL</span>
          <span className="h-px flex-1 bg-[#f5efe2]/12" />
        </div>

        </>}
        <form onSubmit={handleSignup} className="mt-5 space-y-3.5">
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-3 text-xs text-[#f5efe2]"
            />
          </div>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Gmail ID (e.g. yourname@gmail.com)"
              className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-3 text-xs text-[#f5efe2]"
            />
          </div>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile Number (optional)"
              className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-3 text-xs text-[#f5efe2]"
            />
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 8 characters)"
              className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-3 text-xs text-[#f5efe2]"
            />
          </div>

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
            {loading ? "Creating Account..." : "Create Free Account"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#f5efe2]/65">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#95d5b2] hover:underline">
            Sign in
          </Link>
        </p>

        <DevMailPreviewBox filterEmail={createdEmail || undefined} />
      </div>
    </main>
  );
}
