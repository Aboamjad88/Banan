-- Banana-Test only. Confirm the project identity before running.
-- All synthetic rows and role changes are rolled back inside the exception block.
-- This exercises database authorization, not Auth HTTP, Storage bytes or Realtime delivery.
do $test$
declare
  seller_id uuid := gen_random_uuid();
  buyer_id uuid := gen_random_uuid();
  moderator_id uuid := gen_random_uuid();
  stranger_id uuid := gen_random_uuid();
  listing_id uuid := gen_random_uuid();
  draft_id uuid := gen_random_uuid();
  v_chat_id uuid;
  who uuid;
begin
  begin
    foreach who in array array[seller_id,buyer_id,moderator_id,stranger_id] loop
      insert into auth.users(id,email,raw_user_meta_data) values
        (who,who::text || '@banana-transaction-test.invalid','{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb);
    end loop;
    insert into public.profiles(id,name,city) values (seller_id,'Synthetic seller','Bosaso'),(buyer_id,'Synthetic buyer','Bosaso'),(moderator_id,'Synthetic moderator','Bosaso'),(stranger_id,'Synthetic stranger','Bosaso');
    insert into banana_private.moderators(user_id) values (moderator_id);
    insert into public.listings(id,seller_id,title,description,price,city,category,banana_published)
      values (listing_id,seller_id,'Synthetic regression listing','Temporary',10,'Bosaso','Electronics',true);
    update public.listings set banana_review_state='approved' where id=listing_id;
    execute 'set local role authenticated';
    perform set_config('request.jwt.claim.sub',buyer_id::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer_id,'role','authenticated')::text,true);
    if public.banana_account_eligibility_accepted() or public.banana_marketplace_rules_accepted() then
      raise exception 'New identity unexpectedly eligible'; end if;
    begin
      perform public.banana_accept_account_eligibility('2026-12-15','2026-12-15',false,true);
      raise exception 'Under-age acceptance unexpectedly allowed';
    exception when insufficient_privilege then null; end;
    begin
      perform public.banana_open_chat(listing_id);
      raise exception 'Chat without eligibility unexpectedly allowed';
    exception when insufficient_privilege then null; end;
    begin
      perform public.banana_admin_queue('accounts',false,null,null,1);
      raise exception 'Ordinary user accessed moderator queue';
    exception when insufficient_privilege then null; end;
    begin
      perform public.banana_complete_account_deletion(seller_id);
      raise exception 'Ordinary user completed deletion';
    exception when insufficient_privilege then null; end;
    perform public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true);
    perform public.banana_accept_marketplace_rules('2026-12');
    if public.banana_chat_allowed(buyer_id,stranger_id) then raise exception 'Unrelated account probe allowed'; end if;
    v_chat_id := public.banana_open_chat(listing_id);
    if v_chat_id is null or public.banana_open_chat(listing_id) is distinct from v_chat_id then raise exception 'Chat creation failed'; end if;
    insert into public.messages(chat_id,sender_id,body) values (v_chat_id,buyer_id,'Synthetic first message');
    perform set_config('request.jwt.claim.sub',seller_id::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',seller_id,'role','authenticated')::text,true);
    perform public.banana_accept_account_eligibility('2026-12-15','2026-12-15',true,true);
    perform public.banana_accept_marketplace_rules('2026-12');
    insert into public.messages(chat_id,sender_id,body) values (v_chat_id,seller_id,'Synthetic regression message');
    insert into public.listings(id,seller_id,title,description,price,city,category,banana_published)
      values (draft_id,seller_id,'Synthetic draft','Temporary',10,'Bosaso','Electronics',false);
    if not public.banana_can_write_listing_photo(seller_id::text||'/'||draft_id::text||'/0.jpg') then raise exception 'Owner photo path denied'; end if;
    if public.banana_can_write_listing_photo(buyer_id::text||'/'||draft_id::text||'/0.jpg') then raise exception 'Cross-account photo path allowed'; end if;
    begin
      perform public.banana_publish_native_listing(draft_id,1);
      raise exception 'Missing photo unexpectedly accepted';
    exception when invalid_parameter_value then null; end;
    perform set_config('request.jwt.claim.sub',buyer_id::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer_id,'role','authenticated')::text,true);
    if not exists(select 1 from public.messages m where m.chat_id=v_chat_id and m.sender_id=seller_id) then raise exception 'Participant cannot read message'; end if;
    insert into public.banana_user_blocks(blocked_id) values (seller_id);
    if public.banana_chat_allowed(buyer_id,seller_id) then raise exception 'Blocked chat allowed'; end if;
    begin
      perform public.banana_open_chat(listing_id);
      raise exception 'Blocked chat opened';
    exception when insufficient_privilege then null; end;
    if public.banana_request_account_deletion() is null then raise exception 'Deletion request failed'; end if;
    perform set_config('request.jwt.claim.sub',moderator_id::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',moderator_id,'role','authenticated')::text,true);
    perform count(*) from public.banana_admin_queue('accounts',false,null,null,1);
    execute 'reset role';
    raise exception using errcode='PZ001',message='Rollback synthetic staging fixtures';
  exception when sqlstate 'PZ001' then null;
  end;
end $test$;
select 'Banana-Test transaction-only marketplace checks passed' as result;
