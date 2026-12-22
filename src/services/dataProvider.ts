import type { DifficultySelection } from '../types/challenge';

export interface SubjectStats {
  answered: number;
  correct: number;
  xp: number;
  wins: number;
  bestScore: number;
}

export interface MatchRecord {
  id: string;
  timestamp: string;
  mode: 'duel' | 'daily' | 'blitz' | 'challenge' | 'hotseat';
  subjectId: string; // 'mixed' or specific id
  difficulty: DifficultySelection;
  rivalName: string;
  won: boolean;
  score: number;
  accuracy: number;
  correctCount: number;
  wrongCount: number;
  bestStreak: number;
  xpEarned: number;
  durationSec: number;
  questionIds: string[];
}

export interface FriendRivalEntry {
  id: string;
  name: string;
  batch: string;
  subjectId: string;
  score: number;
  accuracy: number;
  date: string;
  challengeCode: string;
}

export interface DailyProgress {
  dateKey: string; // YYYY-MM-DD in IST
  completed: boolean;
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSec: number;
}

export interface PlayerProfile {
  name: string;
  batch: string;
  avatarId: string;
  totalXp: number;
  wins: number;
  losses: number;
  totalCorrect: number;
  totalAnswered: number;
  bestStreak: number;
  dailyStreak: number;
  lastDailyDate: string | null;
  badges: string[];
  subjectStats: Record<string, SubjectStats>;
  bookmarks: string[];
  matchHistory: MatchRecord[];
  dailyHistory: Record<string, DailyProgress>;
  friendRivals: FriendRivalEntry[];
  theme: 'dark' | 'light';
}

export interface CodeCompDataProvider {
  loadProfile(): PlayerProfile;
  saveProfile(profile: PlayerProfile): void;
  exportProfileJson(): string;
  importProfileJson(raw: string): PlayerProfile;
  resetAll(): PlayerProfile;
}
