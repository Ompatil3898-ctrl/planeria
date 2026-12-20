import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { blockedIps, securityEvents, user as userTable } from "@/lib/db/schema";
import { requireAdminOrStaff } from "@/lib/admin-guard";
import { blockIpAddress, recordAuditLog } from "@/lib/sentinel-ids";

const SecurityActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("block_ip"),
    ipAddress: z.string().trim().min(3).max(64),
    reason: z.string().trim().min(3).max(200),
  }),
  z.object({
    action: z.literal("unblock_ip"),
    ipAddress: z.string().trim().min(3).max(64),
  }),
  z.object({
    action: z.literal("resolve_event"),
    eventId: z.string().min(1),
  }),
  z.object({
    action: z.literal("unlock_user"),
    userId: z.string().min(1),
  }),
  z.object({
    action: z.literal("set_role"),
    userId: z.string().min(1),
    role: z.enum(["customer", "staff", "admin"]),
  }),
]);

export async function POST(request: Request) {
  const rawBody = await request.text();
  const authCheck = await requireAdminOrStaff(request, rawBody);
  if (!authCheck.ok) return authCheck.response;

  let parsed: z.infer<typeof SecurityActionSchema>;
  try {
    parsed = SecurityActionSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid Sentinel IDS action." }, { status: 400 });
  }

  if (parsed.action === "block_ip") {
    await blockIpAddress({
      ip: parsed.ipAddress,
      reason: parsed.reason,
      blockedBy: authCheck.user.email,
    });
    await recordAuditLog({
      actorId: authCheck.user.id,
      actorEmail: authCheck.user.email,
      actorRole: authCheck.user.role,
      action: "SENTINEL_BLOCK_IP",
      targetType: "ip",
      targetId: parsed.ipAddress,
      summary: `Manually blocked IP ${parsed.ipAddress}: ${parsed.reason}`,
      ip: authCheck.ip,
    });
  } else if (parsed.action === "unblock_ip") {
    await db
      .delete(blockedIps)
      .where(eq(blockedIps.ipAddress, parsed.ipAddress));
    await recordAuditLog({
      actorId: authCheck.user.id,
      actorEmail: authCheck.user.email,
      actorRole: authCheck.user.role,
      action: "SENTINEL_UNBLOCK_IP",
      targetType: "ip",
      targetId: parsed.ipAddress,
      summary: `Removed IP ${parsed.ipAddress} from Sentinel blocklist`,
      ip: authCheck.ip,
    });
  } else if (parsed.action === "resolve_event") {
    await db
      .update(securityEvents)
      .set({ resolved: true })
      .where(eq(securityEvents.id, parsed.eventId));
    await recordAuditLog({
      actorId: authCheck.user.id,
      actorEmail: authCheck.user.email,
      actorRole: authCheck.user.role,
      action: "SENTINEL_RESOLVE_EVENT",
      targetType: "security_event",
      targetId: parsed.eventId,
      summary: `Marked security event ${parsed.eventId} resolved`,
      ip: authCheck.ip,
    });
  } else if (parsed.action === "unlock_user") {
    await db
      .update(userTable)
      .set({ failedLoginCount: 0, lockedUntil: null, updatedAt: new Date() })
      .where(eq(userTable.id, parsed.userId));
    await recordAuditLog({
      actorId: authCheck.user.id,
      actorEmail: authCheck.user.email,
      actorRole: authCheck.user.role,
      action: "SENTINEL_UNLOCK_ACCOUNT",
      targetType: "user",
      targetId: parsed.userId,
      summary: `Cleared Sentinel lockout for user ${parsed.userId}`,
      ip: authCheck.ip,
    });
  } else if (parsed.action === "set_role") {
    if(parsed.userId===authCheck.user.id) return NextResponse.json({error:"Cannot change your own role"},{status:403});
    if (authCheck.user.role !== "admin") {
      return NextResponse.json(
        { error: "Only full administrators can alter user roles." },
        { status: 403 }
      );
    }
    await db
      .update(userTable)
      .set({ role: parsed.role, updatedAt: new Date() })
      .where(eq(userTable.id, parsed.userId));
    await recordAuditLog({
      actorId: authCheck.user.id,
      actorEmail: authCheck.user.email,
      actorRole: authCheck.user.role,
      action: "UPDATE_USER_ROLE",
      targetType: "user",
      targetId: parsed.userId,
      summary: `Updated user ${parsed.userId} role to ${parsed.role}`,
      ip: authCheck.ip,
    });
  }

  return NextResponse.json({ ok: true });
}
