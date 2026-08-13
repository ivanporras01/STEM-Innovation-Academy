"use client";

import { useId, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { runPython, type RunResult } from "@/lib/lessons/python-sandbox";
import type { CheckResult } from "@/lib/lessons/first-python-mission";

type Props = {
  fileName: string;
  label: string;
  starter: string;
  /** Omit to get a plain "run it and read the output" console. */
  check?: (code: string, result: RunResult) => CheckResult;
  runLabel?: string;
  readOnly?: boolean;
  onPass?: (code: string) => void;
  onCodeChange?: (code: string) => void;
  minRows?: number;
};

/** Editable Python pane with a working Run button and a Mission Control console. */
export function PythonConsole({
  fileName,
  label,
  starter,
  check,
  runLabel = "Run code",
  readOnly = false,
  onPass,
  onCodeChange,
  minRows = 6,
}: Props) {
  const editorId = useId();
  const [code, setCode] = useState(starter);
  const [result, setResult] = useState<RunResult | null>(null);
  const [checkResult, setCheckResult] = useState<CheckResult | null>(null);
  const [ran, setRan] = useState(false);

  function handleRun() {
    const runResult = runPython(code);
    setResult(runResult);
    setRan(true);

    if (check) {
      const outcome = check(code, runResult);
      setCheckResult(outcome);
      if (outcome.passed) onPass?.(code);
    } else if (!runResult.error) {
      onPass?.(code);
    }
  }

  function handleReset() {
    setCode(starter);
    setResult(null);
    setCheckResult(null);
    setRan(false);
  }

  const passed = checkResult?.passed ?? false;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="lab-editor-pane">
        <div className="lab-editor-header">
          <span className="h-2 w-2 rounded-full bg-red-500/70" aria-hidden="true" />
          <span className="h-2 w-2 rounded-full bg-amber-400/70" aria-hidden="true" />
          <span className="h-2 w-2 rounded-full bg-emerald-400/70" aria-hidden="true" />
          <span className="ml-2">{fileName}</span>
        </div>
        <label className="sr-only" htmlFor={editorId}>
          {label}
        </label>
        <textarea
          id={editorId}
          spellCheck={false}
          value={code}
          readOnly={readOnly}
          rows={Math.max(minRows, code.split("\n").length + 1)}
          onChange={(event) => {
            setCode(event.target.value);
            onCodeChange?.(event.target.value);
          }}
          className="w-full resize-y border-0 bg-transparent px-4 py-3 font-mono text-sm leading-relaxed text-cyan-100 outline-none focus-visible:ring-2 focus-visible:ring-nova-cyan/60"
        />
        <div className="flex flex-wrap gap-2 border-t border-white/10 px-4 py-3">
          <button
            type="button"
            onClick={handleRun}
            className="experience-lab-btn experience-lab-btn-active inline-flex items-center gap-2"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {runLabel}
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={handleReset}
              className="experience-lab-btn inline-flex items-center gap-2"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="lab-console p-4" aria-live="polite">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400/80">
          ▸ Mission Control console
        </p>
        {!ran && (
          <p className="font-mono text-sm text-white/40">
            Press “{runLabel}” to send your code to Mission Control.
          </p>
        )}
        {ran && result && (
          <>
            {result.output.length > 0 && (
              <pre className="whitespace-pre-wrap font-mono text-sm text-emerald-300/90">
                {result.output.join("\n")}
              </pre>
            )}
            {result.error && (
              <pre className="whitespace-pre-wrap font-mono text-sm text-red-300">
                {`Traceback (most recent call last)\n  line ${result.errorLine}\n${result.error}`}
              </pre>
            )}
            {result.output.length === 0 && !result.error && (
              <p className="font-mono text-sm text-white/40">
                No output — nothing was printed.
              </p>
            )}
          </>
        )}

        {checkResult && (
          <div
            className={`mt-4 rounded-xl border px-3 py-3 text-sm ${
              passed
                ? "border-nova-green/40 bg-nova-green/10 text-nova-green"
                : "border-nova-orange/40 bg-nova-orange/10 text-nova-orange"
            }`}
          >
            <p className="font-semibold">{passed ? "Check passed ✓" : "Not yet — keep going"}</p>
            <ul className="mt-1 space-y-1">
              {checkResult.feedback.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
