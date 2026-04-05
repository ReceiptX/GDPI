import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { readTechSubmissionPhoto } from "@/lib/tech-photo-storage";
import { getTechSubmissionRecord } from "@/lib/tech-submissions";

export const runtime = "nodejs";

type Context = {
  params: Promise<{
    id: string;
    photoId: string;
  }>;
};

export async function GET(req: Request, { params }: Context) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, photoId } = await params;
  const submission = await getTechSubmissionRecord(id);
  if (!submission) {
    return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  }

  const photo = submission.photos.find((entry) => entry.id === photoId);
  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  try {
    const buffer = await readTechSubmissionPhoto(id, photo);
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": photo.type,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch {
    return NextResponse.json({ error: "Photo could not be read" }, { status: 500 });
  }
}
