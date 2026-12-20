import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SUSPICIOUS_QUERY_RE =
  /(\bunion\b\s+select\b|<script\b|\.\.[/\\]\.\.[/\\]|waitfor\s+delay)/i;

export function proxy(request: NextRequest) {
  const fullUrl = request.nextUrl.toString();

  // Lightweight edge Sentinel IDS signature guard on incoming URL/query
  let decoded;
  try { decoded = decodeURIComponent(fullUrl); } catch { return new NextResponse(null,{status:400}); }
  const origin = request.headers.get("origin");
  if (!["GET","HEAD","OPTIONS"].includes(request.method) && origin && origin !== request.nextUrl.origin && origin !== process.env.BETTER_AUTH_URL) {
    return NextResponse.json({error:"Origin not allowed"},{status:403});
  }
  if (SUSPICIOUS_QUERY_RE.test(decoded)) {
    return NextResponse.json(
      { error: "Blocked by Planeria Sentinel IDS edge signature inspection." },
      { status: 403 }
    );
  }

  const response = NextResponse.next();
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Sentinel-IDS", "active");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|catalog/).*)"],
};
