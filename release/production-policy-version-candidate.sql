-- REVIEW ONLY: do not run against production or Banana-Test without exact owner approval.
-- Pairs the published owner-reviewed policy effective 2026-12-26 with the native candidate.
-- Preserves every existing row, acceptance history, trigger, role and other migration.
-- Final activation needs a coordinated, reviewed cutover with the signed build,
-- and a fresh count/rights/operational review. Not an independent legal opinion.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table auth.users, banana_private.account_legal_acceptance in share row exclusive mode;

do $guard$
begin
  if md5(pg_get_functiondef('banana_private.require_signup_attestation()'::regprocedure)) <> '7f73600ea89ef90ecf5febacc4d00c69'
    or md5(pg_get_functiondef('public.banana_accept_account_eligibility(text,text,boolean,boolean)'::regprocedure)) <> '91e3616dcb116114bb952f00027e0f1d'
    or md5(pg_get_functiondef('public.banana_account_eligibility_accepted()'::regprocedure)) <> '91400d4e9ed3d9ab84305d310abee841' then
    raise exception 'Current policy function definitions differ; stop and reconcile';
  end if;
  if (select count(*) from pg_constraint where conrelid = 'banana_private.account_legal_acceptance'::regclass
      and ((conname = 'account_legal_acceptance_terms_version_check' and pg_get_constraintdef(oid) = 'CHECK ((terms_version = ''2026-12-15''::text))')
      or (conname = 'account_legal_acceptance_privacy_version_check' and pg_get_constraintdef(oid) = 'CHECK ((privacy_version = ''2026-12-15''::text))'))) <> 2 then
    raise exception 'Current policy constraints differ; stop and reconcile';
  end if;
end
$guard$;

-- Keep historical exact version pairs legal to store, but never authorize current
-- marketplace functions using the older version or an invented/mixed version.
alter table banana_private.account_legal_acceptance
  drop constraint account_legal_acceptance_terms_version_check,
  drop constraint account_legal_acceptance_privacy_version_check,
  add constraint account_legal_acceptance_version_pair_check check (
    (terms_version = '2026-12-15' and privacy_version = '2026-12-15') or
    (terms_version = '2026-12-26' and privacy_version = '2026-12-26')
  );

create or replace function banana_private.require_signup_attestation()
returns trigger language plpgsql set search_path = '' as $$
declare
  declaration jsonb := new.raw_user_meta_data;
begin
  if jsonb_typeof(declaration) is distinct from 'object'
     or declaration -> 'minimum_age_confirmed' is distinct from 'true'::jsonb
     or declaration -> 'legal_capacity_confirmed' is distinct from 'true'::jsonb
     or declaration ->> 'terms_version_accepted' is distinct from '2026-12-26'
     or declaration ->> 'privacy_notice_version_acknowledged' is distinct from '2026-12-26'
  then
    raise exception 'Current age, capacity and notice declarations are required' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.banana_accept_account_eligibility(
  p_terms_version text,
  p_privacy_version text,
  p_age_confirmed boolean,
  p_capacity_confirmed boolean
)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null
      or p_terms_version is distinct from '2026-12-26'
      or p_privacy_version is distinct from '2026-12-26'
      or p_age_confirmed is distinct from true
      or p_capacity_confirmed is distinct from true then
    raise exception 'Sign in and confirm the current age, capacity and notice requirements'
      using errcode = '42501';
  end if;

  insert into banana_private.account_legal_acceptance
    (user_id, terms_version, privacy_version, age_confirmed, capacity_confirmed)
  values (auth.uid(), p_terms_version, p_privacy_version, true, true)
  on conflict (user_id, terms_version, privacy_version) do nothing;
  return true;
end;
$$;

create or replace function public.banana_account_eligibility_accepted()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from banana_private.account_legal_acceptance
    where user_id = auth.uid()
      and terms_version = '2026-12-26'
      and privacy_version = '2026-12-26'
      and age_confirmed
      and capacity_confirmed
  );
$$;

-- No change to grants, no inserts/updates/deletions in migration, no rule bypass.
-- Ensure the new signup trigger and private acceptance record agree before release.
commit;
