import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Flame,
  Pause,
  RotateCcw,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { Challenge, Difficulty } from '../types/challenge';
import { getQuestionById, getSubjectById, SUBJECT_REGISTRY } from '../data/subjects/registry';
import {
  createInitialBattleState,
  getNextAdaptiveDifficulty,
  getRivalForDifficulty,
  getRoundTimeSeconds,
  isBossOrSuddenDeathRound,
  MAX_HP,
  resolveRound,
  RIVALS,
  type BattleRoundResult,
  type PowerUpType,
} from '../engine/battleEngine';
import { getDailyBlitzQuestions, getIstDateKey, shuffleSeeded } from '../utils/seeded';
import { buildChallengeShareUrl } from '../utils/challengeLink';
import { sfx } from '../utils/audio';
import type { MatchRecord, PlayerProfile } from '../services/dataProvider';
import type { DuelLaunchConfig } from './HomePage';
import { FighterAvatar } from '../components/Avatar';
import { ChallengeView } from '../components/ChallengeView';

interface ReviewEntry {
  challenge: Challenge;
  correct: boolean;
}

const POWERUP_LABELS: Record<PowerUpType, { label: string; desc: string }> = {
  'fifty-fifty': { label: '50/50 Scan', desc: 'Eliminate 2 options or dim safe lines' },
  'time-freeze': { label: 'Time Freeze', desc: '+10 seconds on timer' },
  shield: { label: 'Shield', desc: 'Block next rival counter-hit' },
};

export function ArenaPage({
  config,
  profile,
  onToggleBookmark,
  onMatchComplete,
  onExit,
}: {
  config: DuelLaunchConfig;
  profile: PlayerProfile;
  onToggleBookmark: (questionId: string) => void;
  onMatchComplete: (record: MatchRecord, perQuestion: ReviewEntry[], context: { flawless: boolean; isDaily: boolean; dateKey?: string }) => void;
  onExit: () => void;
}) {
  const rival = useMemo(() => {
    if (config.mode === 'challenge' && config.challengePayload) {
      return {
        id: 'friend-challenge',
        name: config.challengePayload.senderName,
        title: `Target: ${config.challengePayload.score} pts`,
        difficulty: config.challengePayload.difficulty === 'adaptive' ? 'medium' : config.challengePayload.difficulty,
        avatarId: 'bot-async',
        taunt: `Beat my score of ${config.challengePayload.score}!`,
        color: '#38bdf8',
      };
    }
    if (config.mode === 'hotseat') {
      return {
        id: 'hotseat-p2',
        name: config.player2Name || 'Player 2',
        title: 'Local Challenger',
        difficulty: config.difficulty === 'adaptive' ? 'medium' : config.difficulty,
        avatarId: 'cyber-4',
        taunt: 'Your turn next!',
        color: '#facc15',
      };
    }
    return RIVALS.find((r) => r.id === config.rivalId) ?? getRivalForDifficulty(config.difficulty);
  }, [config]);

  const [sessionSeed, setSessionSeed] = useState(() => String(Date.now()));
  const questions = useMemo<Challenge[]>(() => {
    if (config.mode === 'daily') {
      return getDailyBlitzQuestions(getIstDateKey());
    }
    if (config.mode === 'challenge' && config.challengePayload) {
      const mapped = config.challengePayload.questionIds
        .map((id) => getQuestionById(id))
        .filter((q): q is Challenge => Boolean(q));
      if (mapped.length > 0) return mapped;
    }
    const pool =
      config.subjectId === 'mixed'
        ? SUBJECT_REGISTRY.flatMap((s) => s.questions)
        : getSubjectById(config.subjectId)?.questions ?? [];
    return shuffleSeeded(pool, `${config.subjectId}-${config.difficulty}-${sessionSeed}`);
  }, [config, sessionSeed]);

  const [qIndex, setQIndex] = useState(0);
  const [battle, setBattle] = useState(() => createInitialBattleState());
  const [currentDiff, setCurrentDiff] = useState<Difficulty>(
    config.difficulty === 'adaptive' ? 'medium' : config.difficulty
  );
  const [, setRecentResults] = useState<boolean[]>([]);
  const [reviewLog, setReviewLog] = useState<ReviewEntry[]>([]);
  const [lastRound, setLastRound] = useState<BattleRoundResult | null>(null);
  const [paused, setPaused] = useState(false);
  const [matchOver, setMatchOver] = useState<'player' | 'rival' | null>(null);
  const [shakeSide, setShakeSide] = useState<'player' | 'rival' | null>(null);
  const [critBanner, setCritBanner] = useState<string | null>(null);
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [dimmedLines, setDimmedLines] = useState<number[]>([]);
  const [copiedShare, setCopiedShare] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [hotseatScores, setHotseatScores] = useState<[number, number]>([0, 0]);
  const [hotseatTurn, setHotseatTurn] = useState<0 | 1>(0);

  const startedAtRef = useRef<number>(Date.now());
  const roundStartRef = useRef<number>(Date.now());
  const savedMatchRef = useRef(false);

  const currentQuestion = questions[qIndex % Math.max(1, questions.length)];
  const bossRound = isBossOrSuddenDeathRound(battle.round, battle.playerHp, battle.rivalHp);
  const roundTotalSec = getRoundTimeSeconds(currentDiff, bossRound);
  const [remainingSec, setRemainingSec] = useState(roundTotalSec);

  const finishMatch = useCallback(
    (winner: 'player' | 'rival', finalBattle: typeof battle, finalReview: ReviewEntry[]) => {
      setMatchOver(winner);
      if (winner === 'player') sfx.ko();
      else sfx.defeat();

      if (savedMatchRef.current) return;
      savedMatchRef.current = true;

      const total = finalReview.length || 1;
      const accuracy = Math.round((finalBattle.correctCount / total) * 100);
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const xpEarned =
        (winner === 'player' ? 120 : 40) +
        finalBattle.correctCount * 18 +
        finalBattle.bestStreak * 10 +
        (config.mode === 'daily' ? 60 : 0);

      const record: MatchRecord = {
        id: `m-${Date.now()}`,
        timestamp: new Date().toISOString(),
        mode: config.mode,
        subjectId: config.subjectId,
        difficulty: config.difficulty,
        rivalName: rival.name,
        won: winner === 'player',
        score: finalBattle.score,
        accuracy,
        correctCount: finalBattle.correctCount,
        wrongCount: finalBattle.wrongCount,
        bestStreak: finalBattle.bestStreak,
        xpEarned,
        durationSec,
        questionIds: finalReview.map((r) => r.challenge.id),
      };

      onMatchComplete(record, finalReview, {
        flawless: winner === 'player' && finalBattle.playerHp === MAX_HP,
        isDaily: config.mode === 'daily',
        dateKey: config.mode === 'daily' ? getIstDateKey() : undefined,
      });
    },
    [config, onMatchComplete, rival.name]
  );

  const handleAnswer = useCallback(
    (correct: boolean) => {
      if (!currentQuestion || lastRound || matchOver) return;
      const responseMs = Date.now() - roundStartRef.current;

      const res = resolveRound({
        state: battle,
        difficulty: currentDiff,
        correct,
        remainingSeconds: remainingSec,
        totalSeconds: roundTotalSec,
        responseMs,
      });

      const nextBattle = {
        ...battle,
        playerHp: res.newPlayerHp,
        rivalHp: res.newRivalHp,
        streak: res.newStreak,
        rivalStreak: res.newRivalStreak,
        bestStreak: res.newBestStreak,
        score: battle.score + res.scoreGained,
        comboMultiplier: res.multiplier,
        shieldActive: res.shieldBlocked ? false : battle.shieldActive,
        activePowerUp: res.powerUpEarned ?? battle.activePowerUp,
        correctCount: battle.correctCount + (correct ? 1 : 0),
        wrongCount: battle.wrongCount + (correct ? 0 : 1),
        totalResponseMs: battle.totalResponseMs + responseMs,
      };

      setBattle(nextBattle);
      setLastRound(res);
      const nextReview = [...reviewLog, { challenge: currentQuestion, correct }];
      setReviewLog(nextReview);
      setRecentResults((prev) => {
        const next = [...prev, correct];
        if (config.difficulty === 'adaptive') {
          setCurrentDiff((d) => getNextAdaptiveDifficulty(d, next));
        }
        return next;
      });

      if (config.mode === 'hotseat' && correct) {
        setHotseatScores((prev) => {
          const copy: [number, number] = [...prev];
          copy[hotseatTurn] += res.scoreGained;
          return copy;
        });
      }

      if (correct) {
        if (res.isCritical) {
          sfx.crit();
          setCritBanner(res.isBossRound ? `BOSS HIT! -${res.playerDamageDealt}` : `CRITICAL! -${res.playerDamageDealt}`);
        } else {
          sfx.hit();
          setCritBanner(`-${res.playerDamageDealt} HP`);
        }
        if (res.powerUpEarned) sfx.powerUp();
        else if (res.newStreak >= 3) sfx.streak();
        setShakeSide('rival');
      } else if (res.shieldBlocked) {
        sfx.shieldBlock();
        setCritBanner('SHIELDED!');
      } else {
        sfx.miss();
        setCritBanner(`-${res.rivalDamageDealt} HP`);
        setShakeSide('player');
      }

      window.setTimeout(() => setShakeSide(null), 450);
      window.setTimeout(() => setCritBanner(null), 950);

      if (config.mode === 'daily' && nextReview.length >= questions.length) {
        const winner = nextBattle.playerHp > 0 ? 'player' : 'rival';
        window.setTimeout(() => finishMatch(winner, nextBattle, nextReview), 650);
      } else if (res.battleOver && res.winner) {
        window.setTimeout(() => finishMatch(res.winner!, nextBattle, nextReview), 650);
      }
    },
    [
      battle,
      config.difficulty,
      config.mode,
      currentDiff,
      currentQuestion,
      finishMatch,
      hotseatTurn,
      lastRound,
      matchOver,
      questions.length,
      remainingSec,
      reviewLog,
      roundTotalSec,
    ]
  );

  // Countdown timer
  useEffect(() => {
    if (paused || lastRound || matchOver) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          handleAnswer(false);
          return 0;
        }
        if (prev <= 6) sfx.tick();
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, lastRound, matchOver, handleAnswer]);

  const handleNextRound = useCallback(() => {
    if (!lastRound || matchOver) return;
    const nextRoundNum = battle.round + 1;
    const nextBoss = isBossOrSuddenDeathRound(nextRoundNum, battle.playerHp, battle.rivalHp);
    setBattle((prev) => ({ ...prev, round: nextRoundNum }));
    setQIndex((i) => i + 1);
    setLastRound(null);
    setEliminatedOptions([]);
    setDimmedLines([]);
    setRemainingSec(getRoundTimeSeconds(currentDiff, nextBoss));
    roundStartRef.current = Date.now();
    if (config.mode === 'hotseat') setHotseatTurn((t) => (t === 0 ? 1 : 0));
  }, [battle.playerHp, battle.rivalHp, battle.round, config.mode, currentDiff, lastRound, matchOver]);

  // Keyboard shortcuts: N to advance, Esc to pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !matchOver) {
        setPaused((p) => !p);
      } else if (e.key.toLowerCase() === 'n' && lastRound && !matchOver) {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNextRound, lastRound, matchOver]);

  const handleUsePowerUp = () => {
    const pu = battle.activePowerUp;
    if (!pu || lastRound || matchOver) return;
    sfx.powerUp();

    if (pu === 'time-freeze') {
      setRemainingSec((s) => s + 10);
    } else if (pu === 'shield') {
      setBattle((prev) => ({ ...prev, shieldActive: true, activePowerUp: null }));
      return;
    } else if (pu === 'fifty-fifty' && currentQuestion) {
      if (currentQuestion.type === 'mcq' || currentQuestion.type === 'output-trace') {
        const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQuestion.correctIndex);
        setEliminatedOptions(wrongIndices.slice(0, 2));
      } else if (currentQuestion.type === 'bug-hunt') {
        const lines = currentQuestion.code.split('\n').length;
        const dimmed: number[] = [];
        for (let l = 1; l <= lines; l++) {
          if (Math.abs(l - currentQuestion.buggyLine) > 1) dimmed.push(l);
        }
        setDimmedLines(dimmed);
      }
    }
    setBattle((prev) => ({ ...prev, activePowerUp: null }));
  };

  const handleRematch = () => {
    savedMatchRef.current = false;
    startedAtRef.current = Date.now();
    roundStartRef.current = Date.now();
    setSessionSeed(String(Date.now()));
    setBattle(createInitialBattleState());
    setQIndex(0);
    setRecentResults([]);
    setReviewLog([]);
    setLastRound(null);
    setMatchOver(null);
    setShowReview(false);
    setEliminatedOptions([]);
    setDimmedLines([]);
    setHotseatScores([0, 0]);
    setHotseatTurn(0);
    setRemainingSec(getRoundTimeSeconds(currentDiff, false));
  };

  const shareUrl = useMemo(() => {
    if (!matchOver) return '';
    const accuracy = reviewLog.length
      ? Math.round((battle.correctCount / reviewLog.length) * 100)
      : 0;
    return buildChallengeShareUrl({
      v: 1,
      senderName: profile.name,
      senderBatch: profile.batch,
      subjectId: config.subjectId,
      difficulty: config.difficulty,
      score: battle.score,
      accuracy,
      durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
      questionIds: reviewLog.map((r) => r.challenge.id),
      createdAt: new Date().toISOString(),
    });
  }, [battle.correctCount, battle.score, config.difficulty, config.subjectId, matchOver, profile.batch, profile.name, reviewLog]);

  const handleCopyShare = () => {
    const text = `I scored ${battle.score} pts on CodeComp (PW IOI Pune)! Can you beat my duel?\n${shareUrl}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  const subjectObj = getSubjectById(currentQuestion?.subjectId ?? '');
  const timerPct = Math.max(0, Math.min(100, (remainingSec / roundTotalSec) * 100));

  if (!currentQuestion) {
    return (
      <div className="panel rounded-2xl p-8 text-center">
        <p className="text-muted">No questions found for this arena.</p>
        <button type="button" onClick={onExit} className="mt-4 px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold cursor-pointer">
          Back to Arena
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-[var(--text-primary)] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Exit Arena
        </button>
        <div className="flex items-center gap-2">
          {config.mode === 'challenge' && config.challengePayload && (
            <span className="px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-[11px] font-bold">
              Beat {config.challengePayload.senderName}: {config.challengePayload.score} pts
            </span>
          )}
          <button
            type="button"
            onClick={() => setPaused(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg panel text-xs font-semibold cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" /> Pause
          </button>
        </div>
      </div>

      {/* Boss Round Banner */}
      {bossRound && !matchOver && (
        <div className="rounded-xl bg-gradient-to-r from-rose-500/25 via-amber-500/25 to-rose-500/25 border border-rose-500/40 px-4 py-2 text-center font-display font-extrabold text-xs sm:text-sm uppercase tracking-widest text-amber-300 animate-pulse">
          ⚡ Boss / Sudden Death Round — 1.5x Damage &amp; Tighter Timer ⚡
        </div>
      )}

      {/* Fighter HUD */}
      <section className="relative panel rounded-2xl p-3.5 sm:p-5 overflow-hidden">
        {critBanner && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 font-display font-black text-2xl sm:text-3xl text-amber-300 drop-shadow-[0_4px_16px_rgba(250,204,21,0.65)] animate-crit-pop whitespace-nowrap">
            {critBanner}
          </div>
        )}

        <div className="grid grid-cols-12 gap-3 items-center">
          {/* Player */}
          <div className={`col-span-5 space-y-2 ${shakeSide === 'player' ? 'animate-hit-shake animate-flash-damage' : ''}`}>
            <div className="flex items-center gap-2 sm:gap-3">
              <FighterAvatar
                avatarId={profile.avatarId}
                size={46}
                className="shrink-0 animate-float-slow hidden sm:block"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display font-bold text-xs sm:text-sm truncate">
                    {config.mode === 'hotseat' && hotseatTurn === 0 ? '▸ ' : ''}
                    {profile.name}
                  </span>
                  <span className="font-mono-code font-bold text-xs text-emerald-400">
                    {battle.playerHp} HP
                  </span>
                </div>
                <div className="h-3 rounded-full bg-slate-800 overflow-hidden mt-1 border border-slate-700">
                  <div
                    className={`h-full transition-all duration-300 ${
                      battle.playerHp > 40 ? 'bg-gradient-to-r from-emerald-500 to-lime-400' : 'bg-gradient-to-r from-rose-600 to-orange-400'
                    }`}
                    style={{ width: `${(battle.playerHp / MAX_HP) * 100}%` }}
                  />
                </div>
                <div className="flex items-center gap-2 mt-1 text-[11px] font-bold">
                  {battle.streak > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-amber-400">
                      <Flame className="w-3 h-3" /> {battle.streak}
                    </span>
                  )}
                  {battle.shieldActive && (
                    <span className="inline-flex items-center gap-0.5 text-sky-400">
                      <Shield className="w-3 h-3" /> Shield
                    </span>
                  )}
                  <span className="text-muted font-mono-code">
                    {config.mode === 'hotseat' ? `${hotseatScores[0]} pts` : `${battle.score} pts`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Center Round + Timer */}
          <div className="col-span-2 flex flex-col items-center justify-center text-center">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted">
              R{battle.round}
            </span>
            <div className={`font-mono-code font-black text-lg sm:text-2xl leading-none mt-0.5 ${remainingSec <= 6 ? 'text-rose-400 animate-pulse' : 'text-sky-400'}`}>
              {remainingSec}s
            </div>
            <div className="w-full max-w-[70px] h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1.5">
              <div
                className={`h-full transition-all duration-500 ${remainingSec <= 6 ? 'bg-rose-500' : 'bg-sky-400'}`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
            <span className="text-[10px] font-bold mt-1" style={{ color: subjectObj?.color ?? '#38bdf8' }}>
              {subjectObj?.shortName ?? 'ARENA'}
            </span>
          </div>

          {/* Rival */}
          <div className={`col-span-5 space-y-2 ${shakeSide === 'rival' ? 'animate-hit-shake animate-flash-damage' : ''}`}>
            <div className="flex items-center gap-2 sm:gap-3 flex-row-reverse">
              <FighterAvatar
                avatarId={rival.avatarId}
                size={46}
                isRival={config.mode !== 'hotseat'}
                className="shrink-0 animate-float-slow hidden sm:block"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-code font-bold text-xs text-rose-400">
                    {battle.rivalHp} HP
                  </span>
                  <span className="font-display font-bold text-xs sm:text-sm truncate">
                    {config.mode === 'hotseat' && hotseatTurn === 1 ? '▸ ' : ''}
                    {rival.name}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-slate-800 overflow-hidden mt-1 border border-slate-700">
                  <div
                    className="h-full ml-auto bg-gradient-to-l from-rose-500 to-amber-400 transition-all duration-300"
                    style={{ width: `${(battle.rivalHp / MAX_HP) * 100}%` }}
                  />
                </div>
                <div className="flex items-center justify-end gap-2 mt-1 text-[11px] font-semibold text-muted">
                  <span>{battle.comboMultiplier}x combo</span>
                  {config.mode === 'hotseat' && (
                    <span className="font-mono-code text-amber-400">{hotseatScores[1]} pts</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Power-Up Bar */}
        {battle.activePowerUp && !matchOver && (
          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-amber-400 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Power-Up Ready: {POWERUP_LABELS[battle.activePowerUp].label}
              <span className="hidden sm:inline text-muted font-normal">
                — {POWERUP_LABELS[battle.activePowerUp].desc}
              </span>
            </div>
            <button
              type="button"
              onClick={handleUsePowerUp}
              disabled={Boolean(lastRound)}
              className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer disabled:opacity-40"
            >
              Activate
            </button>
          </div>
        )}
      </section>

      {/* Match Over Overlay Card */}
      {matchOver ? (
        <section className="panel rounded-2xl p-6 sm:p-8 text-center space-y-5">
          <div className="animate-ko-slam">
            <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-3 ${
              matchOver === 'player' ? 'bg-amber-400/20 text-amber-400' : 'bg-rose-500/20 text-rose-400'
            }`}>
              {matchOver === 'player' ? <Trophy className="w-9 h-9" /> : <XCircle className="w-9 h-9" />}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-black tracking-tight">
              {matchOver === 'player' ? 'K.O. VICTORY!' : 'DEFEATED'}
            </h2>
            <p className="text-sm text-muted mt-1">
              {matchOver === 'player'
                ? `You knocked out ${rival.name} with ${battle.playerHp} HP left.`
                : `${rival.name} took the round. Review the solutions and rematch!`}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
            <div className="panel-elevated rounded-xl p-3">
              <div className="font-display font-black text-xl text-sky-400">{battle.score}</div>
              <div className="text-[11px] text-muted uppercase font-semibold">Score</div>
            </div>
            <div className="panel-elevated rounded-xl p-3">
              <div className="font-display font-black text-xl text-emerald-400">
                {reviewLog.length ? Math.round((battle.correctCount / reviewLog.length) * 100) : 0}%
              </div>
              <div className="text-[11px] text-muted uppercase font-semibold">Accuracy</div>
            </div>
            <div className="panel-elevated rounded-xl p-3">
              <div className="font-display font-black text-xl text-amber-400">{battle.bestStreak}</div>
              <div className="text-[11px] text-muted uppercase font-semibold">Best Streak</div>
            </div>
            <div className="panel-elevated rounded-xl p-3">
              <div className="font-display font-black text-xl text-fuchsia-400">
                {battle.correctCount}/{reviewLog.length}
              </div>
              <div className="text-[11px] text-muted uppercase font-semibold">Solved</div>
            </div>
          </div>

          {/* Share Challenge Link */}
          <div className="max-w-xl mx-auto panel-elevated rounded-xl p-3.5 text-left space-y-2">
            <div className="text-xs font-bold text-sky-400 inline-flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5" /> Share Challenge Link (WhatsApp Ready)
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-lg panel px-3 py-2 text-[11px] font-mono-code text-muted"
              />
              <button
                type="button"
                onClick={handleCopyShare}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
              >
                {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedShare ? 'Copied!' : 'Copy Invite'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleRematch}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Instant Rematch
            </button>
            <button
              type="button"
              onClick={() => setShowReview((v) => !v)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl panel font-bold text-sm cursor-pointer"
            >
              <Swords className="w-4 h-4" /> {showReview ? 'Hide' : 'Review'} Mistakes ({reviewLog.filter((r) => !r.correct).length})
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-5 py-2.5 rounded-xl panel text-muted hover:text-[var(--text-primary)] font-bold text-sm cursor-pointer"
            >
              Arena Home
            </button>
          </div>

          {showReview && (
            <div className="text-left max-w-3xl mx-auto space-y-3 pt-2">
              {reviewLog.map((item, idx) => (
                <div
                  key={`${item.challenge.id}-${idx}`}
                  className={`panel rounded-xl p-4 border-l-4 ${
                    item.correct ? 'border-l-emerald-400' : 'border-l-rose-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span>{item.challenge.title}</span>
                    <span className={item.correct ? 'text-emerald-400' : 'text-rose-400'}>
                      {item.correct ? 'CORRECT' : 'MISSED'}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-1">{item.challenge.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* Active Question Panel */
        <section className="panel rounded-2xl p-4 sm:p-6 space-y-4">
          <ChallengeView
            challenge={currentQuestion}
            disabled={paused}
            eliminatedOptions={eliminatedOptions}
            dimmedLines={dimmedLines}
            showResult={lastRound ? { correct: lastRound.correct } : null}
            bookmarked={profile.bookmarks.includes(currentQuestion.id)}
            onToggleBookmark={() => onToggleBookmark(currentQuestion.id)}
            onAnswer={handleAnswer}
          />

          {/* Instant Feedback Drawer */}
          {lastRound && (
            <div
              className={`rounded-xl p-4 border space-y-2.5 ${
                lastRound.correct
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : lastRound.shieldBlocked
                  ? 'bg-sky-500/10 border-sky-500/40'
                  : 'bg-rose-500/10 border-rose-500/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-display font-extrabold text-sm sm:text-base">
                  {lastRound.correct
                    ? `Hit! Dealt ${lastRound.playerDamageDealt} DMG (+${lastRound.scoreGained} pts)`
                    : lastRound.shieldBlocked
                    ? 'Shield Blocked the Counter-Hit!'
                    : `Counter-Hit! You took ${lastRound.rivalDamageDealt} DMG`}
                </div>
                {lastRound.correct && (
                  <div className="text-[11px] font-mono-code text-muted">
                    Speed +{lastRound.speedBonusPct}% • Streak +{lastRound.streakBonusPct}%
                  </div>
                )}
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]/90">
                {currentQuestion.explanation}
              </p>
              {!lastRound.battleOver && (
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleNextRound}
                    className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                  >
                    Next Round
                  </button>
                  <span className="hidden sm:inline text-xs text-muted">
                    Press <span className="kbd-hint">N</span>
                  </span>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Pause Modal */}
      {paused && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="panel rounded-2xl p-6 max-w-sm w-full space-y-4 text-center">
            <Clock className="w-8 h-8 text-sky-400 mx-auto" />
            <h3 className="font-display font-extrabold text-xl">Duel Paused</h3>
            <p className="text-xs text-muted">
              Timer is frozen. Resume when ready or exit back to the arena home.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="w-full py-2.5 rounded-xl bg-sky-500 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                Resume Duel
              </button>
              <button
                type="button"
                onClick={handleRematch}
                className="w-full py-2.5 rounded-xl panel font-bold text-sm cursor-pointer"
              >
                Restart Match
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full py-2.5 rounded-xl panel text-rose-400 font-bold text-sm cursor-pointer"
              >
                Quit to Home
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
