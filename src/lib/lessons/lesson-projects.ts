import { db } from "@/lib/db";

/** Assignment title used for in-lesson project submissions. */
export function lessonProjectTitle(lessonTitle: string): string {
  return `Mission Project · ${lessonTitle}`;
}

/**
 * Find (or create once) the assignment that in-lesson project submissions attach
 * to. Provisioned on submit rather than on render so no page write races.
 */
export async function ensureLessonProjectAssignment(opts: {
  courseId: string;
  lessonTitle: string;
}): Promise<{ id: string }> {
  const title = lessonProjectTitle(opts.lessonTitle);
  const existing = await db.assignment.findFirst({
    where: { courseId: opts.courseId, title },
    select: { id: true },
  });
  if (existing) return existing;

  try {
    return await db.assignment.create({
      data: {
        courseId: opts.courseId,
        title,
        description: `Interactive mission project submitted from “${opts.lessonTitle}”.`,
      },
      select: { id: true },
    });
  } catch {
    // Concurrent first submissions: re-read the row the other request created.
    const created = await db.assignment.findFirst({
      where: { courseId: opts.courseId, title },
      select: { id: true },
    });
    if (created) return created;
    throw new Error(`Could not provision assignment for lesson: ${opts.lessonTitle}`);
  }
}

/** The Explorer's saved project for a mission, if any. */
export async function getLessonProject(opts: {
  userId: string;
  courseId: string;
  lessonTitle: string;
}): Promise<string | null> {
  const assignment = await db.assignment.findFirst({
    where: { courseId: opts.courseId, title: lessonProjectTitle(opts.lessonTitle) },
    select: { id: true },
  });
  if (!assignment) return null;

  const submission = await db.submission.findUnique({
    where: { userId_assignmentId: { userId: opts.userId, assignmentId: assignment.id } },
    select: { content: true },
  });
  return submission?.content ?? null;
}
