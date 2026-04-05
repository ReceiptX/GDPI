import { NextRequest, NextResponse } from "next/server";
import { limiter } from "@/lib/rate-limit";

export const config = { matcher: ["/api/report"] };

function getRequestIp(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "127.0.0.1";
  }
  return "127.0.0.1";
}

export default async function middleware(req: NextRequest) {
  const ip = getRequestIp(req);
  const { success } = await limiter.limit(ip);
  if (!success) {
    return NextResponse.json({ error: "Too many requests, try again soon." }, { status: 429 });
  }
  return NextResponse.next();
}
