import type { JsAssertion } from '../../types/challenge';
import type { AssertionResult, RunnerExecutionResult } from './runnerTypes';

const WORKER_TIMEOUT_MS = 1500;

const WORKER_SOURCE = `
self.onmessage = function(e) {
  const { code, assertions } = e.data;
  const logs = [];
  const originalConsole = {
    log: (...args) => logs.push(args.map(a => {
      if (typeof a === 'object') {
        try { return JSON.stringify(a); } catch { return String(a); }
      }
      return String(a);
    }).join(' ')),
    warn: (...args) => logs.push(args.map(String).join(' ')),
    error: (...args) => logs.push('ERROR: ' + args.map(String).join(' ')),
  };

  try {
    const fn = new Function(
      'console',
      'assertions',
      '"use strict";\\n' +
      code +
      '\\nconst __results = [];\\n' +
      'for (const a of assertions) {\\n' +
      '  try {\\n' +
      '    const ok = Boolean(eval(a.testCode));\\n' +
      '    __results.push({ description: a.description, passed: ok });\\n' +
      '  } catch (err) {\\n' +
      '    __results.push({ description: a.description, passed: false, detail: err && err.message ? err.message : String(err) });\\n' +
      '  }\\n' +
      '}\\n' +
      'return __results;'
    );

    const consoleOutput = logs.join('\\n');
    void consoleOutput;
    const results = [];
    const runnerFn = new Function(
      'console',
      '__logs',
      'assertions',
      '"use strict";\\n' +
      code +
      '\\nconst consoleOutput = __logs.join("\\n");\\n' +
      'const __results = [];\\n' +
      'for (const a of assertions) {\\n' +
      '  try {\\n' +
      '    const ok = Boolean(eval(a.testCode));\\n' +
      '    __results.push({ description: a.description, passed: ok });\\n' +
      '  } catch (err) {\\n' +
      '    __results.push({ description: a.description, passed: false, detail: err && err.message ? err.message : String(err) });\\n' +
      '  }\\n' +
      '}\\n' +
      'return __results;'
    );
    void fn;
    const assertionResults = runnerFn(originalConsole, logs, assertions || []);
    self.postMessage({
      ok: true,
      stdout: logs.join('\\n'),
      stderr: '',
      assertions: assertionResults,
    });
  } catch (err) {
    self.postMessage({
      ok: false,
      stdout: logs.join('\\n'),
      stderr: err && err.message ? err.message : String(err),
      assertions: (assertions || []).map(a => ({
        description: a.description,
        passed: false,
        detail: 'Execution stopped before assertion',
      })),
    });
  }
};
`;

export function runJavaScriptCode(
  code: string,
  assertions: JsAssertion[] = [],
  timeoutMs = WORKER_TIMEOUT_MS
): Promise<RunnerExecutionResult> {
  const start = performance.now();

  if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
    return Promise.resolve({
      passed: false,
      stdout: '',
      stderr: 'Web Worker is unavailable in this environment.',
      durationMs: Math.round(performance.now() - start),
      assertions: assertions.map((a) => ({ description: a.description, passed: false })),
      engine: 'js-worker',
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        passed: false,
        stdout: '',
        stderr: `Execution timed out after ${timeoutMs} ms (possible infinite loop).`,
        durationMs: timeoutMs,
        timedOut: true,
        assertions: assertions.map((a) => ({
          description: a.description,
          passed: false,
          detail: 'Timed out',
        })),
        engine: 'js-worker',
      });
    }, timeoutMs);

    worker.onmessage = (event) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      const data = event.data as {
        ok: boolean;
        stdout: string;
        stderr: string;
        assertions: AssertionResult[];
      };
      const assertionResults = data.assertions || [];
      const passed =
        data.ok &&
        (assertionResults.length === 0 || assertionResults.every((a) => a.passed));
      resolve({
        passed,
        stdout: data.stdout || '',
        stderr: data.stderr || '',
        durationMs: Math.round(performance.now() - start),
        assertions: assertionResults,
        engine: 'js-worker',
      });
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve({
        passed: false,
        stdout: '',
        stderr: err.message || 'Worker runtime error',
        durationMs: Math.round(performance.now() - start),
        assertions: assertions.map((a) => ({ description: a.description, passed: false })),
        engine: 'js-worker',
      });
    };

    worker.postMessage({ code, assertions });
  });
}
