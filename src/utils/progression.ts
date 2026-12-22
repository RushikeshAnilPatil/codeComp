import type { PlayerProfile } from '../services/dataProvider';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';

export interface RankTier {
  name: string;
  minXp: number;
  color: string;
  badge: string;
}

export const RANK_TIERS: RankTier[] = [
  { name: 'Recruit', minXp: 0, color: '#94a3b8', badge: 'R1' },
  { name: 'Script Runner', minXp: 300, color: '#22c55e', badge: 'R2' },
  { name: 'Debugger', minXp: 800, color: '#38bdf8', badge: 'R3' },
  { name: 'Byte Knight', minXp: 1600, color: '#a78bfa', badge: 'R4' },
  { name: 'Compiler', minXp: 2800, color: '#f59e0b', badge: 'R5' },
  { name: 'Campus Legend', minXp: 4500, color: '#f43f5e', badge: 'R6' },
];

export function getLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  xpForNextLevel: number;
  progressPct: number;
} {
  const levelSize = 250;
  const level = Math.floor(xp / levelSize) + 1;
  const currentLevelXp = xp % levelSize;
  return {
    level,
    currentLevelXp,
    xpForNextLevel: levelSize,
    progressPct: Math.min(100, Math.round((currentLevelXp / levelSize) * 100)),
  };
}

export function getRankForXp(xp: number): RankTier {
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (xp >= tier.minXp) current = tier;
  }
  return current;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
}

export const BADGE_DEFS: BadgeDef[] = [
  { id: 'first-ko', name: 'First KO', description: 'Win your very first arena duel.', icon: 'trophy', color: '#facc15' },
  { id: 'flawless', name: 'Flawless Victory', description: 'Win a duel without taking a single hit.', icon: 'shield', color: '#38bdf8' },
  { id: 'streak-5', name: '5-Streak Sniper', description: 'Reach a 5-answer combo streak.', icon: 'flame', color: '#fb923c' },
  { id: 'daily-regular', name: 'Daily Regular', description: 'Complete the Daily Campus Blitz.', icon: 'calendar', color: '#4ade80' },
  { id: 'polyglot', name: 'Campus Polyglot', description: 'Win at least 1 duel in all enabled subjects.', icon: 'globe', color: '#c084fc' },
  { id: 'veteran-10', name: 'Arena Regular', description: 'Finish 10 total matches.', icon: 'swords', color: '#f472b6' },
];

export function evaluateNewBadges(
  profile: PlayerProfile,
  context?: { flawless?: boolean; matchStreak?: number; isDaily?: boolean }
): string[] {
  const earned = new Set(profile.badges);
  if (profile.wins >= 1) earned.add('first-ko');
  if (context?.flawless) earned.add('flawless');
  if (profile.bestStreak >= 5 || (context?.matchStreak ?? 0) >= 5) earned.add('streak-5');
  if (context?.isDaily || Object.keys(profile.dailyHistory).length >= 1) earned.add('daily-regular');
  if (profile.matchHistory.length >= 10) earned.add('veteran-10');

  const wonAllSubjects = SUBJECT_REGISTRY.every(
    (s) => (profile.subjectStats[s.id]?.wins ?? 0) >= 1
  );
  if (wonAllSubjects && SUBJECT_REGISTRY.length > 0) {
    earned.add('polyglot');
  }
  return Array.from(earned);
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  batch: string;
  xp: number;
  wins: number;
  accuracy: number;
  isCurrentUser?: boolean;
  isFriendRival?: boolean;
  subjectId?: string;
}

export const SEEDED_CAMPUS_RIVALS: LeaderboardEntry[] = [
  { id: 'r1', name: 'Aarav Kulkarni', batch: "CS & AI • '26", xp: 3420, wins: 29, accuracy: 91 },
  { id: 'r2', name: 'Ananya Deshmukh', batch: "CS & AI • '26", xp: 2980, wins: 25, accuracy: 89 },
  { id: 'r3', name: 'Rohan Joshi', batch: "CS & AI • '27", xp: 2510, wins: 21, accuracy: 86 },
  { id: 'r4', name: 'Sneha Patil', batch: "CS & AI • '26", xp: 2240, wins: 19, accuracy: 88 },
  { id: 'r5', name: 'Vikram Nair', batch: "CS & AI • '27", xp: 1940, wins: 16, accuracy: 82 },
  { id: 'r6', name: 'Ishita Verma', batch: "CS & AI • '26", xp: 1680, wins: 14, accuracy: 85 },
  { id: 'r7', name: 'Aditya Shinde', batch: "CS & AI • '27", xp: 1390, wins: 12, accuracy: 79 },
  { id: 'r8', name: 'Meera Iyer', batch: "CS & AI • '26", xp: 1120, wins: 10, accuracy: 83 },
  { id: 'r9', name: 'Siddharth Rao', batch: "CS & AI • '28", xp: 880, wins: 8, accuracy: 76 },
  { id: 'r10', name: 'Priya Menon', batch: "CS & AI • '27", xp: 640, wins: 6, accuracy: 80 },
  { id: 'r11', name: 'Kabir Mehta', batch: "CS & AI • '28", xp: 410, wins: 4, accuracy: 74 },
  { id: 'r12', name: 'Tanvi Sawant', batch: "CS & AI • '28", xp: 210, wins: 2, accuracy: 71 },
];
