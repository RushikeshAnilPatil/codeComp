import { useEffect, useMemo, useState } from 'react';
import { Flame, Play, RotateCcw, Timer, Trophy, Zap } from 'lucide-react';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';
import type { Challenge } from '../types/challenge';
import { shuffleSeeded } from '../utils/seeded';
import { sfx } from '../utils/audio';
import { ChallengeView } from '../components/ChallengeView';

export function BlitzPage({
  onBlitzComplete,
}: {
  onBlitzComplete: (score: number, correct: number, answered: number) => void;
}) {
  const [subjectFilter, setSubjectFilter] = useState<string>('mixed');
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [flash, setFlash] = useState<{ correct: boolean } | null>(null);
  const [seed, setSeed] = useState(() => String(Date.now()));

  const pool = useMemo<Challenge[]>(() => {
    const all = SUBJECT_REGISTRY.filter(
      (s) => subjectFilter === 'mixed' || s.id === subjectFilter
    ).flatMap((s) => s.questions);
    const rapid = all.filter((q) => q.type === 'bug-hunt' || q.type === 'output-trace');
    return shuffleSeeded(rapid, `blitz-${subjectFilter}-${seed}`);
  }, [subjectFilter, seed]);

  useEffect(() => {
    if (!running || finished) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          setFinished(true);
          sfx.ko();
          return 0;
        }
        if (prev <= 5) sfx.tick();
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, finished]);

  useEffect(() => {
    if (finished) {
      onBlitzComplete(score, correct, answered);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const startRace = () => {
    setSeed(String(Date.now()));
    setIdx(0);
    setScore(0);
    setStreak(0);
    setCorrect(0);
    setAnswered(0);
    setTimeLeft(60);
    setFlash(null);
    setFinished(false);
    setRunning(true);
    sfx.click();
  };

  const handleAnswer = (isCorrect: boolean) => {
    setAnswered((a) => a + 1);
    setFlash({ correct: isCorrect });
    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setCorrect((c) => c + 1);
      setScore((s) => s + 100 + Math.min(5, nextStreak) * 20);
      sfx.hit();
    } else {
      setStreak(0);
      sfx.miss();
    }
    window.setTimeout(() => {
      setFlash(null);
      setIdx((i) => i + 1);
    }, 420);
  };

  const current = pool[idx % Math.max(1, pool.length)];

  return (
    <div className="space-y-5">
      <div className="panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-amber-400 text-xs font-extrabold uppercase tracking-wider">
            <Zap className="w-4 h-4" />
            Rapid-Fire Arcade Mode
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
            Bug Hunt &amp; Output Race
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            60 seconds on the clock. Spot buggy lines and predict printed outputs as fast as possible.
          </p>
        </div>

        {!running && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-xl panel-elevated px-3 py-2.5 text-xs font-semibold"
            >
              <option value="mixed">All Subjects ({pool.length})</option>
              {SUBJECT_REGISTRY.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={startRace}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" /> Start 60s Race
            </button>
          </div>
        )}
      </div>

      {running && current && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="panel rounded-xl py-2.5">
              <div className={`font-mono-code font-black text-xl inline-flex items-center gap-1 ${timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-sky-400'}`}>
                <Timer className="w-4 h-4" /> {timeLeft}s
              </div>
              <div className="text-[10px] uppercase font-semibold text-muted">Clock</div>
            </div>
            <div className="panel rounded-xl py-2.5">
              <div className="font-mono-code font-black text-xl text-emerald-400">{score}</div>
              <div className="text-[10px] uppercase font-semibold text-muted">Score</div>
            </div>
            <div className="panel rounded-xl py-2.5">
              <div className="font-mono-code font-black text-xl text-amber-400 inline-flex items-center gap-1">
                <Flame className="w-4 h-4" /> {streak}x
              </div>
              <div className="text-[10px] uppercase font-semibold text-muted">Streak</div>
            </div>
          </div>

          <div className="panel rounded-2xl p-4 sm:p-6">
            <ChallengeView
              challenge={current}
              showResult={flash}
              onAnswer={handleAnswer}
            />
          </div>
        </div>
      )}

      {finished && (
        <div className="panel rounded-2xl p-8 text-center space-y-4">
          <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
          <h2 className="font-display text-3xl font-black">Time&apos;s Up!</h2>
          <div className="flex justify-center gap-6 font-mono-code">
            <div>
              <div className="text-2xl font-black text-sky-400">{score}</div>
              <div className="text-xs text-muted">Points</div>
            </div>
            <div>
              <div className="text-2xl font-black text-emerald-400">
                {correct}/{answered}
              </div>
              <div className="text-xs text-muted">Correct</div>
            </div>
          </div>
          <button
            type="button"
            onClick={startRace}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Race Again
          </button>
        </div>
      )}
    </div>
  );
}
