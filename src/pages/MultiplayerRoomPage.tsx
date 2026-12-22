import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Flame,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  UserMinus,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type {
  RoomPlayerRow,
  RoomQuestionRow,
  RoomRow,
  RoundRevealPayload,
} from '../types/multiplayer';
import { GoogleSignInGate } from '../components/GoogleSignInGate';
import { CodeBlock } from '../components/CodeBlock';
import { sfx } from '../utils/audio';

function PlayerAvatar({
  url,
  name,
  size = 36,
}: {
  url: string | null;
  name: string;
  size?: number;
}) {
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="rounded-xl object-cover border border-white/15 shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className="rounded-xl bg-sky-500/20 border border-sky-500/40 text-sky-300 font-display font-extrabold flex items-center justify-center shrink-0"
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.4)) }}
    >
      {(name || 'C').slice(0, 1).toUpperCase()}
    </div>
  );
}

export function MultiplayerRoomPage({
  roomCode,
  initialNotice,
  onExit,
  onNavigateCreate,
  onNavigateLeaderboard,
}: {
  roomCode: string;
  initialNotice?: string | null;
  onExit: () => void;
  onNavigateCreate: () => void;
  onNavigateLeaderboard: () => void;
}) {
  const { user, session, loading, refreshProfile } = useAuth();
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [players, setPlayers] = useState<RoomPlayerRow[]>([]);
  const [questions, setQuestions] = useState<RoomQuestionRow[]>([]);
  const [submittedUsers, setSubmittedUsers] = useState<Set<string>>(new Set());
  const [joining, setJoining] = useState(true);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice ?? null);

  // Active round interaction state
  const [nowMs, setNowMs] = useState(Date.now());
  const [submittingAns, setSubmittingAns] = useState(false);
  const [mySubmittedRound, setMySubmittedRound] = useState<number | null>(null);
  const [myRoundResult, setMyRoundResult] = useState<{
    isCorrect: boolean;
    pointsEarned: number;
    damageTaken: number;
  } | null>(null);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [fillValues, setFillValues] = useState<string[]>([]);
  const [reveal, setReveal] = useState<RoundRevealPayload | null>(null);
  const [reviewReveals, setReviewReveals] = useState<Record<number, RoundRevealPayload>>({});
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [showMobileBoard, setShowMobileBoard] = useState(false);
  const [prevRanks, setPrevRanks] = useState<Record<string, number>>({});
  const [rankDeltas, setRankDeltas] = useState<Record<string, number>>({});
  const [flashHit, setFlashHit] = useState<'good' | 'bad' | null>(null);
  const advancingRef = useRef(false);

  const loadRoomState = useCallback(async (roomId: string) => {
    if (!supabase) return;
    const [{ data: rData }, { data: pData }, { data: qData }] = await Promise.all([
      supabase.from('rooms').select('*').eq('id', roomId).single(),
      supabase.from('room_players').select('*').eq('room_id', roomId),
      supabase.from('room_questions').select('*').eq('room_id', roomId).order('round_index'),
    ]);
    if (rData) setRoom(rData as RoomRow);
    if (pData) setPlayers(pData as RoomPlayerRow[]);
    if (qData) setQuestions(qData as RoomQuestionRow[]);
  }, []);

  // Join room atomically on mount
  useEffect(() => {
    if (!user || !supabase) return;
    let active = true;
    setJoining(true);
    setJoinError(null);

    supabase
      .rpc('join_room_atomic', { p_code: roomCode.toUpperCase() })
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) {
          setJoinError(error.message || 'Unable to join room.');
          setJoining(false);
          return;
        }
        const payload = data as { room: RoomRow };
        setRoom(payload.room);
        await loadRoomState(payload.room.id);
        setJoining(false);
      });

    return () => {
      active = false;
    };
  }, [loadRoomState, roomCode, user]);

  // Realtime subscriptions for rooms, room_players, room_submissions
  useEffect(() => {
    if (!room?.id || !supabase) return;
    const roomId = room.id;

    const channel = supabase
      .channel(`room:${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
        (payload) => {
          const next = payload.new as RoomRow;
          if (next && next.id) {
            setRoom(next);
            if (next.status === 'waiting') {
              supabase!
                .from('room_questions')
                .select('*')
                .eq('room_id', roomId)
                .order('round_index')
                .then(({ data }) => {
                  if (data) setQuestions(data as RoomQuestionRow[]);
                });
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` },
        () => {
          supabase!
            .from('room_players')
            .select('*')
            .eq('room_id', roomId)
            .then(({ data }) => {
              if (data) setPlayers(data as RoomPlayerRow[]);
            });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'room_submissions', filter: `room_id=eq.${roomId}` },
        (payload) => {
          const sub = payload.new as { user_id: string; round_index: number };
          if (sub) {
            setSubmittedUsers((prev) => new Set(prev).add(sub.user_id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [room?.id]);

  // Reset per-round local state when round changes
  useEffect(() => {
    if (!room) return;
    setSelectedLine(null);
    setMyRoundResult(null);
    setReveal(null);
    setSubmittedUsers(new Set());
    if (room.status === 'in_progress') {
      const q = questions.find((x) => x.round_index === room.current_round);
      setFillValues(q?.question_public.blanks?.map(() => '') ?? []);
      // Snapshot current ranks to compute movement badges at intermission
      const sorted = [...players].sort(
        (a, b) => b.score - a.score || b.correct_count - a.correct_count || a.total_time_ms - b.total_time_ms
      );
      const map: Record<string, number> = {};
      sorted.forEach((p, idx) => (map[p.user_id] = idx + 1));
      setPrevRanks(map);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.current_round, room?.status]);

  // Fetch reveal during intermission or when finished
  useEffect(() => {
    if (!room || !supabase) return;
    if (room.status === 'intermission') {
      const sorted = [...players].sort(
        (a, b) => b.score - a.score || b.correct_count - a.correct_count || a.total_time_ms - b.total_time_ms
      );
      const deltas: Record<string, number> = {};
      sorted.forEach((p, idx) => {
        const oldRank = prevRanks[p.user_id];
        if (oldRank) deltas[p.user_id] = oldRank - (idx + 1);
      });
      setRankDeltas(deltas);

      supabase
        .rpc('get_round_reveal', { p_room_id: room.id, p_round_index: room.current_round })
        .then(({ data }) => {
          if (data) setReveal(data as RoundRevealPayload);
        });
    } else if (room.status === 'finished') {
      void refreshProfile();
      // Load all reveals for post-match review
      Promise.all(
        questions.map((q) =>
          supabase!
            .rpc('get_round_reveal', { p_room_id: room.id, p_round_index: q.round_index })
            .then(({ data }) => ({ idx: q.round_index, data: data as RoundRevealPayload | null }))
        )
      ).then((results) => {
        const map: Record<number, RoundRevealPayload> = {};
        results.forEach((r) => {
          if (r.data) map[r.idx] = r.data;
        });
        setReviewReveals(map);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.current_round]);

  // Synced countdown clock + auto-advance
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const secondsLeft = useMemo(() => {
    if (!room?.round_ends_at) return 0;
    const diff = new Date(room.round_ends_at).getTime() - nowMs;
    return Math.max(0, Math.ceil(diff / 1000));
  }, [nowMs, room?.round_ends_at]);

  const isHost = Boolean(room && user && room.host_id === user.id);

  // Auto-advance room when timer ends (host at 0s, any member at +3s grace)
  useEffect(() => {
    if (!room || !supabase || !['in_progress', 'intermission'].includes(room.status)) return;
    if (!room.round_ends_at || advancingRef.current) return;

    const endMs = new Date(room.round_ends_at).getTime();
    const shouldAdvance = (isHost && nowMs >= endMs) || nowMs >= endMs + 3200;
    if (shouldAdvance) {
      advancingRef.current = true;
      void Promise.resolve(supabase.rpc('advance_room_round', { p_room_id: room.id })).finally(() => {
        window.setTimeout(() => {
          advancingRef.current = false;
        }, 1500);
      });
    }
  }, [isHost, nowMs, room]);

  const sortedPlayers = useMemo(
    () =>
      [...players].sort(
        (a, b) =>
          b.score - a.score ||
          b.correct_count - a.correct_count ||
          a.total_time_ms - b.total_time_ms
      ),
    [players]
  );

  const me = players.find((p) => p.user_id === user?.id);
  const activeQuestion = questions.find((q) => q.round_index === room?.current_round);

  const handleSubmitAnswer = async (answerPayload: Record<string, unknown>) => {
    if (!room || !supabase || !activeQuestion || submittingAns || mySubmittedRound === room.current_round) return;
    setSubmittingAns(true);
    try {
      const startMs = room.round_started_at ? new Date(room.round_started_at).getTime() : nowMs;
      const responseMs = Math.max(200, Date.now() - startMs);
      const { data, error } = await supabase.rpc('submit_room_answer', {
        p_room_id: room.id,
        p_round_index: room.current_round,
        p_answer: answerPayload,
        p_response_time_ms: responseMs,
      });
      if (error) {
        setNotice(error.message);
        return;
      }
      const res = data as {
        isCorrect: boolean;
        pointsEarned: number;
        damageTaken: number;
        allSubmitted: boolean;
      };
      setMySubmittedRound(room.current_round);
      setMyRoundResult(res);
      setSubmittedUsers((prev) => new Set(prev).add(user!.id));
      if (res.isCorrect) {
        sfx.crit();
        setFlashHit('good');
      } else {
        sfx.miss();
        setFlashHit('bad');
      }
      window.setTimeout(() => setFlashHit(null), 500);

      // Fetch reveal for self immediately after submitting
      const { data: rev } = await supabase.rpc('get_round_reveal', {
        p_room_id: room.id,
        p_round_index: room.current_round,
      });
      if (rev) setReveal(rev as RoundRevealPayload);

      // If everyone submitted and I'm host, advance to intermission immediately
      if (res.allSubmitted && isHost) {
        await supabase.rpc('advance_room_round', { p_room_id: room.id });
      }
    } finally {
      setSubmittingAns(false);
    }
  };

  const handleRegenerate = async () => {
    if (!room || !session || regenerating) return;
    setRegenerating(true);
    setNotice(null);
    try {
      const res = await fetch('/api/generate-questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          roomId: room.id,
          subjectId: room.subject_id,
          customTopic: room.custom_topic,
          questionCount: room.question_count,
          difficultyMode: room.difficulty_mode,
          styleMode: room.style_mode,
        }),
      });
      const json = (await res.json()) as { notice?: string; error?: string };
      if (!res.ok) {
        setNotice(json.error || 'Could not regenerate questions.');
      } else {
        setNotice(json.notice ?? 'Generated a fresh question set!');
        await loadRoomState(room.id);
      }
    } finally {
      setRegenerating(false);
    }
  };

  const handleStartMatch = async () => {
    if (!room || !supabase) return;
    const { error } = await supabase.rpc('start_room_match', {
      p_room_id: room.id,
      p_allow_solo_test: true,
    });
    if (error) setNotice(error.message);
  };

  const handleToggleReady = async () => {
    if (!room || !supabase || !me) return;
    await supabase.rpc('toggle_player_ready', {
      p_room_id: room.id,
      p_ready: !me.is_ready,
    });
  };

  const handleKick = async (targetUserId: string) => {
    if (!room || !supabase) return;
    await supabase.rpc('kick_room_player', {
      p_room_id: room.id,
      p_target_user_id: targetUserId,
    });
  };

  const inviteUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/room/${roomCode.toUpperCase()}` : '';

  if (loading) {
    return (
      <div className="panel rounded-2xl p-10 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-sky-400" />
      </div>
    );
  }

  if (!user || !supabase) {
    return (
      <GoogleSignInGate
        title={`Sign in with Google to join Room ${roomCode.toUpperCase()}`}
        subtitle="Your live rank, XP, and points are recorded on the campus leaderboard."
        redirectPath={`/room/${roomCode.toUpperCase()}`}
        onBack={onExit}
      />
    );
  }

  if (joining) {
    return (
      <div className="panel rounded-2xl p-10 text-center space-y-2">
        <Loader2 className="w-7 h-7 animate-spin mx-auto text-sky-400" />
        <div className="text-sm font-semibold">Joining Room {roomCode.toUpperCase()}...</div>
      </div>
    );
  }

  if (joinError) {
    const isFull = joinError.includes('ROOM_FULL');
    return (
      <div className="max-w-md mx-auto panel rounded-2xl p-8 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <h2 className="font-display text-2xl font-extrabold">
          {isFull ? 'Room is Full (10/10)' : 'Cannot Join Room'}
        </h2>
        <p className="text-xs text-muted">
          {isFull
            ? 'All 10 fighter slots are already taken in this battle room.'
            : joinError}
        </p>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={onNavigateCreate}
            className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Create New Room
          </button>
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 rounded-xl panel font-bold text-xs cursor-pointer"
          >
            Back Home
          </button>
        </div>
      </div>
    );
  }

  if (!room) return null;

  // ---------------------------------------------------------------------------
  // VIEW 1: LOBBY (waiting / generating)
  // ---------------------------------------------------------------------------
  if (room.status === 'waiting' || room.status === 'generating') {
    const openSlots = Math.max(0, room.max_players - players.length);
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Leave Lobby
          </button>
          <span className="px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs font-bold">
            {players.length} / {room.max_players} Players Joined
          </span>
        </div>

        {/* Invite & Setup Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-5 panel rounded-2xl p-5 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Room Code
              </div>
              <div className="flex items-center gap-3 mt-1">
                <span className="font-mono-code font-black text-3xl sm:text-4xl tracking-widest text-sky-400">
                  {room.code}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(room.code).catch(() => {});
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1400);
                  }}
                  className="p-2 rounded-lg panel hover:border-sky-400 cursor-pointer"
                  title="Copy room code"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const msg = `Join my 10-player CodeComp coding battle!\nTopic: ${room.custom_topic}\nCode: ${room.code}\n${inviteUrl}`;
                navigator.clipboard?.writeText(msg).catch(() => {});
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 1600);
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? 'WhatsApp Invite Copied!' : 'Copy WhatsApp Invite Link'}
            </button>

            <div className="panel-elevated rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted">Title</span>
                <span className="font-bold">{room.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Topic</span>
                <span className="font-bold text-sky-400">{room.custom_topic}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Difficulty Curve</span>
                <span className="font-bold capitalize">
                  {room.difficulty_mode === 'progressive' ? 'Easy → Medium → Hard' : room.difficulty_mode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Format</span>
                <span className="font-bold">
                  {room.question_count} Rounds • {room.timer_seconds}s / Q
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted">Question Source</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    room.ai_source === 'gemini'
                      ? 'bg-fuchsia-500/20 text-fuchsia-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {room.ai_source === 'gemini' ? 'AI Generated' : 'Verified Bank'}
                </span>
              </div>
            </div>

            {notice && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-300">
                {notice}
              </div>
            )}

            {/* Sanitized Round Chips (NO answers or spoilery titles) */}
            {questions.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-muted">
                  Match Progression ({questions.length} Rounds)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {questions.map((q) => (
                    <span
                      key={q.id}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        q.difficulty === 'easy'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : q.difficulty === 'medium'
                          ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                      }`}
                    >
                      R{q.round_index + 1} {q.difficulty}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {isHost ? (
                <>
                  <button
                    type="button"
                    disabled={room.status === 'generating' || questions.length === 0}
                    onClick={() => void handleStartMatch()}
                    className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Swords className="w-4 h-4" />
                    {room.status === 'generating' ? 'Generating Questions...' : 'Start Match'}
                  </button>
                  <button
                    type="button"
                    disabled={regenerating || room.status === 'generating'}
                    onClick={() => void handleRegenerate()}
                    className="w-full py-2.5 rounded-xl panel font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-sky-400/60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                    Regenerate AI Set
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleToggleReady()}
                  className={`w-full py-3 rounded-xl font-extrabold text-sm cursor-pointer transition ${
                    me?.is_ready
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                  }`}
                >
                  {me?.is_ready ? 'Ready ✓ (Click to Unready)' : 'Mark Ready'}
                </button>
              )}
            </div>
          </section>

          {/* 10-Slot Fighter Grid */}
          <section className="lg:col-span-7 panel rounded-2xl p-5 space-y-3">
            <h2 className="font-display font-bold text-lg inline-flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-400" />
              Fighter Lobby ({players.length}/10)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {players.map((p) => (
                <div
                  key={p.user_id}
                  className="panel-elevated rounded-xl p-3 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar url={p.avatar_url} name={p.display_name} size={38} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate inline-flex items-center gap-1">
                        {p.user_id === room.host_id && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        {p.display_name}
                      </div>
                      <div className="text-[10px] text-muted">
                        {p.rank_tier} • {p.rating} rating
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {p.is_ready && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                        READY
                      </span>
                    )}
                    {isHost && p.user_id !== room.host_id && (
                      <button
                        type="button"
                        onClick={() => void handleKick(p.user_id)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-muted hover:text-rose-400 cursor-pointer"
                        title="Kick player"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {Array.from({ length: openSlots }).map((_, idx) => (
                <div
                  key={`open-${idx}`}
                  className="rounded-xl p-3 border border-dashed border-[var(--border-subtle)] flex items-center justify-center text-xs text-muted min-h-[64px]"
                >
                  Open Slot
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: FINISHED PODIUM & STANDINGS
  // ---------------------------------------------------------------------------
  if (room.status === 'finished') {
    const podium = sortedPlayers.slice(0, 3);
    return (
      <div className="space-y-6">
        <div className="panel rounded-2xl p-6 text-center space-y-2">
          <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="font-display text-3xl font-black">Match Complete!</h1>
          <p className="text-xs text-muted">
            {room.title} • {room.custom_topic} ({players.length} Players)
          </p>
        </div>

        {/* Top 3 Podium */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto">
          {podium.map((p, i) => (
            <div
              key={p.user_id}
              className={`panel rounded-2xl p-5 text-center space-y-2 border ${
                i === 0
                  ? 'border-amber-400/60 bg-amber-500/10'
                  : i === 1
                  ? 'border-slate-400/50'
                  : 'border-orange-500/40'
              }`}
            >
              <div className="font-display font-black text-lg text-amber-400">#{i + 1}</div>
              <div className="flex justify-center">
                <PlayerAvatar url={p.avatar_url} name={p.display_name} size={52} />
              </div>
              <div className="font-bold text-sm truncate">{p.display_name}</div>
              <div className="font-mono-code font-black text-xl text-sky-400">{p.score} pts</div>
              <div className="text-[11px] text-muted">
                +{p.points_awarded} XP • {p.rating_delta >= 0 ? `+${p.rating_delta}` : p.rating_delta} Rating
              </div>
            </div>
          ))}
        </div>

        {/* Full Standings Table */}
        <div className="panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[11px] uppercase text-muted">
                <tr>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-4 text-right">Solved</th>
                  <th className="py-3 px-4 text-right">HP</th>
                  <th className="py-3 px-4 text-right">+Points</th>
                  <th className="py-3 px-4 text-right">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {sortedPlayers.map((p, idx) => (
                  <tr
                    key={p.user_id}
                    className={p.user_id === user.id ? 'bg-sky-500/15 font-bold' : ''}
                  >
                    <td className="py-3 px-4 font-mono-code font-black">#{p.final_rank ?? idx + 1}</td>
                    <td className="py-3 px-4 flex items-center gap-2">
                      <PlayerAvatar url={p.avatar_url} name={p.display_name} size={26} />
                      <span className="truncate">{p.display_name}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-code">{p.score}</td>
                    <td className="py-3 px-4 text-right font-mono-code">
                      {p.correct_count}/{room.question_count}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-code">{p.hp}</td>
                    <td className="py-3 px-4 text-right font-mono-code text-emerald-400">
                      +{p.points_awarded}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono-code ${
                        p.rating_delta >= 0 ? 'text-sky-400' : 'text-rose-400'
                      }`}
                    >
                      {p.rating_delta >= 0 ? `+${p.rating_delta}` : p.rating_delta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Review Drawer */}
        <div className="space-y-3">
          <h2 className="font-display font-bold text-lg">Match Question Review</h2>
          {questions.map((q) => {
            const rev = reviewReveals[q.round_index];
            return (
              <div key={q.id} className="panel rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span>
                    R{q.round_index + 1}: {q.question_public.title}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="uppercase text-sky-400">{q.difficulty}</span>
                    {rev?.timeComplexity && (
                      <span className="font-mono-code text-muted">Time: {rev.timeComplexity}</span>
                    )}
                    {rev?.spaceComplexity && (
                      <span className="font-mono-code text-muted">Space: {rev.spaceComplexity}</span>
                    )}
                  </div>
                </div>
                {rev && <p className="text-xs text-muted leading-relaxed">{rev.explanation}</p>}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onNavigateCreate}
            className="px-5 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-extrabold text-sm cursor-pointer"
          >
            New Topic / Rematch
          </button>
          <button
            type="button"
            onClick={onNavigateLeaderboard}
            className="px-5 py-2.5 rounded-xl panel font-bold text-sm cursor-pointer"
          >
            Global Leaderboard
          </button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 3: LIVE 10-PLAYER MATCH ARENA (in_progress / intermission)
  // ---------------------------------------------------------------------------
  const qPub = activeQuestion?.question_public;
  const hasSubmittedThisRound =
    mySubmittedRound === room.current_round || submittedUsers.has(user.id);

  return (
    <div className="space-y-4">
      {/* Header HUD */}
      <div className="panel rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-400 font-mono-code text-xs font-black">
            R{room.current_round + 1}/{room.question_count}
          </span>
          {activeQuestion && (
            <>
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase ${
                  activeQuestion.difficulty === 'hard'
                    ? 'bg-rose-500/20 text-rose-400'
                    : activeQuestion.difficulty === 'medium'
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-emerald-500/20 text-emerald-400'
                }`}
              >
                {activeQuestion.difficulty === 'hard' ? 'HARD — BOSS ROUND' : activeQuestion.difficulty}
              </span>
              <span className="px-2.5 py-1 rounded-lg panel text-[11px] font-semibold text-muted">
                {activeQuestion.platform_style}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`font-mono-code font-black text-xl ${
              secondsLeft <= 6 ? 'text-rose-400 animate-pulse' : 'text-sky-400'
            }`}
          >
            {room.status === 'intermission' ? `Next in ${secondsLeft}s` : `${secondsLeft}s`}
          </span>
          <button
            type="button"
            onClick={() => setShowMobileBoard((v) => !v)}
            className="lg:hidden px-2.5 py-1 rounded-lg panel text-xs font-bold cursor-pointer"
          >
            Top 10
          </button>
        </div>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section
          className={`lg:col-span-8 panel rounded-2xl p-4 sm:p-6 space-y-4 ${
            flashHit === 'bad' ? 'animate-hit-shake animate-flash-damage' : ''
          }`}
        >
          {activeQuestion && qPub ? (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {qPub.tags?.map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 text-[10px] font-bold">
                      {t}
                    </span>
                  ))}
                  <span className="px-2 py-0.5 rounded panel text-[10px] font-mono-code text-muted">
                    {activeQuestion.points_value} pts base
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold">{qPub.title}</h2>
                <p className="text-sm text-muted leading-relaxed">{qPub.prompt}</p>
                {qPub.constraints && qPub.constraints.length > 0 && (
                  <div className="text-[11px] font-mono-code text-muted">
                    Constraints: {qPub.constraints.join(' • ')}
                  </div>
                )}
              </div>

              {qPub.sampleIO && (
                <details className="panel-elevated rounded-xl p-3 text-xs">
                  <summary className="font-bold cursor-pointer text-sky-400">Sample Input / Output</summary>
                  <div className="mt-2 font-mono-code space-y-1 text-muted">
                    <div>Input: {qPub.sampleIO.input}</div>
                    <div>Output: {qPub.sampleIO.output}</div>
                  </div>
                </details>
              )}

              {/* Question Types */}
              {(qPub.type === 'mcq' || qPub.type === 'output-trace') && qPub.options && (
                <div className="space-y-3">
                  {qPub.code && <CodeBlock code={qPub.code} language={qPub.language} />}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {qPub.options.map((opt, idx) => {
                      const isCorrectRev =
                        reveal && reveal.correctAnswer.choiceIndex === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={hasSubmittedThisRound || room.status !== 'in_progress' || submittingAns}
                          onClick={() => void handleSubmitAnswer({ choiceIndex: idx })}
                          className={`text-left p-3.5 rounded-xl border transition flex items-start gap-2.5 cursor-pointer disabled:cursor-default ${
                            isCorrectRev
                              ? 'border-emerald-400 bg-emerald-500/15'
                              : 'panel hover:border-sky-400/70'
                          }`}
                        >
                          <span className="kbd-hint shrink-0">{idx + 1}</span>
                          <span className="text-sm font-medium">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {qPub.type === 'bug-hunt' && qPub.code && (
                <div className="space-y-3">
                  <CodeBlock
                    code={qPub.code}
                    language={qPub.language}
                    selectableLines={!hasSubmittedThisRound && room.status === 'in_progress'}
                    selectedLine={selectedLine}
                    onSelectLine={setSelectedLine}
                    correctLine={reveal?.correctAnswer.buggyLine ?? null}
                  />
                  {!hasSubmittedThisRound && room.status === 'in_progress' && (
                    <button
                      type="button"
                      disabled={selectedLine === null || submittingAns}
                      onClick={() => void handleSubmitAnswer({ buggyLine: selectedLine })}
                      className="px-5 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm disabled:opacity-40 cursor-pointer"
                    >
                      Submit Line {selectedLine ?? '—'}
                    </button>
                  )}
                </div>
              )}

              {qPub.type === 'fill-code' && qPub.codeTemplate && qPub.blanks && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-700 bg-[#0d1320] p-4 font-mono-code text-sm text-slate-100 leading-7 overflow-x-auto">
                    {qPub.codeTemplate.split(/(\{\{\d+\}\})/g).map((part, i) => {
                      const m = part.match(/^\{\{(\d+)\}\}$/);
                      if (!m) return <span key={i} className="whitespace-pre">{part}</span>;
                      const bIdx = Number(m[1]);
                      return (
                        <input
                          key={i}
                          type="text"
                          disabled={hasSubmittedThisRound || room.status !== 'in_progress'}
                          value={fillValues[bIdx] ?? ''}
                          placeholder={qPub.blanks?.[bIdx]?.placeholder ?? 'answer'}
                          onChange={(e) => {
                            const next = [...fillValues];
                            next[bIdx] = e.target.value;
                            setFillValues(next);
                          }}
                          className="inline-block mx-1 px-2 py-0.5 rounded bg-slate-800 border border-sky-400/60 text-sky-300 w-32"
                        />
                      );
                    })}
                  </div>
                  {!hasSubmittedThisRound && room.status === 'in_progress' && (
                    <button
                      type="button"
                      disabled={submittingAns}
                      onClick={() => void handleSubmitAnswer({ blanks: fillValues })}
                      className="px-5 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm cursor-pointer"
                    >
                      Submit Answer
                    </button>
                  )}
                </div>
              )}

              {/* My submission feedback / Intermission Reveal */}
              {(myRoundResult || reveal) && (
                <div
                  className={`rounded-xl p-4 border space-y-2 ${
                    myRoundResult?.isCorrect
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : myRoundResult
                      ? 'bg-rose-500/10 border-rose-500/40'
                      : 'panel-elevated'
                  }`}
                >
                  {myRoundResult && (
                    <div className="font-display font-extrabold text-sm flex items-center gap-2">
                      {myRoundResult.isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          Correct! +{myRoundResult.pointsEarned} pts
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-rose-400" />
                          Wrong! -{myRoundResult.damageTaken} HP
                        </>
                      )}
                    </div>
                  )}
                  {reveal && (
                    <>
                      <p className="text-xs sm:text-sm leading-relaxed">{reveal.explanation}</p>
                      <div className="flex flex-wrap gap-2 text-[11px] font-mono-code">
                        {reveal.timeComplexity && (
                          <span className="px-2 py-0.5 rounded panel text-sky-400">
                            Time: {reveal.timeComplexity}
                          </span>
                        )}
                        {reveal.spaceComplexity && (
                          <span className="px-2 py-0.5 rounded panel text-fuchsia-400">
                            Space: {reveal.spaceComplexity}
                          </span>
                        )}
                      </div>
                      {reveal.solutionSnippet && (
                        <div className="text-xs font-mono-code panel rounded-lg p-2.5 text-emerald-300">
                          {reveal.solutionSnippet}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-center text-muted">
              <Sparkles className="w-6 h-6 mx-auto mb-2 text-sky-400 animate-pulse" />
              Loading round question...
            </div>
          )}
        </section>

        {/* Live Top-10 Leaderboard Sidebar */}
        <aside
          className={`lg:col-span-4 panel rounded-2xl p-4 space-y-2.5 ${
            showMobileBoard ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-muted">
              Live Standings ({sortedPlayers.length}/10)
            </h3>
          </div>
          <div className="space-y-2">
            {sortedPlayers.map((p, idx) => {
              const delta = rankDeltas[p.user_id] ?? 0;
              const didSubmit = submittedUsers.has(p.user_id);
              return (
                <div
                  key={p.user_id}
                  className={`rounded-xl p-2.5 border flex items-center gap-2.5 ${
                    p.user_id === user.id
                      ? 'bg-sky-500/15 border-sky-400/50'
                      : 'panel-elevated border-transparent'
                  }`}
                >
                  <span className="font-mono-code font-black text-xs w-5 text-center">
                    #{idx + 1}
                  </span>
                  <PlayerAvatar url={p.avatar_url} name={p.display_name} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold truncate">{p.display_name}</span>
                      <span className="font-mono-code text-xs font-bold text-sky-400">
                        {p.score}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                      <div
                        className={`h-full transition-all ${
                          p.hp > 40 ? 'bg-emerald-400' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, p.hp))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        {p.streak > 0 && (
                          <span className="text-amber-400 inline-flex items-center">
                            <Flame className="w-2.5 h-2.5" /> {p.streak}
                          </span>
                        )}
                        {p.is_eliminated ? 'KO' : `${p.hp} HP`}
                      </span>
                      <span className="flex items-center gap-1">
                        {room.status === 'intermission' && delta !== 0 && (
                          <span className={delta > 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                            {delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}
                          </span>
                        )}
                        {didSubmit && room.status === 'in_progress' && (
                          <Check className="w-3 h-3 text-emerald-400" />
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
