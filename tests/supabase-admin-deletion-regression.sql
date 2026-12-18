-- Run only as a database operator on Banana-Test. All fixtures are rolled
-- back in the exception block, including the temporary moderator grant.
do $test$
declare
  member_id uuid := gen_random_uuid(); moderator_id uuid := gen_random_uuid(); requested timestamptz;
begin
  begin
    insert into auth.users (id,email,raw_user_meta_data)
    select id,id::text || '@banana-release-test.invalid',
      '{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb
    from unnest(array[member_id,moderator_id]) as id;
    insert into banana_private.moderators (user_id) values (moderator_id);
    execute 'set local role authenticated';
    perform set_config('request.jwt.claim.sub',member_id::text,true);
    requested := public.banana_request_account_deletion();
    if requested is null or public.banana_request_account_deletion() is distinct from requested then
      raise exception 'Deletion request not idempotent'; end if;
    begin
      perform public.banana_admin_queue('accounts',false,null,null,20);
      raise exception 'Ordinary user accessed moderation queue';
    exception when insufficient_privilege then null; end;
    begin
      perform public.banana_complete_account_deletion(member_id);
      raise exception 'Ordinary user completed deletion';
    exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claim.sub',moderator_id::text,true);
    if not exists (select 1 from public.banana_admin_queue('accounts',false,null,null,100)
       where item->>'user_id'=member_id::text) then raise exception 'Moderator cannot see request'; end if;
    begin
      perform public.banana_complete_account_deletion(member_id);
      raise exception 'Active account marked deleted';
    exception when sqlstate '55000' then null; end;
    begin
      perform public.banana_admin_queue('accounts',true,null,null,20);
      raise exception 'Invalid queue parameters accepted';
    exception when invalid_parameter_value then null; end;
    execute 'reset role';
    delete from auth.users where id=member_id and email=member_id::text || '@banana-release-test.invalid';
    execute 'set local role authenticated';
    perform set_config('request.jwt.claim.sub',moderator_id::text,true);
    if not public.banana_complete_account_deletion(member_id) then raise exception 'Completion failed'; end if;
    if public.banana_complete_account_deletion(member_id) then raise exception 'Duplicate completion succeeded'; end if;
    execute 'reset role';
    raise exception using errcode='PZ001', message='Rollback release test fixtures';
  exception when sqlstate 'PZ001' then null; end;
end $test$;
