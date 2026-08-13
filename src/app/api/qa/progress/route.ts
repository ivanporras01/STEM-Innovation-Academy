import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  completeQaCourseLessons,
  ensureQaEnrollment,
  resetQaCourseProgress,
  resetQaLessonProgress,
  resetQaModuleProgress,
} from "@/lib/qa/progress";
import { requireQaReviewerId } from "@/lib/qa/session";

type QaProgressAction =
  | "reset-lesson"
  | "reset-module"
  | "reset-course"
  | "complete-course-lessons";

type Body = {
  action?: QaProgressAction;
  lessonId?: string;
  moduleId?: string;
  courseSlug?: string;
};

async function courseIdForSlug(slug: string): Promise<string | null> {
  const course = await db.course.findUnique({ where: { slug }, select: { id: true } });
  return course?.id ?? null;
}

/** Progress controls of the QA toolbar: reset lesson / module / course. */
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

  switch (body.action) {
    case "reset-lesson": {
      if (!body.lessonId) {
        return NextResponse.json({ error: "lessonId is required" }, { status: 400 });
      }
      await resetQaLessonProgress(reviewerId, body.lessonId);
      return NextResponse.json({ ok: true });
    }
    case "reset-module": {
      if (!body.moduleId) {
        return NextResponse.json({ error: "moduleId is required" }, { status: 400 });
      }
      await resetQaModuleProgress(reviewerId, body.moduleId);
      return NextResponse.json({ ok: true });
    }
    case "reset-course":
    case "complete-course-lessons": {
      if (!body.courseSlug) {
        return NextResponse.json({ error: "courseSlug is required" }, { status: 400 });
      }
      const courseId = await courseIdForSlug(body.courseSlug);
      if (!courseId) {
        return NextResponse.json({ error: "Course not found" }, { status: 404 });
      }

      if (body.action === "reset-course") {
        await resetQaCourseProgress(reviewerId, courseId);
        return NextResponse.json({ ok: true });
      }

      await ensureQaEnrollment(reviewerId, courseId);
      const completed = await completeQaCourseLessons(reviewerId, courseId);
      return NextResponse.json({ ok: true, completed });
    }
    default:
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  }
}
