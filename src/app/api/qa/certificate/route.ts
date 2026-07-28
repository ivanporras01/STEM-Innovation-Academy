import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveCertificateLocale } from "@/lib/certificates/locale";
import { issueQaTestCertificate, simulateQaCourseCompletion } from "@/lib/qa/progress";
import { requireQaReviewerId } from "@/lib/qa/session";

type Body = {
  action?: "simulate-completion" | "issue-test-certificate";
  courseSlug?: string;
};

/** Certificate testing actions — always produce TEST-marked certificates. */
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

  if (!body.courseSlug) {
    return NextResponse.json({ error: "courseSlug is required" }, { status: 400 });
  }

  const course = await db.course.findUnique({
    where: { slug: body.courseSlug },
    select: { id: true, slug: true },
  });
  if (!course) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  const locale = resolveCertificateLocale(course.slug);

  const result =
    body.action === "issue-test-certificate"
      ? await issueQaTestCertificate(reviewerId, course.id, locale)
      : body.action === "simulate-completion"
        ? await simulateQaCourseCompletion(reviewerId, course.id, locale)
        : { ok: false as const, error: "Unsupported action" };

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, certificateCode: result.certificateCode });
}
