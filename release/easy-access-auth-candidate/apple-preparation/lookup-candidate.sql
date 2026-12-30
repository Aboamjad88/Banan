-- Banana-Test only. This is deliberately not an automatically applied
-- production migration. All access is service-role-only; no client can
-- directly perform a reservation or see its records.
begin;
create schema banana_apple_private;
revoke all on schema banana_apple_private from public, anon, authenticated, service_role;
grant usage on schema banana_apple_private to service_role;

create table banana_apple_private.preparation_guard (
  guard_key text primary key,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts between 1 and 30),
  bound_email_digest text,
  bound_until timestamptz,
  lease_until timestamptz,
  check (guard_key = 'global' or guard_key ~ '^[0-9a-f]{64}$'),
  check (bound_email_digest is null or bound_email_digest ~ '^[0-9a-f]{64}$')
);
alter table banana_apple_private.preparation_guard enable row level security;
create policy no_client_access on banana_apple_private.preparation_guard
  for all to anon, authenticated using (false) with check (false);
revoke all on banana_apple_private.preparation_guard from public, anon, authenticated, service_role;

-- Only the Edge Function's service role gets this narrow operation. Keep
-- the privileged implementation outside the exposed public schema.
create function banana_apple_private.reserve(p_subject text, p_email text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  ts timestamptz := clock_timestamp();
  subject_key text;
  email_digest text;
  n integer;
  matched uuid;
  matches bigint;
  guard banana_apple_private.preparation_guard%rowtype;
begin
  if current_setting('role',true) is distinct from 'service_role' then
    raise exception 'Account unavailable' using errcode = '42501';
  end if;
  if p_subject is null or p_subject !~ '^[A-Za-z0-9._-]{1,255}$'
    or (p_email is not null and (length(p_email) > 254 or length(p_email) < 3)) then
    return jsonb_build_object('status','unavailable');
  end if;
  subject_key := encode(sha256(convert_to(p_subject,'UTF8')),'hex');
  if p_email is not null then
    email_digest := encode(sha256(convert_to(lower(p_email),'UTF8')),'hex');
  end if;

  -- One global row serializes reservations and bounds database work.
  -- Limit 30 verified requests per rolling minute (small staging trial).
  -- Return, rather than raise on rejection, so successful rate accounting
  -- is committed even when account lookup or the creation lease is denied.
  insert into banana_apple_private.preparation_guard as g
    (guard_key,window_started_at,attempts) values ('global',ts,1)
    on conflict (guard_key) do update set
      window_started_at = case when g.window_started_at <= ts-interval '1 minute' then ts else g.window_started_at end,
      attempts = case when g.window_started_at <= ts-interval '1 minute' then 1 else g.attempts+1 end
    where g.window_started_at <= ts-interval '1 minute' or g.attempts < 30
    returning attempts into n;
  if n is null then return jsonb_build_object('status','limited'); end if;

  delete from banana_apple_private.preparation_guard
    where guard_key <> 'global' and window_started_at < ts-interval '20 minutes'
      and (bound_until is null or bound_until < ts)
      and (lease_until is null or lease_until < ts);

  -- Six attempts per verified Apple subject per ten minutes. Store only
  -- digests in the short-lived rate/lease table, not emails or tokens.
  n := null;
  insert into banana_apple_private.preparation_guard as g
    (guard_key,window_started_at,attempts) values (subject_key,ts,1)
    on conflict (guard_key) do update set
      window_started_at = case when g.window_started_at <= ts-interval '10 minutes' then ts else g.window_started_at end,
      attempts = case when g.window_started_at <= ts-interval '10 minutes' then 1 else g.attempts+1 end
    where g.window_started_at <= ts-interval '10 minutes' or g.attempts < 6
    returning attempts into n;
  if n is null then return jsonb_build_object('status','limited'); end if;

  select count(*), (array_agg(u.id))[1] into matches, matched
  from auth.users u
  where u.raw_app_meta_data ->> 'banana_apple_preparation_subject' = p_subject
    or exists (select 1 from auth.identities i where i.user_id = u.id
       and i.provider = 'apple' and i.provider_id = p_subject);
  if matches > 1 then return jsonb_build_object('status','unavailable'); end if;
  if matches = 1 then
    if not exists (
      select 1 from auth.users u where u.id = matched and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= ts)
      and (
        exists (select 1 from auth.identities i where i.user_id = u.id
          and i.provider = 'apple' and i.provider_id = p_subject)
        or (p_email is not null and lower(u.email) = lower(p_email)
          and u.email_confirmed_at is not null
          and u.raw_app_meta_data ->> 'banana_apple_preparation_subject' = p_subject)
      )
    ) then return jsonb_build_object('status','unavailable'); end if;
    return jsonb_build_object('status','existing','userId',matched);
  end if;

  if p_email is null or exists (select 1 from auth.users where lower(email) = lower(p_email))
    then return jsonb_build_object('status','unavailable'); end if;

  select * into guard from banana_apple_private.preparation_guard where guard_key = subject_key;
  -- A short lease prevents concurrent creates; the longer email binding
  -- prevents two live tokens for the same subject but different emails
  -- from starting different creates. A same-email retry is safe because
  -- Auth also enforces verified email uniqueness.
  if guard.lease_until > ts then return jsonb_build_object('status','limited'); end if;
  if guard.bound_until > ts and guard.bound_email_digest is distinct from email_digest
    then return jsonb_build_object('status','unavailable'); end if;
  update banana_apple_private.preparation_guard set
    bound_email_digest = email_digest, bound_until = ts + interval '15 minutes',
    lease_until = ts + interval '30 seconds'
    where guard_key = subject_key;
  return jsonb_build_object('status','create');
end;
$$;
revoke all on function banana_apple_private.reserve(text,text) from public, anon, authenticated, service_role;
grant execute on function banana_apple_private.reserve(text,text) to service_role;

create function public.banana_apple_prepare_reserve(p_subject text,p_email text)
returns jsonb language sql volatile security invoker set search_path = '' as $$
  select banana_apple_private.reserve(p_subject,p_email);
$$;
revoke all on function public.banana_apple_prepare_reserve(text,text) from public, anon, authenticated, service_role;
grant execute on function public.banana_apple_prepare_reserve(text,text) to service_role;
commit;
