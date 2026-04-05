import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { sendSubmissionToTraining } from "@/lib/tech-submissions";

export const runtime = "nodejs";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(req: Request, { params }: Context) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const submission = await sendSubmissionToTraining(id);
  if (!submission) {
    return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  }

  return NextResponse.json({ submission });
}
