import {mailEnabled} from "@/lib/mailer";
import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ensureSeeded } from "@/lib/db/seed";
import {
  extractRequestMeta,
  handleFailedLoginAttempt,
  isAccountCurrentlyLocked,
  resetFailedLoginCount,
  sentinelInspectRequest,
} from "@/lib/sentinel-ids";

const handler = toNextJsHandler(auth);

export async function GET(request: Request) {
  await ensureSeeded();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "auth-get",
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  return handler.GET(request);
}

export async function POST(request: Request) {
  await ensureSeeded();
  const { ip, ua, path } = extractRequestMeta(request);
  if (!mailEnabled && /\/(request-password-reset|send-verification-email)$/.test(path)) return NextResponse.json({message:"Email delivery is not configured."},{status:503});
  const cloned = request.clone();
  let bodyText = "";
  let parsedEmail = "";

  try {
    bodyText = await cloned.text();
    if (bodyText) {
      const json = JSON.parse(bodyText) as { email?: string };
      if (typeof json.email === "string") {
        parsedEmail = json.email.trim().toLowerCase();
      }
    }
  } catch {
    // Non-JSON or empty body
  }

  const guard = await sentinelInspectRequest(request, {
    rateBucket: "auth-post",
    maxRequests: 30,
    windowMs: 60_000,

    email: parsedEmail || undefined,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const isEmailSignIn = path.endsWith("/sign-in/email");
  if (isEmailSignIn && parsedEmail) {
    const lockedUntil = await isAccountCurrentlyLocked(parsedEmail);
    if (lockedUntil) {
      return NextResponse.json(
        {
          message: `Account temporarily locked by Sentinel IDS until ${lockedUntil.toLocaleTimeString()} after repeated failed sign-in attempts.`,
        },
        { status: 423 }
      );
    }
  }

  const res = await handler.POST(request);

  if (isEmailSignIn && parsedEmail) {
    if (res.status === 401) {
      const { locked, attempts } = await handleFailedLoginAttempt({
        email: parsedEmail,
        ip,
        ua,
      });
      if (locked) {
        return NextResponse.json(
          {
            message:
              "Too many failed attempts (5/5). Sentinel IDS locked this account for 30 minutes.",
          },
          { status: 423 }
        );
      }
      if (attempts >= 3) {
        const errBody = await res.clone().json().catch(() => ({}));
        return NextResponse.json(
          {
            ...errBody,
            message: `${errBody?.message || "Invalid email or password."} (${attempts}/5 attempts before Sentinel IDS lockout)`,
          },
          { status: res.status }
        );
      }
    } else if (res.ok) {
      await resetFailedLoginCount(parsedEmail);
    }
  }

  return res;
}
