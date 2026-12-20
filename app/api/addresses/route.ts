import { NextResponse, connection } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { addresses } from "@/lib/db/schema";
import { getSessionFromRequest } from "@/lib/auth";
import { sentinelInspectRequest } from "@/lib/sentinel-ids";

export async function GET(request: Request) {
  await connection();
  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ addresses: [] }, { status: 401 });
  }
  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, user.id))
    .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
  return NextResponse.json({ addresses: rows });
}

const AddressSchema = z.object({
  label: z.string().trim().min(1).max(30).default("Home"),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^(?:\+?91[ -]?)?[6-9]\d{9}$/),
  line1: z.string().trim().min(4).max(160),
  line2: z.string().trim().max(160).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/),
  isDefault: z.boolean().optional(),
});

export async function POST(request: Request) {
  await ensureSeeded();
  const rawBody = await request.text();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "addresses",
    maxRequests: 30,
    windowMs: 60_000,
    payloadText: rawBody,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  let parsed: z.infer<typeof AddressSchema>;
  try {
    parsed = AddressSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Please complete all required address fields." }, { status: 400 });
  }

  if (parsed.isDefault) {
    await db
      .update(addresses)
      .set({ isDefault: false })
      .where(eq(addresses.userId, user.id));
  }

  const row = {
    id: crypto.randomUUID(),
    userId: user.id,
    label: parsed.label,
    fullName: parsed.fullName,
    phone: parsed.phone,
    line1: parsed.line1,
    line2: parsed.line2 || null,
    city: parsed.city,
    state: parsed.state,
    pincode: parsed.pincode,
    isDefault: Boolean(parsed.isDefault),
    createdAt: new Date(),
  };

  await db.insert(addresses).values(row);
  return NextResponse.json({ address: row }, { status: 201 });
}

export async function DELETE(request: Request) {
  await ensureSeeded();
  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing address id" }, { status: 400 });
  }
  await db
    .delete(addresses)
    .where(and(eq(addresses.id, id), eq(addresses.userId, user.id)));
  return NextResponse.json({ ok: true });
}
