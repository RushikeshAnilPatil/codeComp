import { Flame, Moon, Sun, Swords, Trophy, User, Volume2, VolumeX, Zap, BookOpen } from 'lucide-react';
import { getLevelFromXp, getRankForXp } from '../utils/progression';

export type RoutePath = '/' | '/play' | '/blitz' | '/dojo' | '/leaderboard' | '/profile';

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
  const rank = getRankForXp(totalXp);
  const { level } = getLevelFromXp(totalXp);

  const navItems: Array<{ path: RoutePath; label: string; icon: React.ReactNode }> = [
    { path: '/', label: 'Arena', icon: <Swords className="w-4 h-4" /> },
    { path: '/blitz', label: 'Race', icon: <Zap className="w-4 h-4" /> },
    { path: '/dojo', label: 'Dojo', icon: <BookOpen className="w-4 h-4" /> },
    { path: '/leaderboard', label: 'Ranks', icon: <Trophy className="w-4 h-4" /> },
    { path: '/profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
  ];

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
            const active =
              currentRoute === item.path ||
              (currentRoute === '/play' && item.path === '/');
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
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
            <div className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold">
              <Flame className="w-3.5 h-3.5" />
              {dailyStreak}d
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigate('/profile')}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg panel text-xs font-semibold cursor-pointer hover:border-sky-400/60 transition"
            title={`${rank.name} • ${totalXp} XP`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: rank.color }} />
            <span>Lv.{level}</span>
            <span className="text-muted hidden lg:inline">• {totalXp} XP</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-lg panel text-muted hover:text-[var(--text-primary)] cursor-pointer transition"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute SFX' : 'Mute SFX'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-lg panel text-muted hover:text-[var(--text-primary)] cursor-pointer transition"
            aria-label="Toggle theme"
            title={theme === 'dark' ? 'Switch to light paper theme' : 'Switch to dark cyber theme'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile bottom-inline nav */}
      <nav className="md:hidden flex items-center justify-around border-t border-[var(--border-subtle)] px-1 py-1 bg-[var(--bg-surface)]">
        {navItems.map((item) => {
          const active =
            currentRoute === item.path ||
            (currentRoute === '/play' && item.path === '/');
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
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
