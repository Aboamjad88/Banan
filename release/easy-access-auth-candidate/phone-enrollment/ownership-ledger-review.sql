-- OFFLINE REVIEW ONLY. Install after guard-review.sql in an isolated database.
-- No provider secrets, HTTP endpoints, real SMS, migrations or deployment.
-- The non-login worker is an explicit least-scope trust boundary; a separately
-- approved server-only database connection must be designed before use.
create role banana_phone_review_worker nologin;
create schema banana_phone_ownership_review;
revoke all on schema banana_phone_ownership_review from public, anon, authenticated, service_role, supabase_auth_admin;
grant usage on schema banana_phone_ownership_review to banana_phone_review_worker;

-- Owner-only switch. Zero budget and disabled by default. A reservation
-- counts against the last 24 hours even when external delivery fails.
create table banana_phone_ownership_review.delivery_policy (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  daily_limit integer not null default 0 check(daily_limit between 0 and 100000),
  per_phone_limit integer not null default 2 check(per_phone_limit between 1 and 10),
  per_client_limit integer not null default 3 check(per_client_limit between 1 and 20)
);
insert into banana_phone_ownership_review.delivery_policy default values;
alter table banana_phone_ownership_review.delivery_policy enable row level security;
grant select on banana_phone_ownership_review.delivery_policy to banana_phone_review_worker;
create policy policy_worker_read on banana_phone_ownership_review.delivery_policy for select to banana_phone_review_worker using(true);

create table banana_phone_ownership_review.challenge (
  id text primary key check(id ~ '^[0-9a-f]{32}$'),
  account_id uuid not null,
  phone text not null check(phone ~ '^[1-9][0-9]{7,14}$'),
  purpose text not null check(purpose in ('signup','recovery')),
  client_digest text not null check(client_digest ~ '^[0-9a-f]{64}$'),
  code_digest text check(code_digest is null or code_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null,
  expires_at timestamptz not null check(expires_at>created_at and expires_at<=created_at+interval '5 minutes'),
  state text not null check(state in ('reserved','sent','failed','exhausted','claimed','transferred')),
  attempts integer not null default 0 check(attempts between 0 and 5),
  claim_id text unique check(claim_id is null or claim_id ~ '^[0-9a-f]{32}$'),
  claimed_at timestamptz,
  check((state in ('reserved','sent') and code_digest is not null and claim_id is null and claimed_at is null)
     or (state in ('failed','exhausted') and code_digest is null and claim_id is null and claimed_at is null)
     or (state in ('claimed','transferred') and code_digest is null and claim_id is not null and claimed_at is not null))
);
create index ownership_phone_window on banana_phone_ownership_review.challenge(phone,created_at);
create index ownership_client_window on banana_phone_ownership_review.challenge(client_digest,created_at);
create index ownership_time_window on banana_phone_ownership_review.challenge(created_at);
alter table banana_phone_ownership_review.challenge enable row level security;
revoke all on all tables in schema banana_phone_ownership_review from public, anon, authenticated, service_role, supabase_auth_admin;
grant select, insert, update on banana_phone_ownership_review.challenge to banana_phone_review_worker;
create policy challenge_worker on banana_phone_ownership_review.challenge for all to banana_phone_review_worker using(true) with check(true);

-- Serialize budget decisions (including distinct phone/client attempts).
-- All timestamps originate from the DB, not the request.
create function banana_phone_ownership_review.reserve_delivery(
  p_id text,p_account uuid,p_phone text,p_purpose text,p_client text,p_digest text
) returns boolean language plpgsql security invoker set search_path='' as $$
declare at_time timestamptz; limits banana_phone_ownership_review.delivery_policy%rowtype;
begin
  if coalesce(p_id,'') !~ '^[0-9a-f]{32}$' or p_account is null or
     coalesce(p_phone,'') !~ '^[1-9][0-9]{7,14}$' or p_purpose is null or p_purpose not in ('signup','recovery') or
     coalesce(p_client,'') !~ '^[0-9a-f]{64}$' or coalesce(p_digest,'') !~ '^[0-9a-f]{64}$' then return false; end if;
  -- Distinct constant reserved for this offline review; reassess before deployment.
  perform pg_advisory_xact_lock(746210,20261230);
  at_time := clock_timestamp();
  select * into limits from banana_phone_ownership_review.delivery_policy where singleton;
  if not found or limits.enabled is distinct from true or limits.daily_limit=0 then return false; end if;
  if (select count(*) from banana_phone_ownership_review.challenge where created_at>at_time-interval '24 hours')>=limits.daily_limit
   or (select count(*) from banana_phone_ownership_review.challenge where phone=p_phone and created_at>at_time-interval '24 hours')>=limits.per_phone_limit
   or (select count(*) from banana_phone_ownership_review.challenge where client_digest=p_client and created_at>at_time-interval '24 hours')>=limits.per_client_limit
   or exists(select 1 from banana_phone_ownership_review.challenge where phone=p_phone and created_at>at_time-interval '60 seconds')
   or exists(select 1 from banana_phone_ownership_review.challenge where phone=p_phone and state in ('reserved','sent','claimed') and expires_at>at_time) then
    return false;
  end if;
  insert into banana_phone_ownership_review.challenge(id,account_id,phone,purpose,client_digest,code_digest,created_at,expires_at,state)
    values(p_id,p_account,p_phone,p_purpose,p_client,p_digest,at_time,at_time+interval '5 minutes','reserved')
    on conflict do nothing;
  return found;
end $$;

create function banana_phone_ownership_review.record_delivery(p_id text,p_delivered boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
declare at_time timestamptz:=clock_timestamp();
begin
  -- A delivery acknowledgement never extends expiry. A late, failed or
  -- ambiguous acknowledgement invalidates the code; no budget refund.
  update banana_phone_ownership_review.challenge
  set state=case when p_delivered is true and expires_at>at_time then 'sent' else 'failed' end,
      code_digest=case when p_delivered is true and expires_at>at_time then code_digest else null end
  where id=p_id and state='reserved';
  return found and exists(select 1 from banana_phone_ownership_review.challenge where id=p_id and state='sent');
end $$;

create function banana_phone_ownership_review.claim_code(
  p_id text,p_phone text,p_purpose text,p_client text,p_digest text,p_account uuid,p_claim text
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare c banana_phone_ownership_review.challenge%rowtype; at_time timestamptz;
begin
  if coalesce(p_id,'') !~ '^[0-9a-f]{32}$' or coalesce(p_claim,'') !~ '^[0-9a-f]{32}$'
    or coalesce(p_digest,'') !~ '^[0-9a-f]{64}$' then return null; end if;
  select * into c from banana_phone_ownership_review.challenge where id=p_id for update;
  at_time:=clock_timestamp();
  if not found or c.state<>'sent' or c.expires_at<=at_time or c.phone is distinct from p_phone
    or c.purpose is distinct from p_purpose or c.client_digest is distinct from p_client
    or (p_account is not null and c.account_id<>p_account)
    or (p_purpose='recovery' and p_account is null) then return null; end if;
  if c.code_digest is distinct from p_digest then
    update banana_phone_ownership_review.challenge
      set attempts=c.attempts+1,
          state=case when c.attempts+1>=5 then 'exhausted' else 'sent' end,
          code_digest=case when c.attempts+1>=5 then null else c.code_digest end
      where id=p_id;
    return null;
  end if;
  update banana_phone_ownership_review.challenge set state='claimed', code_digest=null,
    claim_id=p_claim, claimed_at=at_time where id=p_id;
  return jsonb_build_object('accountId',c.account_id,'phone',c.phone,'purpose',c.purpose,'claimId',p_claim,'challengeId',c.id);
end $$;

-- The worker may transfer only its verified claim to the exact Auth
-- reservation. This uses the same transaction and consumes the claim once.
grant usage on schema banana_phone_enrollment_review to banana_phone_review_worker;
grant insert on banana_phone_enrollment_review.verified_reservation to banana_phone_review_worker;
create policy enrollment_worker_insert on banana_phone_enrollment_review.verified_reservation
 for insert to banana_phone_review_worker with check(consumed_at is null);
create function banana_phone_ownership_review.transfer_claim(p_claim text,p_account uuid,p_phone text,p_purpose text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare c banana_phone_ownership_review.challenge%rowtype; at_time timestamptz;
begin
  select * into c from banana_phone_ownership_review.challenge where claim_id=p_claim for update;
  at_time:=clock_timestamp();
  if not found or c.state<>'claimed' or c.expires_at<=at_time or
     c.account_id is distinct from p_account or c.phone is distinct from p_phone or
     c.purpose is distinct from p_purpose then return false; end if;
  insert into banana_phone_enrollment_review.verified_reservation(account_id,phone,purpose,verified_at,expires_at)
    values(c.account_id,c.phone,case when c.purpose='signup' then 'signup' else 'change' end,at_time,at_time+interval '4 minutes')
    on conflict do nothing;
  if not found then return false; end if;
  update banana_phone_ownership_review.challenge set state='transferred' where id=c.id;
  return true;
end $$;

-- No public RPC and no Auth privilege expansion. Ordinary app roles cannot
-- inspect challenge records. Worker is trusted, no direct client access.
revoke all on all functions in schema banana_phone_ownership_review from public, anon, authenticated, service_role, supabase_auth_admin;
grant execute on all functions in schema banana_phone_ownership_review to banana_phone_review_worker;
