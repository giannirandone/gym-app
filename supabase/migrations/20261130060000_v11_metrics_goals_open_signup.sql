-- Version 1.1
-- * metrics: one generic table for all measured values (weight, waist, neck, sleep, ...),
--   so new kinds of data need no new table and no new sync code
-- * goals: user-defined goals (lift, body, habit, volume)
-- * routine_exercises.targets_updated_at: when targets were last set, so a deliberate new
--   start after a break is not reduced a second time
-- * open sign-up: accounts are created by the edge function `signup` (admin API, confirmed
--   right away); the single-user guard and the one-off import claim are removed

create table public.metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  kind text not null,
  local_date date not null,
  measured_at timestamptz not null default now(),
  value numeric not null,
  unit text,
  source text not null default 'app',
  meta jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  kind text not null,
  title text,
  params jsonb not null default '{}'::jsonb,
  target_date date,
  achieved_at timestamptz,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

do $$
declare t text;
begin
  foreach t in array array['metrics', 'goals'] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
    execute format('create index %I on public.%I (user_id, updated_at)', t || '_user_updated_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_delete_own', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

create index metrics_user_kind_date_idx on public.metrics (user_id, kind, local_date);

-- body measurements move into metrics (the old table stays for older app versions)
insert into public.metrics (user_id, kind, local_date, measured_at, value, unit, source)
select user_id, 'weight', local_date, measured_at, weight_kg, 'kg', source
  from public.body_measurements where deleted_at is null and weight_kg is not null
union all
select user_id, 'waist', local_date, measured_at, waist_cm, 'cm', source
  from public.body_measurements where deleted_at is null and waist_cm is not null
union all
select user_id, 'body_fat', local_date, measured_at, body_fat_pct, '%', source
  from public.body_measurements where deleted_at is null and body_fat_pct is not null;

alter table public.routine_exercises add column targets_updated_at timestamptz;

-- open sign-up
drop trigger if exists single_user_guard on auth.users;
drop function if exists public.single_user_guard();
drop function if exists public.claim_import();
