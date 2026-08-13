"use client";

import { useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { PythonConsole } from "@/components/lessons/python-console";
import { CompleteLessonButton } from "@/components/courses/complete-lesson-button";
import {
  BUILD_STARTER,
  DEBUG_STARTER,
  EXAMPLE_CODE,
  PREDICTION_QUESTION,
  TRY_STARTER,
  checkBuildStep,
  checkDebugStep,
  checkTryStep,
} from "@/lib/lessons/first-python-mission";

type StepKey = "learn" | "example" | "try" | "check" | "debug" | "build" | "submit";

const STEPS: { key: StepKey; label: string }[] = [
  { key: "learn", label: "Learn" },
  { key: "example", label: "Example" },
  { key: "try", label: "Try" },
  { key: "check", label: "Check" },
  { key: "debug", label: "Debug" },
  { key: "build", label: "Build" },
  { key: "submit", label: "Submit" },
];

export function FirstPythonMissionLesson({
  lessonId,
  completed,
  savedProject,
}: {
  lessonId: string;
  completed: boolean;
  savedProject: string | null;
}) {
  const [done, setDone] = useState<Record<StepKey, boolean>>({
    learn: false,
    example: false,
    try: false,
    check: false,
    debug: false,
    build: false,
    submit: Boolean(savedProject),
  });
  const [answer, setAnswer] = useState<string | null>(null);
  const [buildCode, setBuildCode] = useState(savedProject ?? BUILD_STARTER);
  const [submitState, setSubmitState] = useState<"idle" | "saving" | "saved" | "error">(
    savedProject ? "saved" : "idle",
  );
  const [submitMessage, setSubmitMessage] = useState("");

  function markDone(step: StepKey) {
    setDone((current) => (current[step] ? current : { ...current, [step]: true }));
  }

  async function handleSubmit() {
    setSubmitState("saving");
    setSubmitMessage("");

    try {
      const res = await fetch(`/api/lessons/${lessonId}/project`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: buildCode }),
      });
      const data = await res.json();

      if (res.ok) {
        markDone("submit");
        setSubmitState("saved");
        setSubmitMessage("Mission log delivered to Mission Control and saved to your record.");
        return;
      }
      setSubmitState("error");
      setSubmitMessage(data?.error ?? "Could not save your mission log. Try again.");
    } catch {
      setSubmitState("error");
      setSubmitMessage("Could not save your mission log. Try again.");
    }
  }

  const answered = answer !== null;
  const answerCorrect = answer === PREDICTION_QUESTION.correctId;
  const buildReady = done.build;

  return (
    <div className="space-y-8">
      {/* Objective + step rail */}
      <section className="nova-glass-card border-nova-cyan/25">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-nova-cyan">
          Mission objective
        </p>
        <h2 className="mt-2 text-xl font-black text-white">
          Make a machine speak back to you — in Python.
        </h2>
        <p className="mt-2 text-sm text-nova-cyan-light/85">
          You will send your first signal to Mission Control, store data in variables, predict what
          Python does, repair a broken launch report, then build and submit your own mission log.
          Everything runs right here — no install needed.
        </p>
        <ol className="mt-4 flex flex-wrap gap-2" aria-label="Mission steps">
          {STEPS.map((step, index) => (
            <li
              key={step.key}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                done[step.key]
                  ? "border-nova-green/40 bg-nova-green/10 text-nova-green"
                  : "border-white/15 bg-white/5 text-white/70"
              }`}
            >
              {done[step.key] ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Circle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="sr-only">{done[step.key] ? "Completed step" : "Pending step"}</span>
              {index + 1}. {step.label}
            </li>
          ))}
        </ol>
      </section>

      {/* 1 — Learn */}
      <MissionSection
        step="1"
        title="Learn: three tools, that's all"
        intro="Python does exactly what you write, line by line, top to bottom."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              title: "print()",
              body: "Sends text to the console. Whatever is inside the quotes is what Mission Control sees.",
              code: 'print("Explorer online")',
            },
            {
              title: "variables",
              body: "A name that holds a value so you can reuse it later.",
              code: 'call_sign = "Vega"',
            },
            {
              title: "f-strings",
              body: "Drop a variable inside text with { } — the f before the quote turns it on.",
              code: 'print(f"Explorer {call_sign} online")',
            },
          ].map((card) => (
            <div key={card.title} className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="font-mono text-sm font-bold text-nova-cyan">{card.title}</p>
              <p className="mt-1 text-sm text-nova-cyan-light/80">{card.body}</p>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-cyan-100">
                {card.code}
              </pre>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => markDone("learn")} className="nova-btn-secondary mt-4 text-sm">
          Got it — next
        </button>
      </MissionSection>

      {/* 2 — Example */}
      <MissionSection
        step="2"
        title="Example: watch it run"
        intro="Read the three lines, then run them. Line 2 stores a value; line 4 pulls it back into the text."
      >
        <PythonConsole
          fileName="example.py"
          label="Example Python program (read only)"
          starter={EXAMPLE_CODE}
          readOnly
          runLabel="Run example"
          onPass={() => markDone("example")}
        />
      </MissionSection>

      {/* 3 — Try */}
      <MissionSection
        step="3"
        title="Try: send your own signal"
        intro="Put your call sign in the variable and make the console print “Explorer <call sign> online” using an f-string."
      >
        <PythonConsole
          fileName="first_signal.py"
          label="Your Python program for the Try step"
          starter={TRY_STARTER}
          check={checkTryStep}
          runLabel="Run & check"
          onPass={() => markDone("try")}
        />
      </MissionSection>

      {/* 4 — Check */}
      <MissionSection
        step="4"
        title="Check: predict the output"
        intro={PREDICTION_QUESTION.prompt}
      >
        <pre className="mb-4 overflow-x-auto rounded-xl bg-black/40 px-4 py-3 font-mono text-sm text-cyan-100">
          {PREDICTION_QUESTION.code}
        </pre>
        <fieldset className="space-y-2">
          <legend className="sr-only">Choose the console output</legend>
          {PREDICTION_QUESTION.options.map((option) => {
            const selected = answer === option.id;
            const isCorrect = option.id === PREDICTION_QUESTION.correctId;
            const tone = !selected
              ? "border-white/15 bg-white/5 text-white/80 hover:border-nova-cyan/40"
              : isCorrect
                ? "border-nova-green/50 bg-nova-green/10 text-nova-green"
                : "border-nova-orange/50 bg-nova-orange/10 text-nova-orange";
            return (
              <label
                key={option.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition ${tone}`}
              >
                <input
                  type="radio"
                  name="prediction"
                  value={option.id}
                  checked={selected}
                  onChange={() => {
                    setAnswer(option.id);
                    if (option.id === PREDICTION_QUESTION.correctId) markDone("check");
                  }}
                  className="mt-0.5 accent-nova-cyan"
                />
                <span className="font-mono">{option.label}</span>
              </label>
            );
          })}
        </fieldset>
        {answered && (
          <p
            aria-live="polite"
            className={`mt-3 rounded-xl border px-4 py-3 text-sm ${
              answerCorrect
                ? "border-nova-green/40 bg-nova-green/10 text-nova-green"
                : "border-nova-orange/40 bg-nova-orange/10 text-nova-orange"
            }`}
          >
            <strong>{answerCorrect ? "Correct. " : "Try again. "}</strong>
            {PREDICTION_QUESTION.explanations[answer!]}
          </p>
        )}
      </MissionSection>

      {/* 5 — Debug */}
      <MissionSection
        step="5"
        title="Debug: repair the launch report"
        intro="Three bugs, three different kinds. Run it, read the traceback, fix one bug at a time until both report lines print."
      >
        <PythonConsole
          fileName="launch_report.py"
          label="Broken Python program to debug"
          starter={DEBUG_STARTER}
          check={checkDebugStep}
          runLabel="Run & check"
          onPass={() => markDone("debug")}
        />
      </MissionSection>

      {/* 6 — Build */}
      <MissionSection
        step="6"
        title="Build: your 4-line mission log"
        intro="Exactly four running lines: two variables, two printed report lines using f-strings. Make it yours."
      >
        <PythonConsole
          fileName="mission_log.py"
          label="Your 4-line mission log project"
          starter={buildCode}
          check={checkBuildStep}
          runLabel="Run & check"
          onCodeChange={setBuildCode}
          onPass={(code) => {
            setBuildCode(code);
            markDone("build");
          }}
        />
      </MissionSection>

      {/* 7 — Submit + complete */}
      <MissionSection
        step="7"
        title="Submit: deliver it to Mission Control"
        intro="Submitting saves your mission log to your Explorer record so your mentor can read it."
      >
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!buildReady || submitState === "saving"}
            className="nova-btn-primary disabled:opacity-50"
          >
            {submitState === "saving"
              ? "Saving..."
              : submitState === "saved"
                ? "Submit again"
                : "Submit mission log"}
          </button>
          {!buildReady && (
            <p className="text-sm text-nova-cyan-light/70">
              Pass the Build check first — that keeps your submitted log working code.
            </p>
          )}
        </div>

        {submitMessage && (
          <p
            aria-live="polite"
            className={`mt-3 rounded-xl border px-4 py-3 text-sm ${
              submitState === "error"
                ? "border-red-400/40 bg-red-500/10 text-red-300"
                : "border-nova-green/40 bg-nova-green/10 text-nova-green"
            }`}
          >
            {submitMessage}
          </p>
        )}

        {savedProject && submitState !== "saving" && (
          <p className="mt-3 text-sm text-nova-cyan-light/70">
            A previous mission log is already on file — submitting replaces it.
          </p>
        )}

        <div className="mt-6 border-t border-white/10 pt-6">
          <p className="mb-3 text-sm text-nova-cyan-light/85">
            {done.submit
              ? "Mission log delivered. Mark the mission complete to bank your progress."
              : "Finish the steps above, then mark the mission complete."}
          </p>
          <CompleteLessonButton lessonId={lessonId} completed={completed} />
        </div>
      </MissionSection>
    </div>
  );
}

function MissionSection({
  step,
  title,
  intro,
  children,
}: {
  step: string;
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <section className="nova-glass-card">
      <div className="mb-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-nova-cyan">Step {step}</p>
        <h3 className="mt-1 text-lg font-bold text-white">{title}</h3>
        <p className="mt-1 text-sm text-nova-cyan-light/85">{intro}</p>
      </div>
      {children}
    </section>
  );
}
