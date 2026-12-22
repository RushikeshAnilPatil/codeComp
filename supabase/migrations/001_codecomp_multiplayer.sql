-- =============================================================================
-- CodeComp — Multiplayer Arena, Auth Profiles, Global Rankings & Anti-Cheat RLS
-- Run this idempotent migration in the Supabase SQL Editor.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 0. Helper: Rank Tier derivation from points & rating
-- -----------------------------------------------------------------------------
create or replace function public.compute_rank_tier(p_points integer, p_rating integer)
returns text
language sql
immutable
as $$
  select case
    when p_points >= 4500 or p_rating >= 1600 then 'Campus Legend'
    when p_points >= 2800 or p_rating >= 1450 then 'Compiler'
    when p_points >= 1600 or p_rating >= 1300 then 'Byte Knight'
    when p_points >= 800  or p_rating >= 1150 then 'Debugger'
    when p_points >= 300  or p_rating >= 1050 then 'Script Runner'
    else 'Recruit'
  end;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles (NO email stored or exposed)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  batch_tag text not null default 'PW IOI • Campus',
  total_points integer not null default 0,
  rating integer not null default 1000,
  rank_tier text not null default 'Recruit',
  total_xp integer not null default 0,
  matches_played integer not null default 0,
  wins integer not null default 0,
  top3_finishes integer not null default 0,
  correct_answers integer not null default 0,
  total_answers integer not null default 0,
  best_streak integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_leaderboard
  on public.profiles (total_points desc, rating desc, wins desc);

-- Auto-create profile from Google OAuth metadata on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text;
  v_avatar text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    'Campus Coder'
  );
  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  insert into public.profiles (id, display_name, avatar_url)
  values (new.id, left(v_name, 40), v_avatar)
  on conflict (id) do update
    set avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. subject_stats
-- -----------------------------------------------------------------------------
create table if not exists public.subject_stats (
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id text not null,
  points integer not null default 0,
  xp integer not null default 0,
  correct_answers integer not null default 0,
  total_answers integer not null default 0,
  matches_played integer not null default 0,
  wins integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, subject_id)
);

create index if not exists idx_subject_stats_ranking
  on public.subject_stats (subject_id, points desc, wins desc);

-- -----------------------------------------------------------------------------
-- 3. rooms
-- -----------------------------------------------------------------------------
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  subject_id text not null,
  custom_topic text not null,
  difficulty_mode text not null default 'progressive'
    check (difficulty_mode in ('progressive', 'easy', 'medium', 'hard')),
  style_mode text not null default 'leetcode_hackerrank'
    check (style_mode in ('leetcode_hackerrank', 'interview', 'mixed')),
  question_count integer not null default 8
    check (question_count between 5 and 15),
  timer_seconds integer not null default 30
    check (timer_seconds between 15 and 90),
  max_players integer not null default 10
    check (max_players between 2 and 10),
  status text not null default 'waiting'
    check (status in ('waiting', 'generating', 'in_progress', 'intermission', 'finished')),
  current_round integer not null default 0,
  round_started_at timestamptz,
  round_ends_at timestamptz,
  ai_source text not null default 'gemini'
    check (ai_source in ('gemini', 'fallback_bank')),
  last_generated_at timestamptz,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_rooms_code on public.rooms (upper(code));
create index if not exists idx_rooms_status on public.rooms (status);

-- -----------------------------------------------------------------------------
-- 4. room_players
-- -----------------------------------------------------------------------------
create table if not exists public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  rank_tier text not null default 'Recruit',
  rating integer not null default 1000,
  hp integer not null default 100,
  score integer not null default 0,
  streak integer not null default 0,
  best_streak integer not null default 0,
  correct_count integer not null default 0,
  total_time_ms integer not null default 0,
  is_ready boolean not null default false,
  is_eliminated boolean not null default false,
  final_rank integer,
  points_awarded integer not null default 0,
  rating_delta integer not null default 0,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists idx_room_players_score
  on public.room_players (room_id, score desc, correct_count desc, total_time_ms asc);

-- -----------------------------------------------------------------------------
-- 5. room_questions (PUBLIC — strictly NO answers or explanations)
-- -----------------------------------------------------------------------------
create table if not exists public.room_questions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_index integer not null,
  subject_id text not null,
  topic text not null,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  platform_style text not null default 'LeetCode-style',
  points_value integer not null default 100,
  question_public jsonb not null,
  unique (room_id, round_index)
);

-- -----------------------------------------------------------------------------
-- 6. room_question_secrets (SERVER-ONLY — ZERO client policies)
-- -----------------------------------------------------------------------------
create table if not exists public.room_question_secrets (
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_index integer not null,
  correct_answer jsonb not null,
  explanation text not null,
  time_complexity text,
  space_complexity text,
  solution_snippet text,
  primary key (room_id, round_index)
);

-- -----------------------------------------------------------------------------
-- 7. room_submissions
-- -----------------------------------------------------------------------------
create table if not exists public.room_submissions (
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_index integer not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  answer_payload jsonb not null,
  is_correct boolean not null,
  response_time_ms integer not null,
  points_earned integer not null default 0,
  damage_taken integer not null default 0,
  submitted_at timestamptz not null default now(),
  primary key (room_id, round_index, user_id)
);

-- -----------------------------------------------------------------------------
-- 8. match_history
-- -----------------------------------------------------------------------------
create table if not exists public.match_history (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  room_code text not null,
  subject_id text not null,
  topic text not null,
  final_rank integer not null,
  player_count integer not null,
  score integer not null,
  points_awarded integer not null,
  rating_delta integer not null,
  correct_count integer not null,
  question_count integer not null,
  played_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create index if not exists idx_match_history_user
  on public.match_history (user_id, played_at desc);

-- -----------------------------------------------------------------------------
-- 9. Helper: Room membership check (avoids RLS recursion)
-- -----------------------------------------------------------------------------
create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.room_players rp
    where rp.room_id = p_room_id
      and rp.user_id = (select auth.uid())
  ) or exists (
    select 1 from public.rooms r
    where r.id = p_room_id
      and r.host_id = (select auth.uid())
  );
$$;

-- -----------------------------------------------------------------------------
-- 10. Row Level Security (RLS)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.subject_stats enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.room_questions enable row level security;
alter table public.room_question_secrets enable row level security;
alter table public.room_submissions enable row level security;
alter table public.match_history enable row level security;

-- profiles: authenticated & anon can read public leaderboard fields; owner can update display_name/batch_tag only
drop policy if exists "profiles_select_public" on public.profiles;
create policy "profiles_select_public" on public.profiles
  for select to anon, authenticated
  using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Prevent direct tampering of progression columns by regular authenticated role
revoke update on public.profiles from authenticated;
grant update (display_name, batch_tag, avatar_url, updated_at) on public.profiles to authenticated;

-- subject_stats: readable publicly for leaderboard; mutated ONLY by SECURITY DEFINER RPCs
drop policy if exists "subject_stats_select_public" on public.subject_stats;
create policy "subject_stats_select_public" on public.subject_stats
  for select to anon, authenticated
  using (true);

-- rooms: members/host can read; authenticated host can create waiting room
drop policy if exists "rooms_select_member" on public.rooms;
create policy "rooms_select_member" on public.rooms
  for select to authenticated
  using (public.is_room_member(id));

drop policy if exists "rooms_insert_host" on public.rooms;
create policy "rooms_insert_host" on public.rooms
  for insert to authenticated
  with check ((select auth.uid()) = host_id and status = 'waiting');

drop policy if exists "rooms_update_host_waiting" on public.rooms;
create policy "rooms_update_host_waiting" on public.rooms
  for update to authenticated
  using ((select auth.uid()) = host_id and status = 'waiting')
  with check ((select auth.uid()) = host_id and status = 'waiting');

-- room_players: visible only to room members; mutations via RPC
drop policy if exists "room_players_select_member" on public.room_players;
create policy "room_players_select_member" on public.room_players
  for select to authenticated
  using (public.is_room_member(room_id));

-- room_questions: visible only to room members (contains zero answers)
drop policy if exists "room_questions_select_member" on public.room_questions;
create policy "room_questions_select_member" on public.room_questions
  for select to authenticated
  using (public.is_room_member(room_id));

-- room_question_secrets: ZERO client policies (strictly server/RPC only!)
drop policy if exists "room_question_secrets_none" on public.room_question_secrets;
revoke all on public.room_question_secrets from anon, authenticated;

-- room_submissions: room members can see who submitted (UI shows checkmark only during round)
-- Wait: restrict columns/rows so players only read their own full payload or submit status via view/RPC
drop policy if exists "room_submissions_select_own" on public.room_submissions;
create policy "room_submissions_select_own" on public.room_submissions
  for select to authenticated
  using ((select auth.uid()) = user_id or exists (
    select 1 from public.rooms r
    where r.id = room_id
      and r.status in ('intermission', 'finished')
      and public.is_room_member(r.id)
  ));

-- match_history: users read their own match history
drop policy if exists "match_history_select_own" on public.match_history;
create policy "match_history_select_own" on public.match_history
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 11. Realtime Publication (idempotent)
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_players'
  ) then
    alter publication supabase_realtime add table public.room_players;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_submissions'
  ) then
    alter publication supabase_realtime add table public.room_submissions;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 12. Helper: Safe 6-character room code (no 0/O/1/I)
-- -----------------------------------------------------------------------------
create or replace function public.generate_room_code()
returns text
language plpgsql
as $$
declare
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_i integer;
begin
  loop
    v_code := '';
    for v_i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.rooms where code = v_code);
  end loop;
  return v_code;
end;
$$;

-- -----------------------------------------------------------------------------
-- 13. Helper: Normalize text answers for fill-code / output-trace
-- -----------------------------------------------------------------------------
create or replace function public.normalize_answer_text(p_text text)
returns text
language sql
immutable
as $$
  select lower(regexp_replace(replace(trim(coalesce(p_text, '')), '"', ''''), '\s+', ' ', 'g'));
$$;

-- -----------------------------------------------------------------------------
-- 14. RPC: create_room_atomic
-- -----------------------------------------------------------------------------
create or replace function public.create_room_atomic(
  p_title text,
  p_subject_id text,
  p_custom_topic text,
  p_difficulty_mode text default 'progressive',
  p_style_mode text default 'leetcode_hackerrank',
  p_question_count integer default 8,
  p_timer_seconds integer default 30,
  p_max_players integer default 10
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_profile public.profiles%rowtype;
  v_room public.rooms%rowtype;
  v_code text;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    insert into public.profiles (id, display_name)
    values (v_uid, 'Campus Coder')
    returning * into v_profile;
  end if;

  v_code := public.generate_room_code();

  insert into public.rooms (
    code, host_id, title, subject_id, custom_topic,
    difficulty_mode, style_mode, question_count, timer_seconds, max_players, status
  ) values (
    v_code,
    v_uid,
    left(coalesce(nullif(trim(p_title), ''), 'Campus Arena Duel'), 60),
    coalesce(nullif(trim(p_subject_id), ''), 'custom'),
    left(coalesce(nullif(trim(p_custom_topic), ''), 'Mixed Algorithms'), 80),
    case when p_difficulty_mode in ('progressive','easy','medium','hard') then p_difficulty_mode else 'progressive' end,
    case when p_style_mode in ('leetcode_hackerrank','interview','mixed') then p_style_mode else 'leetcode_hackerrank' end,
    least(15, greatest(5, coalesce(p_question_count, 8))),
    least(90, greatest(15, coalesce(p_timer_seconds, 30))),
    least(10, greatest(2, coalesce(p_max_players, 10))),
    'waiting'
  ) returning * into v_room;

  insert into public.room_players (
    room_id, user_id, display_name, avatar_url, rank_tier, rating, is_ready
  ) values (
    v_room.id, v_uid, v_profile.display_name, v_profile.avatar_url, v_profile.rank_tier, v_profile.rating, true
  );

  return to_jsonb(v_room);
end;
$$;

-- -----------------------------------------------------------------------------
-- 15. RPC: join_room_atomic (strict 10-player cap)
-- -----------------------------------------------------------------------------
create or replace function public.join_room_atomic(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_profile public.profiles%rowtype;
  v_count integer;
  v_existing boolean;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_room
  from public.rooms
  where upper(code) = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  select exists (
    select 1 from public.room_players where room_id = v_room.id and user_id = v_uid
  ) into v_existing;

  if v_existing then
    update public.room_players
      set last_seen_at = now()
      where room_id = v_room.id and user_id = v_uid;
    return jsonb_build_object('room', to_jsonb(v_room), 'rejoined', true);
  end if;

  if v_room.status not in ('waiting', 'generating') then
    raise exception 'ROOM_ALREADY_STARTED';
  end if;

  select count(*) into v_count from public.room_players where room_id = v_room.id;
  if v_count >= v_room.max_players then
    raise exception 'ROOM_FULL';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    insert into public.profiles (id, display_name)
    values (v_uid, 'Campus Coder')
    returning * into v_profile;
  end if;

  insert into public.room_players (
    room_id, user_id, display_name, avatar_url, rank_tier, rating, is_ready
  ) values (
    v_room.id, v_uid, v_profile.display_name, v_profile.avatar_url, v_profile.rank_tier, v_profile.rating, false
  );

  return jsonb_build_object('room', to_jsonb(v_room), 'rejoined', false);
end;
$$;

-- -----------------------------------------------------------------------------
-- 16. RPC: kick_room_player
-- -----------------------------------------------------------------------------
create or replace function public.kick_room_player(p_room_id uuid, p_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.host_id <> v_uid then raise exception 'HOST_ONLY'; end if;
  if v_room.status <> 'waiting' then raise exception 'CANNOT_KICK_ACTIVE'; end if;
  if p_target_user_id = v_uid then raise exception 'CANNOT_KICK_SELF'; end if;

  delete from public.room_players
  where room_id = p_room_id and user_id = p_target_user_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 17. RPC: toggle_player_ready
-- -----------------------------------------------------------------------------
create or replace function public.toggle_player_ready(p_room_id uuid, p_ready boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  update public.room_players
    set is_ready = coalesce(p_ready, not is_ready),
        last_seen_at = now()
    where room_id = p_room_id and user_id = v_uid;
end;
$$;

-- -----------------------------------------------------------------------------
-- 18. RPC: start_room_match
-- -----------------------------------------------------------------------------
create or replace function public.start_room_match(
  p_room_id uuid,
  p_allow_solo_test boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_qcount integer;
  v_pcount integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.host_id <> v_uid then raise exception 'HOST_ONLY'; end if;
  if v_room.status <> 'waiting' then raise exception 'INVALID_ROOM_STATUS'; end if;

  select count(*) into v_qcount from public.room_questions where room_id = p_room_id;
  if v_qcount < 1 then raise exception 'QUESTIONS_NOT_READY'; end if;

  select count(*) into v_pcount from public.room_players where room_id = p_room_id;
  if not p_allow_solo_test and v_pcount < 2 then raise exception 'NEED_MORE_PLAYERS'; end if;

  update public.rooms
    set status = 'in_progress',
        current_round = 0,
        round_started_at = now(),
        round_ends_at = now() + make_interval(secs => v_room.timer_seconds),
        question_count = v_qcount
    where id = p_room_id
    returning * into v_room;

  return to_jsonb(v_room);
end;
$$;

-- -----------------------------------------------------------------------------
-- 19. RPC: submit_room_answer (server-side anti-cheat grading)
-- -----------------------------------------------------------------------------
create or replace function public.submit_room_answer(
  p_room_id uuid,
  p_round_index integer,
  p_answer jsonb,
  p_response_time_ms integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_player public.room_players%rowtype;
  v_q public.room_questions%rowtype;
  v_secret public.room_question_secrets%rowtype;
  v_already_submitted boolean;
  v_q_type text;
  v_is_correct boolean := false;
  v_points integer := 0;
  v_damage integer := 0;
  v_total_ms integer;
  v_time_frac numeric;
  v_streak_bonus numeric;
  v_new_streak integer;
  v_new_hp integer;
  v_submitted_count integer;
  v_player_count integer;
  v_accepted_elem text;
  v_user_text text;
  v_user_arr jsonb;
  v_ans_arr jsonb;
  v_idx integer;
  v_all_match boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;

  select * into v_room from public.rooms where id = p_room_id;
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.status <> 'in_progress' or v_room.current_round <> p_round_index then
    raise exception 'ROUND_NOT_ACTIVE';
  end if;

  select * into v_player from public.room_players
    where room_id = p_room_id and user_id = v_uid for update;
  if not found then raise exception 'NOT_A_MEMBER'; end if;

  select exists (
    select 1 from public.room_submissions
    where room_id = p_room_id and round_index = p_round_index and user_id = v_uid
  ) into v_already_submitted;
  if v_already_submitted then
    raise exception 'ALREADY_SUBMITTED';
  end if;

  select * into v_q from public.room_questions
    where room_id = p_room_id and round_index = p_round_index;
  select * into v_secret from public.room_question_secrets
    where room_id = p_room_id and round_index = p_round_index;

  v_q_type := coalesce(v_q.question_public ->> 'type', 'mcq');

  if v_q_type in ('mcq', 'output-trace') then
    if jsonb_typeof(p_answer -> 'choiceIndex') = 'number'
       and jsonb_typeof(v_secret.correct_answer -> 'choiceIndex') = 'number' then
      v_is_correct := (p_answer ->> 'choiceIndex')::integer = (v_secret.correct_answer ->> 'choiceIndex')::integer;
    elsif jsonb_typeof(p_answer -> 'text') = 'string'
          and jsonb_typeof(v_secret.correct_answer -> 'exactOutput') = 'string' then
      v_is_correct := public.normalize_answer_text(p_answer ->> 'text') = public.normalize_answer_text(v_secret.correct_answer ->> 'exactOutput');
    end if;

  elsif v_q_type = 'bug-hunt' then
    if jsonb_typeof(p_answer -> 'buggyLine') = 'number'
       and jsonb_typeof(v_secret.correct_answer -> 'buggyLine') = 'number' then
      v_is_correct := (p_answer ->> 'buggyLine')::integer = (v_secret.correct_answer ->> 'buggyLine')::integer;
    end if;

  elsif v_q_type = 'fill-code' then
    v_user_arr := coalesce(p_answer -> 'blanks', '[]'::jsonb);
    v_ans_arr := coalesce(v_secret.correct_answer -> 'blanks', '[]'::jsonb);
    if jsonb_typeof(v_user_arr) = 'array' and jsonb_typeof(v_ans_arr) = 'array' and jsonb_array_length(v_ans_arr) > 0 then
      v_all_match := true;
      for v_idx in 0 .. (jsonb_array_length(v_ans_arr) - 1) loop
        v_user_text := public.normalize_answer_text(coalesce(v_user_arr ->> v_idx, ''));
        if not exists (
          select 1
          from jsonb_array_elements_text(coalesce(v_ans_arr -> v_idx, '[]'::jsonb)) as acc(val)
          where public.normalize_answer_text(acc.val) = v_user_text
        ) then
          v_all_match := false;
          exit;
        end if;
      end loop;
      v_is_correct := v_all_match;
    end if;
  end if;

  v_total_ms := least(v_room.timer_seconds * 1000, greatest(200, coalesce(p_response_time_ms, 0)));

  if v_is_correct then
    v_new_streak := v_player.streak + 1;
    v_time_frac := greatest(0, least(1, (v_room.timer_seconds * 1000.0 - v_total_ms) / (v_room.timer_seconds * 1000.0)));
    v_streak_bonus := least(0.5, (v_new_streak - 1) * 0.1);
    v_points := round(v_q.points_value * (1 + v_time_frac * 0.4 + v_streak_bonus));
    if v_player.is_eliminated then
      v_points := round(v_points * 0.75);
    end if;
    v_damage := 0;
    v_new_hp := v_player.hp;
  else
    v_new_streak := 0;
    v_points := 0;
    v_damage := case v_q.difficulty
      when 'hard' then 22
      when 'medium' then 18
      else 15
    end;
    v_new_hp := greatest(0, v_player.hp - v_damage);
  end if;

  insert into public.room_submissions (
    room_id, round_index, user_id, answer_payload,
    is_correct, response_time_ms, points_earned, damage_taken
  ) values (
    p_room_id, p_round_index, v_uid, coalesce(p_answer, '{}'::jsonb),
    v_is_correct, v_total_ms, v_points, v_damage
  );

  update public.room_players
    set score = score + v_points,
        hp = v_new_hp,
        streak = v_new_streak,
        best_streak = greatest(best_streak, v_new_streak),
        correct_count = correct_count + (case when v_is_correct then 1 else 0 end),
        total_time_ms = total_time_ms + v_total_ms,
        is_eliminated = (v_new_hp <= 0),
        last_seen_at = now()
    where room_id = p_room_id and user_id = v_uid;

  select count(*) into v_submitted_count
    from public.room_submissions
    where room_id = p_room_id and round_index = p_round_index;
  select count(*) into v_player_count
    from public.room_players
    where room_id = p_room_id;

  return jsonb_build_object(
    'isCorrect', v_is_correct,
    'pointsEarned', v_points,
    'damageTaken', v_damage,
    'newScore', v_player.score + v_points,
    'newHp', v_new_hp,
    'newStreak', v_new_streak,
    'allSubmitted', v_submitted_count >= v_player_count
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 20. RPC: get_round_reveal (anti-cheat guarded)
-- -----------------------------------------------------------------------------
create or replace function public.get_round_reveal(p_room_id uuid, p_round_index integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_secret public.room_question_secrets%rowtype;
  v_submitted boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_room_member(p_room_id) then raise exception 'NOT_A_MEMBER'; end if;

  select * into v_room from public.rooms where id = p_room_id;
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;

  select exists (
    select 1 from public.room_submissions
    where room_id = p_room_id and round_index = p_round_index and user_id = v_uid
  ) into v_submitted;

  if not (
    v_room.status in ('intermission', 'finished')
    or v_room.current_round > p_round_index
    or v_submitted
  ) then
    raise exception 'REVEAL_LOCKED';
  end if;

  select * into v_secret from public.room_question_secrets
    where room_id = p_room_id and round_index = p_round_index;
  if not found then return null; end if;

  return jsonb_build_object(
    'roundIndex', v_secret.round_index,
    'correctAnswer', v_secret.correct_answer,
    'explanation', v_secret.explanation,
    'timeComplexity', v_secret.time_complexity,
    'spaceComplexity', v_secret.space_complexity,
    'solutionSnippet', v_secret.solution_snippet
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 21. RPC: finalize_room_match (idempotent ranking, points, Elo & history)
-- -----------------------------------------------------------------------------
create or replace function public.finalize_room_match(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_room public.rooms%rowtype;
  v_player_count integer;
  v_avg_rating numeric;
  v_rec record;
  v_rank integer := 0;
  v_points_awarded integer;
  v_xp_awarded integer;
  v_expected numeric;
  v_actual numeric;
  v_delta integer;
  v_new_points integer;
  v_new_rating integer;
  v_new_tier text;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.status = 'finished' then
    return to_jsonb(v_room);
  end if;

  select count(*), coalesce(avg(rating), 1000)
    into v_player_count, v_avg_rating
    from public.room_players
    where room_id = p_room_id;

  for v_rec in
    select * from public.room_players
    where room_id = p_room_id
    order by score desc, correct_count desc, total_time_ms asc, joined_at asc
  loop
    v_rank := v_rank + 1;

    -- Points: participation + placement scaled by lobby + survival + score conversion
    v_points_awarded := 35
      + greatest(0, (v_player_count - v_rank) * 20)
      + (case when v_rank = 1 then 60 when v_rank = 2 then 35 when v_rank = 3 then 20 else 0 end)
      + (case when not v_rec.is_eliminated then 25 else 0 end)
      + round(v_rec.score * 0.15);

    v_xp_awarded := round(v_points_awarded * 1.15);

    -- Bounded Elo-style delta relative to lobby average
    if v_player_count >= 2 then
      v_expected := 1.0 / (1.0 + power(10.0, (v_avg_rating - v_rec.rating) / 400.0));
      v_actual := (v_player_count - v_rank)::numeric / (v_player_count - 1)::numeric;
      v_delta := greatest(-35, least(45, round(32.0 * (v_actual - v_expected))));
    else
      v_delta := case when v_rec.correct_count > 0 then 5 else 0 end;
    end if;

    update public.room_players
      set final_rank = v_rank,
          points_awarded = v_points_awarded,
          rating_delta = v_delta
      where room_id = p_room_id and user_id = v_rec.user_id;

    update public.profiles
      set total_points = total_points + v_points_awarded,
          total_xp = total_xp + v_xp_awarded,
          rating = greatest(100, rating + v_delta),
          rank_tier = public.compute_rank_tier(total_points + v_points_awarded, greatest(100, rating + v_delta)),
          matches_played = matches_played + 1,
          wins = wins + (case when v_rank = 1 and v_player_count >= 2 then 1 else 0 end),
          top3_finishes = top3_finishes + (case when v_rank <= 3 and v_player_count >= 2 then 1 else 0 end),
          correct_answers = correct_answers + v_rec.correct_count,
          total_answers = total_answers + v_room.question_count,
          best_streak = greatest(best_streak, v_rec.best_streak),
          updated_at = now()
      where id = v_rec.user_id
      returning total_points, rating, rank_tier into v_new_points, v_new_rating, v_new_tier;

    insert into public.subject_stats (
      user_id, subject_id, points, xp, correct_answers, total_answers, matches_played, wins, updated_at
    ) values (
      v_rec.user_id,
      v_room.subject_id,
      v_points_awarded,
      v_xp_awarded,
      v_rec.correct_count,
      v_room.question_count,
      1,
      case when v_rank = 1 and v_player_count >= 2 then 1 else 0 end,
      now()
    ) on conflict (user_id, subject_id) do update
      set points = public.subject_stats.points + excluded.points,
          xp = public.subject_stats.xp + excluded.xp,
          correct_answers = public.subject_stats.correct_answers + excluded.correct_answers,
          total_answers = public.subject_stats.total_answers + excluded.total_answers,
          matches_played = public.subject_stats.matches_played + 1,
          wins = public.subject_stats.wins + excluded.wins,
          updated_at = now();

    insert into public.match_history (
      room_id, user_id, room_code, subject_id, topic,
      final_rank, player_count, score, points_awarded, rating_delta,
      correct_count, question_count
    ) values (
      p_room_id, v_rec.user_id, v_room.code, v_room.subject_id, v_room.custom_topic,
      v_rank, v_player_count, v_rec.score, v_points_awarded, v_delta,
      v_rec.correct_count, v_room.question_count
    ) on conflict (room_id, user_id) do nothing;
  end loop;

  update public.rooms
    set status = 'finished',
        finished_at = now()
    where id = p_room_id
    returning * into v_room;

  return to_jsonb(v_room);
end;
$$;

-- -----------------------------------------------------------------------------
-- 22. RPC: advance_room_round (host or any member after +3s grace timeout)
-- -----------------------------------------------------------------------------
create or replace function public.advance_room_round(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_q public.room_questions%rowtype;
  v_damage integer;
  v_member record;
  v_expired boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_room_member(p_room_id) then raise exception 'NOT_A_MEMBER'; end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;

  v_expired := v_room.round_ends_at is not null and now() >= (v_room.round_ends_at + interval '3 seconds');

  if v_room.host_id <> v_uid and not v_expired then
    raise exception 'HOST_OR_TIMEOUT_ONLY';
  end if;

  if v_room.status = 'in_progress' then
    select * into v_q from public.room_questions
      where room_id = p_room_id and round_index = v_room.current_round;
    v_damage := case coalesce(v_q.difficulty, 'medium')
      when 'hard' then 22
      when 'medium' then 18
      else 15
    end;

    -- Apply timeout damage to non-submitters
    for v_member in
      select rp.user_id, rp.hp
      from public.room_players rp
      where rp.room_id = p_room_id
        and not exists (
          select 1 from public.room_submissions rs
          where rs.room_id = p_room_id
            and rs.round_index = v_room.current_round
            and rs.user_id = rp.user_id
        )
    loop
      insert into public.room_submissions (
        room_id, round_index, user_id, answer_payload,
        is_correct, response_time_ms, points_earned, damage_taken
      ) values (
        p_room_id, v_room.current_round, v_member.user_id, '{"timeout": true}'::jsonb,
        false, v_room.timer_seconds * 1000, 0, v_damage
      ) on conflict do nothing;

      update public.room_players
        set hp = greatest(0, hp - v_damage),
            streak = 0,
            is_eliminated = (greatest(0, hp - v_damage) <= 0),
            total_time_ms = total_time_ms + v_room.timer_seconds * 1000
        where room_id = p_room_id and user_id = v_member.user_id;
    end loop;

    update public.rooms
      set status = 'intermission',
          round_ends_at = now() + interval '6 seconds'
      where id = p_room_id
      returning * into v_room;

    return to_jsonb(v_room);

  elsif v_room.status = 'intermission' then
    if v_room.current_round + 1 >= v_room.question_count then
      return public.finalize_room_match(p_room_id);
    else
      update public.rooms
        set status = 'in_progress',
            current_round = current_round + 1,
            round_started_at = now(),
            round_ends_at = now() + make_interval(secs => v_room.timer_seconds)
        where id = p_room_id
        returning * into v_room;
      return to_jsonb(v_room);
    end if;
  end if;

  return to_jsonb(v_room);
end;
$$;

-- Lock down SECURITY DEFINER RPC EXECUTE permissions
revoke execute on function public.create_room_atomic(text,text,text,text,text,integer,integer,integer) from public, anon;
revoke execute on function public.join_room_atomic(text) from public, anon;
revoke execute on function public.kick_room_player(uuid,uuid) from public, anon;
revoke execute on function public.toggle_player_ready(uuid,boolean) from public, anon;
revoke execute on function public.start_room_match(uuid,boolean) from public, anon;
revoke execute on function public.submit_room_answer(uuid,integer,jsonb,integer) from public, anon;
revoke execute on function public.get_round_reveal(uuid,integer) from public, anon;
revoke execute on function public.advance_room_round(uuid) from public, anon;
revoke execute on function public.finalize_room_match(uuid) from public, anon;

grant execute on function public.create_room_atomic(text,text,text,text,text,integer,integer,integer) to authenticated;
grant execute on function public.join_room_atomic(text) to authenticated;
grant execute on function public.kick_room_player(uuid,uuid) to authenticated;
grant execute on function public.toggle_player_ready(uuid,boolean) to authenticated;
grant execute on function public.start_room_match(uuid,boolean) to authenticated;
grant execute on function public.submit_room_answer(uuid,integer,jsonb,integer) to authenticated;
grant execute on function public.get_round_reveal(uuid,integer) to authenticated;
grant execute on function public.advance_room_round(uuid) to authenticated;
-- finalize_room_match is called internally by advance_room_round (not exposed directly to clients)
