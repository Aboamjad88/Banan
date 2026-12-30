-- REVIEW ONLY: do not deploy. No actual SMS, real phone verification,
-- provider settings, public RPCs, or credentials. This candidate requires
-- an independent server to verify ownership BEFORE it creates an Auth user.
-- A separate authorized hosted rehearsal must prove all provider semantics.
create schema banana_phone_enrollment_review;
revoke all on schema banana_phone_enrollment_review from public, anon, authenticated, service_role;
grant usage on schema banana_phone_enrollment_review to supabase_auth_admin;

-- Only the trusted server (not implemented/configured here) can reserve a
-- verified phone, bound to a server-generated Auth UUID. Neither clients
-- nor Auth's SMS/passwordless signup can insert or renew this row.
create table banana_phone_enrollment_review.verified_reservation (
  account_id uuid not null,
  phone text not null check (phone ~ '^[1-9][0-9]{7,14}$'),
  purpose text not null check (purpose in ('signup','change')),
  verified_at timestamptz not null,
  expires_at timestamptz not null check (
    expires_at > verified_at and expires_at <= verified_at + interval '5 minutes'),
  consumed_at timestamptz,
  primary key (account_id,phone,purpose),
  check (consumed_at is null or (consumed_at >= verified_at and consumed_at <= expires_at))
);
create unique index enrollment_one_pending_phone
  on banana_phone_enrollment_review.verified_reservation(phone) where consumed_at is null;
alter table banana_phone_enrollment_review.verified_reservation enable row level security;
revoke all on banana_phone_enrollment_review.verified_reservation from public, anon, authenticated, service_role;
grant select, update(consumed_at) on banana_phone_enrollment_review.verified_reservation to supabase_auth_admin;
create policy enrollment_auth_read on banana_phone_enrollment_review.verified_reservation
  for select to supabase_auth_admin using (true);
create policy enrollment_auth_consume on banana_phone_enrollment_review.verified_reservation
  for update to supabase_auth_admin using (consumed_at is null) with check (consumed_at is not null);

-- Provider-supported early reject. Not the last/only enforcement point:
-- admin createUser hook behavior must be verified, and an Auth row guard
-- below protects both ordinary creation and administrative insertion.
create function banana_phone_enrollment_review.before_user_created(event jsonb)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  denied constant jsonb := jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Registration unavailable'));
  uid uuid;
  number text;
begin
  if jsonb_typeof(event) is distinct from 'object' or
     jsonb_typeof(event->'user') is distinct from 'object' then return denied; end if;
  number := nullif(event #>> '{user,phone}','');
  if number is null then return '{}'::jsonb; end if; -- existing email/Apple paths
  if number !~ '^\+?[1-9][0-9]{7,14}$'
     or coalesce(event #>> '{user,id}','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or event #>> '{user,is_anonymous}' is distinct from 'false' then return denied; end if;
  uid := (event #>> '{user,id}')::uuid;
  number := ltrim(number,'+');
  if exists (
    select 1 from banana_phone_enrollment_review.verified_reservation r
    where r.account_id=uid and r.phone=number and r.purpose='signup'
      and r.consumed_at is null and r.verified_at<=clock_timestamp()
      and r.expires_at>clock_timestamp()
  ) then return '{}'::jsonb; end if;
  return denied;
end $$;

-- No native SMS for ANY Auth purpose. Independent ownership proof is NOT
-- a Supabase OTP; it cannot be exchanged at the native verify endpoint.
create function banana_phone_enrollment_review.deny_native_sms(event jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$
  select jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Phone verification unavailable'));
$$;

-- Run AFTER the actual write, inside its transaction: no proof is consumed
-- for a failed INSERT, and if a later trigger rejects, consumption rolls back.
-- An unchanged phone (including no phone) does not interfere with existing
-- email, Apple, password sign-in, profile updates, or session bookkeeping.
-- No phone removal or unverified number changes in this candidate.
create function banana_phone_enrollment_review.guard_phone_write()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  new_number text := nullif(new.phone,'');
  old_number text;
  reservation_purpose text := 'signup';
  changed integer;
  instant timestamptz := clock_timestamp();
begin
  if tg_op='UPDATE' then
    old_number := nullif(old.phone,'');
    if new_number is not distinct from old_number then return new; end if;
    -- Adding a number to an existing account also requires a change proof.
    reservation_purpose := 'change';
    if new_number is null then raise exception 'Phone change unavailable' using errcode='42501'; end if;
  end if;
  if new_number is null then return new; end if;
  if new_number !~ '^[1-9][0-9]{7,14}$' or new.is_anonymous is distinct from false then
    raise exception 'Phone registration unavailable' using errcode='42501';
  end if;
  update banana_phone_enrollment_review.verified_reservation r
     set consumed_at=instant
   where r.account_id=new.id and r.phone=new_number and r.purpose=reservation_purpose
     and r.consumed_at is null and r.verified_at<=instant and r.expires_at>instant;
  get diagnostics changed = row_count;
  if changed<>1 then
    raise exception 'Phone registration unavailable' using errcode='42501';
  end if;
  return new;
end $$;

revoke all on function banana_phone_enrollment_review.before_user_created(jsonb),
  banana_phone_enrollment_review.deny_native_sms(jsonb),
  banana_phone_enrollment_review.guard_phone_write() from public, anon, authenticated, service_role;
grant execute on function banana_phone_enrollment_review.before_user_created(jsonb),
  banana_phone_enrollment_review.deny_native_sms(jsonb),
  banana_phone_enrollment_review.guard_phone_write() to supabase_auth_admin;

-- For isolated offline rehearsal ONLY. This managed Auth table trigger must
-- receive separate review + hosted testing before any real deployment.
create trigger banana_phone_enrollment_review_guard
  after insert or update of phone on auth.users
  for each row execute function banana_phone_enrollment_review.guard_phone_write();
