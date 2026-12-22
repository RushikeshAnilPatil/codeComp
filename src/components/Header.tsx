import {
  BookOpen,
  Flame,
  LogOut,
  Moon,
  Sun,
  Swords,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { getLevelFromXp, getRankForXp } from '../utils/progression';
import { useAuth } from '../contexts/AuthContext';

export type RoutePath =
  | '/'
  | '/play'
  | '/blitz'
  | '/dojo'
  | '/leaderboard'
  | '/profile'
  | '/multiplayer/create'
  | `/room/${string}`
  | '/auth/callback';

export function Header({
  currentRoute,
  onNavigate,
  totalXp,
  dailyStreak,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
}: {
  currentRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
  totalXp: number;
  dailyStreak: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  muted: boolean;
  onToggleMute: () => void;
}) {
  const { configured, user, profile: sbProfile, signInWithGoogle, signOut } = useAuth();
  const rank = getRankForXp(totalXp);
  const { level } = getLevelFromXp(totalXp);

  const navItems: Array<{ path: RoutePath; label: string; icon: React.ReactNode }> = [
    { path: '/', label: 'Arena', icon: <Swords className="w-4 h-4" /> },
    { path: '/multiplayer/create', label: '10P Live', icon: <Users className="w-4 h-4" /> },
    { path: '/blitz', label: 'Race', icon: <Zap className="w-4 h-4" /> },
    { path: '/dojo', label: 'Dojo', icon: <BookOpen className="w-4 h-4" /> },
    { path: '/leaderboard', label: 'Ranks', icon: <Trophy className="w-4 h-4" /> },
    { path: '/profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
  ];

  const isNavActive = (path: RoutePath) => {
    if (path === '/multiplayer/create') {
      return currentRoute === '/multiplayer/create' || currentRoute.startsWith('/room/');
    }
    if (path === '/') return currentRoute === '/' || currentRoute === '/play';
    return currentRoute === path;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-3 sm:px-5 h-15 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 text-left cursor-pointer group shrink-0"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-md shadow-sky-500/20 group-hover:scale-105 transition">
            <Swords className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight">
            <div className="font-display font-extrabold text-base sm:text-lg tracking-tight">
              Code<span className="text-sky-400">Comp</span>
            </div>
            <div className="text-[10px] font-medium text-muted tracking-wide uppercase">
              Campus Arena • PW IOI Pune
            </div>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-1 panel rounded-xl p-1">
          {navItems.map((item) => {
            const active = isNavActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-slate-950 shadow-sm'
                    : 'text-muted hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {dailyStreak > 0 && (
            <div className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold">
              <Flame className="w-3.5 h-3.5" />
              {dailyStreak}d
            </div>
          )}

          {configured && user ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('/profile')}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg panel text-xs font-semibold cursor-pointer hover:border-sky-400/60"
                title={`${sbProfile?.rank_tier ?? 'Recruit'} • ${sbProfile?.rating ?? 1000} Rating`}
              >
                {sbProfile?.avatar_url ? (
                  <img
                    src={sbProfile.avatar_url}
                    alt={sbProfile.display_name}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-md object-cover"
                  />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                )}
                <span className="max-w-[90px] truncate">
                  {sbProfile?.display_name ?? 'Coder'}
                </span>
                <span className="text-sky-400 font-mono-code hidden lg:inline">
                  {sbProfile?.rating ?? 1000}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="p-2 rounded-lg panel text-muted hover:text-rose-400 cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : configured ? (
            <button
              type="button"
              onClick={() => void signInWithGoogle(currentRoute === '/auth/callback' ? '/' : currentRoute)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-bold hover:bg-slate-100 cursor-pointer"
            >
              Sign in
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/profile')}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg panel text-xs font-semibold cursor-pointer"
              title={`${rank.name} • ${totalXp} XP`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: rank.color }} />
              <span>Lv.{level}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-lg panel text-muted hover:text-[var(--text-primary)] cursor-pointer transition"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-lg panel text-muted hover:text-[var(--text-primary)] cursor-pointer transition"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      <nav className="md:hidden flex items-center justify-around border-t border-[var(--border-subtle)] px-1 py-1 bg-[var(--bg-surface)]">
        {navItems.slice(0, 5).map((item) => {
          const active = isNavActive(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                active ? 'text-sky-400 bg-sky-500/10' : 'text-muted'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
