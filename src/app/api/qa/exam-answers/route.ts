import { NextResponse } from "next/server";
import { FINAL_EXAM_QUESTIONS } from "@/lib/certificates/final-exam";
import { requireQaReviewerId } from "@/lib/qa/session";

/** Final-exam answer key. Never exposed outside Launch QA Mode. */
export async function GET() {
  const reviewerId = await requireQaReviewerId();
  if (!reviewerId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    answers: FINAL_EXAM_QUESTIONS.map((question) => ({
      id: question.id,
      correctIndex: question.correctIndex,
      explanation: question.explanation ?? null,
    })),
  });
}
