"use client";
import {usePlaneriaAuth} from "@/components/PlaneriaProvider";


import Link from "next/link";
import { useState } from "react";
import { Mail, ArrowLeft } from "lucide-react";
import { requestPasswordReset } from "@/lib/auth-client";
import DevMailPreviewBox from "@/components/DevMailPreviewBox";

export default function ForgotPasswordPage() {
  const {mailMode} = usePlaneriaAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await requestPasswordReset({
        email: email.trim().toLowerCase(),
        redirectTo: "/reset-password",
      });
      if (res.error) {
        setError(res.error.message || "Could not send reset email");
        return;
      }
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  if (mailMode === "disabled") return <main className="mx-auto max-w-md pt-36">Email recovery is currently unavailable. <Link href="/login">Back to sign in</Link></main>;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 pb-16 pt-24">
      <div className="rounded-3xl border border-[#f5efe2]/15 bg-[#0b120e] p-7">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs text-[#95d5b2] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign In
        </Link>

        <h1 className="font-display mt-3 text-4xl uppercase text-[#f5efe2]">
          Forgot Password
        </h1>
        <p className="mt-1 text-xs text-[#f5efe2]/65">
          Enter your registered Gmail / email address and we will send a secure password reset link.
        </p>

        {sent ? (
          <div className="mt-6 rounded-2xl border border-[#95d5b2]/35 bg-[#101c15] p-4 text-xs text-[#d8f3dc]">
            If an account exists for <strong>{email}</strong>, a password reset link has been sent!
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-3 text-xs text-[#f5efe2]"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full cursor-pointer rounded-full bg-[#f5efe2] py-3 text-xs font-bold text-[#151510]"
            >
              {loading ? "Sending Link..." : "Send Reset Link"}
            </button>
          </form>
        )}

        <DevMailPreviewBox filterEmail={sent ? email.trim().toLowerCase() : undefined} />
      </div>
    </main>
  );
}
