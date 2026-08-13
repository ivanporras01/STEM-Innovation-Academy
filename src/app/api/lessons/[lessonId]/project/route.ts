import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasCourseAccess } from "@/lib/enrollment-access";
import { ensureLessonProjectAssignment } from "@/lib/lessons/lesson-projects";

/** Save the Explorer's in-lesson project as a Submission on that mission. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { lessonId } = await params;

  try {
    const { content } = await request.json();
    if (typeof content !== "string" || content.trim().length < 10) {
      return NextResponse.json({ error: "Write your mission log first" }, { status: 400 });
    }

    const lesson = await db.lesson.findUnique({
      where: { id: lessonId },
      select: { title: true, module: { select: { courseId: true } } },
    });
    if (!lesson) {
      return NextResponse.json({ error: "Mission not found" }, { status: 404 });
    }

    const enrollment = await db.enrollment.findUnique({
      where: {
        userId_courseId: { userId: session.user.id, courseId: lesson.module.courseId },
      },
    });
    if (!hasCourseAccess(enrollment)) {
      return NextResponse.json({ error: "Active enrollment required" }, { status: 403 });
    }

    const assignment = await ensureLessonProjectAssignment({
      courseId: lesson.module.courseId,
      lessonTitle: lesson.title,
    });

    const submission = await db.submission.upsert({
      where: {
        userId_assignmentId: { userId: session.user.id, assignmentId: assignment.id },
      },
      update: { content, status: "SUBMITTED", submittedAt: new Date() },
      create: {
        userId: session.user.id,
        assignmentId: assignment.id,
        content,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, id: submission.id });
  } catch {
    return NextResponse.json({ error: "Failed to save your mission log" }, { status: 500 });
  }
}
