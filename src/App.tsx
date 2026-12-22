import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { localStorageProvider } from './services/localStorageProvider';
import type { MatchRecord, PlayerProfile } from './services/dataProvider';
import type { Challenge } from './types/challenge';
import { AuthProvider, POST_AUTH_REDIRECT_KEY, useAuth } from './contexts/AuthContext';
import { Header, type RoutePath } from './components/Header';
import { HomePage, type DuelLaunchConfig } from './pages/HomePage';
import { ArenaPage } from './pages/ArenaPage';
import { BlitzPage } from './pages/BlitzPage';
import { DojoPage } from './pages/DojoPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { CreateRoomPage } from './pages/CreateRoomPage';
import { MultiplayerRoomPage } from './pages/MultiplayerRoomPage';
import { isSfxMuted, setSfxMuted } from './utils/audio';
import { decodeChallengePayload } from './utils/challengeLink';
import { evaluateNewBadges } from './utils/progression';

function getInitialRouteFromLocation(): {
  route: RoutePath;
  challengeConfig: DuelLaunchConfig | null;
} {
  if (typeof window === 'undefined') {
    return { route: '/', challengeConfig: null };
  }
  const { pathname, search, hash } = window.location;
  if (pathname === '/auth/callback') {
    return { route: '/auth/callback', challengeConfig: null };
  }
  if (pathname === '/multiplayer/create') {
    return { route: '/multiplayer/create', challengeConfig: null };
  }
  if (pathname.startsWith('/room/')) {
    const code = pathname.slice(6).split('/')[0].toUpperCase();
    if (code) {
      return { route: `/room/${code}`, challengeConfig: null };
    }
  }
  if (pathname === '/challenge' || search.includes('data=') || hash.includes('challenge=')) {
    const decoded = decodeChallengePayload(search || hash);
    if (decoded) {
      return {
        route: '/play',
        challengeConfig: {
          mode: 'challenge',
          subjectId: decoded.subjectId,
          difficulty: decoded.difficulty,
          challengePayload: decoded,
        },
      };
    }
  }
  const valid: RoutePath[] = ['/', '/play', '/blitz', '/dojo', '/leaderboard', '/profile'];
  const match = valid.includes(pathname as RoutePath) ? (pathname as RoutePath) : '/';
  return { route: match === '/play' ? '/' : match, challengeConfig: null };
}

function AuthCallbackHandler({ onDone }: { onDone: (target: RoutePath) => void }) {
  const { loading } = useAuth();
  useEffect(() => {
    if (loading) return;
    let target: RoutePath = '/';
    try {
      const saved = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY);
      if (saved && saved.startsWith('/')) {
        target = saved as RoutePath;
        sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
      }
    } catch {
      // ignore storage errors
    }
    onDone(target);
  }, [loading, onDone]);

  return (
    <div className="panel rounded-2xl p-10 text-center max-w-md mx-auto mt-10 space-y-2">
      <Loader2 className="w-7 h-7 animate-spin text-sky-400 mx-auto" />
      <div className="font-display font-bold text-lg">Completing Google Sign-In...</div>
      <div className="text-xs text-muted">Returning you to the arena.</div>
    </div>
  );
}

function CodeCompApp() {
  const [profile, setProfile] = useState<PlayerProfile>(() => localStorageProvider.loadProfile());
  const [initial] = useState(() => getInitialRouteFromLocation());
  const [route, setRoute] = useState<RoutePath>(initial.route);
  const [activeDuel, setActiveDuel] = useState<DuelLaunchConfig | null>(initial.challengeConfig);
  const [roomNotice, setRoomNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isSfxMuted());

  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
  }, [profile.theme]);

  useEffect(() => {
    const onPop = () => {
      const next = getInitialRouteFromLocation();
      setRoute(next.route);
      if (next.challengeConfig) setActiveDuel(next.challengeConfig);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const persist = (updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      localStorageProvider.saveProfile(next);
      return next;
    });
  };

  const navigate = (path: RoutePath) => {
    setRoute(path);
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartDuel = (config: DuelLaunchConfig) => {
    setActiveDuel(config);
    navigate('/play');
  };

  const handleToggleTheme = () => {
    persist((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  };

  const handleToggleMute = () => {
    setMuted((m) => {
      const next = !m;
      setSfxMuted(next);
      return next;
    });
  };

  const handleToggleBookmark = (questionId: string) => {
    persist((prev) => {
      const exists = prev.bookmarks.includes(questionId);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== questionId)
          : [...prev.bookmarks, questionId],
      };
    });
  };

  const handleMatchComplete = (
    record: MatchRecord,
    perQuestion: Array<{ challenge: Challenge; correct: boolean }>,
    context: { flawless: boolean; isDaily: boolean; dateKey?: string }
  ) => {
    persist((prev) => {
      const nextSubjectStats = { ...prev.subjectStats };
      for (const item of perQuestion) {
        const sid = item.challenge.subjectId;
        const curr = nextSubjectStats[sid] ?? { answered: 0, correct: 0, xp: 0, wins: 0, bestScore: 0 };
        nextSubjectStats[sid] = {
          answered: curr.answered + 1,
          correct: curr.correct + (item.correct ? 1 : 0),
          xp: curr.xp + (item.correct ? 22 : 4),
          wins: curr.wins,
          bestScore: Math.max(curr.bestScore, record.score),
        };
      }
      if (record.won && record.subjectId !== 'mixed') {
        const curr = nextSubjectStats[record.subjectId] ?? { answered: 0, correct: 0, xp: 0, wins: 0, bestScore: 0 };
        nextSubjectStats[record.subjectId] = { ...curr, wins: curr.wins + 1 };
      }

      const nextDailyHistory = { ...prev.dailyHistory };
      let nextDailyStreak = prev.dailyStreak;
      let nextLastDaily = prev.lastDailyDate;
      if (context.isDaily && context.dateKey) {
        nextDailyHistory[context.dateKey] = {
          dateKey: context.dateKey,
          completed: true,
          score: Math.max(record.score, prev.dailyHistory[context.dateKey]?.score ?? 0),
          correctCount: record.correctCount,
          totalQuestions: perQuestion.length,
          durationSec: record.durationSec,
        };
        if (prev.lastDailyDate !== context.dateKey) {
          nextDailyStreak = prev.dailyStreak + 1;
          nextLastDaily = context.dateKey;
        }
      }

      const updated: PlayerProfile = {
        ...prev,
        totalXp: prev.totalXp + record.xpEarned,
        wins: prev.wins + (record.won ? 1 : 0),
        losses: prev.losses + (record.won ? 0 : 1),
        totalCorrect: prev.totalCorrect + record.correctCount,
        totalAnswered: prev.totalAnswered + perQuestion.length,
        bestStreak: Math.max(prev.bestStreak, record.bestStreak),
        dailyStreak: nextDailyStreak,
        lastDailyDate: nextLastDaily,
        subjectStats: nextSubjectStats,
        dailyHistory: nextDailyHistory,
        matchHistory: [record, ...prev.matchHistory].slice(0, 30),
      };
      updated.badges = evaluateNewBadges(updated, {
        flawless: context.flawless,
        matchStreak: record.bestStreak,
        isDaily: context.isDaily,
      });
      return updated;
    });
  };

  const handleBlitzComplete = (score: number, correct: number, answered: number) => {
    const xp = Math.round(score / 12) + correct * 10;
    persist((prev) => ({
      ...prev,
      totalXp: prev.totalXp + xp,
      totalCorrect: prev.totalCorrect + correct,
      totalAnswered: prev.totalAnswered + answered,
    }));
  };

  const handlePracticeAnswer = (subjectId: string, correct: boolean) => {
    persist((prev) => {
      const curr = prev.subjectStats[subjectId] ?? { answered: 0, correct: 0, xp: 0, wins: 0, bestScore: 0 };
      return {
        ...prev,
        totalXp: prev.totalXp + (correct ? 12 : 2),
        totalCorrect: prev.totalCorrect + (correct ? 1 : 0),
        totalAnswered: prev.totalAnswered + 1,
        subjectStats: {
          ...prev.subjectStats,
          [subjectId]: {
            ...curr,
            answered: curr.answered + 1,
            correct: curr.correct + (correct ? 1 : 0),
            xp: curr.xp + (correct ? 12 : 2),
          },
        },
      };
    });
  };

  const roomCodeMatch = route.startsWith('/room/') ? route.slice(6) : null;

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        currentRoute={route}
        onNavigate={navigate}
        totalXp={profile.totalXp}
        dailyStreak={profile.dailyStreak}
        theme={profile.theme}
        onToggleTheme={handleToggleTheme}
        muted={muted}
        onToggleMute={handleToggleMute}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 sm:py-7">
        {route === '/auth/callback' && (
          <AuthCallbackHandler onDone={(target) => navigate(target)} />
        )}

        {route === '/multiplayer/create' && (
          <CreateRoomPage
            onRoomCreated={(code, notice) => {
              setRoomNotice(notice ?? null);
              navigate(`/room/${code}`);
            }}
            onBack={() => navigate('/')}
          />
        )}

        {roomCodeMatch && (
          <MultiplayerRoomPage
            roomCode={roomCodeMatch}
            initialNotice={roomNotice}
            onExit={() => {
              setRoomNotice(null);
              navigate('/');
            }}
            onNavigateCreate={() => {
              setRoomNotice(null);
              navigate('/multiplayer/create');
            }}
            onNavigateLeaderboard={() => navigate('/leaderboard')}
          />
        )}

        {route === '/' && (
          <HomePage
            profile={profile}
            onStartDuel={handleStartDuel}
            onNavigate={(p) => navigate(p)}
          />
        )}

        {route === '/play' && activeDuel && (
          <ArenaPage
            config={activeDuel}
            profile={profile}
            onToggleBookmark={handleToggleBookmark}
            onMatchComplete={handleMatchComplete}
            onExit={() => navigate('/')}
          />
        )}

        {route === '/play' && !activeDuel && (
          <HomePage
            profile={profile}
            onStartDuel={handleStartDuel}
            onNavigate={(p) => navigate(p)}
          />
        )}

        {route === '/blitz' && <BlitzPage onBlitzComplete={handleBlitzComplete} />}

        {route === '/dojo' && (
          <DojoPage
            profile={profile}
            onToggleBookmark={handleToggleBookmark}
            onPracticeAnswer={handlePracticeAnswer}
          />
        )}

        {route === '/leaderboard' && (
          <LeaderboardPage
            profile={profile}
            onAddFriendRival={(entry) =>
              persist((prev) => ({
                ...prev,
                friendRivals: [
                  {
                    ...entry,
                    id: `fr-${Date.now()}`,
                    date: new Date().toISOString().slice(0, 10),
                  },
                  ...prev.friendRivals,
                ],
              }))
            }
          />
        )}

        {route === '/profile' && (
          <ProfilePage
            profile={profile}
            onUpdateIdentity={(name, batch, avatarId) =>
              persist((prev) => ({ ...prev, name, batch, avatarId }))
            }
            onExportJson={() => localStorageProvider.exportProfileJson()}
            onImportJson={(raw) => {
              const imported = localStorageProvider.importProfileJson(raw);
              setProfile(imported);
            }}
            onResetAll={() => {
              const reset = localStorageProvider.resetAll();
              setProfile(reset);
            }}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CodeCompApp />
    </AuthProvider>
  );
}
