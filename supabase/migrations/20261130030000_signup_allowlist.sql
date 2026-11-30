-- Optional allowlist for sign-ups. Entries are added directly in the database, never in the repo:
--   insert into private.signup_allowlist (email) values ('you@example.com');
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.signup_allowlist (email text primary key);
revoke all on private.signup_allowlist from public, anon, authenticated;

create or replace function public.single_user_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.signup_allowlist)
     and not exists (select 1 from private.signup_allowlist a where lower(a.email) = lower(new.email)) then
    raise exception 'Registrierung ist für diese E-Mail-Adresse nicht freigeschaltet.';
  end if;
  if exists (select 1 from auth.users where email_confirmed_at is not null) then
    raise exception 'Dieses Projekt ist auf ein Konto beschränkt.';
  end if;
  return new;
end $$;
revoke execute on function public.single_user_guard() from public, anon, authenticated;
