import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getSessionFromRequest, isGoogleOAuthEnabled } from "@/lib/auth";

export async function GET(request: Request) {
  await connection();
  const user = await getSessionFromRequest(request.headers);

  const mailMode = process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD
    ? "gmail-smtp"
    : process.env.BREVO_API_KEY
    ? "brevo-free"
    : process.env.RESEND_API_KEY
    ? "resend"
    : process.env.NODE_ENV === "development" ? "local-preview-outbox" : "disabled";

  return NextResponse.json({
    user,
    googleOAuthEnabled: isGoogleOAuthEnabled,
    mailMode,
  });
}
