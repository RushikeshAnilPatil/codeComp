import { ArrowLeft, Lock, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function GoogleSignInGate({
  title = 'Sign in with Google to enter Multiplayer',
  subtitle = 'Your wins, ratings, rank tier, and match history are saved persistently across devices.',
  redirectPath,
  onBack,
}: {
  title?: string;
  subtitle?: string;
  redirectPath?: string;
  onBack?: () => void;
}) {
  const { configured, signInWithGoogle } = useAuth();

  return (
    <div className="max-w-lg mx-auto py-8">
      <div className="panel rounded-2xl p-6 sm:p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center mx-auto">
          <Users className="w-7 h-7 text-sky-400" />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="text-sm text-muted leading-relaxed">{subtitle}</p>
        </div>

        {!configured ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-left space-y-1.5 text-xs">
            <div className="font-bold text-amber-400 inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Supabase Not Configured Locally
            </div>
            <p className="text-muted leading-relaxed">
              Add <code className="font-mono-code text-[var(--text-primary)]">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono-code text-[var(--text-primary)]">VITE_SUPABASE_ANON_KEY</code> to your{' '}
              <code className="font-mono-code text-[var(--text-primary)]">.env.local</code> or Vercel Environment Variables to enable Google Login and 10-player rooms.
            </p>
            <p className="text-muted">Solo Duels, Daily Blitz, Bug Race, and Subject Dojo still work fully offline!</p>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle(redirectPath)}
            className="w-full py-3 px-4 rounded-xl bg-white text-slate-900 font-bold text-sm hover:bg-slate-100 transition inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-md"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          No email addresses are displayed on public leaderboards.
        </div>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Solo Arena
          </button>
        )}
      </div>
    </div>
  );
}
