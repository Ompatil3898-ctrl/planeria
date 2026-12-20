import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "./db";
import * as schema from "./db/schema";
import { ensureSeeded } from "./db/seed";
import { escapeHtml, mailEnabled, buildBrandedEmailHtml, sendPlaneriaEmail } from "./mailer";

const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "http://localhost:3000"),
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: false,
      },
      phone: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: false,
    sendResetPassword: async ({ user: u, url }) => {
      await sendPlaneriaEmail({
        to: u.email,
        subject: "Reset your Planeria password",
        text: `Hi ${u.name}, reset your Planeria password using this link: ${url}`,
        html: buildBrandedEmailHtml({
          eyebrow: "Planeria Account Security",
          heading: "Reset your password",
          bodyHtml: `<p>Hi ${escapeHtml(u.name)},</p>
            <p>We received a request to reset the password for your Planeria account. Click the button below within 60 minutes to choose a new password.</p>
            <p style="font-size:12px;color:rgba(245,239,226,0.55);margin-top:16px;">If you did not request this, no action is needed and your account remains protected.</p>`,
          ctaLabel: "Reset Password",
          ctaUrl: url,
        }),
        kind: "reset_password",
      });
    },
  },
  emailVerification: {
    sendOnSignUp: mailEnabled,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user: u, url }) => {
      await sendPlaneriaEmail({
        to: u.email,
        subject: "Verify your Planeria email address",
        text: `Welcome to Planeria, ${u.name}! Confirm your email here: ${url}`,
        html: buildBrandedEmailHtml({
          eyebrow: "Welcome to Planeria Conservatory",
          heading: "Verify your email address",
          bodyHtml: `<p>Hi ${escapeHtml(u.name)},</p>
            <p>Thank you for joining <strong>Planeria Nursery &amp; Plants Station</strong>. Verify your email address to confirm ownership of this account.</p>`,
          ctaLabel: "Verify Email",
          ctaUrl: url,
        }),
        kind: "verify_email",
      });
    },
  },
  ...(googleConfigured
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          },
        },
      }
    : {}),
  plugins: [nextCookies()],
});

export const isGoogleOAuthEnabled = googleConfigured;

export interface PlaneriaSessionUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: "customer" | "admin" | "staff";
  phone: string | null;
}

export async function getSessionFromRequest(
  reqHeaders?: Headers
): Promise<PlaneriaSessionUser | null> {
  await ensureSeeded();
  const hdrs = reqHeaders ?? (await headers());
  const sessionResult = await auth.api.getSession({ headers: hdrs });
  if (!sessionResult?.user) return null;

  const dbUsers = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      emailVerified: schema.user.emailVerified,
      image: schema.user.image,
      role: schema.user.role,
      phone: schema.user.phone,
    })
    .from(schema.user)
    .where(eq(schema.user.id, sessionResult.user.id))
    .limit(1);

  if (dbUsers.length === 0) return null;
  const u = dbUsers[0];
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    emailVerified: u.emailVerified,
    image: u.image,
    role: (u.role as "customer" | "admin" | "staff") || "customer",
    phone: u.phone,
  };
}
