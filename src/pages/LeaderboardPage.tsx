import { useMemo, useState } from 'react';
import { Link2, Trophy, Users } from 'lucide-react';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';
import type { PlayerProfile } from '../services/dataProvider';
import { SEEDED_CAMPUS_RIVALS, type LeaderboardEntry } from '../utils/progression';
import { decodeChallengePayload } from '../utils/challengeLink';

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
  const [tab, setTab] = useState<string>('overall');
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const rankings = useMemo<LeaderboardEntry[]>(() => {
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

    const userAcc =
      tab === 'overall' || tab === 'daily'
        ? userAccuracy
        : (profile.subjectStats[tab]?.answered ?? 0) > 0
        ? Math.round(
            ((profile.subjectStats[tab]?.correct ?? 0) /
              (profile.subjectStats[tab]?.answered ?? 1)) *
              100
          )
        : 0;

    const currentUserEntry: LeaderboardEntry = {
      id: 'you',
      name: `${profile.name} (You)`,
      batch: profile.batch,
      xp: userXp,
      wins: tab === 'overall' || tab === 'daily' ? profile.wins : profile.subjectStats[tab]?.wins ?? 0,
      accuracy: userAcc,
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
            <span className="font-semibold text-sky-400">Local + Campus Demo Rankings</span> —
            your progress is stored locally until a shared campus backend is enabled.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'overall', label: 'Overall' },
          { id: 'daily', label: 'Daily Blitz' },
          ...SUBJECT_REGISTRY.map((s) => ({ id: s.id, label: s.name })),
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
              tab === t.id ? 'bg-sky-500 text-slate-950' : 'panel text-muted hover:text-[var(--text-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Import Friend Rivalry */}
      <div className="panel rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-3 justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted">
          <Users className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Add a classmate&apos;s shared Challenge Link score to track your rivalry:</span>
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
                <th className="py-3 px-4 hidden sm:table-cell">Batch</th>
                <th className="py-3 px-4 text-right">Accuracy</th>
                <th className="py-3 px-4 text-right">
                  {tab === 'daily' ? 'Score' : 'XP'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rankings.map((entry, idx) => (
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
                  <td className="py-3 px-4 font-mono-code font-black">
                    #{idx + 1}
                  </td>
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
