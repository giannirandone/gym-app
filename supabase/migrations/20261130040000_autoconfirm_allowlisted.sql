-- Allowlisted e-mail addresses are confirmed on sign-up, so the first login works right away
-- (the confirmation link would point to the default site URL).
create or replace function public.single_user_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  allowed boolean := exists (select 1 from private.signup_allowlist a where lower(a.email) = lower(new.email));
begin
  if exists (select 1 from private.signup_allowlist) and not allowed then
    raise exception 'Registrierung ist für diese E-Mail-Adresse nicht freigeschaltet.';
  end if;
  if exists (select 1 from auth.users where email_confirmed_at is not null) then
    raise exception 'Dieses Projekt ist auf ein Konto beschränkt.';
  end if;
  if allowed and new.email_confirmed_at is null then
    new.email_confirmed_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.single_user_guard() from public, anon, authenticated;
