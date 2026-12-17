-- Banana-Test only: run as database operator, no real user data or mutations.
-- Simulates a non-moderator database role; does not exercise a real sign-in.
begin read only;
do $verify$
declare
  stranger uuid := gen_random_uuid();
  target uuid := gen_random_uuid();
  queue text;
begin
  if exists (select 1 from auth.users where id=stranger)
     or exists (select 1 from banana_private.moderators where user_id=stranger) then
    raise exception 'Test identity collision'; end if;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub',stranger::text,true);
  foreach queue in array array['new','listings','messages','accounts'] loop
    begin perform public.banana_admin_queue(queue,false,null,null,20);
      raise exception 'Non-moderator could access queue %',queue;
    exception when insufficient_privilege then null; end;
  end loop;
  begin perform public.banana_admin_queue('listings',true,null,null,20);
    raise exception 'Non-moderator could access reviewed reports';
  exception when insufficient_privilege then null; end;
  begin perform public.banana_review_report(target::text,'resolved');
    raise exception 'Non-moderator could review report';
  exception when insufficient_privilege then null; end;
  begin perform public.banana_remove_reported_listing(target::text);
    raise exception 'Non-moderator could remove listing';
  exception when insufficient_privilege then null; end;
  begin perform public.banana_review_listing(target,0,true);
    raise exception 'Non-moderator could review listing';
  exception when insufficient_privilege then null; end;
  begin perform public.banana_close_message_report(-1);
    raise exception 'Non-moderator could close message report';
  exception when insufficient_privilege then null; end;
  begin perform public.banana_complete_account_deletion(target);
    raise exception 'Non-moderator could mark deletion complete';
  exception when insufficient_privilege then null; end;
  execute 'reset role';
end $verify$;
select 'All ten protected moderator calls denied for simulated non-moderator' as result;
rollback;
