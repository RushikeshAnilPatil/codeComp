import { useRef, useState } from 'react';
import { Award, Download, RotateCcw, Save, Upload } from 'lucide-react';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';
import type { PlayerProfile } from '../services/dataProvider';
import { BADGE_DEFS, getLevelFromXp, getRankForXp, RANK_TIERS } from '../utils/progression';
import { FighterAvatar, PLAYER_AVATARS } from '../components/Avatar';
import { SubjectIcon } from '../components/Icons';

export function ProfilePage({
  profile,
  onUpdateIdentity,
  onExportJson,
  onImportJson,
  onResetAll,
}: {
  profile: PlayerProfile;
  onUpdateIdentity: (name: string, batch: string, avatarId: string) => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => void;
  onResetAll: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const [batch, setBatch] = useState(profile.batch);
  const [avatarId, setAvatarId] = useState(profile.avatarId);
  const [savedToast, setSavedToast] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const rank = getRankForXp(profile.totalXp);
  const lvl = getLevelFromXp(profile.totalXp);

  const handleSave = () => {
    onUpdateIdentity(name.trim() || 'Campus Coder', batch.trim() || "PW IOI Pune", avatarId);
    setSavedToast('Profile saved locally!');
    setTimeout(() => setSavedToast(''), 1800);
  };

  const handleDownloadBackup = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `codecomp-profile-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result ?? ''));
        setSavedToast('Backup imported successfully!');
      } catch {
        setSavedToast('Invalid JSON backup file.');
      }
      setTimeout(() => setSavedToast(''), 2200);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Identity Editor */}
      <section className="panel rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <FighterAvatar avatarId={avatarId} size={72} />
            <div>
              <h1 className="font-display text-2xl font-extrabold">{profile.name}</h1>
              <div className="text-xs text-muted">{profile.batch}</div>
              <div className="text-xs font-bold mt-1" style={{ color: rank.color }}>
                {rank.name} • Level {lvl.level} ({profile.totalXp} XP)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl panel text-xs font-bold cursor-pointer hover:border-sky-400/60"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl panel text-xs font-bold cursor-pointer hover:border-sky-400/60"
            >
              <Upload className="w-3.5 h-3.5" /> Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadBackup(f);
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Display Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={28}
              className="mt-1 w-full rounded-xl panel-elevated px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Branch / Batch Tag</span>
            <input
              type="text"
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              maxLength={40}
              className="mt-1 w-full rounded-xl panel-elevated px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>
        </div>

        <div>
          <span className="text-[11px] font-bold uppercase text-muted">Choose Fighter Avatar</span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 mt-2">
            {PLAYER_AVATARS.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => setAvatarId(av.id)}
                className={`p-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition ${
                  avatarId === av.id
                    ? 'border-sky-400 bg-sky-500/15'
                    : 'panel hover:border-slate-500'
                }`}
              >
                <FighterAvatar avatarId={av.id} size={46} />
                <span className="text-[10px] font-semibold truncate w-full text-center">
                  {av.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Profile
            </button>
            {savedToast && <span className="text-xs font-semibold text-emerald-400">{savedToast}</span>}
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset all local CodeComp stats and match history?')) {
                onResetAll();
              }
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Stats
          </button>
        </div>
      </section>

      {/* Rank Ladder */}
      <section className="panel rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-lg">Rank Ladder</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {RANK_TIERS.map((tier) => {
            const unlocked = profile.totalXp >= tier.minXp;
            return (
              <div
                key={tier.name}
                className={`rounded-xl p-3 border text-center ${
                  unlocked ? 'panel-elevated border-sky-500/40' : 'panel opacity-45'
                }`}
              >
                <div className="font-mono-code font-black text-xs" style={{ color: tier.color }}>
                  {tier.badge}
                </div>
                <div className="font-display font-bold text-xs mt-1">{tier.name}</div>
                <div className="text-[10px] text-muted">{tier.minXp}+ XP</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges */}
      <section className="panel rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-lg inline-flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-400" /> Earned Badges ({profile.badges.length}/{BADGE_DEFS.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BADGE_DEFS.map((b) => {
            const earned = profile.badges.includes(b.id);
            return (
              <div
                key={b.id}
                className={`rounded-xl p-3.5 border flex items-start gap-3 ${
                  earned ? 'panel-elevated border-amber-400/40' : 'panel opacity-45'
                }`}
              >
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 font-black text-xs"
                  style={{ backgroundColor: `${b.color}22`, color: b.color }}
                >
                  {earned ? '★' : '○'}
                </div>
                <div>
                  <div className="font-display font-bold text-sm">{b.name}</div>
                  <div className="text-xs text-muted">{b.description}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subject Mastery */}
      <section className="panel rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-lg">Subject Mastery</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SUBJECT_REGISTRY.map((s) => {
            const st = profile.subjectStats[s.id];
            const ans = st?.answered ?? 0;
            const acc = ans > 0 ? Math.round(((st?.correct ?? 0) / ans) * 100) : 0;
            return (
              <div key={s.id} className="panel-elevated rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 font-bold text-sm">
                    <SubjectIcon name={s.iconName} className="w-4 h-4" style={{ color: s.color }} />
                    {s.name}
                  </div>
                  <span className="font-mono-code text-xs font-bold" style={{ color: s.color }}>
                    {st?.xp ?? 0} XP
                  </span>
                </div>
                <div className="text-xs text-muted flex justify-between">
                  <span>{ans} answered</span>
                  <span>{acc}% accuracy • {st?.wins ?? 0} wins</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Match History */}
      <section className="panel rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-lg">Recent Match History</h2>
        {profile.matchHistory.length === 0 ? (
          <p className="text-xs text-muted">Play your first duel to populate match history.</p>
        ) : (
          <div className="space-y-2">
            {profile.matchHistory.slice(0, 15).map((m) => (
              <div key={m.id} className="panel-elevated rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`px-2 py-0.5 rounded font-black uppercase ${
                      m.won ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                    }`}
                  >
                    {m.won ? 'KO WIN' : 'LOSS'}
                  </span>
                  <span className="font-bold">vs {m.rivalName}</span>
                  <span className="text-muted capitalize">({m.subjectId})</span>
                </div>
                <div className="font-mono-code text-muted flex items-center gap-3">
                  <span>{m.score} pts</span>
                  <span>{m.accuracy}%</span>
                  <span className="text-sky-400 font-bold">+{m.xpEarned} XP</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
