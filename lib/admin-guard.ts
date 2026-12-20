import { NextResponse } from "next/server";
import { getSessionFromRequest, type PlaneriaSessionUser } from "./auth";
import {
  extractRequestMeta,
  logSecurityEvent,
  sentinelInspectRequest,
} from "./sentinel-ids";

export async function requireAdminOrStaff(
  req: Request,
  payloadText?: string
): Promise<
  | { ok: true; user: PlaneriaSessionUser; ip: string; ua: string }
  | { ok: false; response: NextResponse }
> {
  const guard = await sentinelInspectRequest(req, {
    rateBucket: "admin-api",
    maxRequests: 120,
    windowMs: 60_000,
    payloadText,
  });

  if (!guard.ok) {
    return {
      ok: false,
      response: NextResponse.json({ error: guard.error }, { status: guard.status }),
    };
  }

  const user = await getSessionFromRequest(req.headers);
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    const { ip, ua, path } = extractRequestMeta(req);
    await logSecurityEvent({
      eventType: "ADMIN_PROBE",
      severity: "HIGH",
      ip,
      ua,
      path,
      email: user?.email,
      userId: user?.id,
      ruleTriggered: "UNAUTHORIZED_ADMIN_API_ACCESS",
      payloadExcerpt: `Role=${user?.role || "anonymous"} attempted ${req.method} ${path}`,
      blocked: true,
    });
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Admin or staff authorization required." },
        { status: user ? 403 : 401 }
      ),
    };
  }

  return { ok: true, user, ip: guard.ip, ua: guard.ua };
}
