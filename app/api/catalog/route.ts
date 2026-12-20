import { NextResponse, connection } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getFullCatalog } from "@/lib/store-queries";
import { sentinelInspectRequest } from "@/lib/sentinel-ids";

export async function GET(request: Request) {
  await connection();
  const guard = await sentinelInspectRequest(request, {
    rateBucket: "catalog",
    maxRequests: 120,
    windowMs: 60_000,
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const user = await getSessionFromRequest(request.headers);
  const data = await getFullCatalog({ userId: user?.id });
  return NextResponse.json(data);
}
