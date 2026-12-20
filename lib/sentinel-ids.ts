import { and, desc, eq, gt } from "drizzle-orm";
import { db, ensureSchema } from "./db";
import { auditLogs, blockedIps, securityEvents, user } from "./db/schema";
import { buildBrandedEmailHtml, sendPlaneriaEmail } from "./mailer";

export type ThreatSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ThreatType =
  | "SQLI_ATTEMPT"
  | "XSS_ATTEMPT"
  | "PATH_TRAVERSAL"
  | "BRUTE_FORCE"
  | "ACCOUNT_LOCKED"
  | "RATE_LIMIT"
  | "ADMIN_PROBE"
  | "CHECKOUT_ANOMALY"
  | "IP_BLOCKED"
  | "SUSPICIOUS_UA";

const RATE_BUCKETS = new Map<string, number[]>();

const SQLI_PATTERNS = [
  /(\bunion\b\s+(\ball\b\s+)?\bselect\b)/i,
  /(['"]\s*(or|and)\s+[\d'"]+\s*=\s*[\d'"]+)/i,
  /(;\s*(drop|delete|truncate|alter|exec)\s+)/i,
  /\b(sleep|benchmark|waitfor\s+delay)\s*\(/i,
];

const XSS_PATTERNS = [
  /<script\b[^>]*>/i,
  /javascript\s*:/i,
  /\bon(error|load|mouseover|focus|click)\s*=/i,
  /<iframe\b/i,
];

const TRAVERSAL_PATTERNS = [/\.\.[/\\]\.\.[/\\]/, /%2e%2e%2f/i, /\/etc\/passwd/i];

const SCANNER_UAS = [
  "sqlmap",
  "nikto",
  "nmap",
  "acunetix",
  "masscan",
  "dirbuster",
  "gobuster",
  "wfuzz",
];

export function extractRequestMeta(req: Request): {
  ip: string;
  ua: string;
  path: string;
} {
  const h = req.headers;
  const rawIp =
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "127.0.0.1";
  const ua = (h.get("user-agent") || "unknown").slice(0, 240);
  let path = "/";
  try {
    path = new URL(req.url).pathname;
  } catch {
    path = "/";
  }
  return { ip: rawIp, ua, path };
}

export async function isIpBlocked(ip: string): Promise<boolean> {
  await ensureSchema();
  const now = new Date();
  const rows = await db
    .select({ id: blockedIps.id, expiresAt: blockedIps.expiresAt })
    .from(blockedIps)
    .where(eq(blockedIps.ipAddress, ip))
    .limit(1);

  if (rows.length === 0) return false;
  const row = rows[0];
  if (row.expiresAt && row.expiresAt.getTime() < now.getTime()) {
    await db.delete(blockedIps).where(eq(blockedIps.id, row.id));
    return false;
  }
  return true;
}

export async function blockIpAddress(opts: {
  ip: string;
  reason: string;
  blockedBy: string;
  durationMinutes?: number;
}): Promise<void> {
  await ensureSchema();
  const expiresAt = opts.durationMinutes
    ? new Date(Date.now() + opts.durationMinutes * 60_000)
    : null;
  await db
    .insert(blockedIps)
    .values({
      id: crypto.randomUUID(),
      ipAddress: opts.ip,
      reason: opts.reason,
      blockedBy: opts.blockedBy,
      expiresAt,
      createdAt: new Date(),
    })
    .onConflictDoUpdate({
      target: blockedIps.ipAddress,
      set: {
        reason: opts.reason,
        blockedBy: opts.blockedBy,
        expiresAt,
      },
    });
}

export async function logSecurityEvent(opts: {
  eventType: ThreatType;
  severity: ThreatSeverity;
  ip: string;
  ua: string;
  path: string;
  ruleTriggered: string;
  payloadExcerpt?: string;
  email?: string;
  userId?: string;
  blocked?: boolean;
}): Promise<void> {
  await ensureSchema();
  await db.insert(securityEvents).values({
    id: crypto.randomUUID(),
    eventType: opts.eventType,
    severity: opts.severity,
    ipAddress: opts.ip,
    userAgent: opts.ua,
    path: opts.path,
    email: opts.email ?? null,
    userId: opts.userId ?? null,
    ruleTriggered: opts.ruleTriggered,
    payloadExcerpt: opts.payloadExcerpt?.slice(0, 260) ?? null,
    blocked: Boolean(opts.blocked),
    resolved: false,
    createdAt: new Date(),
  });
}

export function checkSlidingRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; count: number } {
  const now = Date.now();
  const timestamps = RATE_BUCKETS.get(bucketKey) || [];
  const fresh = timestamps.filter((ts) => now - ts < windowMs);
  fresh.push(now);
  RATE_BUCKETS.set(bucketKey, fresh);
  return { allowed: fresh.length <= maxRequests, count: fresh.length };
}

export function detectPayloadSignature(text: string): {
  matched: boolean;
  type?: ThreatType;
  rule?: string;
  severity?: ThreatSeverity;
} {
  if (!text) return { matched: false };

  for (const rx of SQLI_PATTERNS) {
    if (rx.test(text)) {
      return {
        matched: true,
        type: "SQLI_ATTEMPT",
        rule: "SENTINEL_SQLI_SIGNATURE",
        severity: "CRITICAL",
      };
    }
  }
  for (const rx of XSS_PATTERNS) {
    if (rx.test(text)) {
      return {
        matched: true,
        type: "XSS_ATTEMPT",
        rule: "SENTINEL_XSS_VECTOR",
        severity: "HIGH",
      };
    }
  }
  for (const rx of TRAVERSAL_PATTERNS) {
    if (rx.test(text)) {
      return {
        matched: true,
        type: "PATH_TRAVERSAL",
        rule: "SENTINEL_TRAVERSAL_PROBE",
        severity: "HIGH",
      };
    }
  }
  return { matched: false };
}

/**
 * Primary Sentinel IDS Request Guard for API Route Handlers.
 * Inspects blocked IPs, scanner user-agents, sliding rate limits, and optional payload string.
 */
export async function sentinelInspectRequest(
  req: Request,
  opts?: {
    rateBucket?: string;
    maxRequests?: number;
    windowMs?: number;
    payloadText?: string;
    email?: string;
  }
): Promise<{ ok: true; ip: string; ua: string; path: string } | { ok: false; status: number; error: string }> {
  const { ip, ua, path } = extractRequestMeta(req);

  if (await isIpBlocked(ip)) {
    await logSecurityEvent({
      eventType: "IP_BLOCKED",
      severity: "HIGH",
      ip,
      ua,
      path,
      ruleTriggered: "BLOCKED_IP_DENY",
      blocked: true,
    });
    return {
      ok: false,
      status: 403,
      error: "Access denied by Planeria Sentinel IDS security policy.",
    };
  }

  const lowerUa = ua.toLowerCase();
  if (SCANNER_UAS.some((sig) => lowerUa.includes(sig))) {
    await blockIpAddress({
      ip,
      reason: `Automated vulnerability scanner detected (${ua.slice(0, 60)})`,
      blockedBy: "sentinel-ids-auto",
      durationMinutes: 120,
    });
    await logSecurityEvent({
      eventType: "SUSPICIOUS_UA",
      severity: "CRITICAL",
      ip,
      ua,
      path,
      ruleTriggered: "KNOWN_SCANNER_UA",
      payloadExcerpt: ua,
      blocked: true,
    });
    return {
      ok: false,
      status: 403,
      error: "Automated scanner signature blocked by Sentinel IDS.",
    };
  }

  const bucket = opts?.rateBucket || `api:${path}`;
  const maxReq = opts?.maxRequests ?? 90;
  const winMs = opts?.windowMs ?? 60_000;
  const rl = checkSlidingRateLimit(`${bucket}:${ip}`, maxReq, winMs);
  if (!rl.allowed) {
    await logSecurityEvent({
      eventType: "RATE_LIMIT",
      severity: "MEDIUM",
      ip,
      ua,
      path,
      email: opts?.email,
      ruleTriggered: `RATE_LIMIT_${maxReq}_IN_${Math.round(winMs / 1000)}S`,
      payloadExcerpt: `Observed ${rl.count} requests in window`,
      blocked: true,
    });
    return {
      ok: false,
      status: 429,
      error: "Too many requests. Sentinel IDS temporarily throttled this client.",
    };
  }

  let decodedUrl = req.url;
  try {
    decodedUrl = decodeURIComponent(req.url.replace(/\+/g, " "));
  } catch {
    decodedUrl = req.url;
  }
  const inspectString = [decodedUrl, opts?.payloadText || ""].join(" ");
  const sig = detectPayloadSignature(inspectString);
  if (sig.matched && sig.type && sig.rule && sig.severity) {
    await logSecurityEvent({
      eventType: sig.type,
      severity: sig.severity,
      ip,
      ua,
      path,
      email: opts?.email,
      ruleTriggered: sig.rule,
      payloadExcerpt: "Request content withheld",
      blocked: true,
    });
    return {
      ok: false,
      status: 400,
      error: "Request rejected by Sentinel IDS payload inspection.",
    };
  }

  return { ok: true, ip, ua, path };
}

/**
 * Auth Brute-Force & Lockout tracker:
 * Locks account after 5 failed password attempts within 15 minutes and alerts admin.
 */
export async function handleFailedLoginAttempt(opts: {
  email: string;
  ip: string;
  ua: string;
}): Promise<{ locked: boolean; attempts: number }> {
  await ensureSchema();
  const normalizedEmail = opts.email.trim().toLowerCase();
  const users = await db
    .select()
    .from(user)
    .where(eq(user.email, normalizedEmail))
    .limit(1);

  let nextCount = 1;
  let locked = false;

  if (users.length > 0) {
    const u = users[0];
    nextCount = (u.failedLoginCount || 0) + 1;
    locked = nextCount >= 5;
    const lockedUntil = locked ? new Date(Date.now() + 30 * 60_000) : u.lockedUntil;

    await db
      .update(user)
      .set({
        failedLoginCount: nextCount,
        lockedUntil,
        updatedAt: new Date(),
      })
      .where(eq(user.id, u.id));
  } else {
    const rl = checkSlidingRateLimit(`anon-fail:${opts.ip}`, 5, 15 * 60_000);
    nextCount = rl.count;
    locked = !rl.allowed;
  }

  await logSecurityEvent({
    eventType: locked ? "ACCOUNT_LOCKED" : "BRUTE_FORCE",
    severity: locked ? "CRITICAL" : nextCount >= 3 ? "HIGH" : "MEDIUM",
    ip: opts.ip,
    ua: opts.ua,
    path: "/api/auth/sign-in/email",
    email: normalizedEmail,
    ruleTriggered: locked ? "AUTO_LOCKOUT_5_FAILURES" : "FAILED_LOGIN_MONITOR",
    payloadExcerpt: `Attempt #${nextCount} for ${normalizedEmail}`,
    blocked: locked,
  });

  if (locked && (process.env.SENTINEL_ALERT_EMAIL || process.env.GMAIL_USER)) {
    const adminAlertEmail =
      process.env.SENTINEL_ALERT_EMAIL || process.env.GMAIL_USER!;
    await sendPlaneriaEmail({
      to: adminAlertEmail,
      subject: `[Sentinel IDS] Critical Alert: Account Lockout Triggered (${normalizedEmail})`,
      text: `Sentinel IDS locked login for ${normalizedEmail} from IP ${opts.ip} after ${nextCount} consecutive failures.`,
      html: buildBrandedEmailHtml({
        eyebrow: "Sentinel IDS Security Alert",
        heading: "Brute-Force Lockout Triggered",
        bodyHtml: `<p><strong>Target account:</strong> ${normalizedEmail}</p>
          <p><strong>Source IP:</strong> ${opts.ip}</p>
          <p><strong>Failed attempts:</strong> ${nextCount}</p>
          <p>Access has been locked for 30 minutes and recorded in your Admin Security Center.</p>`,
      }),
      kind: "security_alert",
    });
  }

  return { locked, attempts: nextCount };
}

export async function resetFailedLoginCount(email: string): Promise<void> {
  await ensureSchema();
  await db
    .update(user)
    .set({ failedLoginCount: 0, lockedUntil: null, updatedAt: new Date() })
    .where(eq(user.email, email.trim().toLowerCase()));
}

export async function isAccountCurrentlyLocked(email: string): Promise<Date | null> {
  await ensureSchema();
  const rows = await db
    .select({ lockedUntil: user.lockedUntil })
    .from(user)
    .where(
      and(
        eq(user.email, email.trim().toLowerCase()),
        gt(user.lockedUntil, new Date())
      )
    )
    .limit(1);
  return rows[0]?.lockedUntil ?? null;
}

export async function recordAuditLog(opts: {
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  ip: string;
}): Promise<void> {
  await ensureSchema();
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: opts.actorId,
    actorEmail: opts.actorEmail,
    actorRole: opts.actorRole,
    action: opts.action,
    targetType: opts.targetType,
    targetId: opts.targetId,
    summary: opts.summary,
    ipAddress: opts.ip,
    createdAt: new Date(),
  });
}

export async function getSentinelSnapshot() {
  await ensureSchema();
  const [events, ips, audits] = await Promise.all([
    db.select().from(securityEvents).orderBy(desc(securityEvents.createdAt)).limit(60),
    db.select().from(blockedIps).orderBy(desc(blockedIps.createdAt)).limit(40),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50),
  ]);
  return { events, blockedIps: ips, auditLogs: audits };
}
