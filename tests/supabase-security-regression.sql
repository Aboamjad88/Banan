-- Read-only authorization regression checks for Banana-Test.
-- Run as the database operator in a transaction. No application rows are modified.
do $audit$
declare
  original_role text := current_user;
  original_sub text := current_setting('request.jwt.claim.sub', true);
  original_claims text := current_setting('request.jwt.claims', true);
  routine record;
  statement text;
  denied boolean;
  n bigint;
begin
  for routine in
    select p.oid, p.proname, p.proconfig, p.prosecdef
    from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and p.proname like 'banana\_%' escape '\'
      and p.prokind = 'f' and p.prosecdef
  loop
    if not coalesce(routine.proconfig @> array['search_path=""'], false) then
      raise exception 'Unsafe search path on %', routine.proname;
    end if;
    if has_function_privilege('anon', routine.oid, 'EXECUTE') then
      raise exception 'Anonymous execution on %', routine.proname;
    end if;
  end loop;
  if exists (
    select 1 from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public'
      and p.proname in ('banana_claim_photo_cleanup', 'banana_finish_photo_cleanup', 'banana_reap_listing_drafts')
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ) then
    raise exception 'Background worker routine exposed to signed-in users';
  end if;
  if exists(select 1 from banana_private.moderators
    where user_id = '00000000-0000-0000-0000-000000000001'::uuid) then
    raise exception 'Audit identity unexpectedly has moderator access';
  end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  perform set_config('request.jwt.claims',
    '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
  perform set_config('role', 'authenticated', true);
  foreach statement in array array[
    'select count(*) from public.banana_admin_queue(''messages'',false,null,null,1)',
    'select count(*) from public.banana_moderation_reports(false)',
    'select count(*) from public.banana_pending_listings()',
    'select count(*) from public.banana_pending_message_reports()',
    'select count(*) from public.banana_pending_account_deletions()'
  ] loop
    denied := false;
    begin
      execute statement into n;
    exception when insufficient_privilege then
      denied := true;
    end;
    if not denied then raise exception 'Ordinary user could read a moderator queue'; end if;
  end loop;
  perform set_config('role', original_role, true);
  perform set_config('request.jwt.claim.sub', coalesce(original_sub, ''), true);
  perform set_config('request.jwt.claims', coalesce(original_claims, ''), true);
end
$audit$;
