import { NextResponse } from "next/server";
import { buildQaCourseMap } from "@/lib/qa/course-map";
import { requireQaReviewerId } from "@/lib/qa/session";

/** Course map (modules + lessons + reviewer progress) for the QA toolbar. */
export async function GET(request: Request) {
  const reviewerId = await requireQaReviewerId();
  if (!reviewerId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) {
    return NextResponse.json({ error: "slug is required" }, { status: 400 });
  }

  const map = await buildQaCourseMap(reviewerId, slug);
  if (!map) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  return NextResponse.json(map);
}
