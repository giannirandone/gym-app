-- Database state for scripts/hevy-sync.ts: run in Supabase, save the `db` column as db.json (outside the repo).
-- Replace the e-mail with the account's address.
with u as (select id as uid from auth.users where email = 'name@example.com')
select jsonb_build_object(
  'user_id', (select uid from u),
  'exercises', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'hevy', e.hevy_template_id, 'name', e.name, 'unit', e.unit, 'inc', e.increment,
      'track', e.tracking_type, 'primary', e.primary_muscle, 'secondary', e.secondary_muscles)), '[]')
    from public.exercises e, u where e.user_id = u.uid and e.deleted_at is null),
  'routines', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'ext', r.external_id, 'archived', r.archived, 'pos', r.position)), '[]')
    from public.routines r, u where r.user_id = u.uid and r.deleted_at is null),
  'routine_exercises', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'routine_id', x.routine_id, 'ex', x.exercise_id, 'targets', x.targets,
      'rep_min', x.rep_min, 'rep_max', x.rep_max, 'target_rir', x.target_rir, 'upd', x.targets_updated_at)), '[]')
    from public.routine_exercises x, u where x.user_id = u.uid and x.deleted_at is null),
  -- deleted sessions count too: a workout deleted in the app is not imported again
  'sessions', (select coalesce(jsonb_agg(s.external_id), '[]') from public.sessions s, u where s.user_id = u.uid and s.external_id is not null),
  'history', (select coalesce(jsonb_agg(jsonb_build_object('ex', se.exercise_id, 'start', s.started_at, 'sid', s.id, 'fb', se.feedback,
      'rid', s.routine_id, 'title', s.title, 'end', s.ended_at,
      'sets', (select string_agg(case l.kind when 'warmup' then 'w' when 'drop' then 'd' when 'failure' then 'f' else 'n' end
          || coalesce(trim_scale(l.load_value)::text, '_') || case l.load_unit when 'lb' then 'l' else 'k' end
          || 'x' || coalesce(l.reps::text, '_') || coalesce('r' || l.rir, '') || coalesce('d' || l.duration_s, ''), ' ' order by l.position)
        from public.set_logs l where l.session_exercise_id = se.id and l.deleted_at is null))), '[]')
    from public.session_exercises se join public.sessions s on s.id = se.session_id, u
    where s.user_id = u.uid and s.status = 'done' and s.deleted_at is null and se.deleted_at is null)
) as db;
