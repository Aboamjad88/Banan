-- Banana-Test only, fictional rollback fixture. Never run against production.\n
do $test$
declare
 buyer uuid:=gen_random_uuid(); seller uuid:=gen_random_uuid();
 bs uuid:=gen_random_uuid(); ss uuid:=gen_random_uuid();
 listing uuid:=gen_random_uuid(); chat uuid:=gen_random_uuid(); message uuid:=gen_random_uuid();
 event bigint; kinds text[]; 
 meta jsonb:='{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}';
begin
 if exists(select 1 from banana_push_private.test_accounts) or exists(select 1 from banana_push_private.devices) or exists(select 1 from banana_push_private.outbox) then raise exception 'Unexpected existing notification data, stop'; end if;
 begin
  insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,raw_app_meta_data,role,aud,created_at,updated_at,is_anonymous)
  values(buyer,'push-fixture-'||buyer||'@example.invalid',now(),meta,'{}','authenticated','authenticated',now(),now(),false),
  (seller,'push-fixture-'||seller||'@example.invalid',now(),meta,'{}','authenticated','authenticated',now(),now(),false);
  insert into auth.sessions(id,user_id,created_at,updated_at,aal) values(bs,buyer,now(),now(),'aal1'),(ss,seller,now(),now(),'aal1');
  insert into public.profiles(id,name,city) values(buyer,'Fictional buyer','Bosaso'),(seller,'Fictional seller','Bosaso');
  insert into banana_private.account_legal_acceptance(user_id,terms_version,privacy_version,age_confirmed,capacity_confirmed)
    values(buyer,'2026-12-15','2026-12-15',true,true),(seller,'2026-12-15','2026-12-15',true,true) on conflict do nothing;
  insert into banana_private.marketplace_rules_acceptance(user_id,version) values(buyer,'2026-12'),(seller,'2026-12') on conflict do nothing;
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'session_id',bs,'role','authenticated')::text,true);
  begin
    perform public.banana_push_set_device(true,'ExpoPushToken[fictional_buyer_123]','en');
    raise exception 'Unenrolled account wrongly accepted';
  exception when insufficient_privilege then null; end;
  insert into banana_push_private.test_accounts(user_id) values(buyer),(seller);
  if not public.banana_push_set_device(true,'ExpoPushToken[fictional_buyer_123]','en') then raise exception 'Buyer optin failed'; end if;
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',seller,'session_id',ss,'role','authenticated')::text,true);
  if not public.banana_push_set_device(true,'ExpoPushToken[fictional_seller_123]','so') then raise exception 'Seller optin failed'; end if;
  insert into public.listings(id,seller_id,seller_name,title,description,price,city,category,sold,hidden,banana_published)
  values(listing,seller,'Fictional seller','Fictional notification test','Fictional test only',100,'Bosaso','Other',false,false,true);
  update public.listings set banana_review_state='approved' where id=listing;
  select array_agg(k.kind order by k.kind) into kinds from public.banana_push_claim() k;
  if kinds is distinct from array['approved']::text[] then raise exception 'Approval test failed: %',kinds; end if;
  insert into public.chats(id,listing_id,buyer_id,seller_id) values(chat,listing,buyer,seller);
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'session_id',bs,'role','authenticated')::text,true);
  insert into public.messages(id,chat_id,sender_id,body) values(message,chat,buyer,'Fictional message');
  select k.event_id into event from public.banana_push_claim() k where k.kind='message' and k.language='so' and k.token='ExpoPushToken[fictional_seller_123]';
  if event is null then raise exception 'Message claim failed'; end if;
  perform public.banana_push_finish(event,'fictional-ticket',false);
  update banana_push_private.outbox set claimed_at=now()-interval '16 minutes' where id=event;
  if not exists(select 1 from public.banana_push_receipts() r where r.event_id=event) then raise exception 'Receipt queue failed'; end if;
  perform public.banana_push_receipt(event,true,false);
  if not exists(select 1 from banana_push_private.outbox q where q.id=event and q.receipt_state='accepted') then raise exception 'Receipt mark failed'; end if;
  insert into public.favorites(user_id,listing_id) values(buyer,listing);
  insert into banana_growth_private.watches(listing_id,watcher_id,baseline) values(listing,buyer,100);
  update public.listings set price=80 where id=listing;
  if exists(select 1 from public.banana_push_claim()) then raise exception 'Price alert queued before review'; end if;
  update public.listings set banana_review_state='approved' where id=listing;
  select array_agg(k.kind order by k.kind) into kinds from public.banana_push_claim() k;
  if kinds is distinct from array['approved','price_drop']::text[] then raise exception 'Reviewed price drop failed: %',kinds; end if;
  update public.listings set sold=true where id=listing;
  select array_agg(k.kind order by k.kind) into kinds from public.banana_push_claim() k;
  if kinds is distinct from array['sold']::text[] then raise exception 'Sold alert failed: %',kinds; end if;
  insert into public.messages(id,chat_id,sender_id,body) values(gen_random_uuid(),chat,buyer,'Fictional second message');
  insert into public.banana_user_blocks(blocker_id,blocked_id) values(seller,buyer);
  if exists(select 1 from public.banana_push_claim()) then raise exception 'Blocked message dispatched'; end if;
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',seller,'session_id',ss,'role','authenticated')::text,true);
  perform public.banana_push_set_device(false,null,'so');
  if exists(select 1 from banana_push_private.devices d where d.user_id=seller) then raise exception 'Optout failed'; end if;
  delete from auth.sessions where id=bs;
  if exists(select 1 from banana_push_private.devices d where d.user_id=buyer) then raise exception 'Session revocation failed'; end if;
  raise exception using errcode='P7777',message='All fictional test checks passed; roll back';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select 'PASS: closed enrollment, opted-in devices, approved listing, message, simulated ticket and receipt, moderated price reduction, saved item sold, block suppression, opt-out, session removal; fictional data rolled back' as result,
(select count(*) from banana_push_private.test_accounts) as enrolled,(select count(*) from banana_push_private.devices) as devices,(select count(*) from banana_push_private.outbox) as queued;
