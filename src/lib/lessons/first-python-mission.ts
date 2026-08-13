/**
 * Content and auto-checks for the Launchpad mission "Your First Python Mission"
 * (School › Coding & AI › Module 1 › Mission 1). Kept apart from the UI so the
 * checks stay pure and reusable.
 */
import { runPython, type RunResult } from "@/lib/lessons/python-sandbox";

export const FIRST_PYTHON_MISSION_KEY = "first-python-mission";

export type CheckResult = { passed: boolean; feedback: string[] };

export const EXAMPLE_CODE = `# Mission Control example — press Run
call_sign = "Vega"
print("Signal check...")
print(f"Explorer {call_sign} online")`;

export const TRY_STARTER = `# Your turn: put YOUR call sign in the variable,
# then print: Explorer <call sign> online
call_sign = ""
print("Explorer  online")`;

export const DEBUG_STARTER = `# Three bugs stop this launch report. Fix them all.
rover_name = "Atlas
distance = 12
print("Rover " + rover_name + " travelled " + distance + " km")
print(f"Status: {rovar_name} ready")`;

/** One targeted nudge per bug, so the Explorer fixes them one at a time. */
function debugHint(error: string): string {
  if (/unterminated string/.test(error)) {
    return "Read the quotes on that line — one string opens but never closes.";
  }
  if (/can only concatenate str|unsupported operand/.test(error)) {
    return "Python refuses to glue a number onto text. Wrap it in str(...) — or rebuild the line as an f-string.";
  }
  if (/NameError/.test(error)) {
    return "That name was never defined. Compare it letter by letter with the variable on line 2.";
  }
  return "Read the message from right to left: Python names the problem, then the line.";
}

export const BUILD_STARTER = `# Mission log — 4 lines, no more
explorer = "Your name"
missions_done = 1
print(f"Explorer {explorer} reporting in")
print(f"Missions completed: {missions_done}")`;

export const PREDICTION_QUESTION = {
  prompt: "Mission Control runs this. What lands in the console?",
  code: `boosters = 2\nboosters = boosters + 3\nprint(f"Boosters ready: {boosters}")`,
  options: [
    { id: "a", label: "Boosters ready: 2" },
    { id: "b", label: "Boosters ready: 5" },
    { id: "c", label: "Boosters ready: boosters + 3" },
    { id: "d", label: "NameError: name 'boosters' is not defined" },
  ],
  correctId: "b",
  explanations: {
    a: "Almost — line 2 replaces the old value before the print runs.",
    b: "Exactly. Line 2 reads `boosters` (2), adds 3, and stores 5 back into the same variable.",
    c: "Inside `{ }` Python evaluates the expression, it never prints the code itself.",
    d: "`boosters` is defined on line 1, so Python knows it by the time it prints.",
  } as Record<string, string>,
};

/** Lines that actually run — comments and blanks ignored. */
function codeLines(code: string): string[] {
  return code
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

/** Try step: greet Mission Control with a variable and an f-string. */
export function checkTryStep(code: string, result: RunResult): CheckResult {
  const feedback: string[] = [];
  const greeting = result.output.find((line) => /^Explorer\s+\S.*\bonline$/i.test(line));

  if (result.error) {
    return {
      passed: false,
      feedback: [`Python stopped on line ${result.errorLine}: ${result.error}`],
    };
  }
  if (!/f["']/.test(code)) {
    feedback.push('Use an f-string so the variable lands inside the text: print(f"Explorer {call_sign} online").');
  }
  const callSign = result.variables.call_sign;
  if (!callSign || (callSign.kind === "str" && callSign.value.trim() === "")) {
    feedback.push("Give `call_sign` a real value — an empty string leaves Mission Control guessing.");
  }
  if (!greeting) {
    feedback.push('The console still needs a line shaped like "Explorer <call sign> online".');
  }

  return feedback.length === 0
    ? { passed: true, feedback: [`Signal locked: ${greeting}`] }
    : { passed: false, feedback };
}

/** Debug step: the report must run clean and read correctly. */
export function checkDebugStep(code: string, result: RunResult): CheckResult {
  if (result.error) {
    return {
      passed: false,
      feedback: [`Line ${result.errorLine} — ${result.error}`, debugHint(result.error)],
    };
  }

  const feedback: string[] = [];
  const travelled = result.output.find((line) => /travelled\s+12\s*km/i.test(line));
  const status = result.output.find((line) => /^Status:\s*Atlas\s+ready$/i.test(line));

  if (!travelled) feedback.push('First line should report: Rover Atlas travelled 12 km.');
  if (!status) feedback.push('Second line should report: Status: Atlas ready.');
  if (!/Atlas/.test(code)) feedback.push("Keep the rover's name as Atlas.");

  return feedback.length === 0
    ? { passed: true, feedback: ["Launch report clean — all three bugs squashed."] }
    : { passed: false, feedback };
}

/** Build step: a 4-line mission log using variables and f-strings. */
export function checkBuildStep(code: string, result: RunResult): CheckResult {
  const lines = codeLines(code);
  const feedback: string[] = [];

  if (result.error) {
    return {
      passed: false,
      feedback: [`Python stopped on line ${result.errorLine}: ${result.error}`],
    };
  }
  if (lines.length !== 4) {
    feedback.push(`Mission log is exactly 4 running lines — you have ${lines.length}.`);
  }
  const assignments = lines.filter((line) => /^[A-Za-z_][A-Za-z0-9_]*\s*=/.test(line));
  if (assignments.length < 2) feedback.push("Store at least two values in variables first.");
  if (result.output.length < 2) feedback.push("Print at least two lines of report.");
  if (!/f["']/.test(code)) feedback.push("Use f-strings so your variables appear inside the text.");
  if (result.output.some((line) => /your name/i.test(line))) {
    feedback.push("Swap the placeholder for your own Explorer name.");
  }

  return feedback.length === 0
    ? { passed: true, feedback: ["Mission log approved — ready to submit to Mission Control."] }
    : { passed: false, feedback };
}

/** Convenience wrapper: run then check, used by the UI and by tests. */
export function runAndCheck(
  step: "try" | "debug" | "build",
  code: string,
): { result: RunResult; check: CheckResult } {
  const result = runPython(code);
  const check =
    step === "try"
      ? checkTryStep(code, result)
      : step === "debug"
        ? checkDebugStep(code, result)
        : checkBuildStep(code, result);
  return { result, check };
}
