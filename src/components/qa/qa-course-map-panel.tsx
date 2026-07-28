"use client";

import { CheckCircle2, Circle, X } from "lucide-react";
import type { QaCourseMap } from "@/lib/qa/course-map";
import { cn, lessonTypeLabels } from "@/lib/utils";

type Props = {
  map: QaCourseMap;
  currentLessonId: string | null;
  onJump: (href: string) => void;
  onResetModule: (moduleId: string) => void;
  onClose: () => void;
};

/** Full module/lesson index — lets a reviewer jump anywhere in the course. */
export function QaCourseMapPanel({
  map,
  currentLessonId,
  onJump,
  onResetModule,
  onClose,
}: Props) {
  return (
    <div className="flex max-h-[60vh] w-full flex-col overflow-hidden rounded-xl border border-nova-cyan/25 bg-nova-abyss/95">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-white">{map.title}</p>
          <p className="text-[11px] text-nova-cyan-light/70">
            {map.completedLessons}/{map.totalLessons} lessons · {map.percent}%
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close course map"
          className="rounded-lg p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {map.modules.map((mod) => (
          <section key={mod.id} className="mb-3">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-nova-cyan">
                {mod.order}. {mod.title}
              </p>
              <button
                type="button"
                onClick={() => onResetModule(mod.id)}
                className="shrink-0 text-[10px] font-semibold text-white/50 transition hover:text-nova-orange"
              >
                Reset module
              </button>
            </div>
            <ul className="space-y-0.5">
              {mod.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <button
                    type="button"
                    onClick={() => onJump(lesson.href)}
                    className={cn(
                      "flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/10",
                      lesson.id === currentLessonId && "bg-nova-cyan/15",
                    )}
                  >
                    {lesson.completed ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-nova-green" />
                    ) : (
                      <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-xs text-white">{lesson.title}</span>
                      <span className="block text-[10px] text-nova-cyan-light/60">
                        {lessonTypeLabels[lesson.type] ?? lesson.type} · {lesson.duration} min
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
