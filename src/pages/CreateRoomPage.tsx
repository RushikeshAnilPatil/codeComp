import { useState } from 'react';
import { ArrowLeft, Loader2, Sparkles, Swords, Users } from 'lucide-react';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { DifficultyMode, RoomRow, StyleMode } from '../types/multiplayer';
import { GoogleSignInGate } from '../components/GoogleSignInGate';

const TOPIC_CHIPS: Record<string, string[]> = {
  python: ['Arrays & Hashing', 'Two Pointers', 'Sliding Window', 'Recursion & DP', 'OOP & Decorators', 'Lists & Dicts'],
  html: ['Semantic HTML', 'Forms & Validation', 'Accessibility & ARIA', 'Tables & Meta'],
  css: ['Flexbox & Grid', 'Specificity & Cascade', 'Positioning & z-index', 'Responsive Layouts'],
  javascript: ['Closures & Scope', 'Async & Event Loop', 'Array Methods', 'Two Pointers', 'Sliding Window', 'Promises'],
  java: ['OOP & Polymorphism', 'HashMap & ArrayList', 'String Pool', 'Exceptions & Static', 'Sliding Window'],
  custom: ['Arrays & Hashing', 'Two Pointers', 'Stacks & Queues', 'Trees & Graphs', 'Dynamic Programming', 'SQL Joins'],
};

export function CreateRoomPage({
  onRoomCreated,
  onBack,
}: {
  onRoomCreated: (roomCode: string, notice?: string | null) => void;
  onBack: () => void;
}) {
  const { user, session, loading } = useAuth();
  const [title, setTitle] = useState('Campus Showdown');
  const [subjectId, setSubjectId] = useState<string>('python');
  const [customTopic, setCustomTopic] = useState('Arrays & Hashing');
  const [difficultyMode, setDifficultyMode] = useState<DifficultyMode>('progressive');
  const [styleMode, setStyleMode] = useState<StyleMode>('leetcode_hackerrank');
  const [questionCount, setQuestionCount] = useState<number>(9);
  const [timerSeconds, setTimerSeconds] = useState<number>(30);
  const [submitting, setSubmitting] = useState(false);
  const [stageText, setStageText] = useState('');
  const [error, setError] = useState('');

  if (loading) {
    return (
      <div className="panel rounded-2xl p-10 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-sky-400" />
      </div>
    );
  }

  if (!user || !session || !supabase) {
    return (
      <GoogleSignInGate
        title="Sign in to Host a 10-Player Arena"
        subtitle="Create AI-powered LeetCode & HackerRank-style battle rooms and invite up to 10 classmates."
        redirectPath="/multiplayer/create"
        onBack={onBack}
      />
    );
  }

  const chips = TOPIC_CHIPS[subjectId] ?? TOPIC_CHIPS.custom;

  const handleCreate = async () => {
    setError('');
    if (!customTopic.trim()) {
      setError('Please enter or select a topic.');
      return;
    }

    setSubmitting(true);
    setStageText('Creating battle room...');
    try {
      const { data: roomData, error: rpcErr } = await supabase!.rpc('create_room_atomic', {
        p_title: title.trim() || 'Campus Showdown',
        p_subject_id: subjectId,
        p_custom_topic: customTopic.trim(),
        p_difficulty_mode: difficultyMode,
        p_style_mode: styleMode,
        p_question_count: questionCount,
        p_timer_seconds: timerSeconds,
        p_max_players: 10,
      });

      if (rpcErr || !roomData) {
        throw new Error(rpcErr?.message || 'Failed to create room.');
      }
      const room = roomData as RoomRow;

      setStageText('Generating original Easy → Hard problems with Gemini AI...');
      let notice: string | null = null;
      const genRes = await fetch('/api/generate-questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          roomId: room.id,
          subjectId,
          customTopic: customTopic.trim(),
          questionCount,
          difficultyMode,
          styleMode,
        }),
      });

      if (genRes.ok) {
        const genJson = (await genRes.json()) as { notice?: string | null };
        notice = genJson.notice ?? null;
      } else {
        notice = 'AI question endpoint returned an error — you can regenerate from the lobby.';
      }

      onRoomCreated(room.code, notice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
      setStageText('');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-[var(--text-primary)] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Arena Home
      </button>

      <div className="panel rounded-2xl p-5 sm:p-7 space-y-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-sky-400 text-xs font-extrabold uppercase tracking-wider">
            <Users className="w-4 h-4" /> Up to 10 Players • Real-Time Sync
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
            Create Multiplayer Match
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Pick any subject and topic — Gemini AI generates original LeetCode &amp; HackerRank-style challenges ramping from Easy to Hard.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Room Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={50}
              className="mt-1 w-full rounded-xl panel-elevated px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Subject</span>
            <select
              value={subjectId}
              onChange={(e) => {
                const next = e.target.value;
                setSubjectId(next);
                setCustomTopic((TOPIC_CHIPS[next] ?? TOPIC_CHIPS.custom)[0]);
              }}
              className="mt-1 w-full rounded-xl panel-elevated px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {SUBJECT_REGISTRY.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              <option value="custom">Custom Topic (DSA / SQL / C++ / System Design)</option>
            </select>
          </label>
        </div>

        {/* Topic Input + Chips */}
        <div className="space-y-2">
          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Topic (Any custom topic works)</span>
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="e.g. Sliding Window, Binary Search, SQL Joins..."
              maxLength={80}
              className="mt-1 w-full rounded-xl panel-elevated px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setCustomTopic(chip)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition border ${
                  customTopic === chip
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'panel text-muted hover:text-[var(--text-primary)]'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Difficulty / Style / Count / Timer */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Difficulty Curve</span>
            <select
              value={difficultyMode}
              onChange={(e) => setDifficultyMode(e.target.value as DifficultyMode)}
              className="mt-1 w-full rounded-xl panel-elevated px-3 py-2 text-xs font-semibold"
            >
              <option value="progressive">Easy → Hard</option>
              <option value="easy">Easy Only</option>
              <option value="medium">Medium Only</option>
              <option value="hard">Hard Only</option>
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Problem Style</span>
            <select
              value={styleMode}
              onChange={(e) => setStyleMode(e.target.value as StyleMode)}
              className="mt-1 w-full rounded-xl panel-elevated px-3 py-2 text-xs font-semibold"
            >
              <option value="leetcode_hackerrank">LeetCode &amp; HackerRank</option>
              <option value="interview">Interview Style</option>
              <option value="mixed">Mixed</option>
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Questions</span>
            <select
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="mt-1 w-full rounded-xl panel-elevated px-3 py-2 text-xs font-semibold"
            >
              {[5, 6, 8, 9, 10, 12].map((n) => (
                <option key={n} value={n}>
                  {n} Rounds
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-bold uppercase text-muted">Timer / Q</span>
            <select
              value={timerSeconds}
              onChange={(e) => setTimerSeconds(Number(e.target.value))}
              className="mt-1 w-full rounded-xl panel-elevated px-3 py-2 text-xs font-semibold"
            >
              {[20, 30, 45, 60, 75].map((s) => (
                <option key={s} value={s}>
                  {s}s
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400 font-semibold">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleCreate()}
          className="w-full py-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 cursor-pointer disabled:opacity-60 transition"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {stageText || 'Creating...'}
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Create Room &amp; Generate Questions
              <Swords className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
