import { NextResponse } from "next/server";
import type { QaReviewScope, QaReviewStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireQaReviewerId } from "@/lib/qa/session";

const SCOPES: QaReviewScope[] = ["LESSON", "MODULE", "COURSE"];
const STATUSES: QaReviewStatus[] = ["NOTE", "APPROVED", "NEEDS_REVIEW"];

type Body = {
  courseSlug?: string;
  scope?: string;
  status?: string;
  label?: string;
  note?: string;
  moduleId?: string;
  lessonId?: string;
};

/** QA observations recorded during a review run. */
export async function GET(request: Request) {
  const reviewerId = await requireQaReviewerId();
  if (!reviewerId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const courseSlug = new URL(request.url).searchParams.get("slug");
  if (!courseSlug) {
    return NextResponse.json({ error: "slug is required" }, { status: 400 });
  }

  const reviews = await db.qaReview.findMany({
    where: { reviewerId, courseSlug },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ reviews });
}

export async function POST(request: Request) {
  const reviewerId = await requireQaReviewerId();
  if (!reviewerId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const scope = SCOPES.find((value) => value === body.scope);
  const status = STATUSES.find((value) => value === body.status);

  if (!body.courseSlug || !scope || !status) {
    return NextResponse.json(
      { error: "courseSlug, scope and status are required" },
      { status: 400 },
    );
  }

  const course = await db.course.findUnique({
    where: { slug: body.courseSlug },
    select: { id: true, slug: true },
  });
  if (!course) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  const review = await db.qaReview.create({
    data: {
      reviewerId,
      courseId: course.id,
      courseSlug: course.slug,
      moduleId: body.moduleId ?? null,
      lessonId: body.lessonId ?? null,
      scope,
      status,
      label: body.label?.slice(0, 200) ?? null,
      note: body.note?.slice(0, 2000) ?? null,
    },
  });

  return NextResponse.json({ ok: true, review });
}

export async function DELETE(request: Request) {
  const reviewerId = await requireQaReviewerId();
  if (!reviewerId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  await db.qaReview.deleteMany({ where: { id, reviewerId } });
  return NextResponse.json({ ok: true });
}
