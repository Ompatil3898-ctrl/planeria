import { NextResponse, connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { emailOutbox } from "@/lib/db/schema";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: Request) {
  await connection();
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL) return new Response(null,{status:404});
  await ensureSeeded();

  const hasExternalMail = Boolean(
    (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) ||
      process.env.BREVO_API_KEY ||
      process.env.RESEND_API_KEY
  );

  const user = await getSessionFromRequest(request.headers);
  const url = new URL(request.url);
  const emailFilter = url.searchParams.get("email")?.trim().toLowerCase();

  // Only expose outbox to admin OR when in zero-config local preview mode
  if (hasExternalMail && user?.role !== "admin") {
    return NextResponse.json({ emails: [], previewMode: false });
  }

  const rows = emailFilter
    ? await db
        .select()
        .from(emailOutbox)
        .where(eq(emailOutbox.toEmail, emailFilter))
        .orderBy(desc(emailOutbox.createdAt))
        .limit(12)
    : await db
        .select()
        .from(emailOutbox)
        .orderBy(desc(emailOutbox.createdAt))
        .limit(12);

  return NextResponse.json({
    emails: rows,
    previewMode: !hasExternalMail,
  });
}
