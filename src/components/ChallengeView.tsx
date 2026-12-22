import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Eye,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  XCircle,
} from 'lucide-react';
import type { Challenge } from '../types/challenge';
import { CodeBlock } from './CodeBlock';
import {
  buildWebLabSrcDoc,
  normalizeFillAnswer,
  runJavaDeterministic,
  runJavaScriptCode,
  runPythonDeterministic,
  runPythonWithOptionalPyodide,
  runWebLabAssertions,
  type RunnerExecutionResult,
} from '../engine/runners';

export function ChallengeView({
  challenge,
  disabled = false,
  eliminatedOptions = [],
  dimmedLines = [],
  showResult = null,
  bookmarked = false,
  onToggleBookmark,
  onAnswer,
  showSolutionToggle = false,
}: {
  challenge: Challenge;
  disabled?: boolean;
  eliminatedOptions?: number[];
  dimmedLines?: number[];
  showResult?: { correct: boolean; message?: string } | null;
  bookmarked?: boolean;
  onToggleBookmark?: () => void;
  onAnswer: (correct: boolean, detail?: string) => void;
  showSolutionToggle?: boolean;
}) {
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [fillValues, setFillValues] = useState<string[]>([]);
  const [liveCode, setLiveCode] = useState('');
  const [running, setRunning] = useState(false);
  const [runOutput, setRunOutput] = useState<RunnerExecutionResult | null>(null);
  const [usePyodide, setUsePyodide] = useState(false);
  const [revealSolution, setRevealSolution] = useState(false);
  const [chosenOption, setChosenOption] = useState<number | null>(null);

  useEffect(() => {
    setSelectedLine(null);
    setRunOutput(null);
    setRevealSolution(false);
    setChosenOption(null);
    if (challenge.type === 'fill-code') {
      setFillValues(challenge.blanks.map(() => ''));
    } else {
      setFillValues([]);
    }
    if (challenge.type === 'live-code') {
      setLiveCode(challenge.starterCode);
    } else {
      setLiveCode('');
    }
  }, [challenge]);

  // Keyboard shortcuts 1-4 for MCQ/output-trace and Cmd/Ctrl+Enter to run/submit
  useEffect(() => {
    if (disabled || showResult) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (
        (challenge.type === 'mcq' || challenge.type === 'output-trace') &&
        !isTyping &&
        ['1', '2', '3', '4'].includes(e.key)
      ) {
        const idx = Number(e.key) - 1;
        if (!eliminatedOptions.includes(idx)) {
          e.preventDefault();
          setChosenOption(idx);
          onAnswer(idx === challenge.correctIndex);
        }
      }

      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (challenge.type === 'fill-code') {
          e.preventDefault();
          submitFillCode();
        } else if (challenge.type === 'live-code') {
          e.preventDefault();
          void runLiveCode(true);
        } else if (challenge.type === 'bug-hunt' && selectedLine !== null) {
          e.preventDefault();
          onAnswer(selectedLine === challenge.buggyLine);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const submitFillCode = () => {
    if (challenge.type !== 'fill-code' || disabled || showResult) return;
    const allMatch = challenge.blanks.every((blank, i) => {
      const userVal = normalizeFillAnswer(fillValues[i] ?? '');
      return blank.accepted.some((acc) => normalizeFillAnswer(acc) === userVal);
    });
    onAnswer(allMatch);
  };

  const runLiveCode = async (submitAfterRun: boolean) => {
    if (challenge.type !== 'live-code' || running) return;
    setRunning(true);
    try {
      let res: RunnerExecutionResult;
      if (challenge.language === 'javascript') {
        res = await runJavaScriptCode(liveCode, challenge.jsAssertions ?? []);
      } else if (challenge.language === 'html') {
        res = runWebLabAssertions({
          html: liveCode,
          css: challenge.starterCss ?? '',
          assertions: challenge.webAssertions ?? [],
        });
      } else if (challenge.language === 'css') {
        res = runWebLabAssertions({
          html: challenge.targetHtml ?? '',
          css: liveCode,
          assertions: challenge.webAssertions ?? [],
        });
      } else if (challenge.language === 'python') {
        res = usePyodide
          ? await runPythonWithOptionalPyodide(
              liveCode,
              challenge.ruleChecks ?? [],
              challenge.acceptedSnippets ?? []
            )
          : runPythonDeterministic(
              liveCode,
              challenge.ruleChecks ?? [],
              challenge.acceptedSnippets ?? []
            );
      } else {
        res = runJavaDeterministic(
          liveCode,
          challenge.ruleChecks ?? [],
          challenge.acceptedSnippets ?? []
        );
      }
      setRunOutput(res);
      if (submitAfterRun && !showResult) {
        onAnswer(res.passed, res.stdout || res.stderr);
      }
    } finally {
      setRunning(false);
    }
  };

  const livePreviewSrcDoc = useMemo(() => {
    if (challenge.type !== 'live-code') return '';
    if (challenge.language === 'html') {
      return buildWebLabSrcDoc(liveCode, challenge.starterCss ?? '');
    }
    if (challenge.language === 'css') {
      return buildWebLabSrcDoc(challenge.targetHtml ?? '', liveCode);
    }
    return '';
  }, [challenge, liveCode]);

  const targetPreviewSrcDoc = useMemo(() => {
    if (challenge.type !== 'live-code') return '';
    if (challenge.webLabMode === 'html' || challenge.webLabMode === 'css') {
      return buildWebLabSrcDoc(challenge.targetHtml ?? '', challenge.targetCss ?? '');
    }
    return '';
  }, [challenge]);

  const difficultyBadge =
    challenge.difficulty === 'easy'
      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
      : challenge.difficulty === 'medium'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
      : 'bg-rose-500/15 text-rose-400 border-rose-500/30';

  const typeLabel: Record<Challenge['type'], string> = {
    mcq: 'MCQ',
    'output-trace': 'Output Trace',
    'bug-hunt': 'Bug Hunt',
    'fill-code': 'Fill the Blank',
    'live-code': 'Live Lab',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${difficultyBadge}`}>
            {challenge.difficulty}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-sky-500/15 text-sky-400 border border-sky-500/30">
            {typeLabel[challenge.type]}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium panel text-muted capitalize">
            {challenge.topic.replace(/-/g, ' ')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {showSolutionToggle && (
            <button
              type="button"
              onClick={() => setRevealSolution((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg panel text-xs font-semibold hover:border-sky-400/60 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              {revealSolution ? 'Hide Solution' : 'Reveal'}
            </button>
          )}
          {onToggleBookmark && (
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg panel text-xs font-semibold cursor-pointer transition ${
                bookmarked ? 'text-amber-400 border-amber-500/40 bg-amber-500/10' : 'text-muted hover:text-[var(--text-primary)]'
              }`}
              title="Bookmark question for Dojo review"
            >
              <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-amber-400' : ''}`} />
              <span className="hidden sm:inline">{bookmarked ? 'Saved' : 'Save'}</span>
            </button>
          )}
        </div>
      </div>

      <div>
        <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight">
          {challenge.title}
        </h2>
        <p className="text-sm sm:text-[15px] text-muted mt-1 leading-relaxed">
          {challenge.prompt}
        </p>
      </div>

      {/* MCQ & Output Trace */}
      {(challenge.type === 'mcq' || challenge.type === 'output-trace') && (
        <div className="space-y-4">
          {challenge.code && (
            <CodeBlock code={challenge.code} language={challenge.language} />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {challenge.options.map((opt, idx) => {
              const isEliminated = eliminatedOptions.includes(idx);
              const isCorrectOpt = showResult && idx === challenge.correctIndex;
              const isWrongChosen =
                showResult && chosenOption === idx && idx !== challenge.correctIndex;

              let cls =
                'w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ';
              if (isCorrectOpt) {
                cls += 'border-emerald-400 bg-emerald-500/15 text-[var(--text-primary)]';
              } else if (isWrongChosen) {
                cls += 'border-rose-400 bg-rose-500/15 text-[var(--text-primary)]';
              } else if (isEliminated) {
                cls += 'border-[var(--border-subtle)] opacity-30 line-through pointer-events-none';
              } else {
                cls +=
                  'panel hover:border-sky-400/70 hover:bg-[var(--bg-elevated)] active:scale-[0.99]';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={disabled || Boolean(showResult) || isEliminated}
                  onClick={() => {
                    setChosenOption(idx);
                    onAnswer(idx === challenge.correctIndex);
                  }}
                  className={cls}
                >
                  <span className="kbd-hint mt-0.5 shrink-0">{idx + 1}</span>
                  <span className="text-sm font-medium leading-snug break-words font-mono-code sm:font-sans">
                    {opt}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bug Hunt */}
      {challenge.type === 'bug-hunt' && (
        <div className="space-y-3">
          <div className="text-xs text-sky-400 font-semibold">
            Click the exact buggy line in the editor below:
          </div>
          <CodeBlock
            code={challenge.code}
            language={challenge.language}
            selectableLines={!disabled && !showResult}
            selectedLine={selectedLine}
            onSelectLine={(lineNum) => {
              if (!disabled && !showResult) setSelectedLine(lineNum);
            }}
            correctLine={showResult ? challenge.buggyLine : null}
            wrongLine={
              showResult && selectedLine && selectedLine !== challenge.buggyLine
                ? selectedLine
                : null
            }
            dimmedLines={dimmedLines}
          />
          {challenge.hint && !showResult && (
            <div className="text-xs text-muted">Hint: {challenge.hint}</div>
          )}
          {!showResult && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={disabled || selectedLine === null}
                onClick={() => {
                  if (selectedLine !== null) {
                    onAnswer(selectedLine === challenge.buggyLine);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm hover:bg-sky-400 disabled:opacity-40 cursor-pointer transition"
              >
                Lock Line {selectedLine ?? '—'}
              </button>
              <span className="hidden sm:inline text-xs text-muted">
                or press <span className="kbd-hint">Ctrl+Enter</span>
              </span>
            </div>
          )}
          {showResult && (
            <div className="text-xs font-mono-code panel-elevated rounded-lg p-2.5 text-emerald-300">
              Fix: {challenge.fixSnippet}
            </div>
          )}
        </div>
      )}

      {/* Fill Code */}
      {challenge.type === 'fill-code' && (
        <div className="space-y-3">
          <div className="rounded-xl overflow-hidden border border-slate-700/80 bg-[#0d1320] p-4 font-mono-code text-sm text-slate-100 leading-7 overflow-x-auto">
            {challenge.codeTemplate.split(/(\{\{\d+\}\})/g).map((part, i) => {
              const m = part.match(/^\{\{(\d+)\}\}$/);
              if (!m) return <span key={i} className="whitespace-pre">{part}</span>;
              const blankIdx = Number(m[1]);
              const blank = challenge.blanks[blankIdx];
              if (!blank) return null;
              return (
                <input
                  key={i}
                  type="text"
                  disabled={disabled || Boolean(showResult)}
                  value={fillValues[blankIdx] ?? ''}
                  placeholder={blank.placeholder}
                  onChange={(e) => {
                    const next = [...fillValues];
                    next[blankIdx] = e.target.value;
                    setFillValues(next);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      submitFillCode();
                    }
                  }}
                  className="inline-block mx-1 px-2 py-0.5 rounded bg-slate-800 border border-sky-400/60 text-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-400 w-28 sm:w-36"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
              );
            })}
          </div>
          {!showResult && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={disabled}
                onClick={submitFillCode}
                className="px-5 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm hover:bg-sky-400 cursor-pointer transition"
              >
                Submit Answer
              </button>
              <span className="hidden sm:inline text-xs text-muted">
                <span className="kbd-hint">Enter</span> to submit
              </span>
            </div>
          )}
          {showResult && !showResult.correct && (
            <div className="text-xs font-mono-code panel-elevated rounded-lg p-2.5 text-emerald-300">
              Accepted: {challenge.blanks.map((b) => b.accepted[0]).join(', ')}
            </div>
          )}
        </div>
      )}

      {/* Live Code Lab */}
      {challenge.type === 'live-code' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted uppercase tracking-wider inline-flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-sky-400" />
                  {challenge.language.toUpperCase()} Editor
                </span>
                <div className="flex items-center gap-2">
                  {challenge.language === 'python' && (
                    <button
                      type="button"
                      onClick={() => setUsePyodide((v) => !v)}
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded border cursor-pointer transition ${
                        usePyodide
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                          : 'panel text-muted hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {usePyodide ? 'Browser Python ON' : 'Run with Browser Python'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLiveCode(challenge.starterCode)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-sky-400 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>
              </div>
              <textarea
                value={liveCode}
                onChange={(e) => setLiveCode(e.target.value)}
                spellCheck={false}
                rows={10}
                className="w-full rounded-xl border border-slate-700 bg-[#0d1320] text-slate-100 font-mono-code text-[13px] leading-6 p-3.5 focus:outline-none focus:ring-2 focus:ring-sky-500 resize-y"
              />
            </div>

            {challenge.webLabMode ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                <div className="rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-white">
                  <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-slate-900 text-emerald-400">
                    Target Preview
                  </div>
                  <iframe
                    title="Target Preview"
                    sandbox=""
                    srcDoc={targetPreviewSrcDoc}
                    className="w-full h-36 border-0 bg-white"
                  />
                </div>
                <div className="rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-white">
                  <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-slate-900 text-sky-400">
                    Your Preview (Live Sandboxed)
                  </div>
                  <iframe
                    title="Your Preview"
                    sandbox=""
                    srcDoc={livePreviewSrcDoc}
                    className="w-full h-36 border-0 bg-white"
                  />
                </div>
              </div>
            ) : (
              <div className="panel rounded-xl p-3.5 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-muted mb-2">
                    Test Assertions
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {(runOutput?.assertions ??
                      (challenge.jsAssertions ?? challenge.ruleChecks ?? []).map((a) => ({
                        description: a.description,
                        passed: false,
                        pending: true,
                      }))
                    ).map((a, idx) => {
                      const pending = 'pending' in a && a.pending;
                      return (
                        <li
                          key={idx}
                          className="flex items-start gap-2 font-mono-code"
                        >
                          {pending ? (
                            <span className="w-3.5 h-3.5 rounded-full border border-slate-500 mt-0.5 shrink-0" />
                          ) : a.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                          )}
                          <span className={pending ? 'text-muted' : a.passed ? 'text-emerald-400' : 'text-rose-400'}>
                            {a.description}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {runOutput && (
                  <div className="rounded-lg bg-[#0d1320] border border-slate-700 p-2.5 text-xs font-mono-code">
                    <div className="text-slate-400 mb-1">
                      Engine: {runOutput.engine} ({runOutput.durationMs}ms)
                    </div>
                    {runOutput.stdout && (
                      <div className="text-emerald-300 whitespace-pre-wrap">{runOutput.stdout}</div>
                    )}
                    {runOutput.stderr && (
                      <div className="text-rose-400 whitespace-pre-wrap mt-1">{runOutput.stderr}</div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {challenge.webLabMode && runOutput && (
            <div className="panel rounded-xl p-3 space-y-1.5">
              {runOutput.assertions.map((a, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  {a.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className={a.passed ? 'text-emerald-400' : 'text-rose-400'}>
                    {a.description}
                    {!a.passed && a.detail ? ` — ${a.detail}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}

          {challenge.hint && !showResult && (
            <div className="text-xs text-muted">Hint: {challenge.hint}</div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={running}
              onClick={() => void runLiveCode(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl panel font-semibold text-sm hover:border-sky-400/70 cursor-pointer"
            >
              <Play className="w-4 h-4 text-sky-400" />
              {running ? 'Running...' : 'Run & Check'}
            </button>
            {!showResult && (
              <button
                type="button"
                disabled={running || disabled}
                onClick={() => void runLiveCode(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm hover:bg-sky-400 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Submit Attack
              </button>
            )}
            <span className="hidden sm:inline text-xs text-muted">
              <span className="kbd-hint">Ctrl+Enter</span>
            </span>
          </div>
        </div>
      )}

      {revealSolution && (challenge.type === 'live-code' || challenge.type === 'fill-code') && (
        <div className="space-y-1.5 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Reference Solution
          </div>
          <CodeBlock code={challenge.solutionCode} language={challenge.language} />
        </div>
      )}
    </div>
  );
}
