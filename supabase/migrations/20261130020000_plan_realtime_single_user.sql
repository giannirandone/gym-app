-- Snapshot of the prescription per exercise in a session: rep range, rest, targets, comeback
alter table public.session_exercises add column plan jsonb;

-- Live sync: clients subscribe to changes of their own rows (RLS applies)
alter publication supabase_realtime add table
  public.exercises, public.routines, public.routine_exercises, public.sessions,
  public.session_exercises, public.set_logs, public.carry_notes, public.exercise_pauses,
  public.absences, public.body_measurements, public.scheduled_sessions, public.user_settings;

-- Personal project: once a confirmed account exists, nobody else can sign up
create or replace function public.single_user_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users where email_confirmed_at is not null) then
    raise exception 'Dieses Projekt ist auf ein Konto beschränkt.';
  end if;
  return new;
end $$;
revoke execute on function public.single_user_guard() from public, anon, authenticated;
create trigger single_user_guard before insert on auth.users
  for each row execute function public.single_user_guard();

-- Claim: count confirmed accounts only, so an unconfirmed typo sign-up cannot block it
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
  if (select count(*) from auth.users where email_confirmed_at is not null) <> 1 then
    raise exception 'claim only allowed while exactly one confirmed account exists';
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
