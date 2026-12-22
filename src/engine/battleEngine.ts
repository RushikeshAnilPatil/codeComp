import type { Difficulty } from '../types/challenge';

export type PowerUpType = 'fifty-fifty' | 'time-freeze' | 'shield';

export interface RivalProfile {
  id: string;
  name: string;
  title: string;
  difficulty: Difficulty;
  avatarId: string;
  taunt: string;
  color: string;
}

export const RIVALS: RivalProfile[] = [
  {
    id: 'syntax-rookie',
    name: 'Syntax Rookie',
    title: 'Freshman Bot',
    difficulty: 'easy',
    avatarId: 'bot-rookie',
    taunt: 'Forgot a semicolon? Happens to the best of us.',
    color: '#22c55e',
  },
  {
    id: 'loop-bandit',
    name: 'Loop Bandit',
    title: 'Iteration Hunter',
    difficulty: 'easy',
    avatarId: 'bot-bandit',
    taunt: 'Hope your base case holds up under pressure!',
    color: '#10b981',
  },
  {
    id: 'null-pointer',
    name: 'Null Pointer',
    title: 'Edge-Case Menace',
    difficulty: 'medium',
    avatarId: 'bot-null',
    taunt: 'Expect the unexpected exception.',
    color: '#3b82f6',
  },
  {
    id: 'async-phantom',
    name: 'Async Phantom',
    title: 'Event-Loop Duelist',
    difficulty: 'medium',
    avatarId: 'bot-async',
    taunt: 'By the time your Promise resolves, I already won.',
    color: '#8b5cf6',
  },
  {
    id: 'compiler-boss',
    name: 'Compiler Boss',
    title: 'Final Exam Guardian',
    difficulty: 'hard',
    avatarId: 'bot-boss',
    taunt: 'Zero warnings. Zero mercy.',
    color: '#ef4444',
  },
];

export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  { timeSeconds: number; baseDamage: number; playerDamageOnMiss: number; xpMultiplier: number }
> = {
  easy: { timeSeconds: 25, baseDamage: 18, playerDamageOnMiss: 15, xpMultiplier: 1.0 },
  medium: { timeSeconds: 35, baseDamage: 24, playerDamageOnMiss: 18, xpMultiplier: 1.35 },
  hard: { timeSeconds: 50, baseDamage: 30, playerDamageOnMiss: 22, xpMultiplier: 1.75 },
};

export const MAX_HP = 100;

export interface BattleRoundResult {
  correct: boolean;
  playerDamageDealt: number;
  rivalDamageDealt: number;
  newPlayerHp: number;
  newRivalHp: number;
  newStreak: number;
  newRivalStreak: number;
  newBestStreak: number;
  scoreGained: number;
  isCritical: boolean;
  isBossRound: boolean;
  shieldBlocked: boolean;
  powerUpEarned: PowerUpType | null;
  battleOver: boolean;
  winner: 'player' | 'rival' | null;
  multiplier: number;
  speedBonusPct: number;
  streakBonusPct: number;
}

export interface BattleState {
  playerHp: number;
  rivalHp: number;
  round: number;
  streak: number;
  rivalStreak: number;
  bestStreak: number;
  score: number;
  comboMultiplier: number;
  activePowerUp: PowerUpType | null;
  shieldActive: boolean;
  correctCount: number;
  wrongCount: number;
  totalResponseMs: number;
}

export function createInitialBattleState(): BattleState {
  return {
    playerHp: MAX_HP,
    rivalHp: MAX_HP,
    round: 1,
    streak: 0,
    rivalStreak: 0,
    bestStreak: 0,
    score: 0,
    comboMultiplier: 1,
    activePowerUp: null,
    shieldActive: false,
    correctCount: 0,
    wrongCount: 0,
    totalResponseMs: 0,
  };
}

export function isBossOrSuddenDeathRound(
  round: number,
  playerHp: number,
  rivalHp: number
): boolean {
  if (round > 0 && round % 4 === 0) return true;
  if (playerHp <= 25 && rivalHp <= 25 && playerHp === rivalHp) return true;
  return false;
}

export function getRoundTimeSeconds(
  difficulty: Difficulty,
  isBossRound: boolean
): number {
  const base = DIFFICULTY_CONFIG[difficulty].timeSeconds;
  return isBossRound ? Math.max(15, Math.round(base * 0.8)) : base;
}

export function rollRandomPowerUp(round: number): PowerUpType {
  const pool: PowerUpType[] = ['fifty-fifty', 'time-freeze', 'shield'];
  return pool[round % pool.length];
}

export function getComboMultiplier(streak: number): number {
  if (streak >= 5) return 2.5;
  if (streak >= 3) return 2.0;
  if (streak >= 2) return 1.5;
  return 1.0;
}

export function resolveRound(params: {
  state: BattleState;
  difficulty: Difficulty;
  correct: boolean;
  remainingSeconds: number;
  totalSeconds: number;
  responseMs: number;
}): BattleRoundResult {
  const { state, difficulty, correct, remainingSeconds, totalSeconds } = params;
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const isBossRound = isBossOrSuddenDeathRound(state.round, state.playerHp, state.rivalHp);
  const bossMultiplier = isBossRound ? 1.5 : 1.0;

  if (correct) {
    const newStreak = state.streak + 1;
    const newBestStreak = Math.max(state.bestStreak, newStreak);
    const timeFraction =
      totalSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / totalSeconds)) : 0;
    const speedBonusPct = Math.round(timeFraction * 40);
    const streakBonusPct = Math.min(50, (newStreak - 1) * 10);

    const rawDamage =
      cfg.baseDamage *
      (1 + timeFraction * 0.4 + Math.min(0.5, (newStreak - 1) * 0.1)) *
      bossMultiplier;
    const playerDamageDealt = Math.max(10, Math.round(rawDamage));
    const newRivalHp = Math.max(0, state.rivalHp - playerDamageDealt);

    const isCritical = newStreak >= 3 || isBossRound;
    const multiplier = getComboMultiplier(newStreak);
    const scoreGained = Math.round(
      (100 * cfg.xpMultiplier + speedBonusPct * 2 + streakBonusPct * 3) *
        bossMultiplier *
        (multiplier / 1.5 + 0.35)
    );

    let powerUpEarned: PowerUpType | null = null;
    if (newStreak > 0 && newStreak % 3 === 0 && !state.activePowerUp) {
      powerUpEarned = rollRandomPowerUp(state.round);
    }

    const battleOver = newRivalHp <= 0;

    return {
      correct: true,
      playerDamageDealt,
      rivalDamageDealt: 0,
      newPlayerHp: state.playerHp,
      newRivalHp,
      newStreak,
      newRivalStreak: 0,
      newBestStreak,
      scoreGained,
      isCritical,
      isBossRound,
      shieldBlocked: false,
      powerUpEarned,
      battleOver,
      winner: battleOver ? 'player' : null,
      multiplier,
      speedBonusPct,
      streakBonusPct,
    };
  }

  // Wrong answer or timeout
  const newRivalStreak = state.rivalStreak + 1;
  if (state.shieldActive) {
    return {
      correct: false,
      playerDamageDealt: 0,
      rivalDamageDealt: 0,
      newPlayerHp: state.playerHp,
      newRivalHp: state.rivalHp,
      newStreak: 0,
      newRivalStreak,
      newBestStreak: state.bestStreak,
      scoreGained: 0,
      isCritical: false,
      isBossRound,
      shieldBlocked: true,
      powerUpEarned: null,
      battleOver: false,
      winner: null,
      multiplier: 1,
      speedBonusPct: 0,
      streakBonusPct: 0,
    };
  }

  const rivalDamageDealt = Math.round(
    cfg.playerDamageOnMiss * (isBossRound ? 1.25 : 1) + Math.min(6, (newRivalStreak - 1) * 2)
  );
  const newPlayerHp = Math.max(0, state.playerHp - rivalDamageDealt);
  const battleOver = newPlayerHp <= 0;

  return {
    correct: false,
    playerDamageDealt: 0,
    rivalDamageDealt,
    newPlayerHp,
    newRivalHp: state.rivalHp,
    newStreak: 0,
    newRivalStreak,
    newBestStreak: state.bestStreak,
    scoreGained: 0,
    isCritical: false,
    isBossRound,
    shieldBlocked: false,
    powerUpEarned: null,
    battleOver,
    winner: battleOver ? 'rival' : null,
    multiplier: 1,
    speedBonusPct: 0,
    streakBonusPct: 0,
  };
}

export function getNextAdaptiveDifficulty(
  current: Difficulty,
  recentResults: boolean[]
): Difficulty {
  const window = recentResults.slice(-3);
  if (window.length < 2) return current;
  const accuracy = window.filter(Boolean).length / window.length;
  if (accuracy >= 0.99 && window.length >= 2) {
    if (current === 'easy') return 'medium';
    if (current === 'medium') return 'hard';
  } else if (accuracy <= 0.34) {
    if (current === 'hard') return 'medium';
    if (current === 'medium') return 'easy';
  }
  return current;
}

export function getRivalForDifficulty(difficulty: Difficulty | 'adaptive'): RivalProfile {
  if (difficulty === 'easy') return RIVALS[0];
  if (difficulty === 'medium') return RIVALS[2];
  if (difficulty === 'hard') return RIVALS[4];
  return RIVALS[3];
}
