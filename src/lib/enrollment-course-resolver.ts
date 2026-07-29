import type { Course } from "@prisma/client";
import { db } from "@/lib/db";
import { ensureProgramCourse } from "@/lib/program-enrollment";
import { getProgramBySlug } from "@/data/courses";

type ResolveInput = {
  /** LMS course id, when the page already knew it. */
  courseId?: unknown;
  /** Catalog program slug, used when the course was never provisioned. */
  programSlug?: unknown;
};

/**
 * Resolve the published LMS Course a checkout/enrollment request targets.
 *
 * Public pages render read-only, so the course row may not exist yet for a
 * catalog program. Mutations resolve it here and provision it on demand — this
 * is the only place a visitor-triggered write creates course content.
 */
export async function resolveEnrollableCourse({
  courseId,
  programSlug,
}: ResolveInput): Promise<Course | null> {
  if (typeof courseId === "string" && courseId.length > 0) {
    const course = await db.course.findUnique({
      where: { id: courseId, published: true },
    });
    if (course) return course;
  }

  if (typeof programSlug !== "string" || programSlug.length === 0) return null;

  const program = getProgramBySlug(programSlug);
  if (!program) return null;

  return ensureProgramCourse(program);
}
