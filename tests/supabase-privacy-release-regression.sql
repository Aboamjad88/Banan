-- Read-only catalog checks for the deployed Banana-Test privacy and eligibility boundary.
-- Run as database operator. Behavioral tests are in chat-eligibility-db.cjs and
-- supabase-admin-deletion-regression.sql. This script changes no application data.
do $privacy_audit$
declare
  t regclass;
  f regprocedure;
  definition text;
begin
  foreach t in array array[
    'banana_private.account_legal_acceptance'::regclass,
    'banana_private.marketplace_rules_acceptance'::regclass,
    'banana_private.account_deletion_requests'::regclass,
    'banana_private.moderators'::regclass
  ] loop
    if has_table_privilege('anon', t, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
       or has_table_privilege('authenticated', t, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then
      raise exception 'Client has direct access to private table %', t;
    end if;
  end loop;
  if not exists (select 1 from pg_class
    where oid = 'banana_private.account_legal_acceptance'::regclass and relrowsecurity) then
    raise exception 'Legal acceptance table must have RLS enabled';
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'banana_private.account_legal_acceptance'::regclass
      and confrelid = 'auth.users'::regclass and contype = 'f' and confdeltype = 'c'
  ) then
    raise exception 'Legal acceptance must be removed with the Auth account';
  end if;
  if not exists (select 1 from storage.buckets where id = 'photos' and not public) then
    raise exception 'Listing photos bucket must be private';
  end if;
  foreach f in array array[
    'public.banana_account_eligibility_accepted()'::regprocedure,
    'public.banana_marketplace_rules_accepted()'::regprocedure,
    'public.banana_chat_allowed(uuid,uuid)'::regprocedure,
    'public.banana_open_chat(uuid)'::regprocedure
  ] loop
    if has_function_privilege('anon', f, 'EXECUTE') then
      raise exception 'Anonymous execution exposed on %', f;
    end if;
    if not exists (select 1 from pg_proc where oid = f and prosecdef
      and proconfig @> array['search_path=""']) then
      raise exception 'Unsafe security-definer configuration on %', f;
    end if;
  end loop;
  select prosrc into definition from pg_proc
    where oid = 'public.banana_account_eligibility_accepted()'::regprocedure;
  if position('auth.uid()' in definition) = 0 or position('age_confirmed' in definition) = 0
     or position('capacity_confirmed' in definition) = 0 then
    raise exception 'Eligibility gate missing identity or age/capacity assertion';
  end if;
  select prosrc into definition from pg_proc
    where oid = 'public.banana_marketplace_rules_accepted()'::regprocedure;
  if position('banana_account_eligibility_accepted()' in definition) = 0 then
    raise exception 'Rules gate missing eligibility';
  end if;
  select prosrc into definition from pg_proc
    where oid = 'public.banana_chat_allowed(uuid,uuid)'::regprocedure;
  if position('banana_marketplace_rules_accepted()' in definition) = 0
     or position('banana_user_blocks' in definition) = 0
     or position('auth.uid()' in definition) = 0 then
    raise exception 'Chat gate missing identity, eligibility or blocking protection';
  end if;
end
$privacy_audit$;
