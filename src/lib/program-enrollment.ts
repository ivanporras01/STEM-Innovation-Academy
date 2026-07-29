import type { Course, Pathway } from "@prisma/client";
import { getProgramBySlug, NOVA_PROGRAM_CATALOG } from "@/data/courses";
import type { NovaProgram, ProgramVertical } from "@/data/courses/types";
import { getCurriculumForLmsSlug } from "@/data/program-lms";
import { db } from "@/lib/db";
import { ensureCourseProduct } from "@/lib/course-products";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { localizeProgram } from "@/lib/program-locale-copy";
import { seedCourseModules, seedCourseModulesIfEmpty } from "@/lib/seed-program-curriculum";

/** School catalog slug → live LMS mission path slug (when content exists). */
export const SCHOOL_LMS_SLUG: Record<string, string> = {
  "coding-ai": "intro-python-ai",
  "robotics-engineering": "robotics-engineering",
  "iot-smart-systems": "iot-smart-systems",
};

export function courseSlugForProgram(program: NovaProgram): string {
  if (program.vertical === "school") {
    return SCHOOL_LMS_SLUG[program.slug] ?? `nova-school-${program.slug}`;
  }
  return `nova-${program.vertical}-${program.slug}`;
}

function pathwayForProgram(program: NovaProgram): Pathway {
  if (program.vertical === "school") {
    if (program.slug === "robotics-engineering") return "ROBOTICS";
    if (program.slug === "iot-smart-systems") return "IOT";
    return "CODING_AI";
  }
  if (program.slug.includes("robotics")) return "ROBOTICS";
  if (program.slug.includes("iot")) return "IOT";
  return "CODING_AI";
}

/** LMS href after ACTIVE enrollment — always a real learning surface. */
export function lmsHrefForProgram(program: NovaProgram): string {
  if (program.vertical === "school" && SCHOOL_LMS_SLUG[program.slug]) {
    return `/courses/${SCHOOL_LMS_SLUG[program.slug]}`;
  }
  return `/courses/${courseSlugForProgram(program)}`;
}

/**
 * Provisioning writes to the DB, so concurrent callers (page render +
 * generateMetadata, or two visitors hitting the same program) must not race
 * each other into duplicate inserts. Requests for the same course share one
 * in-flight promise per server instance, and every write tolerates P2002.
 */
const inFlightProvisioning = new Map<string, Promise<Course>>();

/**
 * Ensure a purchasable Course + Module/Lesson curriculum exists for any catalog
 * program. Mutates the database — only call this from mutations (POST/actions,
 * seeds, admin tooling), never while rendering a public page.
 */
export async function ensureProgramCourse(program: NovaProgram): Promise<Course> {
  const slug = courseSlugForProgram(program);
  const inFlight = inFlightProvisioning.get(slug);
  if (inFlight) return inFlight;

  const task = provisionProgramCourse(program, slug).finally(() => {
    inFlightProvisioning.delete(slug);
  });
  inFlightProvisioning.set(slug, task);
  return task;
}

async function provisionProgramCourse(program: NovaProgram, slug: string): Promise<Course> {
  const priceCents = program.tuitionUsd * 100;
  const enCopy = localizeProgram(program, "en");

  const courseData = {
    title: enCopy.title,
    description: enCopy.description,
    published: true,
  };

  let course: Course;
  try {
    course = await db.course.upsert({
      where: { slug },
      update: courseData,
      create: {
        slug,
        ...courseData,
        pathway: pathwayForProgram(program),
        level: program.vertical === "college" ? "Career Track" : "Explorer",
      },
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
    course = await db.course.update({ where: { slug }, data: courseData });
  }

  await ensureCourseProduct(course.id, slug, priceCents);

  const curriculum = getCurriculumForLmsSlug(slug);
  if (curriculum) {
    const isPathwayReady = Boolean(SCHOOL_LMS_SLUG[program.slug]);
    if (isPathwayReady) {
      await seedCourseModulesIfEmpty(course.id, curriculum);
    } else {
      await seedCourseModules(course.id, curriculum);
    }
  }

  return course;
}

/** Provisioning context for mutations — creates the Course when missing. */
export async function getProgramEnrollmentContext(programSlug: string) {
  const program = getProgramBySlug(programSlug);
  if (!program) return null;

  const course = await ensureProgramCourse(program);
  const lmsHref = lmsHrefForProgram(program);

  return { program, course, lmsHref };
}

export type ProgramEnrollmentView = {
  program: NovaProgram;
  courseSlug: string;
  /** null until the course is provisioned by an enrollment request. */
  course: Course | null;
  lmsHref: string;
  /** List tuition in cents — catalog is the source of truth. */
  priceCents: number;
};

/**
 * Read-only enrollment context for public pages. Never writes and never throws:
 * the catalog alone is enough to render the enrollment page, so a missing course
 * row or an unreachable database degrades to "not provisioned yet" instead of
 * crashing the route.
 */
export async function getProgramEnrollmentView(
  programSlug: string,
): Promise<ProgramEnrollmentView | null> {
  const program = getProgramBySlug(programSlug);
  if (!program) return null;

  const courseSlug = courseSlugForProgram(program);
  const view: ProgramEnrollmentView = {
    program,
    courseSlug,
    course: null,
    lmsHref: lmsHrefForProgram(program),
    priceCents: program.tuitionUsd * 100,
  };

  try {
    const course = await db.course.findUnique({
      where: { slug: courseSlug },
      include: { product: true },
    });
    if (course) {
      const { product, ...courseRow } = course;
      view.course = courseRow;
      if (product?.priceCents) view.priceCents = product.priceCents;
    }
  } catch (error) {
    console.error(`[enroll] course lookup failed for ${courseSlug}`, error);
  }

  return view;
}

export function getAllEnrollableProgramSlugs(): string[] {
  return NOVA_PROGRAM_CATALOG.map((p) => p.slug);
}

export function enrollPathForProgram(slug: string, locale?: ProgramVertical | "en" | "es") {
  void locale;
  return `/enroll/${slug}`;
}
