import { FIRST_PYTHON_MISSION_KEY } from "@/lib/lessons/first-python-mission";

/**
 * Missions that replace their reading content with a hands-on interactive
 * experience. Keyed by LMS course slug + mission title so no schema change is
 * needed; missions without an entry keep rendering their markdown.
 */
const INTERACTIVE_LESSONS: Record<string, string> = {
  "intro-python-ai::Mission Brief: Your Code Awakens": FIRST_PYTHON_MISSION_KEY,
};

export function getInteractiveLessonKey(
  courseSlug: string,
  lessonTitle: string,
): string | null {
  return INTERACTIVE_LESSONS[`${courseSlug}::${lessonTitle}`] ?? null;
}
