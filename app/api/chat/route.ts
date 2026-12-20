import { NextResponse, connection } from "next/server";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { chatMessages, chatThreads } from "@/lib/db/schema";
import { getSessionFromRequest } from "@/lib/auth";
import { sentinelInspectRequest } from "@/lib/sentinel-ids";

export async function GET(request: Request) {
  await connection();
  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ threads: [], messages: [] }, { status: 401 });
  }

  const url = new URL(request.url);
  const scope = url.searchParams.get("scope");
  const isAdmin =
    scope === "admin" && (user.role === "admin" || user.role === "staff");

  const threads = isAdmin
    ? await db.select().from(chatThreads).orderBy(desc(chatThreads.lastMessageAt))
    : await db
        .select()
        .from(chatThreads)
        .where(eq(chatThreads.userId, user.id))
        .orderBy(desc(chatThreads.lastMessageAt));

  const threadIds = threads.map((t) => t.id);
  const messages =
    threadIds.length > 0
      ? await db
          .select()
          .from(chatMessages)
          .where(inArray(chatMessages.threadId, threadIds))
          .orderBy(asc(chatMessages.createdAt))
      : [];

  return NextResponse.json({ threads, messages });
}

const SendChatSchema = z.object({
  threadId: z.string().optional(),
  subject: z.string().trim().min(2).max(120).optional(),
  body: z.string().trim().min(1).max(1500),
});

export async function POST(request: Request) {
  await ensureSeeded();
  const rawBody = await request.text();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "chat-send",
    maxRequests: 40,
    windowMs: 60_000,
    payloadText: rawBody,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const user = await getSessionFromRequest(request.headers);
  if (!user) {
    return NextResponse.json({ error: "Sign in to chat with our botanists." }, { status: 401 });
  }

  let parsed: z.infer<typeof SendChatSchema>;
  try {
    parsed = SendChatSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid chat message." }, { status: 400 });
  }

  const now = new Date();
  const isStaff = user.role === "admin" || user.role === "staff";
  let threadId = parsed.threadId;

  if (!threadId) {
    const existing = await db
      .select()
      .from(chatThreads)
      .where(eq(chatThreads.userId, user.id))
      .orderBy(desc(chatThreads.lastMessageAt))
      .limit(1);

    if (existing.length > 0) {
      threadId = existing[0].id;
    } else {
      threadId = crypto.randomUUID();
      await db.insert(chatThreads).values({
        id: threadId,
        userId: user.id,
        customerName: user.name,
        customerEmail: user.email,
        subject: parsed.subject || "Plant Care & Order Support",
        status: "open",
        unreadAdminCount: 0,
        unreadCustomerCount: 0,
        lastMessageAt: now,
        createdAt: now,
      });
    }
  } else {
    const targetThreads = await db
      .select()
      .from(chatThreads)
      .where(eq(chatThreads.id, threadId))
      .limit(1);
    if (targetThreads.length === 0) {
      return NextResponse.json({ error: "Chat thread not found" }, { status: 404 });
    }
    if (!isStaff && targetThreads[0].userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const msg = {
    id: crypto.randomUUID(),
    threadId,
    senderId: user.id,
    senderRole: user.role,
    senderName: user.name,
    body: parsed.body,
    createdAt: now,
  };
  await db.insert(chatMessages).values(msg);

  await db
    .update(chatThreads)
    .set({
      lastMessageAt: now,
      status: "open",
      unreadAdminCount: isStaff
        ? 0
        : sql`${chatThreads.unreadAdminCount} + 1`,
      unreadCustomerCount: isStaff
        ? sql`${chatThreads.unreadCustomerCount} + 1`
        : 0,
    })
    .where(eq(chatThreads.id, threadId));

  return NextResponse.json({ threadId, message: msg }, { status: 201 });
}
