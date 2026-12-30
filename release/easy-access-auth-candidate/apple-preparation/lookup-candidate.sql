-- REVIEW CANDIDATE ONLY. Do not apply automatically.
-- Narrow service-role-only read. Review against isolated Auth schema first.
begin;
create function public.banana_apple_prepared_account(p_subject text, p_email text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  matched uuid;
  matches bigint;
begin
  if p_subject is null or length(p_subject) not between 1 and 255 then
    raise exception 'Account unavailable';
  end if;
  select count(*), (array_agg(u.id))[1] into matches, matched
  from auth.users u
  where u.raw_app_meta_data ->> 'banana_apple_preparation_subject' = p_subject
    or exists (select 1 from auth.identities i where i.user_id = u.id
       and i.provider = 'apple' and i.provider_id = p_subject);
  if matches > 1 then raise exception 'Account unavailable'; end if;
  if matches = 1 then
    if not exists (
      select 1 from auth.users u where u.id = matched and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and (
        exists (select 1 from auth.identities i where i.user_id = u.id
          and i.provider = 'apple' and i.provider_id = p_subject)
        or (p_email is not null and lower(u.email) = lower(p_email)
          and u.email_confirmed_at is not null
          and u.raw_app_meta_data ->> 'banana_apple_preparation_subject' = p_subject)
      )
    ) then raise exception 'Account unavailable'; end if;
    return matched;
  end if;
  -- A different existing account must never be modified by preparation.
  if p_email is not null and exists (select 1 from auth.users where lower(email) = lower(p_email))
  then raise exception 'Account unavailable'; end if;
  return null;
end;
$$;
revoke all on function public.banana_apple_prepared_account(text,text) from public, anon, authenticated;
grant execute on function public.banana_apple_prepared_account(text,text) to service_role;
commit;
