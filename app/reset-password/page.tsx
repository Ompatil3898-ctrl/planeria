"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Lock } from "lucide-react";
import { resetPassword } from "@/lib/auth-client";
import { usePlaneriaStore } from "@/lib/store/cart-store";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";
  const showToast = usePlaneriaStore((s) => s.showToast);

  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Missing or expired password reset token.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await resetPassword({ newPassword, token });
      if (res.error) {
        setError(res.error.message || "Reset failed or token expired.");
        return;
      }
      showToast("Password updated! Sign in with your new password.");
      router.push("/login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-3xl border border-[#f5efe2]/15 bg-[#0b120e] p-7">
      <h1 className="font-display text-4xl uppercase text-[#f5efe2]">
        Set New Password
      </h1>
      <p className="mt-1 text-xs text-[#f5efe2]/65">
        Choose a strong password (minimum 8 characters) for your Planeria account.
      </p>

      <form onSubmit={handleReset} className="mt-6 space-y-4">
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] py-2.5 pl-10 pr-3 text-xs text-[#f5efe2]"
          />
        </div>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#95d5b2]/75" />
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm new password"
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
          {loading ? "Saving..." : "Update Password"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#f5efe2]/60">
        <Link href="/login" className="text-[#95d5b2] hover:underline">
          Return to Sign In
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 pb-16 pt-24">
      <Suspense fallback={<p className="text-center text-xs">Loading...</p>}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
