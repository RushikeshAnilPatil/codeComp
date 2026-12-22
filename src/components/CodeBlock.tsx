import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { CodeLanguage } from '../types/challenge';

interface Token {
  text: string;
  cls: string;
}

const KEYWORDS = new Set([
  'def', 'return', 'for', 'in', 'if', 'else', 'elif', 'try', 'except', 'finally', 'class', 'lambda', 'import', 'from', 'pass', 'True', 'False', 'None', 'and', 'or', 'not',
  'const', 'let', 'var', 'function', 'async', 'await', 'new', 'typeof', 'throw', 'catch', 'switch', 'case', 'break', 'default', 'true', 'false', 'null', 'undefined',
  'public', 'private', 'static', 'void', 'int', 'double', 'boolean', 'String', 'extends', 'implements', 'abstract', 'final', 'super', 'this',
  'display', 'grid', 'flex', 'position', 'color', 'background', 'margin', 'padding', 'width', 'height', 'gap', 'overflow', 'border', 'box-sizing', 'align-items', 'justify-content', 'flex-direction', 'grid-template-columns',
]);

function tokenizeLine(line: string, lang: CodeLanguage): Token[] {
  if (lang === 'text') return [{ text: line, cls: 'text-slate-100' }];

  const trimmed = line.trim();
  if (
    (lang === 'python' && trimmed.startsWith('#')) ||
    ((lang === 'javascript' || lang === 'java') && trimmed.startsWith('//'))
  ) {
    return [{ text: line, cls: 'text-slate-500 italic' }];
  }

  const regex =
    /("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`|<\/?[a-zA-Z0-9-]+|\b\d+(?:\.\d+)?(?:px|rem|em|fr|%)?\b|\b[a-zA-Z_][a-zA-Z0-9_-]*\b|.)/g;
  const tokens: Token[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const t = match[0];
    if (/^["'`]/.test(t)) {
      tokens.push({ text: t, cls: 'text-emerald-300' });
    } else if (/^<\/?[a-zA-Z]/.test(t)) {
      tokens.push({ text: t, cls: 'text-sky-300 font-semibold' });
    } else if (/^\d/.test(t)) {
      tokens.push({ text: t, cls: 'text-amber-300' });
    } else if (KEYWORDS.has(t)) {
      tokens.push({ text: t, cls: 'text-fuchsia-300 font-semibold' });
    } else if (/^[=+\-*/<>!&|?:;.,()[\]{}]+$/.test(t)) {
      tokens.push({ text: t, cls: 'text-cyan-200' });
    } else {
      tokens.push({ text: t, cls: 'text-slate-100' });
    }
  }
  return tokens;
}

export function CodeBlock({
  code,
  language,
  selectableLines = false,
  selectedLine = null,
  onSelectLine,
  correctLine = null,
  wrongLine = null,
  dimmedLines = [],
  className = '',
}: {
  code: string;
  language: CodeLanguage;
  selectableLines?: boolean;
  selectedLine?: number | null;
  onSelectLine?: (lineNumber: number) => void;
  correctLine?: number | null;
  wrongLine?: number | null;
  dimmedLines?: number[];
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const lines = code.split('\n');

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className={`rounded-xl overflow-hidden border border-slate-700/80 bg-[#0d1320] text-slate-100 shadow-lg ${className}`}>
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900/90 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-2 text-[11px] uppercase tracking-wider font-mono-code text-slate-400">
            {language}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400 hover:text-sky-300 transition cursor-pointer"
          aria-label="Copy code"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div className="overflow-x-auto py-3">
        <div className="font-mono-code text-[13px] leading-6 min-w-max">
          {lines.map((line, idx) => {
            const lineNum = idx + 1;
            const isSelected = selectedLine === lineNum;
            const isCorrect = correctLine === lineNum;
            const isWrong = wrongLine === lineNum;
            const isDimmed = dimmedLines.includes(lineNum);

            let rowCls = 'px-3.5 flex items-start gap-3 transition-colors';
            if (selectableLines) rowCls += ' cursor-pointer hover:bg-sky-500/15';
            if (isCorrect) rowCls += ' bg-emerald-500/20 border-l-2 border-emerald-400';
            else if (isWrong) rowCls += ' bg-rose-500/20 border-l-2 border-rose-400';
            else if (isSelected) rowCls += ' bg-sky-500/25 border-l-2 border-sky-400';
            else rowCls += ' border-l-2 border-transparent';
            if (isDimmed) rowCls += ' opacity-35';

            const tokens = tokenizeLine(line, language);
            return (
              <div
                key={lineNum}
                role={selectableLines ? 'button' : undefined}
                tabIndex={selectableLines ? 0 : undefined}
                onClick={selectableLines ? () => onSelectLine?.(lineNum) : undefined}
                onKeyDown={
                  selectableLines
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectLine?.(lineNum);
                        }
                      }
                    : undefined
                }
                className={rowCls}
              >
                <span className="select-none w-6 text-right text-slate-500 shrink-0">
                  {lineNum}
                </span>
                <span className="whitespace-pre">
                  {tokens.map((tok, ti) => (
                    <span key={ti} className={tok.cls}>
                      {tok.text}
                    </span>
                  ))}
                  {line === '' ? ' ' : null}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
