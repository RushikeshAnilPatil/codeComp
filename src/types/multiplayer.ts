import type { CodeLanguage, Difficulty } from './challenge';

export type RoomStatus = 'waiting' | 'generating' | 'in_progress' | 'intermission' | 'finished';
export type DifficultyMode = 'progressive' | 'easy' | 'medium' | 'hard';
export type StyleMode = 'leetcode_hackerrank' | 'interview' | 'mixed';

export interface SupabaseProfile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  batch_tag: string;
  total_points: number;
  rating: number;
  rank_tier: string;
  total_xp: number;
  matches_played: number;
  wins: number;
  top3_finishes: number;
  correct_answers: number;
  total_answers: number;
  best_streak: number;
  created_at: string;
  updated_at: string;
}

export interface RoomRow {
  id: string;
  code: string;
  host_id: string;
  title: string;
  subject_id: string;
  custom_topic: string;
  difficulty_mode: DifficultyMode;
  style_mode: StyleMode;
  question_count: number;
  timer_seconds: number;
  max_players: number;
  status: RoomStatus;
  current_round: number;
  round_started_at: string | null;
  round_ends_at: string | null;
  ai_source: 'gemini' | 'fallback_bank';
  created_at: string;
  finished_at: string | null;
}

export interface RoomPlayerRow {
  room_id: string;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  rank_tier: string;
  rating: number;
  hp: number;
  score: number;
  streak: number;
  best_streak: number;
  correct_count: number;
  total_time_ms: number;
  is_ready: boolean;
  is_eliminated: boolean;
  final_rank: number | null;
  points_awarded: number;
  rating_delta: number;
  joined_at: string;
  last_seen_at: string;
}

export interface PublicQuestionPayload {
  type: 'mcq' | 'output-trace' | 'bug-hunt' | 'fill-code';
  title: string;
  prompt: string;
  language: CodeLanguage;
  code?: string;
  tags?: string[];
  constraints?: string[];
  sampleIO?: { input: string; output: string; explanation?: string };
  options?: [string, string, string, string];
  hint?: string;
  codeTemplate?: string;
  blanks?: Array<{ id: string; placeholder: string }>;
}

export interface RoomQuestionRow {
  id: string;
  room_id: string;
  round_index: number;
  subject_id: string;
  topic: string;
  difficulty: Difficulty;
  platform_style: string;
  points_value: number;
  question_public: PublicQuestionPayload;
}

export interface RoomSubmissionRow {
  room_id: string;
  round_index: number;
  user_id: string;
  is_correct: boolean;
  response_time_ms: number;
  points_earned: number;
  damage_taken: number;
}

export interface RoundRevealPayload {
  roundIndex: number;
  correctAnswer: {
    choiceIndex?: number;
    exactOutput?: string;
    buggyLine?: number;
    blanks?: string[][];
  };
  explanation: string;
  timeComplexity?: string | null;
  spaceComplexity?: string | null;
  solutionSnippet?: string | null;
}

export interface MultiplayerMatchHistoryRow {
  id: string;
  room_id: string;
  user_id: string;
  room_code: string;
  subject_id: string;
  topic: string;
  final_rank: number;
  player_count: number;
  score: number;
  points_awarded: number;
  rating_delta: number;
  correct_count: number;
  question_count: number;
  played_at: string;
}
