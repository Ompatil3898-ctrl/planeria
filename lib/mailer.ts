import nodemailer from "nodemailer";
import { db, ensureSchema } from "./db";
import { emailOutbox } from "./db/schema";

export type EmailKind =
  | "verify_email"
  | "reset_password"
  | "order_confirmation"
  | "security_alert";

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  kind: EmailKind;
}

export const mailEnabled = Boolean((process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) || process.env.BREVO_API_KEY || process.env.RESEND_API_KEY || process.env.NODE_ENV === "development");
export function escapeHtml(s:string) {
  return s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}
export async function sendPlaneriaEmail(input: SendEmailInput) {
  if (!mailEnabled) return;
  await deliver(input);
}
async function deliver(input: SendEmailInput): Promise<{
  provider: string;
  ok: boolean;
}> {

  const fromAddress =
    process.env.EMAIL_FROM ||
    (process.env.GMAIL_USER
      ? `Planeria Nursery <${process.env.GMAIL_USER}>`
      : "Planeria Nursery <no-reply@planeria.local>");

  let providerUsed = "local-outbox";
  let status = "queued_preview";

  try {
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD,
        },
      });
      await transporter.sendMail({
        from: fromAddress,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      providerUsed = "gmail-smtp";
      status = "sent";
    } else if (process.env.BREVO_API_KEY) {
      const senderEmail =
        process.env.GMAIL_USER ||
        process.env.BREVO_SENDER_EMAIL ||
        "no-reply@planeria.in";
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": process.env.BREVO_API_KEY,
        },
        body: JSON.stringify({
          sender: { name: "Planeria Nursery", email: senderEmail },
          to: [{ email: input.to }],
          subject: input.subject,
          htmlContent: input.html,
          textContent: input.text,
        }),
      });
      if (!res.ok) {
        throw new Error(`Brevo API error: ${res.status}`);
      }
      providerUsed = "brevo-free";
      status = "sent";
    } else if (process.env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
      });
      if (!res.ok) {
        throw new Error(`Resend API error: ${res.status}`);
      }
      providerUsed = "resend";
      status = "sent";
    }
  } catch {
    console.error("[Planeria Mailer] Delivery failed");
    providerUsed = "local-outbox-fallback";
    status = "fallback_logged";
  }

  if (process.env.NODE_ENV !== "development" || process.env.VERCEL) return {provider:providerUsed,ok:status==="sent"};
  await ensureSchema();
  await db.insert(emailOutbox).values({
    id: crypto.randomUUID(),
    toEmail: input.to,
    subject: input.subject,
    html: input.html,
    textBody: input.text,
    kind: input.kind,
    providerUsed,
    status,
    createdAt: new Date(),
  });

  return { provider: providerUsed, ok: true };
}

export function buildBrandedEmailHtml(opts: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  return `
  <div style="background:#080c0a;color:#f5efe2;font-family:Arial,sans-serif;padding:32px 16px;">
    <div style="max-width:560px;margin:0 auto;background:#101713;border:1px solid rgba(245,239,226,0.14);border-radius:16px;padding:32px;">
      <p style="margin:0 0 10px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#95d5b2;">${opts.eyebrow}</p>
      <h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;color:#f5efe2;">${opts.heading}</h1>
      <div style="font-size:15px;line-height:1.6;color:rgba(245,239,226,0.85);">
        ${opts.bodyHtml}
      </div>
      ${
        opts.ctaLabel && opts.ctaUrl
          ? `<div style="margin:26px 0 8px;">
              <a href="${opts.ctaUrl}" style="display:inline-block;background:#f5efe2;color:#151510;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:999px;font-size:14px;">${opts.ctaLabel}</a>
            </div>`
          : ""
      }
      <hr style="border:none;border-top:1px solid rgba(245,239,226,0.1);margin:26px 0 14px;" />
      <p style="margin:0;font-size:12px;color:rgba(245,239,226,0.5);">Planeria Nursery &amp; Plants Station · Protected by Sentinel IDS</p>
    </div>
  </div>`;
}
