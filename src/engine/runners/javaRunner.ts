import type { PythonRuleCheck } from '../../types/challenge';
import type { AssertionResult, RunnerExecutionResult } from './runnerTypes';

export function normalizeJavaSnippet(code: string): string {
  return code
    .replace(/\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([=+\-*/(),;{}\[\].<>])\s*/g, '$1')
    .trim();
}

export function runJavaDeterministic(
  code: string,
  ruleChecks: PythonRuleCheck[] = [],
  acceptedSnippets: string[] = []
): RunnerExecutionResult {
  const start = performance.now();
  const normalizedInput = normalizeJavaSnippet(code);
  const assertions: AssertionResult[] = [];

  if (acceptedSnippets.length > 0) {
    const matched = acceptedSnippets.some(
      (s) => normalizeJavaSnippet(s) === normalizedInput
    );
    if (matched) {
      return {
        passed: true,
        stdout: 'Matched accepted Java implementation.',
        stderr: '',
        durationMs: Math.round(performance.now() - start),
        assertions: [
          { description: 'Java snippet matches accepted solution', passed: true },
          ...ruleChecks.map((r) => ({ description: r.description, passed: true })),
        ],
        engine: 'java-deterministic',
      };
    }
  }

  for (const rule of ruleChecks) {
    try {
      const re = new RegExp(rule.pattern, rule.flags ?? 'm');
      const ok = re.test(code);
      assertions.push({
        description: rule.description,
        passed: ok,
        detail: ok ? undefined : 'Expected Java pattern missing',
      });
    } catch {
      assertions.push({ description: rule.description, passed: false, detail: 'Invalid rule' });
    }
  }

  if (assertions.length === 0) {
    assertions.push({ description: 'Code is non-empty', passed: code.trim().length > 0 });
  }

  const passed = assertions.every((a) => a.passed);
  return {
    passed,
    stdout: passed
      ? 'Deterministic Java verification passed.'
      : `${assertions.filter((a) => a.passed).length}/${assertions.length} Java checks passed.`,
    stderr: '',
    durationMs: Math.round(performance.now() - start),
    assertions,
    engine: 'java-deterministic',
  };
}
