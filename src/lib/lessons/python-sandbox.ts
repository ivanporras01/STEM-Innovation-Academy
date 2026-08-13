/**
 * Tiny Python sandbox used by interactive missions.
 *
 * Runs the slice of Python the Launchpad missions teach — variables, strings,
 * numbers, f-strings, arithmetic and `print()` — entirely in the browser with no
 * extra dependency, and reports Python-style errors so Explorers learn to read
 * real tracebacks.
 */

export type PyValue =
  | { kind: "str"; value: string }
  | { kind: "num"; value: number; float: boolean }
  | { kind: "bool"; value: boolean };

export type RunResult = {
  /** Everything `print()` wrote, one entry per call. */
  output: string[];
  /** Python-style error message, e.g. `NameError: name 'x' is not defined`. */
  error?: string;
  /** 1-based line where the error happened. */
  errorLine?: number;
  /** Final value of every variable the program defined. */
  variables: Record<string, PyValue>;
};

export class PyError extends Error {}

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function formatValue(value: PyValue): string {
  if (value.kind === "str") return value.value;
  if (value.kind === "bool") return value.value ? "True" : "False";
  if (!value.float && Number.isInteger(value.value)) return String(value.value);
  return Number.isInteger(value.value) ? `${value.value}.0` : String(value.value);
}

/** How a value looks inside an error message or a repr context. */
function typeName(value: PyValue): string {
  if (value.kind === "str") return "str";
  if (value.kind === "bool") return "bool";
  return value.float ? "float" : "int";
}

/* ------------------------------------------------------------------ tokens */

type Token =
  | { type: "num"; value: number; float: boolean }
  | { type: "str"; value: string; fstring: boolean }
  | { type: "name"; value: string }
  | { type: "op"; value: string };

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < source.length) {
    const char = source[i];

    if (char === " " || char === "\t") {
      i += 1;
      continue;
    }

    if (char === "#") break;

    // strings, optionally f-prefixed
    const isFString =
      (char === "f" || char === "F") && (source[i + 1] === '"' || source[i + 1] === "'");
    if (char === '"' || char === "'" || isFString) {
      const start = isFString ? i + 1 : i;
      const quote = source[start];
      let value = "";
      let j = start + 1;
      while (j < source.length && source[j] !== quote) {
        if (source[j] === "\\" && j + 1 < source.length) {
          const next = source[j + 1];
          value += next === "n" ? "\n" : next === "t" ? "\t" : next;
          j += 2;
          continue;
        }
        value += source[j];
        j += 1;
      }
      if (j >= source.length) {
        throw new PyError("SyntaxError: unterminated string literal");
      }
      tokens.push({ type: "str", value, fstring: isFString });
      i = j + 1;
      continue;
    }

    if (/[0-9]/.test(char)) {
      let j = i;
      let float = false;
      while (j < source.length && /[0-9_.]/.test(source[j])) {
        if (source[j] === ".") float = true;
        j += 1;
      }
      const raw = source.slice(i, j).replace(/_/g, "");
      tokens.push({ type: "num", value: Number(raw), float });
      i = j;
      continue;
    }

    if (/[A-Za-z_]/.test(char)) {
      let j = i;
      while (j < source.length && /[A-Za-z0-9_]/.test(source[j])) j += 1;
      tokens.push({ type: "name", value: source.slice(i, j) });
      i = j;
      continue;
    }

    const three = source.slice(i, i + 3);
    const two = source.slice(i, i + 2);
    if (["//=", "**="].includes(three)) {
      tokens.push({ type: "op", value: three });
      i += 3;
      continue;
    }
    if (["**", "//", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/="].includes(two)) {
      tokens.push({ type: "op", value: two });
      i += 2;
      continue;
    }
    if ("+-*/%(),=<>:[]".includes(char)) {
      tokens.push({ type: "op", value: char });
      i += 1;
      continue;
    }

    throw new PyError(`SyntaxError: invalid character ${JSON.stringify(char)}`);
  }

  return tokens;
}

/* ------------------------------------------------------------- expressions */

class Parser {
  private pos = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly scope: Record<string, PyValue>,
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private eatOp(value: string): boolean {
    const token = this.peek();
    if (token && token.type === "op" && token.value === value) {
      this.pos += 1;
      return true;
    }
    return false;
  }

  private expectOp(value: string) {
    if (!this.eatOp(value)) {
      throw new PyError(`SyntaxError: expected '${value}'`);
    }
  }

  atEnd(): boolean {
    return this.pos >= this.tokens.length;
  }

  parseExpression(): PyValue {
    return this.parseComparison();
  }

  private parseComparison(): PyValue {
    let left = this.parseSum();
    for (;;) {
      const token = this.peek();
      if (!token || token.type !== "op") return left;
      if (!["==", "!=", "<", ">", "<=", ">="].includes(token.value)) return left;
      this.pos += 1;
      const right = this.parseSum();
      left = { kind: "bool", value: compare(token.value, left, right) };
    }
  }

  private parseSum(): PyValue {
    let left = this.parseProduct();
    for (;;) {
      const token = this.peek();
      if (!token || token.type !== "op" || (token.value !== "+" && token.value !== "-")) {
        return left;
      }
      this.pos += 1;
      const right = this.parseProduct();
      left = arithmetic(token.value, left, right);
    }
  }

  private parseProduct(): PyValue {
    let left = this.parseUnary();
    for (;;) {
      const token = this.peek();
      if (!token || token.type !== "op" || !["*", "/", "//", "%"].includes(token.value)) {
        return left;
      }
      this.pos += 1;
      const right = this.parseUnary();
      left = arithmetic(token.value, left, right);
    }
  }

  private parseUnary(): PyValue {
    if (this.eatOp("-")) {
      const value = this.parseUnary();
      if (value.kind !== "num") {
        throw new PyError(`TypeError: bad operand type for unary -: '${typeName(value)}'`);
      }
      return { kind: "num", value: -value.value, float: value.float };
    }
    if (this.eatOp("+")) return this.parseUnary();
    return this.parsePower();
  }

  private parsePower(): PyValue {
    const base = this.parseAtom();
    if (this.eatOp("**")) {
      const exponent = this.parseUnary();
      return arithmetic("**", base, exponent);
    }
    return base;
  }

  private parseAtom(): PyValue {
    const token = this.peek();
    if (!token) throw new PyError("SyntaxError: invalid syntax");

    if (token.type === "num") {
      this.pos += 1;
      return { kind: "num", value: token.value, float: token.float };
    }

    if (token.type === "str") {
      this.pos += 1;
      return {
        kind: "str",
        value: token.fstring ? interpolate(token.value, this.scope) : token.value,
      };
    }

    if (token.type === "op" && token.value === "(") {
      this.pos += 1;
      const value = this.parseExpression();
      this.expectOp(")");
      return value;
    }

    if (token.type === "name") {
      this.pos += 1;
      if (token.value === "True" || token.value === "False") {
        return { kind: "bool", value: token.value === "True" };
      }
      if (this.peek()?.type === "op" && (this.peek() as { value: string }).value === "(") {
        this.pos += 1;
        const args = this.parseArgs();
        return callBuiltin(token.value, args);
      }
      const value = this.scope[token.value];
      if (!value) {
        throw new PyError(`NameError: name '${token.value}' is not defined`);
      }
      return value;
    }

    throw new PyError("SyntaxError: invalid syntax");
  }

  parseArgs(): PyValue[] {
    const args: PyValue[] = [];
    if (this.eatOp(")")) return args;
    for (;;) {
      args.push(this.parseExpression());
      if (this.eatOp(")")) return args;
      this.expectOp(",");
    }
  }
}

function compare(op: string, left: PyValue, right: PyValue): boolean {
  if (left.kind === "str" && right.kind === "str") {
    switch (op) {
      case "==":
        return left.value === right.value;
      case "!=":
        return left.value !== right.value;
      case "<":
        return left.value < right.value;
      case ">":
        return left.value > right.value;
      case "<=":
        return left.value <= right.value;
      default:
        return left.value >= right.value;
    }
  }
  if (left.kind === "str" || right.kind === "str") {
    if (op === "==") return false;
    if (op === "!=") return true;
    throw new PyError(
      `TypeError: '${op}' not supported between instances of '${typeName(left)}' and '${typeName(right)}'`,
    );
  }
  const a = Number(left.value);
  const b = Number(right.value);
  switch (op) {
    case "==":
      return a === b;
    case "!=":
      return a !== b;
    case "<":
      return a < b;
    case ">":
      return a > b;
    case "<=":
      return a <= b;
    default:
      return a >= b;
  }
}

function arithmetic(op: string, left: PyValue, right: PyValue): PyValue {
  if (left.kind === "str" || right.kind === "str") {
    if (op === "+") {
      if (left.kind !== "str" || right.kind !== "str") {
        const [bad, other] = left.kind === "str" ? [right, left] : [left, right];
        throw new PyError(
          left.kind === "str"
            ? `TypeError: can only concatenate str (not "${typeName(bad)}") to str`
            : `TypeError: unsupported operand type(s) for +: '${typeName(bad)}' and '${typeName(other)}'`,
        );
      }
      return { kind: "str", value: left.value + right.value };
    }
    if (op === "*" && left.kind === "str" && right.kind === "num" && !right.float) {
      return { kind: "str", value: left.value.repeat(Math.max(0, right.value)) };
    }
    if (op === "*" && right.kind === "str" && left.kind === "num" && !left.float) {
      return { kind: "str", value: right.value.repeat(Math.max(0, left.value)) };
    }
    throw new PyError(
      `TypeError: unsupported operand type(s) for ${op}: '${typeName(left)}' and '${typeName(right)}'`,
    );
  }

  const a = Number(left.value);
  const b = Number(right.value);
  const float =
    (left.kind === "num" && left.float) || (right.kind === "num" && right.float) || op === "/";

  switch (op) {
    case "+":
      return { kind: "num", value: a + b, float };
    case "-":
      return { kind: "num", value: a - b, float };
    case "*":
      return { kind: "num", value: a * b, float };
    case "/":
      if (b === 0) throw new PyError("ZeroDivisionError: division by zero");
      return { kind: "num", value: a / b, float: true };
    case "//":
      if (b === 0) throw new PyError("ZeroDivisionError: integer division or modulo by zero");
      return { kind: "num", value: Math.floor(a / b), float };
    case "%":
      if (b === 0) throw new PyError("ZeroDivisionError: integer division or modulo by zero");
      return { kind: "num", value: ((a % b) + b) % b, float };
    default:
      return { kind: "num", value: a ** b, float };
  }
}

function callBuiltin(name: string, args: PyValue[]): PyValue {
  switch (name) {
    case "str":
      return { kind: "str", value: formatValue(expectArg(name, args, 0)) };
    case "int": {
      const value = expectArg(name, args, 0);
      const parsed = value.kind === "str" ? Number(value.value.trim()) : Number(value.value);
      if (Number.isNaN(parsed)) {
        throw new PyError(
          `ValueError: invalid literal for int() with base 10: '${formatValue(value)}'`,
        );
      }
      return { kind: "num", value: Math.trunc(parsed), float: false };
    }
    case "float": {
      const value = expectArg(name, args, 0);
      const parsed = value.kind === "str" ? Number(value.value.trim()) : Number(value.value);
      if (Number.isNaN(parsed)) {
        throw new PyError(`ValueError: could not convert string to float: '${formatValue(value)}'`);
      }
      return { kind: "num", value: parsed, float: true };
    }
    case "len": {
      const value = expectArg(name, args, 0);
      if (value.kind !== "str") {
        throw new PyError(`TypeError: object of type '${typeName(value)}' has no len()`);
      }
      return { kind: "num", value: value.value.length, float: false };
    }
    case "round": {
      const value = expectArg(name, args, 0);
      if (value.kind !== "num") {
        throw new PyError(`TypeError: type ${typeName(value)} doesn't define __round__ method`);
      }
      const digits = args[1] && args[1].kind === "num" ? args[1].value : 0;
      const factor = 10 ** digits;
      return {
        kind: "num",
        value: Math.round(value.value * factor) / factor,
        float: digits > 0,
      };
    }
    case "upper":
    case "lower":
      throw new PyError(`NameError: name '${name}' is not defined`);
    case "input":
      throw new PyError("NOVA sandbox: input() is not available — assign the value directly");
    default:
      throw new PyError(`NameError: name '${name}' is not defined`);
  }
}

function expectArg(name: string, args: PyValue[], index: number): PyValue {
  const value = args[index];
  if (!value) {
    throw new PyError(`TypeError: ${name}() missing required argument`);
  }
  return value;
}

/** Resolve `{...}` placeholders inside an f-string. */
function interpolate(template: string, scope: Record<string, PyValue>): string {
  let result = "";
  let i = 0;

  while (i < template.length) {
    const char = template[i];
    if (char === "{" && template[i + 1] === "{") {
      result += "{";
      i += 2;
      continue;
    }
    if (char === "}" && template[i + 1] === "}") {
      result += "}";
      i += 2;
      continue;
    }
    if (char === "{") {
      const end = template.indexOf("}", i);
      if (end === -1) {
        throw new PyError("SyntaxError: f-string: expecting '}'");
      }
      const expression = template.slice(i + 1, end).trim();
      if (!expression) {
        throw new PyError("SyntaxError: f-string: valid expression required before '}'");
      }
      result += formatValue(evaluate(expression, scope));
      i = end + 1;
      continue;
    }
    result += char;
    i += 1;
  }

  return result;
}

function evaluate(expression: string, scope: Record<string, PyValue>): PyValue {
  const parser = new Parser(tokenize(expression), scope);
  const value = parser.parseExpression();
  if (!parser.atEnd()) throw new PyError("SyntaxError: invalid syntax");
  return value;
}

/* ---------------------------------------------------------------- program */

/** Run a Python program and capture its output, variables and first error. */
export function runPython(source: string): RunResult {
  const scope: Record<string, PyValue> = {};
  const output: string[] = [];
  const lines = source.replace(/\r\n/g, "\n").split("\n");

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;

    try {
      if (/^\s/.test(raw)) {
        throw new PyError("IndentationError: unexpected indent");
      }

      const printMatch = /^print\s*\(/.exec(line);
      if (printMatch) {
        const parser = new Parser(tokenize(line.slice(printMatch[0].length)), scope);
        const args = parser.parseArgs();
        if (!parser.atEnd()) throw new PyError("SyntaxError: invalid syntax");
        output.push(args.map(formatValue).join(" "));
        continue;
      }

      const assignMatch = /^([A-Za-z_][A-Za-z0-9_]*)\s*(\+=|-=|\*=|\/=|=)\s*(.+)$/.exec(line);
      if (assignMatch && NAME_RE.test(assignMatch[1])) {
        const [, name, operator, rest] = assignMatch;
        const value = evaluate(rest, scope);
        if (operator === "=") {
          scope[name] = value;
        } else {
          const current = scope[name];
          if (!current) throw new PyError(`NameError: name '${name}' is not defined`);
          scope[name] = arithmetic(operator[0], current, value);
        }
        continue;
      }

      if (/^(if|for|while|def|class|elif|else|import|from|try)\b/.test(line)) {
        throw new PyError(
          `NOVA sandbox: '${line.split(/[\s(:]/)[0]}' is not available in this mission — use variables, print() and f-strings`,
        );
      }

      // A bare expression is valid Python; it just produces no output.
      evaluate(line, scope);
    } catch (error) {
      return {
        output,
        variables: scope,
        error: error instanceof PyError ? error.message : "SyntaxError: invalid syntax",
        errorLine: index + 1,
      };
    }
  }

  return { output, variables: scope };
}
