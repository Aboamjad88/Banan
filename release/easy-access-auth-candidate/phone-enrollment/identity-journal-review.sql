-- OFFLINE REVIEW ONLY. Install after ownership-ledger-review.sql.
-- Durable state for cross-service account creation/recovery. No real
-- provider, admin credentials, migration, session revocation or deployment.
create table banana_phone_ownership_review.identity_journal (
  account_id uuid primary key,
  phone text not null unique check(phone ~ '^[1-9][0-9]{7,14}$'),
  recovery_locator text not null unique check(recovery_locator ~ '^[0-9a-f]{32}$'),
  recovery_digest text not null check(recovery_digest ~ '^[0-9a-f]{64}$'),
  state text not null check(state in ('provisioning','ready','recovering','quarantined')),
  operation_id text not null unique check(operation_id ~ '^[0-9a-f]{32}$'),
  pending_phone text check(pending_phone is null or pending_phone ~ '^[1-9][0-9]{7,14}$'),
  pending_locator text check(pending_locator is null or pending_locator ~ '^[0-9a-f]{32}$'),
  pending_digest text check(pending_digest is null or pending_digest ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default clock_timestamp(),
  check((pending_phone is null and pending_locator is null and pending_digest is null) or
        (pending_phone is not null and pending_locator is not null and pending_digest is not null)),
  check(state not in ('ready','provisioning') or pending_phone is null),
  check(state<>'recovering' or pending_phone is not null)
);
alter table banana_phone_ownership_review.identity_journal enable row level security;
revoke all on banana_phone_ownership_review.identity_journal from public,anon,authenticated,service_role,supabase_auth_admin;
grant select,insert,update on banana_phone_ownership_review.identity_journal to banana_phone_review_worker;
create policy journal_worker on banana_phone_ownership_review.identity_journal for all to banana_phone_review_worker using(true) with check(true);
-- The hosted Auth role needs only state and identity, not recovery digests.
grant usage on schema banana_phone_ownership_review to supabase_auth_admin;
grant select(account_id,phone,state) on banana_phone_ownership_review.identity_journal to supabase_auth_admin;
create policy journal_auth_read on banana_phone_ownership_review.identity_journal for select to supabase_auth_admin using(true);
grant select on banana_phone_enrollment_review.verified_reservation to banana_phone_review_worker;
create policy enrollment_worker_read on banana_phone_enrollment_review.verified_reservation for select to banana_phone_review_worker using(true);

create function banana_phone_ownership_review.begin_provision(
 p_account uuid,p_phone text,p_claim text,p_locator text,p_digest text,p_operation text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  insert into banana_phone_ownership_review.identity_journal(account_id,phone,recovery_locator,recovery_digest,state,operation_id)
  values(p_account,p_phone,p_locator,p_digest,'provisioning',p_operation) on conflict do nothing;
  if not found then return false; end if;
  if not banana_phone_ownership_review.transfer_claim(p_claim,p_account,p_phone,'signup') then
    raise exception 'Ownership claim unavailable' using errcode='P0001';
  end if;
  return true;
exception when raise_exception then return false; -- subtransaction rolls back pending record
end $$;

create function banana_phone_ownership_review.lookup_recovery(p_locator text)
returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object('accountId',account_id,'digest',recovery_digest)
 from banana_phone_ownership_review.identity_journal
 where recovery_locator=p_locator and state='ready';
$$;

create function banana_phone_ownership_review.begin_recovery(
 p_account uuid,p_phone text,p_claim text,p_expected_locator text,p_expected_digest text,
 p_next_locator text,p_next_digest text,p_operation text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare j banana_phone_ownership_review.identity_journal%rowtype;
begin
  select * into j from banana_phone_ownership_review.identity_journal where account_id=p_account for update;
  if not found or j.state<>'ready' or j.recovery_locator is distinct from p_expected_locator
     or j.recovery_digest is distinct from p_expected_digest or p_next_locator is not distinct from j.recovery_locator then return false; end if;
  if p_phone=j.phone then
    -- Same-number password recovery still requires an independently verified
    -- fresh challenge, but there is no native phone write to reserve.
    update banana_phone_ownership_review.challenge set state='transferred'
    where claim_id=p_claim and account_id=p_account and phone=p_phone and purpose='recovery'
      and state='claimed' and expires_at>clock_timestamp();
    if not found then return false; end if;
  elsif not banana_phone_ownership_review.transfer_claim(p_claim,p_account,p_phone,'recovery') then return false;
  end if;
  update banana_phone_ownership_review.identity_journal set state='recovering',
    pending_phone=p_phone,pending_locator=p_next_locator,pending_digest=p_next_digest,
    operation_id=p_operation,updated_at=clock_timestamp() where account_id=p_account;
  return true;
end $$;

-- The private worker calls completion only after actual provider read-back
-- and independently verified protection/revocation. No client can finalize.
create function banana_phone_ownership_review.finalize_identity(p_account uuid,p_operation text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare j banana_phone_ownership_review.identity_journal%rowtype;
begin
  select * into j from banana_phone_ownership_review.identity_journal where account_id=p_account for update;
  if not found or j.operation_id is distinct from p_operation or j.state not in ('provisioning','recovering') then return false; end if;
  if j.state='provisioning' then
    if not exists(select 1 from banana_phone_enrollment_review.verified_reservation where account_id=p_account and phone=j.phone and purpose='signup' and consumed_at is not null) then return false; end if;
    update banana_phone_ownership_review.identity_journal set state='ready',updated_at=clock_timestamp() where account_id=p_account;
  else
    if j.phone is distinct from j.pending_phone and not exists(select 1 from banana_phone_enrollment_review.verified_reservation where account_id=p_account and phone=j.pending_phone and purpose='change' and consumed_at is not null) then return false; end if;
    update banana_phone_ownership_review.identity_journal set state='ready',phone=j.pending_phone,
      recovery_locator=j.pending_locator,recovery_digest=j.pending_digest,
      pending_phone=null,pending_locator=null,pending_digest=null,updated_at=clock_timestamp() where account_id=p_account;
  end if;
  return true;
end $$;

create function banana_phone_ownership_review.quarantine(p_account uuid,p_operation text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  update banana_phone_ownership_review.identity_journal set state='quarantined',updated_at=clock_timestamp()
    where account_id=p_account and operation_id=p_operation and state in ('provisioning','recovering');
  return found;
end $$;

-- NEW token gate only. Existing issued JWTs still require current-session
-- and journal-state enforcement on every protected app resource. Do not
-- enable this hook alone as an account-recovery security guarantee.
grant usage on schema auth to supabase_auth_admin;
grant select(id,phone,phone_confirmed_at) on auth.users to supabase_auth_admin;
create function banana_phone_ownership_review.token_gate(event jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare denied constant jsonb:=jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Sign in unavailable'));
 uid uuid; number text; confirmed timestamptz; method text;
begin
  if jsonb_typeof(event->'claims') is distinct from 'object' or
    coalesce(event->>'user_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or event #>> '{claims,sub}' is distinct from event->>'user_id' then return denied; end if;
  uid:=(event->>'user_id')::uuid;
  select nullif(phone,''),phone_confirmed_at into number,confirmed from auth.users where id=uid;
  if not found then return denied; end if;
  if number is null then return jsonb_build_object('claims',event->'claims'); end if;
  method:=event->>'authentication_method';
  if confirmed is null or method is null or method not in ('password','token_refresh') or
    not exists(select 1 from banana_phone_ownership_review.identity_journal where account_id=uid and phone=number and state='ready') then return denied; end if;
  return jsonb_build_object('claims',event->'claims');
end $$;

revoke all on function banana_phone_ownership_review.begin_provision(uuid,text,text,text,text,text),
 banana_phone_ownership_review.lookup_recovery(text),
 banana_phone_ownership_review.begin_recovery(uuid,text,text,text,text,text,text,text),
 banana_phone_ownership_review.finalize_identity(uuid,text),
 banana_phone_ownership_review.quarantine(uuid,text),
 banana_phone_ownership_review.token_gate(jsonb) from public,anon,authenticated,service_role,supabase_auth_admin;
grant execute on function banana_phone_ownership_review.begin_provision(uuid,text,text,text,text,text),
 banana_phone_ownership_review.lookup_recovery(text),
 banana_phone_ownership_review.begin_recovery(uuid,text,text,text,text,text,text,text),
 banana_phone_ownership_review.finalize_identity(uuid,text),
 banana_phone_ownership_review.quarantine(uuid,text) to banana_phone_review_worker;
grant execute on function banana_phone_ownership_review.token_gate(jsonb) to supabase_auth_admin;
