import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Flame,
  Link2,
  Play,
  Shield,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';
import type { PlayerProfile } from '../services/dataProvider';
import type { DifficultySelection } from '../types/challenge';
import { formatCountdown, getIstDateKey, getMsUntilNextIstMidnight } from '../utils/seeded';
import { getLevelFromXp, getRankForXp } from '../utils/progression';
import { decodeChallengePayload, type ChallengeSharePayload } from '../utils/challengeLink';
import { SubjectIcon } from '../components/Icons';
import { FighterAvatar } from '../components/Avatar';
import { RIVALS } from '../engine/battleEngine';

export interface DuelLaunchConfig {
  mode: 'duel' | 'daily' | 'challenge' | 'hotseat';
  subjectId: string; // 'mixed' or subject id
  difficulty: DifficultySelection;
  rivalId?: string;
  challengePayload?: ChallengeSharePayload;
  player2Name?: string;
}

export function HomePage({
  profile,
  onStartDuel,
  onNavigate,
}: {
  profile: PlayerProfile;
  onStartDuel: (config: DuelLaunchConfig) => void;
  onNavigate: (path: '/blitz' | '/dojo' | '/leaderboard' | '/profile' | '/multiplayer/create' | `/room/${string}`) => void;
}) {
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('mixed');
  const [difficulty, setDifficulty] = useState<DifficultySelection>('medium');
  const [rivalId, setRivalId] = useState<string>('null-pointer');
  const [hotseatMode, setHotseatMode] = useState(false);
  const [player2Name, setPlayer2Name] = useState('Classmate');
  const [countdownMs, setCountdownMs] = useState(getMsUntilNextIstMidnight());
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setCountdownMs(getMsUntilNextIstMidnight()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayKey = getIstDateKey();
  const dailyDone = Boolean(profile.dailyHistory[todayKey]?.completed);
  const rank = getRankForXp(profile.totalXp);
  const lvl = getLevelFromXp(profile.totalXp);
  const overallAccuracy =
    profile.totalAnswered > 0
      ? Math.round((profile.totalCorrect / profile.totalAnswered) * 100)
      : 0;

  const handleImportChallenge = () => {
    setLinkError('');
    const decoded = decodeChallengePayload(linkInput);
    if (!decoded) {
      setLinkError('Could not read that challenge link or code. Paste the full shared URL.');
      return;
    }
    onStartDuel({
      mode: 'challenge',
      subjectId: decoded.subjectId,
      difficulty: decoded.difficulty,
      challengePayload: decoded,
    });
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl panel p-5 sm:p-8 cyber-grid">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-24 -bottom-24 w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs font-bold uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5" />
              Zero-Login Campus Coding Battles
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Code Fast. Hit Hard.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-400">
                KO the Bug.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-muted max-w-xl leading-relaxed">
              Competitive 1v1 arcade coding duels built for PW IOI Pune. Master Python, HTML, CSS,
              JavaScript, and Java with live sandboxes, daily IST blitzes, and WhatsApp-shareable
              PvP challenge links.
            </p>

            {/* Quick Duel Configurator */}
            <div className="panel-elevated rounded-xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHotseatMode(false)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                    !hotseatMode ? 'bg-sky-500 text-slate-950' : 'panel text-muted'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5" /> 1v1 vs Bot
                </button>
                <button
                  type="button"
                  onClick={() => setHotseatMode(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                    hotseatMode ? 'bg-amber-400 text-slate-950' : 'panel text-muted'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" /> Pass &amp; Play
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-[11px] font-semibold text-muted uppercase">Arena</span>
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="mt-1 w-full rounded-lg panel px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="mixed">Mixed Arena (All {SUBJECT_REGISTRY.length})</option>
                    {SUBJECT_REGISTRY.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.questions.length} Qs)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-semibold text-muted uppercase">Difficulty</span>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as DifficultySelection)}
                    className="mt-1 w-full rounded-lg panel px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="easy">Easy (25s timer)</option>
                    <option value="medium">Medium (35s timer)</option>
                    <option value="hard">Hard (50s timer)</option>
                    <option value="adaptive">Adaptive (Scales live)</option>
                  </select>
                </label>

                {hotseatMode ? (
                  <label className="block">
                    <span className="text-[11px] font-semibold text-muted uppercase">Player 2 Name</span>
                    <input
                      type="text"
                      value={player2Name}
                      onChange={(e) => setPlayer2Name(e.target.value)}
                      maxLength={20}
                      className="mt-1 w-full rounded-lg panel px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </label>
                ) : (
                  <label className="block">
                    <span className="text-[11px] font-semibold text-muted uppercase">Rival Bot</span>
                    <select
                      value={rivalId}
                      onChange={(e) => setRivalId(e.target.value)}
                      className="mt-1 w-full rounded-lg panel px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {RIVALS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.difficulty})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onStartDuel({
                      mode: hotseatMode ? 'hotseat' : 'duel',
                      subjectId: selectedSubject,
                      difficulty,
                      rivalId,
                      player2Name: player2Name.trim() || 'Player 2',
                    })
                  }
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-sky-500/25 cursor-pointer transition active:scale-[0.98]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {hotseatMode ? 'Start Hotseat Duel' : 'Start 1v1 Duel'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/blitz')}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl panel hover:border-amber-400/70 font-bold text-sm cursor-pointer transition"
                >
                  <Zap className="w-4 h-4 text-amber-400" />
                  60s Bug Race
                </button>
              </div>
            </div>
          </div>

          {/* Player Snapshot Card */}
          <div className="lg:col-span-5 space-y-3">
            <div className="panel-elevated rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <FighterAvatar avatarId={profile.avatarId} size={62} />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-lg truncate">{profile.name}</div>
                  <div className="text-xs text-muted truncate">{profile.batch}</div>
                  <div className="inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold" style={{ backgroundColor: `${rank.color}22`, color: rank.color }}>
                    <Shield className="w-3 h-3" /> {rank.name} • Lv.{lvl.level}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-semibold text-muted mb-1">
                  <span>{profile.totalXp} Total XP</span>
                  <span>{lvl.currentLevelXp} / {lvl.xpForNextLevel} to Lv.{lvl.level + 1}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-800/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-500"
                    style={{ width: `${lvl.progressPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="panel rounded-xl py-2.5">
                  <div className="font-display font-extrabold text-lg text-emerald-400">{profile.wins}</div>
                  <div className="text-[10px] font-semibold uppercase text-muted">KOs</div>
                </div>
                <div className="panel rounded-xl py-2.5">
                  <div className="font-display font-extrabold text-lg text-sky-400">{overallAccuracy}%</div>
                  <div className="text-[10px] font-semibold uppercase text-muted">Accuracy</div>
                </div>
                <div className="panel rounded-xl py-2.5">
                  <div className="font-display font-extrabold text-lg text-amber-400">{profile.bestStreak}</div>
                  <div className="text-[10px] font-semibold uppercase text-muted">Max Streak</div>
                </div>
              </div>
            </div>

            {/* Daily Campus Blitz Card */}
            <div className="rounded-2xl p-4 sm:p-5 border border-amber-500/35 bg-gradient-to-br from-amber-500/15 via-[var(--bg-surface)] to-[var(--bg-surface)]">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-amber-400 text-xs font-extrabold uppercase tracking-wider">
                    <Flame className="w-3.5 h-3.5" />
                    Daily Campus Blitz
                  </div>
                  <div className="font-display font-bold text-base">
                    8-Question IST Gauntlet ({todayKey})
                  </div>
                  <div className="text-xs text-muted inline-flex items-center gap-1">
                    <CalendarClock className="w-3.5 h-3.5" />
                    Resets in <span className="font-mono-code font-bold text-[var(--text-primary)]">{formatCountdown(countdownMs)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onStartDuel({
                      mode: 'daily',
                      subjectId: 'mixed',
                      difficulty: 'medium',
                    })
                  }
                  className="shrink-0 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer transition"
                >
                  {dailyDone ? 'Replay' : 'Play Daily'}
                </button>
              </div>
              {dailyDone && (
                <div className="mt-2.5 text-xs text-emerald-400 font-semibold">
                  Completed today — Score: {profile.dailyHistory[todayKey].score} pts • Streak: {profile.dailyStreak}d
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Live 10-Player Multiplayer Banner */}
      <section className="rounded-2xl p-5 sm:p-6 border border-fuchsia-500/35 bg-gradient-to-br from-fuchsia-500/15 via-sky-500/10 to-[var(--bg-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-fuchsia-300 text-xs font-extrabold uppercase tracking-wider">
            <Users className="w-4 h-4" /> Live 10-Player Arena • AI Powered
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold">
            Host or Join a Real-Time Campus Battle
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Pick any topic — Gemini AI generates original LeetCode &amp; HackerRank-style questions ramping from Easy to Hard with Google Login, anti-cheat server grading, and global ratings.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/multiplayer/create')}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950 font-extrabold text-sm cursor-pointer transition"
          >
            <Users className="w-4 h-4" /> Create Match
          </button>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={roomCodeInput}
              onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="CODE"
              className="w-24 rounded-xl panel-elevated px-3 py-2.5 text-xs font-mono-code font-bold tracking-widest uppercase focus:outline-none focus:ring-2 focus:ring-fuchsia-400"
            />
            <button
              type="button"
              disabled={roomCodeInput.length < 4}
              onClick={() => onNavigate(`/room/${roomCodeInput}`)}
              className="px-4 py-2.5 rounded-xl panel hover:border-fuchsia-400/70 font-bold text-xs cursor-pointer disabled:opacity-40"
            >
              Join
            </button>
          </div>
        </div>
      </section>

      {/* Dynamic Subject Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight">
              Subject Arenas
            </h2>
            <p className="text-xs text-muted">
              Click any subject to jump straight into a 1v1 duel.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/dojo')}
            className="inline-flex items-center gap-1 text-xs font-bold text-sky-400 hover:text-sky-300 cursor-pointer"
          >
            Open Dojo <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {SUBJECT_REGISTRY.map((subject) => {
            const st = profile.subjectStats[subject.id];
            const answered = st?.answered ?? 0;
            const acc = answered > 0 ? Math.round(((st?.correct ?? 0) / answered) * 100) : 0;
            const masteryPct = Math.min(100, Math.round((answered / subject.questions.length) * 100));

            return (
              <button
                key={subject.id}
                type="button"
                onClick={() =>
                  onStartDuel({
                    mode: 'duel',
                    subjectId: subject.id,
                    difficulty,
                    rivalId,
                  })
                }
                className={`group text-left rounded-2xl p-4 sm:p-5 panel bg-gradient-to-br ${subject.gradient} hover:border-sky-400/70 transition-all cursor-pointer active:scale-[0.99]`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center border border-white/10"
                    style={{ backgroundColor: `${subject.color}22` }}
                  >
                    <SubjectIcon name={subject.iconName} className="w-5 h-5" style={{ color: subject.color }} />
                  </div>
                  <span className="text-[11px] font-mono-code font-bold px-2 py-0.5 rounded-full panel text-muted">
                    {subject.questions.length} Qs
                  </span>
                </div>

                <div className="mt-3">
                  <div className="font-display font-bold text-lg flex items-center gap-2">
                    {subject.name}
                    <ArrowRight className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition text-sky-400" />
                  </div>
                  <p className="text-xs text-muted mt-0.5">{subject.tagline}</p>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-[11px] font-semibold">
                    <span className="text-muted">Mastery {masteryPct}%</span>
                    <span style={{ color: subject.color }}>{acc}% acc</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800/70 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${masteryPct}%`, backgroundColor: subject.color }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Challenge Link Import Box */}
      <section className="panel rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-4 justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-sky-400 text-xs font-extrabold uppercase tracking-wider">
            <Link2 className="w-3.5 h-3.5" />
            Beat a Friend (WhatsApp Challenge Link)
          </div>
          <p className="text-xs text-muted">
            Paste a shared CodeComp challenge URL to fight the exact same question sequence and beat their score.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto md:min-w-[380px]">
          <input
            type="text"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="https://.../challenge?data=..."
            className="flex-1 rounded-xl panel-elevated px-3.5 py-2.5 text-xs font-mono-code focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="button"
            onClick={handleImportChallenge}
            disabled={!linkInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs disabled:opacity-40 cursor-pointer transition shrink-0"
          >
            Accept Duel
          </button>
        </div>
        {linkError && <div className="text-xs text-rose-400 font-semibold">{linkError}</div>}
      </section>

      {/* Footer credit */}
      <footer className="text-center py-2 text-xs text-muted flex flex-wrap items-center justify-center gap-2">
        <Trophy className="w-3.5 h-3.5 text-amber-400" />
        <span>Built for campus coding battles • PW IOI Pune</span>
      </footer>
    </div>
  );
}
