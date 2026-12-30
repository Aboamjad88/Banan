-- OFFLINE REVIEW ONLY. Requires the earlier identity journal. The narrow
-- reader role and managed auth table policies require hosted compatibility
-- review. No provider settings, API configuration or deployments here.
create role banana_phone_fence_reader nologin noinherit;
grant usage on schema auth,banana_phone_ownership_review to banana_phone_fence_reader;
grant select(id,phone,phone_confirmed_at) on auth.users to banana_phone_fence_reader;
grant select(id,user_id,created_at,not_after) on auth.sessions to banana_phone_fence_reader;
grant select(account_id,phone,state,operation_id,updated_at) on banana_phone_ownership_review.identity_journal to banana_phone_fence_reader;
create policy phone_fence_auth_user_read on auth.users for select to banana_phone_fence_reader using(true);
create policy phone_fence_auth_session_read on auth.sessions for select to banana_phone_fence_reader using(true);
create policy phone_fence_journal_read on banana_phone_ownership_review.identity_journal for select to banana_phone_fence_reader using(true);
grant execute on function auth.uid(),auth.jwt() to banana_phone_fence_reader;
grant select(operation_id,updated_at) on banana_phone_ownership_review.identity_journal to supabase_auth_admin;
grant select(id,user_id,created_at,not_after) on auth.sessions to supabase_auth_admin;

-- New JWTs are bound to the current journal operation AND a session born
-- after the successful enrollment/recovery. A prior session cannot refresh
-- into the new generation. Existing non-phone accounts keep their old path.
create or replace function banana_phone_ownership_review.token_gate(event jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare denied constant jsonb:=jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Sign in unavailable'));
 uid uuid; sid uuid; number text; confirmed timestamptz; method text;
 generation text; ready_at timestamptz; claims jsonb;
begin
  claims:=event->'claims';
  if jsonb_typeof(claims) is distinct from 'object' or
    coalesce(event->>'user_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or claims->>'sub' is distinct from event->>'user_id' then return denied; end if;
  uid:=(event->>'user_id')::uuid;
  select nullif(phone,''),phone_confirmed_at into number,confirmed from auth.users where id=uid;
  if not found then return denied; end if;
  -- Strip this reserved name even on legacy paths.
  claims:=claims-'banana_phone_generation';
  if number is null then
    if exists(select 1 from banana_phone_ownership_review.identity_journal where account_id=uid) then return denied; end if;
    return jsonb_build_object('claims',claims);
  end if;
  method:=event->>'authentication_method';
  if confirmed is null or method is null or method not in ('password','token_refresh') or
     coalesce(claims->>'session_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return denied; end if;
  sid:=(claims->>'session_id')::uuid;
  select operation_id,updated_at into generation,ready_at from banana_phone_ownership_review.identity_journal
    where account_id=uid and phone=number and state='ready';
  if not found or not exists(select 1 from auth.sessions s where s.id=sid and s.user_id=uid
      and s.created_at>ready_at and (s.not_after is null or s.not_after>statement_timestamp())) then return denied; end if;
  return jsonb_build_object('claims',claims||jsonb_build_object('banana_phone_generation',generation));
end $$;

-- No caller-supplied account or session. Read only the signed request claims.
-- A tiny SECURITY DEFINER helper is required for three private lookups; its
-- explicitly scoped NOLOGIN owner has no mutations or recovery-secret access.
create function banana_phone_ownership_review.current_access_allowed()
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid; sid uuid; number text; confirmed timestamptz; claims jsonb;
 generation text; ready_at timestamptz;
begin
  uid:=auth.uid(); claims:=auth.jwt();
  if uid is null or claims->>'sub' is distinct from uid::text then return false; end if;
  select nullif(phone,''),phone_confirmed_at into number,confirmed from auth.users where id=uid;
  if not found then return false; end if;
  if number is null then
    return not exists(select 1 from banana_phone_ownership_review.identity_journal where account_id=uid);
  end if;
  if confirmed is null or coalesce(claims->>'session_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  sid:=(claims->>'session_id')::uuid;
  select operation_id,updated_at into generation,ready_at from banana_phone_ownership_review.identity_journal
    where account_id=uid and phone=number and state='ready';
  return found and generation is not distinct from claims->>'banana_phone_generation' and
    exists(select 1 from auth.sessions s where s.id=sid and s.user_id=uid and s.created_at>ready_at
      and (s.not_after is null or s.not_after>statement_timestamp()));
end $$;
-- A temporary CREATE grant is needed for ownership transfer; immediately remove.
grant create on schema banana_phone_ownership_review to banana_phone_fence_reader;
alter function banana_phone_ownership_review.current_access_allowed() owner to banana_phone_fence_reader;
revoke create on schema banana_phone_ownership_review from banana_phone_fence_reader;
revoke all on function banana_phone_ownership_review.current_access_allowed() from public,anon,authenticated,service_role;
grant usage on schema banana_phone_ownership_review to authenticated;
grant execute on function banana_phone_ownership_review.current_access_allowed() to authenticated;

-- Confirmed public tables and Storage objects. The additional restriction
-- never replaces a permissive policy or adds row privileges. A real migration
-- must fail on inventory drift and explicitly verify other APIs and channels.
do $$
declare target text;
begin
 foreach target in array array['banana_message_reads','banana_user_blocks','chats','favorites','listing_photos','listings','messages','private_profiles','profiles','reports'] loop
   execute format('create policy phone_session_fence on public.%I as restrictive for all to authenticated using ((select banana_phone_ownership_review.current_access_allowed())) with check ((select banana_phone_ownership_review.current_access_allowed()))',target);
 end loop;
end $$;
create policy phone_session_fence on storage.objects as restrictive for all to authenticated
 using ((select banana_phone_ownership_review.current_access_allowed())) with check ((select banana_phone_ownership_review.current_access_allowed()));

-- Separately configure and test PostgREST pre-request to cover SECURITY
-- DEFINER RPCs. This candidate does NOT alter authenticator settings.
-- This is insufficient by itself for Storage/Realtime/other API services.
create function banana_phone_ownership_review.rest_pre_request()
returns void language plpgsql security invoker set search_path='' as $$
begin
 if current_user='authenticated' and not banana_phone_ownership_review.current_access_allowed() then
   raise exception 'Sign in again' using errcode='42501';
 end if;
end $$;
revoke all on function banana_phone_ownership_review.rest_pre_request() from public,anon,authenticated,service_role;
grant usage on schema banana_phone_ownership_review to anon;
grant execute on function banana_phone_ownership_review.rest_pre_request() to authenticated,anon;
