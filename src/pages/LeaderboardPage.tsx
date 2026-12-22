import { useEffect, useMemo, useState } from 'react';
import { History, Link2, Trophy, Users } from 'lucide-react';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';
import type { PlayerProfile } from '../services/dataProvider';
import { SEEDED_CAMPUS_RIVALS, type LeaderboardEntry } from '../utils/progression';
import { decodeChallengePayload } from '../utils/challengeLink';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { MultiplayerMatchHistoryRow } from '../types/multiplayer';

export function LeaderboardPage({
  profile,
  onAddFriendRival,
}: {
  profile: PlayerProfile;
  onAddFriendRival: (entry: {
    name: string;
    batch: string;
    subjectId: string;
    score: number;
    accuracy: number;
    challengeCode: string;
  }) => void;
}) {
  const { configured, user } = useAuth();
  const [tab, setTab] = useState<string>('overall');
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [liveRows, setLiveRows] = useState<LeaderboardEntry[] | null>(null);
  const [historyRows, setHistoryRows] = useState<MultiplayerMatchHistoryRow[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);

  // Load live Supabase leaderboard when configured
  useEffect(() => {
    if (!configured || !supabase || tab === 'history' || tab === 'daily') {
      if (tab !== 'history') setLiveRows(null);
      return;
    }
    let active = true;
    setLoadingLive(true);

    const load = async () => {
      if (tab === 'overall') {
        const { data } = await supabase!
          .from('profiles')
          .select('id, display_name, batch_tag, total_points, rating, rank_tier, wins, correct_answers, total_answers')
          .order('total_points', { ascending: false })
          .order('rating', { ascending: false })
          .limit(50);

        if (active && data) {
          setLiveRows(
            data.map((r) => ({
              id: r.id as string,
              name: r.display_name as string,
              batch: `${r.rank_tier ?? 'Recruit'} • ${r.rating ?? 1000}`,
              xp: (r.total_points as number) ?? 0,
              wins: (r.wins as number) ?? 0,
              accuracy:
                (r.total_answers as number) > 0
                  ? Math.round(((r.correct_answers as number) / (r.total_answers as number)) * 100)
                  : 0,
              isCurrentUser: r.id === user?.id,
            }))
          );
        }
      } else {
        const { data } = await supabase!
          .from('subject_stats')
          .select('user_id, points, wins, correct_answers, total_answers, profiles(display_name, rank_tier, rating)')
          .eq('subject_id', tab)
          .order('points', { ascending: false })
          .limit(50);

        if (active && data) {
          setLiveRows(
            data.map((r) => {
              const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
              return {
                id: r.user_id as string,
                name: (p?.display_name as string) ?? 'Campus Coder',
                batch: `${(p?.rank_tier as string) ?? 'Recruit'} • ${(p?.rating as number) ?? 1000}`,
                xp: (r.points as number) ?? 0,
                wins: (r.wins as number) ?? 0,
                accuracy:
                  (r.total_answers as number) > 0
                    ? Math.round(((r.correct_answers as number) / (r.total_answers as number)) * 100)
                    : 0,
                isCurrentUser: r.user_id === user?.id,
              };
            })
          );
        }
      }
      if (active) setLoadingLive(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [configured, tab, user?.id]);

  // Load personal multiplayer match history
  useEffect(() => {
    if (tab !== 'history' || !configured || !supabase || !user) return;
    supabase
      .from('match_history')
      .select('*')
      .eq('user_id', user.id)
      .order('played_at', { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (data) setHistoryRows(data as MultiplayerMatchHistoryRow[]);
      });
  }, [configured, tab, user]);

  const localRankings = useMemo<LeaderboardEntry[]>(() => {
    const userAccuracy =
      profile.totalAnswered > 0
        ? Math.round((profile.totalCorrect / profile.totalAnswered) * 100)
        : 0;
    const scaleFactor = tab === 'overall' ? 1 : tab === 'daily' ? 0.35 : 0.42;
    const seeded: LeaderboardEntry[] = SEEDED_CAMPUS_RIVALS.map((r, i) => ({
      ...r,
      xp: Math.round(r.xp * scaleFactor + (tab === 'overall' ? 0 : (i % 3) * 45)),
    }));
    const userXp =
      tab === 'overall'
        ? profile.totalXp
        : tab === 'daily'
        ? Object.values(profile.dailyHistory).reduce((acc, d) => acc + d.score, 0)
        : profile.subjectStats[tab]?.xp ?? 0;

    const currentUserEntry: LeaderboardEntry = {
      id: 'you',
      name: `${profile.name} (You)`,
      batch: profile.batch,
      xp: userXp,
      wins: tab === 'overall' || tab === 'daily' ? profile.wins : profile.subjectStats[tab]?.wins ?? 0,
      accuracy: userAccuracy,
      isCurrentUser: true,
    };

    const friends: LeaderboardEntry[] = profile.friendRivals
      .filter((f) => tab === 'overall' || f.subjectId === tab || f.subjectId === 'mixed')
      .map((f) => ({
        id: f.id,
        name: f.name,
        batch: f.batch,
        xp: f.score,
        wins: 1,
        accuracy: f.accuracy,
        isFriendRival: true,
      }));

    return [...seeded, ...friends, currentUserEntry].sort((a, b) => b.xp - a.xp);
  }, [profile, tab]);

  const showingLive = Boolean(configured && liveRows && tab !== 'daily' && tab !== 'history');
  const rankings = showingLive ? liveRows! : localRankings;

  const handleImportFriend = () => {
    const decoded = decodeChallengePayload(importText);
    if (!decoded) {
      setStatusMsg('Invalid challenge link. Paste the full CodeComp invite URL.');
      return;
    }
    onAddFriendRival({
      name: decoded.senderName,
      batch: decoded.senderBatch,
      subjectId: decoded.subjectId,
      score: decoded.score,
      accuracy: decoded.accuracy,
      challengeCode: importText.trim(),
    });
    setImportText('');
    setStatusMsg(`Added ${decoded.senderName} (${decoded.score} pts) to your rivalry board!`);
  };

  return (
    <div className="space-y-5">
      <div className="panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-amber-400 text-xs font-extrabold uppercase tracking-wider">
            <Trophy className="w-4 h-4" /> Campus Rankings
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-0.5">
            Leaderboard
          </h1>
          <p className="text-xs text-muted mt-1">
            {showingLive ? (
              <span className="font-semibold text-emerald-400">Live Supabase Rankings</span>
            ) : (
              <span className="font-semibold text-sky-400">Local + Campus Demo Rankings</span>
            )}{' '}
            {showingLive
              ? '— synced globally from finished 10-player arena battles.'
              : '— connect Supabase env vars for live global multiplayer rankings.'}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'overall', label: 'Overall' },
          { id: 'daily', label: 'Daily Blitz' },
          ...SUBJECT_REGISTRY.map((s) => ({ id: s.id, label: s.name })),
          ...(configured && user ? [{ id: 'history', label: 'My Match History' }] : []),
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition inline-flex items-center gap-1.5 ${
              tab === t.id ? 'bg-sky-500 text-slate-950' : 'panel text-muted hover:text-[var(--text-primary)]'
            }`}
          >
            {t.id === 'history' && <History className="w-3.5 h-3.5" />}
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'history' ? (
        <div className="panel rounded-2xl p-4 sm:p-5 space-y-2.5">
          {historyRows.length === 0 ? (
            <p className="text-xs text-muted text-center py-6">
              No ranked multiplayer matches played yet.
            </p>
          ) : (
            historyRows.map((h) => (
              <div
                key={h.id}
                className="panel-elevated rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-400 font-mono-code font-black">
                    #{h.final_rank}/{h.player_count}
                  </span>
                  <span className="font-bold">{h.topic}</span>
                  <span className="text-muted uppercase">({h.subject_id})</span>
                </div>
                <div className="flex items-center gap-3 font-mono-code">
                  <span>{h.score} pts</span>
                  <span className="text-emerald-400">+{h.points_awarded} XP</span>
                  <span className={h.rating_delta >= 0 ? 'text-sky-400' : 'text-rose-400'}>
                    {h.rating_delta >= 0 ? `+${h.rating_delta}` : h.rating_delta}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Import Friend Rivalry */}
          <div className="panel rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-3 justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted">
              <Users className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Add a classmate&apos;s shared Challenge Link score:</span>
            </div>
            <div className="flex gap-2 w-full md:w-auto md:min-w-[340px]">
              <input
                type="text"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste /challenge?data=..."
                className="flex-1 rounded-xl panel-elevated px-3 py-2 text-xs font-mono-code focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={handleImportFriend}
                disabled={!importText.trim()}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-40 shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>
          {statusMsg && <div className="text-xs font-semibold text-emerald-400">{statusMsg}</div>}

          {/* Table */}
          <div className="panel rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="py-3 px-4">Rank</th>
                    <th className="py-3 px-4">Coder</th>
                    <th className="py-3 px-4 hidden sm:table-cell">
                      {showingLive ? 'Tier / Rating' : 'Batch'}
                    </th>
                    <th className="py-3 px-4 text-right">Accuracy</th>
                    <th className="py-3 px-4 text-right">
                      {tab === 'daily' ? 'Score' : showingLive ? 'Points' : 'XP'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {loadingLive ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-muted">
                        Loading live rankings...
                      </td>
                    </tr>
                  ) : rankings.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-muted">
                        No ranked players yet — play a multiplayer match to claim #1!
                      </td>
                    </tr>
                  ) : (
                    rankings.map((entry, idx) => (
                      <tr
                        key={entry.id}
                        className={
                          entry.isCurrentUser
                            ? 'bg-sky-500/15 font-bold'
                            : entry.isFriendRival
                            ? 'bg-emerald-500/10'
                            : ''
                        }
                      >
                        <td className="py-3 px-4 font-mono-code font-black">#{idx + 1}</td>
                        <td className="py-3 px-4">
                          <span>{entry.name}</span>
                          {entry.isFriendRival && (
                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold uppercase">
                              Friend
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-muted hidden sm:table-cell">{entry.batch}</td>
                        <td className="py-3 px-4 text-right font-mono-code">{entry.accuracy}%</td>
                        <td className="py-3 px-4 text-right font-mono-code font-bold text-sky-400">
                          {entry.xp}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
