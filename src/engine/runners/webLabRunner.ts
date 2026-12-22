import type { WebLabAssertion } from '../../types/challenge';
import type { AssertionResult, RunnerExecutionResult } from './runnerTypes';

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function parseCssRules(css: string): Array<{ selector: string; body: string }> {
  const clean = stripCssComments(css);
  const rules: Array<{ selector: string; body: string }> = [];
  const regex = /([^{}]+)\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(clean)) !== null) {
    rules.push({
      selector: match[1].trim(),
      body: match[2].trim(),
    });
  }
  return rules;
}

function checkCssProp(
  css: string,
  selectorNeedle: string | undefined,
  prop: string,
  valueIncludes?: string
): { passed: boolean; detail?: string } {
  const rules = parseCssRules(css);
  const propLower = prop.toLowerCase().trim();
  const valueLower = valueIncludes?.toLowerCase().trim();

  const matchingRules = selectorNeedle
    ? rules.filter((r) =>
        r.selector.toLowerCase().includes(selectorNeedle.toLowerCase())
      )
    : rules;

  for (const rule of matchingRules) {
    const declarations = rule.body.split(';');
    for (const decl of declarations) {
      const idx = decl.indexOf(':');
      if (idx === -1) continue;
      const k = decl.slice(0, idx).trim().toLowerCase();
      const v = decl.slice(idx + 1).trim().toLowerCase();
      if (k === propLower) {
        if (!valueLower || v.includes(valueLower)) {
          return { passed: true };
        }
      }
    }
  }

  return {
    passed: false,
    detail: `Expected ${selectorNeedle ? `${selectorNeedle} { ` : ''}${prop}: ${valueIncludes ?? '*'}${selectorNeedle ? ' }' : ''}`,
  };
}

export function buildWebLabSrcDoc(html: string, css: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 14px;
    font-family: Inter, system-ui, -apple-system, sans-serif;
    background: #ffffff;
    color: #0f172a;
    line-height: 1.5;
  }
  ${css}
</style>
</head>
<body>${html}</body>
</html>`;
}

export function runWebLabAssertions(params: {
  html: string;
  css: string;
  assertions: WebLabAssertion[];
}): RunnerExecutionResult {
  const start = performance.now();
  const { html, css, assertions } = params;
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const results: AssertionResult[] = assertions.map((a) => {
    try {
      switch (a.kind) {
        case 'selector-exists': {
          if (!a.selector) return { description: a.description, passed: false };
          const found = Boolean(doc.querySelector(a.selector));
          return {
            description: a.description,
            passed: found,
            detail: found ? undefined : `Element matching "${a.selector}" not found`,
          };
        }
        case 'selector-count': {
          if (!a.selector) return { description: a.description, passed: false };
          const count = doc.querySelectorAll(a.selector).length;
          const min = a.minCount ?? 1;
          return {
            description: a.description,
            passed: count >= min,
            detail: `Found ${count}, expected at least ${min}`,
          };
        }
        case 'attr-exists': {
          if (!a.selector || !a.attr) return { description: a.description, passed: false };
          const el = doc.querySelector(a.selector);
          const ok = Boolean(el && el.hasAttribute(a.attr));
          return {
            description: a.description,
            passed: ok,
            detail: ok ? undefined : `Missing "${a.attr}" on "${a.selector}"`,
          };
        }
        case 'attr-equals': {
          if (!a.selector || !a.attr) return { description: a.description, passed: false };
          const el = doc.querySelector(a.selector);
          const actual = el?.getAttribute(a.attr)?.trim().toLowerCase() ?? '';
          const expected = (a.value ?? '').trim().toLowerCase();
          const ok = actual === expected || actual.includes(expected);
          return {
            description: a.description,
            passed: ok,
            detail: ok ? undefined : `Expected ${a.attr}="${a.value}", got "${actual || 'none'}"`,
          };
        }
        case 'text-includes': {
          const el = a.selector ? doc.querySelector(a.selector) : doc.body;
          const txt = (el?.textContent ?? '').toLowerCase();
          const expected = (a.value ?? '').toLowerCase();
          const ok = txt.includes(expected);
          return {
            description: a.description,
            passed: ok,
            detail: ok ? undefined : `Text should include "${a.value}"`,
          };
        }
        case 'css-prop': {
          if (!a.cssProp) return { description: a.description, passed: false };
          const check = checkCssProp(css, a.selector, a.cssProp, a.cssValueIncludes);
          return {
            description: a.description,
            passed: check.passed,
            detail: check.detail,
          };
        }
        case 'html-regex': {
          if (!a.pattern) return { description: a.description, passed: false };
          const re = new RegExp(a.pattern, 'i');
          const ok = re.test(html);
          return { description: a.description, passed: ok };
        }
      }
    } catch (err) {
      return {
        description: a.description,
        passed: false,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  });

  const passed = results.length === 0 || results.every((r) => r.passed);
  return {
    passed,
    stdout: passed ? 'All DOM & CSS assertions passed.' : `${results.filter((r) => r.passed).length}/${results.length} assertions passed.`,
    stderr: '',
    durationMs: Math.round(performance.now() - start),
    assertions: results,
    engine: 'web-lab',
  };
}
