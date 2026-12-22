import type { CodeCompDataProvider, PlayerProfile } from './dataProvider';

export const STORAGE_KEY = 'codecomp_state_v1';

export function createDefaultProfile(): PlayerProfile {
  return {
    name: 'Campus Coder',
    batch: "B.Tech CS & AI • Batch '26",
    avatarId: 'cyber-1',
    totalXp: 0,
    wins: 0,
    losses: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    bestStreak: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    badges: [],
    subjectStats: {},
    bookmarks: [],
    matchHistory: [],
    dailyHistory: {},
    friendRivals: [],
    theme: 'dark',
  };
}

export const localStorageProvider: CodeCompDataProvider = {
  loadProfile(): PlayerProfile {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultProfile();
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const base = createDefaultProfile();
      return {
        ...base,
        ...parsed,
        subjectStats: parsed.subjectStats ?? {},
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
        dailyHistory: parsed.dailyHistory ?? {},
        friendRivals: Array.isArray(parsed.friendRivals) ? parsed.friendRivals : [],
        badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      };
    } catch {
      return createDefaultProfile();
    }
  },

  saveProfile(profile: PlayerProfile): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // gracefully ignore quota errors
    }
  },

  exportProfileJson(): string {
    return JSON.stringify(this.loadProfile(), null, 2);
  },

  importProfileJson(raw: string): PlayerProfile {
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (typeof parsed !== 'object' || parsed === null) {
      throw new Error('Invalid profile backup JSON.');
    }
    const merged: PlayerProfile = {
      ...createDefaultProfile(),
      ...parsed,
      subjectStats: parsed.subjectStats ?? {},
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory.slice(0, 30) : [],
      dailyHistory: parsed.dailyHistory ?? {},
      friendRivals: Array.isArray(parsed.friendRivals) ? parsed.friendRivals : [],
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
    };
    this.saveProfile(merged);
    return merged;
  },

  resetAll(): PlayerProfile {
    const fresh = createDefaultProfile();
    this.saveProfile(fresh);
    return fresh;
  },
};
