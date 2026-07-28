"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Eye,
  EyeOff,
  FileDown,
  GripVertical,
  ListTree,
  LogOut,
  Monitor,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  SkipForward,
  Tablet,
  Wand2,
} from "lucide-react";
import type { QaCourseMap } from "@/lib/qa/course-map";
import { setQaClientState, resetQaClientState, useQaClientState } from "@/lib/qa/client-state";
import type { QaViewport } from "@/lib/qa/client-state";
import { cn } from "@/lib/utils";
import { QaCourseMapPanel } from "@/components/qa/qa-course-map-panel";
import { QaReviewPanel } from "@/components/qa/qa-review-panel";

const POSITION_KEY = "nova.qa.toolbar-position";
const TOOLBAR_WIDTH = 340;

type Position = { x: number; y: number };

type CourseContext = { slug: string; lessonId: string | null };

function parseCourseContext(pathname: string): CourseContext | null {
  const match = /^\/courses\/([^/]+)(?:\/lessons\/([^/]+))?/.exec(pathname);
  if (!match) return null;
  return { slug: match[1], lessonId: match[2] ?? null };
}

function clampPosition(position: Position): Position {
  if (typeof window === "undefined") return position;
  return {
    x: Math.min(Math.max(position.x, 8), Math.max(8, window.innerWidth - TOOLBAR_WIDTH - 8)),
    y: Math.min(Math.max(position.y, 8), Math.max(8, window.innerHeight - 72)),
  };
}

function readStoredPosition(): Position | null {
  try {
    const raw = window.localStorage.getItem(POSITION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record: Record<string, unknown> = { ...parsed };
    if (typeof record.x !== "number" || typeof record.y !== "number") return null;
    return { x: record.x, y: record.y };
  } catch {
    return null;
  }
}

const VIEWPORTS: { value: QaViewport; label: string; Icon: typeof Monitor }[] = [
  { value: "desktop", label: "Desktop", Icon: Monitor },
  { value: "tablet", label: "Tablet", Icon: Tablet },
  { value: "mobile", label: "Mobile", Icon: Smartphone },
];

/**
 * Floating Launch QA Mode toolbar. Rendered only for a SUPER_ADMIN with QA Mode
 * active; every action it triggers is re-validated by the QA API routes.
 */
export function QaToolbar({ reviewerName }: { reviewerName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const clientState = useQaClientState();

  const course = useMemo(() => parseCourseContext(pathname), [pathname]);

  const [map, setMap] = useState<QaCourseMap | null>(null);
  const [panel, setPanel] = useState<"map" | "review" | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [position, setPosition] = useState<Position | null>(null);
  const dragOffset = useRef<Position | null>(null);

  const loadMap = useCallback(async () => {
    if (!course) {
      setMap(null);
      return;
    }
    const res = await fetch(`/api/qa/course-map?slug=${encodeURIComponent(course.slug)}`);
    if (!res.ok) {
      setMap(null);
      return;
    }
    setMap(await res.json());
  }, [course]);

  useEffect(() => {
    loadMap();
  }, [loadMap]);

  useEffect(() => {
    setPosition(
      clampPosition(
        readStoredPosition() ?? {
          x: window.innerWidth - TOOLBAR_WIDTH - 16,
          y: Math.max(88, window.innerHeight - 520),
        },
      ),
    );
  }, []);

  useEffect(() => {
    document.documentElement.dataset.qaViewport = clientState.viewport;
    return () => {
      delete document.documentElement.dataset.qaViewport;
    };
  }, [clientState.viewport]);

  useEffect(() => {
    function onMove(event: PointerEvent) {
      if (!dragOffset.current) return;
      setPosition(
        clampPosition({
          x: event.clientX - dragOffset.current.x,
          y: event.clientY - dragOffset.current.y,
        }),
      );
    }
    function onUp() {
      if (!dragOffset.current) return;
      dragOffset.current = null;
      setPosition((current) => {
        if (current) window.localStorage.setItem(POSITION_KEY, JSON.stringify(current));
        return current;
      });
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  const currentLessonIndex = useMemo(() => {
    if (!map || !course?.lessonId) return -1;
    return map.lessons.findIndex((lesson) => lesson.id === course.lessonId);
  }, [map, course?.lessonId]);

  const currentLesson = currentLessonIndex >= 0 ? map?.lessons[currentLessonIndex] : undefined;
  const previousLesson = currentLessonIndex > 0 ? map?.lessons[currentLessonIndex - 1] : undefined;
  const nextLesson =
    map && currentLessonIndex >= 0 && currentLessonIndex < map.lessons.length - 1
      ? map.lessons[currentLessonIndex + 1]
      : undefined;
  const nextIncompleteLesson = map?.lessons.find((lesson) => !lesson.completed);

  async function runAction(label: string, request: () => Promise<Response>) {
    setBusy(true);
    setStatus(`${label}…`);
    try {
      const res = await request();
      const data: { error?: string; certificateCode?: string } = await res
        .json()
        .catch(() => ({}));
      if (!res.ok) {
        setStatus(data.error ?? `${label} failed`);
        return null;
      }
      await loadMap();
      router.refresh();
      setStatus(`${label} done`);
      return data;
    } finally {
      setBusy(false);
    }
  }

  function postProgress(label: string, body: Record<string, string>) {
    return runAction(label, () =>
      fetch("/api/qa/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  }

  async function postCertificate(
    label: string,
    action: "simulate-completion" | "issue-test-certificate",
  ) {
    if (!course) return;
    const data = await runAction(label, () =>
      fetch("/api/qa/certificate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, courseSlug: course.slug }),
      }),
    );
    if (data?.certificateCode) {
      setStatus(`Test certificate ${data.certificateCode}`);
    }
  }

  async function exitQaMode() {
    setBusy(true);
    await fetch("/api/qa/mode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disable" }),
    });
    resetQaClientState();
    delete document.documentElement.dataset.qaViewport;
    router.push("/dashboard/admin");
    router.refresh();
  }

  function jump(href: string) {
    setPanel(null);
    router.push(href);
  }

  if (!position) return null;

  const certificateCode = map?.certificateCode ?? null;
  const groupLabel = "text-[10px] font-bold uppercase tracking-wider text-nova-cyan/80";
  const actionClass =
    "inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/85 transition hover:border-nova-cyan/40 hover:bg-nova-cyan/10 hover:text-nova-cyan-light disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <aside
      aria-label="Launch QA Mode toolbar"
      style={{ left: position.x, top: position.y, width: TOOLBAR_WIDTH }}
      className="fixed z-[200] select-none rounded-2xl border border-nova-cyan/35 bg-nova-abyss/95 shadow-[0_0_40px_rgba(0,212,255,0.18)] backdrop-blur-xl"
    >
      <div
        onPointerDown={(event) => {
          dragOffset.current = {
            x: event.clientX - position.x,
            y: event.clientY - position.y,
          };
        }}
        className="flex cursor-grab items-center gap-2 rounded-t-2xl border-b border-white/10 bg-nova-cyan/10 px-3 py-2 active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4 shrink-0 text-nova-cyan" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-nova-cyan">
            <ShieldCheck className="h-3.5 w-3.5" />
            Launch QA Mode
          </p>
          <p className="truncate text-[10px] text-white/60">{reviewerName} · student view</p>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand QA toolbar" : "Collapse QA toolbar"}
          className="rounded-lg p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={exitQaMode}
          disabled={busy}
          aria-label="Exit Launch QA Mode"
          className="inline-flex items-center gap-1 rounded-lg border border-nova-orange/40 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-nova-orange transition hover:bg-nova-orange/10"
        >
          <LogOut className="h-3 w-3" />
          Exit
        </button>
      </div>

      {!collapsed && (
        <div className="space-y-3 px-3 py-3">
          {panel === "map" && map && (
            <QaCourseMapPanel
              map={map}
              currentLessonId={course?.lessonId ?? null}
              onJump={jump}
              onResetModule={(moduleId) =>
                postProgress("Reset module", { action: "reset-module", moduleId })
              }
              onClose={() => setPanel(null)}
            />
          )}

          {panel === "review" && course && (
            <QaReviewPanel
              courseSlug={course.slug}
              moduleId={currentLesson?.moduleId ?? null}
              lessonId={course.lessonId}
              contextLabel={currentLesson?.title ?? map?.title ?? null}
              onClose={() => setPanel(null)}
            />
          )}

          {!course && (
            <p className="rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-[11px] text-nova-cyan-light/80">
              Navigate to a course to unlock navigation, progress and certificate QA tools.
            </p>
          )}

          {course && (
            <>
              <div>
                <p className={groupLabel}>Navigation</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={actionClass}
                    disabled={!previousLesson}
                    onClick={() => previousLesson && jump(previousLesson.href)}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={!nextLesson}
                    onClick={() => nextLesson && jump(nextLesson.href)}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={!nextIncompleteLesson}
                    onClick={() => nextIncompleteLesson && jump(nextIncompleteLesson.href)}
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Next incomplete
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={!map}
                    onClick={() => setPanel(panel === "map" ? null : "map")}
                  >
                    <ListTree className="h-3.5 w-3.5" />
                    Course map
                  </button>
                </div>
              </div>

              <div>
                <p className={groupLabel}>Progress</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={actionClass}
                    disabled={busy || !course.lessonId}
                    onClick={() =>
                      course.lessonId &&
                      postProgress("Reset lesson", {
                        action: "reset-lesson",
                        lessonId: course.lessonId,
                      })
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Lesson
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={busy || !currentLesson}
                    onClick={() =>
                      currentLesson &&
                      postProgress("Reset module", {
                        action: "reset-module",
                        moduleId: currentLesson.moduleId,
                      })
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Module
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={busy}
                    onClick={() =>
                      postProgress("Reset course", {
                        action: "reset-course",
                        courseSlug: course.slug,
                      })
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Whole course
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={busy}
                    onClick={() =>
                      postProgress("Complete lessons", {
                        action: "complete-course-lessons",
                        courseSlug: course.slug,
                      })
                    }
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Complete lessons
                  </button>
                </div>
                {map && (
                  <p className="mt-1 text-[10px] text-white/50">
                    {map.completedLessons}/{map.totalLessons} lessons · {map.percent}%
                  </p>
                )}
              </div>

              <div>
                <p className={groupLabel}>Assessment</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={cn(
                      actionClass,
                      clientState.showAnswers && "border-nova-cyan/50 text-nova-cyan-light",
                    )}
                    onClick={() => setQaClientState({ showAnswers: !clientState.showAnswers })}
                  >
                    {clientState.showAnswers ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    {clientState.showAnswers ? "Hide answers" : "Show answers"}
                  </button>
                  <button
                    type="button"
                    className={cn(
                      actionClass,
                      clientState.revealExplanations &&
                        "border-nova-cyan/50 text-nova-cyan-light",
                    )}
                    onClick={() =>
                      setQaClientState({
                        revealExplanations: !clientState.revealExplanations,
                      })
                    }
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    Explanations
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    onClick={() =>
                      setQaClientState({
                        showAnswers: true,
                        autoCompleteToken: Date.now(),
                      })
                    }
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Auto complete quiz
                  </button>
                </div>
              </div>

              <div>
                <p className={groupLabel}>Certificate testing</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={actionClass}
                    disabled={busy}
                    onClick={() => postCertificate("Simulate completion", "simulate-completion")}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Simulate completion
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={busy}
                    onClick={() =>
                      postCertificate("Generate test certificate", "issue-test-certificate")
                    }
                  >
                    <Award className="h-3.5 w-3.5" />
                    Test certificate
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={!certificateCode}
                    onClick={() =>
                      certificateCode &&
                      jump(`/dashboard/student/certificates/${certificateCode}`)
                    }
                  >
                    <Award className="h-3.5 w-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={!certificateCode}
                    onClick={() =>
                      certificateCode && jump(`/verify?code=${encodeURIComponent(certificateCode)}`)
                    }
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verify
                  </button>
                  <a
                    href={
                      certificateCode
                        ? `/api/certificates/${encodeURIComponent(certificateCode)}/pdf`
                        : undefined
                    }
                    aria-disabled={!certificateCode}
                    className={cn(actionClass, !certificateCode && "pointer-events-none opacity-40")}
                    download
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF
                  </a>
                </div>
              </div>

              <div>
                <p className={groupLabel}>Course review</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={actionClass}
                    onClick={() => setPanel(panel === "review" ? null : "review")}
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    QA notes &amp; approvals
                  </button>
                </div>
              </div>
            </>
          )}

          <div>
            <p className={groupLabel}>Visual inspection</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {VIEWPORTS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setQaClientState({ viewport: value })}
                  aria-pressed={clientState.viewport === value}
                  className={cn(
                    actionClass,
                    clientState.viewport === value &&
                      "border-nova-cyan/50 bg-nova-cyan/10 text-nova-cyan-light",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {status && <p className="text-[10px] text-nova-cyan-light/70">{status}</p>}
        </div>
      )}
    </aside>
  );
}
