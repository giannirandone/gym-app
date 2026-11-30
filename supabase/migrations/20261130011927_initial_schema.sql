-- Gym-App v1 schema
-- Applied to project kbzgvnapifiuzhopttvw on 2026-11-30 (migration "initial_schema").
-- Every table: RLS (own rows only), updated_at maintained by trigger (used as sync cursor),
-- soft deletes via deleted_at. user_id is nullable only so the one-time Hevy import can be
-- claimed by the first account (see claim_import below).

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  name_en text,
  hevy_template_id text,
  primary_muscle text,
  secondary_muscles text[] not null default '{}',
  equipment text,
  tracking_type text not null default 'weight_reps' check (tracking_type in ('weight_reps','reps_only','duration','distance_duration','floors_duration')),
  load_convention text not null default 'total' check (load_convention in ('total','per_hand','per_side')),
  unit text not null default 'kg' check (unit in ('kg','lb')),
  increment numeric not null default 2.5 check (increment > 0),
  settings jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  position int not null default 0,
  notes text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  routine_id uuid not null references public.routines(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  position int not null default 0,
  superset_group int,
  rep_min int,
  rep_max int,
  target_rir int,
  rest_seconds int not null default 90,
  is_core boolean not null default true,
  notes text,
  dropset jsonb,
  targets jsonb not null default '[]'::jsonb,
  targets_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  routine_id uuid references public.routines(id) on delete set null,
  title text not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  tz text not null default 'Europe/Berlin',
  status text not null default 'done' check (status in ('active','done','abandoned')),
  variant text not null default 'full' check (variant in ('full','short')),
  rating int check (rating between 1 and 5),
  notes text,
  checkin jsonb,
  summary jsonb,
  source text not null default 'app' check (source in ('app','hevy')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.session_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  position int not null default 0,
  superset_group int,
  status text not null default 'done' check (status in ('done','partial','skipped','added')),
  skip_reason text,
  feedback jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  session_exercise_id uuid not null references public.session_exercises(id) on delete cascade,
  position int not null default 0,
  kind text not null default 'normal' check (kind in ('warmup','normal','drop','failure')),
  load_value numeric,
  load_unit text not null default 'kg' check (load_unit in ('kg','lb')),
  reps int,
  rir int check (rir between 0 and 10),
  duration_s int,
  distance_m numeric,
  completed_at timestamptz,
  target jsonb,
  is_pr boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.carry_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  text text not null,
  created_session_id uuid references public.sessions(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.exercise_pauses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  reason text,
  region text,
  from_date date not null default current_date,
  until_date date,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.absences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  from_date date not null,
  to_date date,
  type text not null check (type in ('sick','injury','vacation','travel','no_time','other')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  measured_at timestamptz not null default now(),
  local_date date not null default current_date,
  weight_kg numeric,
  waist_cm numeric,
  body_fat_pct numeric,
  source text not null default 'app',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.scheduled_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  routine_id uuid references public.routines(id) on delete set null,
  planned_start timestamptz not null,
  duration_min int,
  status text not null default 'confirmed' check (status in ('proposed','confirmed','done','missed','moved')),
  session_id uuid references public.sessions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete cascade default auth.uid(),
  weekly_goal int not null default 2,
  gamification boolean not null default true,
  height_cm numeric,
  prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- triggers, indexes, RLS for every table
do $$
declare t text;
begin
  foreach t in array array['exercises','routines','routine_exercises','sessions','session_exercises','set_logs','carry_notes','exercise_pauses','absences','body_measurements','scheduled_sessions','user_settings'] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
    execute format('create index %I on public.%I (user_id, updated_at)', t || '_user_updated_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_delete_own', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

create index routine_exercises_routine_idx on public.routine_exercises (routine_id);
create index routine_exercises_exercise_idx on public.routine_exercises (exercise_id);
create index sessions_routine_idx on public.sessions (routine_id);
create index sessions_started_idx on public.sessions (user_id, started_at desc);
create index session_exercises_session_idx on public.session_exercises (session_id);
create index session_exercises_exercise_idx on public.session_exercises (exercise_id);
create index set_logs_se_idx on public.set_logs (session_exercise_id);
create index carry_notes_exercise_idx on public.carry_notes (exercise_id);
create index carry_notes_session_idx on public.carry_notes (created_session_id);
create index exercise_pauses_exercise_idx on public.exercise_pauses (exercise_id);
create index scheduled_sessions_routine_idx on public.scheduled_sessions (routine_id);
create index scheduled_sessions_session_idx on public.scheduled_sessions (session_id);

-- Claim imported rows (user_id is null) for the first and only account of this personal project
create or replace function public.claim_import() returns int
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  total int := 0;
  c int;
  t text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if (select count(*) from auth.users) <> 1 then
    raise exception 'claim only allowed while exactly one account exists';
  end if;
  foreach t in array array['exercises','routines','routine_exercises','sessions','session_exercises','set_logs','carry_notes','exercise_pauses','absences','body_measurements','scheduled_sessions'] loop
    execute format('update public.%I set user_id = $1 where user_id is null', t) using uid;
    get diagnostics c = row_count;
    total := total + c;
  end loop;
  return total;
end $$;

revoke execute on function public.claim_import() from public, anon;
grant execute on function public.claim_import() to authenticated;
