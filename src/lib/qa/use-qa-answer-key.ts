"use client";

import { useEffect, useState } from "react";
import { useQaClientState, useQaMode } from "@/lib/qa/client-state";

export type QaAnswerKeyEntry = { correctIndex: number; explanation: string | null };

export type QaAssessmentHelpers = {
  active: boolean;
  showAnswers: boolean;
  revealExplanations: boolean;
  autoCompleteToken: number;
  answerKey: Record<string, QaAnswerKeyEntry>;
};

/**
 * Final-exam answer key for Launch QA Mode. Fetched only when a SUPER_ADMIN
 * asks for it inside QA Mode; the endpoint rejects every other caller.
 */
export function useQaAssessmentHelpers(): QaAssessmentHelpers {
  const { active } = useQaMode();
  const { showAnswers, revealExplanations, autoCompleteToken } = useQaClientState();
  const [answerKey, setAnswerKey] = useState<Record<string, QaAnswerKeyEntry>>({});

  const wanted = active && (showAnswers || revealExplanations || autoCompleteToken > 0);

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;

    (async () => {
      const res = await fetch("/api/qa/exam-answers");
      if (!res.ok) return;
      const data: { answers: { id: string; correctIndex: number; explanation: string | null }[] } =
        await res.json();
      if (cancelled) return;
      setAnswerKey(
        Object.fromEntries(
          data.answers.map((answer) => [
            answer.id,
            { correctIndex: answer.correctIndex, explanation: answer.explanation },
          ]),
        ),
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [wanted]);

  return {
    active,
    showAnswers: active && showAnswers,
    revealExplanations: active && revealExplanations,
    autoCompleteToken: active ? autoCompleteToken : 0,
    answerKey,
  };
}
