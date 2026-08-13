import { db } from "@/lib/db";
import { calculateCourseProgress } from "@/lib/utils";

export type QaLessonNode = {
  id: string;
  title: string;
  type: string;
  duration: number;
  moduleId: string;
  completed: boolean;
  href: string;
};

export type QaModuleNode = {
  id: string;
  title: string;
  order: number;
  lessons: QaLessonNode[];
};

export type QaCourseMap = {
  courseId: string;
  slug: string;
  title: string;
  courseHref: string;
  modules: QaModuleNode[];
  lessons: QaLessonNode[];
  totalLessons: number;
  completedLessons: number;
  percent: number;
  assessmentPassed: boolean;
  certificateCode: string | null;
};

/** Full module/lesson tree of a course with the reviewer's own progress. */
export async function buildQaCourseMap(
  reviewerId: string,
  slug: string,
): Promise<QaCourseMap | null> {
  const course = await db.course.findUnique({
    where: { slug },
    include: {
      modules: {
        orderBy: { order: "asc" },
        include: { lessons: { orderBy: { order: "asc" } } },
      },
    },
  });

  if (!course) return null;

  const progressRecords = await db.lessonProgress.findMany({
    where: {
      userId: reviewerId,
      completed: true,
      lesson: { module: { courseId: course.id } },
    },
    select: { lessonId: true },
  });
  const completedIds = new Set(progressRecords.map((record) => record.lessonId));

  const [passedAttempt, certificate] = await Promise.all([
    db.courseAssessmentAttempt.findFirst({
      where: { userId: reviewerId, courseId: course.id, passed: true },
    }),
    db.certificate.findFirst({
      where: { userId: reviewerId, courseId: course.id, status: "VALID" },
      orderBy: { issuedAt: "desc" },
    }),
  ]);

  const modules: QaModuleNode[] = course.modules.map((mod) => ({
    id: mod.id,
    title: mod.title,
    order: mod.order,
    lessons: mod.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      type: lesson.type,
      duration: lesson.duration,
      moduleId: mod.id,
      completed: completedIds.has(lesson.id),
      href: `/courses/${course.slug}/lessons/${lesson.id}`,
    })),
  }));

  const lessons = modules.flatMap((mod) => mod.lessons);
  const completedLessons = lessons.filter((lesson) => lesson.completed).length;

  return {
    courseId: course.id,
    slug: course.slug,
    title: course.title,
    courseHref: `/courses/${course.slug}`,
    modules,
    lessons,
    totalLessons: lessons.length,
    completedLessons,
    percent: calculateCourseProgress(lessons.length, completedLessons),
    assessmentPassed: Boolean(passedAttempt),
    certificateCode: certificate?.code ?? null,
  };
}
