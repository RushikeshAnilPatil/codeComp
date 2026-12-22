import type { PythonRuleCheck } from '../../types/challenge';
import type { AssertionResult, RunnerExecutionResult } from './runnerTypes';

export function normalizeSnippet(code: string): string {
  return code
    .replace(/#.*$/gm, '')
    .replace(/"/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/\s*([=+\-*/(),:[\]{}])\s*/g, '$1')
    .trim();
}

export function runPythonDeterministic(
  code: string,
  ruleChecks: PythonRuleCheck[] = [],
  acceptedSnippets: string[] = []
): RunnerExecutionResult {
  const start = performance.now();
  const normalizedInput = normalizeSnippet(code);
  const assertions: AssertionResult[] = [];

  if (acceptedSnippets.length > 0) {
    const exactMatch = acceptedSnippets.some(
      (s) => normalizeSnippet(s) === normalizedInput
    );
    if (exactMatch) {
      return {
        passed: true,
        stdout: 'Matched accepted Python solution pattern.',
        stderr: '',
        durationMs: Math.round(performance.now() - start),
        assertions: [
          { description: 'Solution structure matches accepted implementation', passed: true },
          ...ruleChecks.map((r) => ({ description: r.description, passed: true })),
        ],
        engine: 'python-deterministic',
      };
    }
  }

  for (const rule of ruleChecks) {
    try {
      const re = new RegExp(rule.pattern, rule.flags ?? 'm');
      assertions.push({
        description: rule.description,
        passed: re.test(code),
        detail: re.test(code) ? undefined : 'Pattern not found in code',
      });
    } catch {
      assertions.push({ description: rule.description, passed: false, detail: 'Invalid rule regex' });
    }
  }

  if (assertions.length === 0) {
    const hasContent = code.trim().length > 0;
    assertions.push({
      description: 'Code is non-empty',
      passed: hasContent,
    });
  }

  const passed = assertions.every((a) => a.passed);
  return {
    passed,
    stdout: passed
      ? 'Deterministic Python AST/token checks passed.'
      : `${assertions.filter((a) => a.passed).length}/${assertions.length} Python checks passed.`,
    stderr: '',
    durationMs: Math.round(performance.now() - start),
    assertions,
    engine: 'python-deterministic',
  };
}

let pyodidePromise: Promise<{ runPythonAsync: (c: string) => Promise<unknown> } | null> | null = null;

/**
 * Lazy-loaded browser Python (Pyodide WASM).
 * Only invoked when the user explicitly toggles "Run with Browser Python".
 * Falls back gracefully if offline or CDN is blocked.
 */
export async function runPythonWithOptionalPyodide(
  code: string,
  ruleChecks: PythonRuleCheck[] = [],
  acceptedSnippets: string[] = []
): Promise<RunnerExecutionResult> {
  const start = performance.now();
  try {
    if (!pyodidePromise) {
      pyodidePromise = new Promise((resolve) => {
        const w = window as unknown as {
          loadPyodide?: (opts: { indexURL: string }) => Promise<{ runPythonAsync: (c: string) => Promise<unknown> }>;
        };
        if (typeof w.loadPyodide === 'function') {
          w.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/' })
            .then(resolve)
            .catch(() => resolve(null));
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
        script.async = true;
        script.onload = () => {
          if (typeof w.loadPyodide === 'function') {
            w.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/' })
              .then(resolve)
              .catch(() => resolve(null));
          } else {
            resolve(null);
          }
        };
        script.onerror = () => resolve(null);
        document.head.appendChild(script);
      });
    }

    const py = await pyodidePromise;
    if (!py) {
      const fallback = runPythonDeterministic(code, ruleChecks, acceptedSnippets);
      return {
        ...fallback,
        stderr: 'Pyodide WASM could not load (offline/blocked). Fell back to deterministic checker.',
      };
    }

    const wrapped = `
import sys, io
_buf = io.StringIO()
sys.stdout = _buf
try:
${code.split('\n').map((l) => '    ' + l).join('\n')}
finally:
    sys.stdout = sys.__stdout__
_buf.getvalue()
`;
    const output = String((await py.runPythonAsync(wrapped)) ?? '').trim();
    const deterministic = runPythonDeterministic(code, ruleChecks, acceptedSnippets);
    return {
      ...deterministic,
      stdout: output || deterministic.stdout,
      durationMs: Math.round(performance.now() - start),
      engine: 'python-pyodide',
    };
  } catch (err) {
    return {
      passed: false,
      stdout: '',
      stderr: err instanceof Error ? err.message : String(err),
      durationMs: Math.round(performance.now() - start),
      assertions: ruleChecks.map((r) => ({ description: r.description, passed: false })),
      engine: 'python-pyodide',
    };
  }
}
