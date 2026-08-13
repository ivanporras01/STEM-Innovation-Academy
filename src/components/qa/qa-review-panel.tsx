"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import type { QaReviewScope, QaReviewStatus } from "@prisma/client";

type QaReviewRecord = {
  id: string;
  scope: QaReviewScope;
  status: QaReviewStatus;
  label: string | null;
  note: string | null;
  createdAt: string;
};

type Props = {
  courseSlug: string;
  moduleId: string | null;
  lessonId: string | null;
  contextLabel: string | null;
  onClose: () => void;
};

const STATUS_STYLES: Record<QaReviewStatus, string> = {
  NOTE: "border-white/20 text-white/80",
  APPROVED: "border-nova-green/40 text-nova-green",
  NEEDS_REVIEW: "border-nova-orange/40 text-nova-orange",
};

const STATUS_LABELS: Record<QaReviewStatus, string> = {
  NOTE: "Note",
  APPROVED: "Approved",
  NEEDS_REVIEW: "Needs review",
};

/** QA observations recorded during a review run — stored apart from student data. */
export function QaReviewPanel({
  courseSlug,
  moduleId,
  lessonId,
  contextLabel,
  onClose,
}: Props) {
  const [reviews, setReviews] = useState<QaReviewRecord[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/qa/reviews?slug=${encodeURIComponent(courseSlug)}`);
    if (!res.ok) {
      setError("Could not load QA notes.");
      return;
    }
    const data: { reviews: QaReviewRecord[] } = await res.json();
    setReviews(data.reviews);
  }, [courseSlug]);

  useEffect(() => {
    load();
  }, [load]);

  async function record(scope: QaReviewScope, status: QaReviewStatus) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/qa/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseSlug,
          scope,
          status,
          label: contextLabel,
          note: note.trim() || undefined,
          moduleId: scope === "COURSE" ? undefined : moduleId,
          lessonId: scope === "LESSON" ? lessonId : undefined,
        }),
      });
      if (!res.ok) {
        const data: { error?: string } = await res.json();
        setError(data.error ?? "Could not save the QA note.");
        return;
      }
      setNote("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    await fetch(`/api/qa/reviews?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  const buttonClass =
    "rounded-lg border px-2 py-1 text-[11px] font-semibold transition disabled:opacity-50";

  return (
    <div className="flex max-h-[60vh] w-full flex-col overflow-hidden rounded-xl border border-nova-cyan/25 bg-nova-abyss/95">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white">QA review panel</p>
          <p className="truncate text-[11px] text-nova-cyan-light/70">
            {contextLabel ?? courseSlug}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close QA review panel"
          className="rounded-lg p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-white/10 px-3 py-2">
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          placeholder="Observation for this lesson, module or course…"
          className="w-full rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-nova-cyan/50 focus:outline-none"
        />
        {error && <p className="mt-1 text-[11px] text-red-300">{error}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={busy || !note.trim()}
            onClick={() => record(lessonId ? "LESSON" : "COURSE", "NOTE")}
            className={`${buttonClass} border-white/20 text-white/85 hover:bg-white/10`}
          >
            Add note
          </button>
          <button
            type="button"
            disabled={busy || !lessonId}
            onClick={() => record("LESSON", "APPROVED")}
            className={`${buttonClass} border-nova-green/40 text-nova-green hover:bg-nova-green/10`}
          >
            Lesson approved
          </button>
          <button
            type="button"
            disabled={busy || !lessonId}
            onClick={() => record("LESSON", "NEEDS_REVIEW")}
            className={`${buttonClass} border-nova-orange/40 text-nova-orange hover:bg-nova-orange/10`}
          >
            Lesson needs review
          </button>
          <button
            type="button"
            disabled={busy || !moduleId}
            onClick={() => record("MODULE", "APPROVED")}
            className={`${buttonClass} border-nova-green/40 text-nova-green hover:bg-nova-green/10`}
          >
            Module approved
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => record("COURSE", "APPROVED")}
            className={`${buttonClass} border-nova-cyan/40 text-nova-cyan-light hover:bg-nova-cyan/10`}
          >
            Course approved
          </button>
        </div>
      </div>

      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
        {reviews.length === 0 && (
          <li className="py-4 text-center text-[11px] text-white/50">No QA notes yet.</li>
        )}
        {reviews.map((review) => (
          <li
            key={review.id}
            className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[review.status]}`}
              >
                {STATUS_LABELS[review.status]} · {review.scope.toLowerCase()}
              </span>
              <button
                type="button"
                onClick={() => remove(review.id)}
                aria-label="Delete QA note"
                className="text-white/40 transition hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            {review.label && (
              <p className="mt-1 truncate text-[11px] font-medium text-white">{review.label}</p>
            )}
            {review.note && (
              <p className="mt-0.5 whitespace-pre-line text-[11px] text-nova-cyan-light/80">
                {review.note}
              </p>
            )}
            <p className="mt-1 text-[10px] text-white/40">
              {new Date(review.createdAt).toLocaleString()}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
