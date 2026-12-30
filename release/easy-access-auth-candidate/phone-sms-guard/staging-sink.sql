-- REVIEW ONLY: private, finite, staging-only test harness for a native
-- Send SMS Auth Hook. Never install this fixture sink in production.
-- It has NO external delivery, no provider credentials and no public RPC.
-- Any actual deployment requires a separately authorized ephemeral fixture
-- window, no fixed test OTP overrides, and complete removal after testing.
create schema banana_phone_review_private;
revoke all on schema banana_phone_review_private from public, anon, authenticated, service_role;
grant usage on schema banana_phone_review_private to supabase_auth_admin;

create table banana_phone_review_private.fixture (
  phone text primary key check (phone ~ '^1[2-9][0-9]{2}55501[0-9]{2}$'),
  expires_at timestamptz not null,
  captured_user uuid,
  captured_at timestamptz,
  captured_code text check (captured_code is null or captured_code ~ '^[0-9]{6}$'),
  check ((captured_user is null and captured_at is null and captured_code is null)
      or (captured_user is not null and captured_at is not null and captured_code is not null))
);
alter table banana_phone_review_private.fixture enable row level security;
revoke all on table banana_phone_review_private.fixture from public, anon, authenticated, service_role;
grant select, update on table banana_phone_review_private.fixture to supabase_auth_admin;
create policy fixture_auth_hook_only on banana_phone_review_private.fixture
  for all to supabase_auth_admin using (true) with check (true);

create function banana_phone_review_private.capture_initial_sms(event jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  unavailable constant jsonb := jsonb_build_object('error',jsonb_build_object(
    'http_code',403,'message','Phone verification is unavailable'));
  candidate_id uuid;
  candidate_phone text;
  otp text;
  affected integer;
begin
  if jsonb_typeof(event) is distinct from 'object'
    or jsonb_typeof(event->'user') is distinct from 'object'
    or jsonb_typeof(event->'sms') is distinct from 'object'
    or coalesce(event #>> '{user,id}','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or coalesce(event #>> '{user,phone}','') !~ '^\+?1[2-9][0-9]{2}55501[0-9]{2}$'
    or coalesce(event #>> '{sms,otp}','') !~ '^[0-9]{6}$'
    or event #>> '{user,phone_confirmed_at}' is not null
    or event #>> '{user,is_anonymous}' is distinct from 'false' then
    return unavailable;
  end if;
  candidate_id := (event #>> '{user,id}')::uuid;
  candidate_phone := ltrim(event #>> '{user,phone}','+');
  otp := event #>> '{sms,otp}';

  -- Trust actual auth.users state, not client-editable metadata. A
  -- confirmed account, passwordless creation, wrong identity, banned or
  -- deleted account may not receive any code from this hook.
  if not exists (
    select 1 from auth.users u
    where u.id = candidate_id
      and ltrim(coalesce(u.phone,''),'+') = candidate_phone
      and u.phone_confirmed_at is null
      and coalesce(u.encrypted_password,'') <> ''
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= clock_timestamp())
  ) then
    return unavailable;
  end if;

  -- A single initial code per reserved fictional phone; concurrent or
  -- replayed delivery attempts cannot overwrite the original fixture.
  -- The fixture's expiration is authoritative and bounded to 15 minutes.
  -- No logs, no outbound network requests, no exposed OTP.
  update banana_phone_review_private.fixture f
     set captured_user=candidate_id,captured_at=clock_timestamp(),captured_code=otp
   where f.phone=candidate_phone
     and f.expires_at>clock_timestamp()
     and f.expires_at<=clock_timestamp()+interval '15 minutes'
     and f.captured_at is null;
  get diagnostics affected = row_count;
  if affected <> 1 then return unavailable; end if;
  return '{}'::jsonb;
end
$$;
revoke all on function banana_phone_review_private.capture_initial_sms(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function banana_phone_review_private.capture_initial_sms(jsonb)
  to supabase_auth_admin;
