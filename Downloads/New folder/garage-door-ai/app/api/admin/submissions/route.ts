import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { listTechSubmissions } from "@/lib/tech-submissions";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const rawLimit = Number(searchParams.get("limit") || 100);
  const limit = Number.isFinite(rawLimit) ? rawLimit : 100;

  const submissions = await listTechSubmissions(limit);
  return NextResponse.json({ submissions });
}
