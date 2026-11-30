-- Ids of the source system (Hevy) so repeated imports never duplicate rows
alter table public.sessions add column external_id text;
alter table public.routines add column external_id text;
create unique index sessions_external_idx on public.sessions (user_id, external_id) where external_id is not null;
create unique index routines_external_idx on public.routines (user_id, external_id) where external_id is not null;
