import { db } from "@/lib/db";
import { issueCertificate } from "@/lib/certificates/issue-certificate";
import { isQaTestCertificate } from "@/lib/qa/certificate-flag";
import {
  QA_SUBMISSION_CONTENT,
  QA_TEST_CERTIFICATE_FLAG,
} from "@/lib/qa/constants";

export type QaActionResult =
  | { ok: true; certificateCode?: string }
  | { ok: false; error: string };

/**
 * Give the reviewer student-level access to the course under review.
 * QA enrollments are institutional so they never enter the payment funnel.
 */
export async function ensureQaEnrollment(reviewerId: string, courseId: string) {
  return db.enrollment.upsert({
    where: { userId_courseId: { userId: reviewerId, courseId } },
    update: { status: "INSTITUTIONAL" },
    create: { userId: reviewerId, courseId, status: "INSTITUTIONAL" },
  });
}

/** Grant QA access to a course by slug. Returns null when the slug is unknown. */
export async function ensureQaCourseAccessBySlug(reviewerId: string, slug: string) {
  const course = await db.course.findUnique({ where: { slug }, select: { id: true } });
  if (!course) return null;
  return ensureQaEnrollment(reviewerId, course.id);
}

export async function resetQaLessonProgress(reviewerId: string, lessonId: string) {
  await db.lessonProgress.deleteMany({ where: { userId: reviewerId, lessonId } });
}

export async function resetQaModuleProgress(reviewerId: string, moduleId: string) {
  await db.lessonProgress.deleteMany({
    where: { userId: reviewerId, lesson: { moduleId } },
  });
}

/** Wipe every QA artifact for a course: progress, attempts and test certificates. */
export async function resetQaCourseProgress(reviewerId: string, courseId: string) {
  const testCertificates = await db.certificate.findMany({
    where: { userId: reviewerId, courseId },
    select: { id: true, metadata: true },
  });
  const testCertificateIds = testCertificates
    .filter((certificate) => isQaTestCertificate(certificate.metadata))
    .map((certificate) => certificate.id);

  await db.$transaction([
    db.lessonProgress.deleteMany({
      where: { userId: reviewerId, lesson: { module: { courseId } } },
    }),
    db.courseAssessmentAttempt.deleteMany({ where: { userId: reviewerId, courseId } }),
    db.certificate.deleteMany({ where: { id: { in: testCertificateIds } } }),
    db.submission.deleteMany({
      where: { userId: reviewerId, assignment: { courseId }, content: QA_SUBMISSION_CONTENT },
    }),
    db.enrollment.updateMany({
      where: { userId: reviewerId, courseId },
      data: { completedAt: null },
    }),
  ]);
}

/** Mark every lesson of the course complete for the reviewer. */
export async function completeQaCourseLessons(reviewerId: string, courseId: string) {
  const lessons = await db.lesson.findMany({
    where: { module: { courseId } },
    select: { id: true },
  });

  for (const lesson of lessons) {
    await db.lessonProgress.upsert({
      where: { userId_lessonId: { userId: reviewerId, lessonId: lesson.id } },
      update: { completed: true, completedAt: new Date() },
      create: {
        userId: reviewerId,
        lessonId: lesson.id,
        completed: true,
        completedAt: new Date(),
      },
    });
  }

  return lessons.length;
}

async function submitQaAssignments(reviewerId: string, courseId: string) {
  const assignments = await db.assignment.findMany({
    where: { courseId },
    select: { id: true },
  });

  for (const assignment of assignments) {
    await db.submission.upsert({
      where: { userId_assignmentId: { userId: reviewerId, assignmentId: assignment.id } },
      update: { status: "SUBMITTED", submittedAt: new Date() },
      create: {
        userId: reviewerId,
        assignmentId: assignment.id,
        content: QA_SUBMISSION_CONTENT,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
    });
  }
}

/** Record a passing final-assessment attempt without going through the exam UI. */
async function recordQaPassingAttempt(reviewerId: string, courseId: string) {
  const existing = await db.courseAssessmentAttempt.findFirst({
    where: { userId: reviewerId, courseId, passed: true },
  });
  if (existing) return;

  await db.courseAssessmentAttempt.deleteMany({ where: { userId: reviewerId, courseId } });
  await db.courseAssessmentAttempt.create({
    data: {
      userId: reviewerId,
      courseId,
      attemptNumber: 1,
      scorePercent: 100,
      passed: true,
    },
  });
}

/** Issue a clearly-marked test certificate for the reviewer. */
export async function issueQaTestCertificate(
  reviewerId: string,
  courseId: string,
  locale?: string,
): Promise<QaActionResult> {
  const enrollment = await ensureQaEnrollment(reviewerId, courseId);

  const result = await issueCertificate({
    userId: reviewerId,
    courseId,
    enrollmentId: enrollment.id,
    locale,
    adminOverride: true,
    metadata: {
      [QA_TEST_CERTIFICATE_FLAG]: true,
      issuedByQaReviewerId: reviewerId,
      issuedAt: new Date().toISOString(),
    },
  });

  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, certificateCode: result.certificate.code };
}

/**
 * Full completion simulation: enroll, complete lessons, submit evidence, pass
 * the final assessment and issue a test certificate.
 */
export async function simulateQaCourseCompletion(
  reviewerId: string,
  courseId: string,
  locale?: string,
): Promise<QaActionResult> {
  await ensureQaEnrollment(reviewerId, courseId);
  await completeQaCourseLessons(reviewerId, courseId);
  await submitQaAssignments(reviewerId, courseId);
  await recordQaPassingAttempt(reviewerId, courseId);

  return issueQaTestCertificate(reviewerId, courseId, locale);
}
