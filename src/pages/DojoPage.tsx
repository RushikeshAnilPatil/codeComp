import { useMemo, useState } from 'react';
import { BookOpen, Bookmark, CheckCircle2, ChevronRight } from 'lucide-react';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';
import type { ChallengeType, Difficulty } from '../types/challenge';
import type { PlayerProfile } from '../services/dataProvider';
import { ChallengeView } from '../components/ChallengeView';

export function DojoPage({
  profile,
  onToggleBookmark,
  onPracticeAnswer,
}: {
  profile: PlayerProfile;
  onToggleBookmark: (id: string) => void;
  onPracticeAnswer: (subjectId: string, correct: boolean) => void;
}) {
  const [subjectId, setSubjectId] = useState<string>(SUBJECT_REGISTRY[0]?.id ?? 'python');
  const [topicId, setTopicId] = useState<string>('all');
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<ChallengeType | 'all'>('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [result, setResult] = useState<{ correct: boolean } | null>(null);

  const subject = SUBJECT_REGISTRY.find((s) => s.id === subjectId) ?? SUBJECT_REGISTRY[0];

  const filtered = useMemo(() => {
    const base = onlyBookmarked
      ? SUBJECT_REGISTRY.flatMap((s) => s.questions).filter((q) =>
          profile.bookmarks.includes(q.id)
        )
      : subject?.questions ?? [];

    return base.filter((q) => {
      if (!onlyBookmarked && topicId !== 'all' && q.topic !== topicId) return false;
      if (difficulty !== 'all' && q.difficulty !== difficulty) return false;
      if (typeFilter !== 'all' && q.type !== typeFilter) return false;
      return true;
    });
  }, [difficulty, onlyBookmarked, profile.bookmarks, subject, topicId, typeFilter]);

  const activeQuestion =
    filtered.find((q) => q.id === activeId) ?? filtered[0] ?? null;

  const selectQuestion = (id: string) => {
    setActiveId(id);
    setResult(null);
  };

  return (
    <div className="space-y-5">
      <div className="panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-sky-400 text-xs font-extrabold uppercase tracking-wider">
              <BookOpen className="w-4 h-4" /> Untimed Practice Workbench
            </div>
            <h1 className="font-display text-2xl font-extrabold mt-0.5">Subject Dojo</h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setOnlyBookmarked((v) => !v);
              setResult(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition border ${
              onlyBookmarked
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'panel text-muted hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Bookmarked ({profile.bookmarks.length})
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <select
            value={subjectId}
            disabled={onlyBookmarked}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setTopicId('all');
              setActiveId(null);
              setResult(null);
            }}
            className="rounded-xl panel-elevated px-3 py-2 text-xs font-semibold disabled:opacity-40"
          >
            {SUBJECT_REGISTRY.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.questions.length})
              </option>
            ))}
          </select>

          <select
            value={topicId}
            disabled={onlyBookmarked}
            onChange={(e) => {
              setTopicId(e.target.value);
              setActiveId(null);
              setResult(null);
            }}
            className="rounded-xl panel-elevated px-3 py-2 text-xs font-semibold disabled:opacity-40"
          >
            <option value="all">All Topics</option>
            {subject?.topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value as Difficulty | 'all');
              setActiveId(null);
              setResult(null);
            }}
            className="rounded-xl panel-elevated px-3 py-2 text-xs font-semibold"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as ChallengeType | 'all');
              setActiveId(null);
              setResult(null);
            }}
            className="rounded-xl panel-elevated px-3 py-2 text-xs font-semibold"
          >
            <option value="all">All Formats</option>
            <option value="mcq">MCQ</option>
            <option value="output-trace">Output Trace</option>
            <option value="bug-hunt">Bug Hunt</option>
            <option value="fill-code">Fill Code</option>
            <option value="live-code">Live Lab</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Question List */}
        <aside className="lg:col-span-4 panel rounded-2xl p-3 max-h-[540px] overflow-y-auto space-y-1.5">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted">
              No questions match these filters.
            </div>
          ) : (
            filtered.map((q) => {
              const active = activeQuestion?.id === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => selectQuestion(q.id)}
                  className={`w-full text-left p-3 rounded-xl transition flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'bg-sky-500/15 border border-sky-400/50'
                      : 'hover:bg-[var(--bg-elevated)] border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{q.title}</div>
                    <div className="text-[10px] text-muted uppercase mt-0.5">
                      {q.difficulty} • {q.type.replace('-', ' ')}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted shrink-0" />
                </button>
              );
            })
          )}
        </aside>

        {/* Active Practice Area */}
        <section className="lg:col-span-8 panel rounded-2xl p-4 sm:p-6 space-y-4">
          {activeQuestion ? (
            <>
              <ChallengeView
                challenge={activeQuestion}
                showResult={result}
                showSolutionToggle
                bookmarked={profile.bookmarks.includes(activeQuestion.id)}
                onToggleBookmark={() => onToggleBookmark(activeQuestion.id)}
                onAnswer={(correct) => {
                  setResult({ correct });
                  onPracticeAnswer(activeQuestion.subjectId, correct);
                }}
              />
              {result && (
                <div
                  className={`rounded-xl p-4 border space-y-2 ${
                    result.correct
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-rose-500/10 border-rose-500/40'
                  }`}
                >
                  <div className="font-bold text-sm inline-flex items-center gap-1.5">
                    <CheckCircle2 className={`w-4 h-4 ${result.correct ? 'text-emerald-400' : 'text-rose-400'}`} />
                    {result.correct ? 'Correct! Great catch.' : 'Not quite — check the explanation below.'}
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed">{activeQuestion.explanation}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const i = filtered.findIndex((x) => x.id === activeQuestion.id);
                      const next = filtered[(i + 1) % filtered.length];
                      if (next) selectQuestion(next.id);
                    }}
                    className="px-4 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Next Question
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="p-10 text-center text-sm text-muted">
              Select a question from the list to begin practicing.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
