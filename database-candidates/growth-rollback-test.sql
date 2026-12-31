-- Candidate only: NOT a Supabase migration and NOT deployed.
-- Review and test on Banana-Test before any rollout. No public raw-data tables.
begin;
create schema banana_growth_private;
revoke all on schema banana_growth_private from public, anon, authenticated;
grant usage on schema banana_growth_private to anon, authenticated;

create table banana_growth_private.ratings (
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  state text not null default 'pending' check (state in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  primary key (listing_id,buyer_id),
  check (buyer_id <> seller_id)
);
create index growth_ratings_seller on banana_growth_private.ratings(seller_id,state);
create table banana_growth_private.views (
  listing_id uuid not null references public.listings(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  primary key (listing_id, viewer_id, day)
);
create index growth_views_viewer_day on banana_growth_private.views(viewer_id,day);
create index growth_views_listing_day on banana_growth_private.views(listing_id,day);
create table banana_growth_private.watches (
  listing_id uuid not null references public.listings(id) on delete cascade,
  watcher_id uuid not null references auth.users(id) on delete cascade,
  baseline numeric not null check (baseline >= 0),
  created_at timestamptz not null default now(),
  primary key (listing_id,watcher_id)
);
create index growth_watches_actor on banana_growth_private.watches(watcher_id);
alter table banana_growth_private.ratings enable row level security;
alter table banana_growth_private.views enable row level security;
alter table banana_growth_private.watches enable row level security;
revoke all on all tables in schema banana_growth_private from public, anon, authenticated;

create function banana_growth_private.active_account(p_id uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from auth.users u where u.id=p_id
    and not coalesce(u.is_anonymous,false)
    and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null)
    and (u.banned_until is null or u.banned_until <= now())
    and u.deleted_at is null
    and not exists(select 1 from banana_private.account_deletion_requests d where d.user_id=u.id))
$$;
revoke all on function banana_growth_private.active_account(uuid) from public,anon,authenticated;

create function banana_growth_private.unblocked(p_a uuid,p_b uuid) returns boolean
language sql stable set search_path = '' as $$
  select not exists(select 1 from public.banana_user_blocks b
    where (b.blocker_id,b.blocked_id) in ((p_a,p_b),(p_b,p_a)))
$$;
revoke all on function banana_growth_private.unblocked(uuid,uuid) from public,anon,authenticated;

create function banana_growth_private.interacted(p_listing uuid,p_buyer uuid,p_seller uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists(select 1 from public.chats c
    where c.listing_id=p_listing and c.buyer_id=p_buyer and c.seller_id=p_seller
    and exists(select 1 from public.messages m where m.chat_id=c.id and m.sender_id=p_buyer)
    and exists(select 1 from public.messages m where m.chat_id=c.id and m.sender_id=p_seller))
$$;
revoke all on function banana_growth_private.interacted(uuid,uuid,uuid) from public,anon,authenticated;

-- Definer kept outside the public API schema. Every action is allowlisted.
-- No actor ID from client. Public stats contain only bounded aggregates.
create function banana_growth_private.dispatch(p_action text,p_listing uuid default null,p_stars integer default null,p_price numeric default null,p_buyer uuid default null,p_approve boolean default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  today date := (now() at time zone 'UTC')::date;
  l public.listings%rowtype;
  result jsonb;
  eligible boolean := false;
  v_count bigint;
  review_count bigint;
  review_average numeric;
  reply_median numeric;
  reply_count bigint;
  my_watch boolean := false;
  my_rating text;
begin
  if p_action not in ('stats','view','rate','watch','unwatch','alerts','watches','ack','moderate_queue','moderate_rating','withdraw_rating') or p_action is null then
    raise exception 'Unavailable' using errcode='42501';
  end if;
  if p_action <> 'stats' then
    if actor is null or not banana_growth_private.active_account(actor) then
      raise exception 'Unavailable' using errcode='42501';
    end if;
    -- Allow a user to remove their own watch/review even if rules have changed.
    if p_action not in ('unwatch','withdraw_rating','watches') and not public.banana_marketplace_rules_accepted() then
      raise exception 'Unavailable' using errcode='42501';
    end if;
  elsif actor is not null and not banana_growth_private.active_account(actor) then
    raise exception 'Unavailable' using errcode='42501';
  end if;

  if p_action in ('moderate_queue','moderate_rating') then
    if not exists(select 1 from banana_private.moderators m where m.user_id=actor) then
      raise exception 'Unavailable' using errcode='42501';
    end if;
    if p_action='moderate_queue' then
      select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (
        select r.listing_id,r.buyer_id,r.seller_id,r.stars,r.created_at
        from banana_growth_private.ratings r where state='pending' order by created_at,listing_id,buyer_id limit 50
      ) q;
      return result;
    end if;
    if p_approve is null then raise exception 'Unavailable' using errcode='42501'; end if;
    update banana_growth_private.ratings r set state=case when p_approve then 'approved' else 'rejected' end
      where r.listing_id=p_listing and r.buyer_id=p_buyer and (r.state='pending' or not p_approve);
    return jsonb_build_object('ok',found);
  end if;

  if p_action='unwatch' then
    delete from banana_growth_private.watches where watcher_id=actor and listing_id=p_listing;
    return jsonb_build_object('ok',true);
  elsif p_action='withdraw_rating' then
    -- Keep a rejected tombstone to prevent repeated review submission. Hard account
    -- or listing deletion cascades; pending account deletion excludes the review.
    update banana_growth_private.ratings set state='rejected' where buyer_id=actor and listing_id=p_listing;
    return jsonb_build_object('ok',true);
  elsif p_action='watches' then
    select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (
      select w.listing_id,x.title,x.id is not null as available
      from banana_growth_private.watches w
      left join public.listings x on x.id=w.listing_id and x.banana_published and not x.hidden
        and x.banana_review_state='approved' and not x.sold and x.seller_id<>actor
        and banana_growth_private.active_account(x.seller_id) and banana_growth_private.unblocked(actor,x.seller_id)
      where w.watcher_id=actor order by w.created_at desc limit 50
    ) q;
    return result;
  elsif p_action='alerts' then
    select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (
      select w.listing_id,x.title,w.baseline as previous_price,x.price as current_price
      from banana_growth_private.watches w join public.listings x on x.id=w.listing_id
      where w.watcher_id=actor and x.banana_published and not x.hidden and x.banana_review_state='approved' and not x.sold
        and x.price < w.baseline and x.seller_id<>actor
        and banana_growth_private.active_account(x.seller_id) and banana_growth_private.unblocked(actor,x.seller_id)
      order by w.created_at desc limit 50
    ) q;
    return result;
  end if;

  select * into l from public.listings x where x.id=p_listing and x.banana_published and not x.hidden
    and x.banana_review_state='approved' and banana_growth_private.active_account(x.seller_id);
  if not found or (actor is not null and not banana_growth_private.unblocked(actor,l.seller_id)) then
    raise exception 'Unavailable' using errcode='42501';
  end if;
  if p_action='view' then
    if actor=l.seller_id then return jsonb_build_object('ok',false); end if;
    perform pg_advisory_xact_lock(hashtextextended('growth-view/'||actor::text,0));
    delete from banana_growth_private.views where viewer_id=actor and day < today-29;
    if (select count(*) from banana_growth_private.views where viewer_id=actor and day=today)>=100 then
      return jsonb_build_object('ok',false);
    end if;
    insert into banana_growth_private.views(listing_id,viewer_id,day) values(l.id,actor,today) on conflict do nothing;
    return jsonb_build_object('ok',found);
  elsif p_action='watch' then
    if actor=l.seller_id or l.sold or l.price is null or l.price<0 then raise exception 'Unavailable' using errcode='42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended('growth-watch/'||actor::text,0));
    if (select count(*) from banana_growth_private.watches where watcher_id=actor)>=50
      and not exists(select 1 from banana_growth_private.watches where watcher_id=actor and listing_id=l.id) then
      raise exception 'Watch limit reached' using errcode='42501';
    end if;
    insert into banana_growth_private.watches(listing_id,watcher_id,baseline) values(l.id,actor,l.price) on conflict do nothing;
    return jsonb_build_object('ok',true);
  elsif p_action='ack' then
    if l.sold or p_price is null or p_price<>l.price then raise exception 'Unavailable' using errcode='42501'; end if;
    update banana_growth_private.watches set baseline=l.price where listing_id=l.id and watcher_id=actor and baseline>l.price;
    return jsonb_build_object('ok',found);
  elsif p_action='rate' then
    if p_stars is null or p_stars not between 1 and 5 or actor=l.seller_id
      or not banana_growth_private.interacted(l.id,actor,l.seller_id) then
      raise exception 'Unavailable' using errcode='42501';
    end if;
    insert into banana_growth_private.ratings(listing_id,buyer_id,seller_id,stars)
      values(l.id,actor,l.seller_id,p_stars) on conflict do nothing;
    return jsonb_build_object('ok',found);
  end if;

  -- Only aggregate metrics. Rating counts distinct buyers, not listings.
  select count(*) into v_count from banana_growth_private.views v
    where v.listing_id=l.id and v.day>=today-29 and banana_growth_private.active_account(v.viewer_id)
      and banana_growth_private.unblocked(v.viewer_id,l.seller_id);
  select count(*),round(avg(x.buyer_average),1) into review_count,review_average from (
    select r.buyer_id,avg(r.stars) as buyer_average from banana_growth_private.ratings r
      join public.listings x on x.id=r.listing_id and x.seller_id=r.seller_id
      where r.seller_id=l.seller_id and r.state='approved'
        and x.banana_published and not x.hidden and x.banana_review_state='approved'
        and banana_growth_private.active_account(r.buyer_id)
        and banana_growth_private.unblocked(r.buyer_id,r.seller_id)
        and banana_growth_private.interacted(r.listing_id,r.buyer_id,r.seller_id)
      group by r.buyer_id
  ) x;
  -- One observation per distinct buyer, first actual reply after buyer's first message.
  -- Coarse 15-minute bins reduce precision of individual interaction timing.
  with first_buyer as (
    select c.id,c.buyer_id,min(m.created_at) as first_at from public.chats c
    join public.listings x on x.id=c.listing_id and x.seller_id=c.seller_id
    join public.messages m on m.chat_id=c.id and m.sender_id=c.buyer_id
    where c.seller_id=l.seller_id and c.buyer_id<>c.seller_id
      and x.banana_published and not x.hidden and x.banana_review_state='approved'
      and banana_growth_private.active_account(c.buyer_id) and banana_growth_private.unblocked(c.buyer_id,c.seller_id)
    group by c.id,c.buyer_id
  ), earliest as (
    select distinct on (buyer_id) id,buyer_id,first_at from first_buyer order by buyer_id,first_at,id
  ), replies as (
    select b.buyer_id, min(extract(epoch from (m.created_at-b.first_at))/60) as minutes
      from earliest b join public.messages m on m.chat_id=b.id and m.sender_id=l.seller_id and m.created_at>=b.first_at
      group by b.buyer_id
  )
  select count(*),ceil(percentile_cont(0.5) within group(order by minutes)/15)*15 into reply_count,reply_median from replies;
  if actor is not null then
    select exists(select 1 from banana_growth_private.watches w where w.watcher_id=actor and w.listing_id=l.id) into my_watch;
    select r.state into my_rating from banana_growth_private.ratings r where r.buyer_id=actor and r.listing_id=l.id;
    eligible := actor<>l.seller_id and my_rating is null and public.banana_marketplace_rules_accepted()
      and banana_growth_private.interacted(l.id,actor,l.seller_id);
  end if;
  return jsonb_build_object('views_30_days',v_count,
    'rating_average',case when review_count>=3 then review_average end,
    'rating_buyers',case when review_count>=3 then review_count end,
    'response_minutes',case when reply_count>=5 then reply_median end,
    'can_rate',eligible,'my_rating',my_rating,'watching',my_watch);
end;
$$;
revoke all on function banana_growth_private.dispatch(text,uuid,integer,numeric,uuid,boolean) from public,anon,authenticated;
grant execute on function banana_growth_private.dispatch(text,uuid,integer,numeric,uuid,boolean) to anon,authenticated;

-- Single invoker entry point; the private dispatcher enforces each action.
create function public.banana_growth_metrics(p_action text,p_listing uuid default null,p_stars integer default null,p_price numeric default null,p_buyer uuid default null,p_approve boolean default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select banana_growth_private.dispatch(p_action,p_listing,p_stars,p_price,p_buyer,p_approve)
$$;
revoke all on function public.banana_growth_metrics(text,uuid,integer,numeric,uuid,boolean) from public,anon,authenticated;
grant execute on function public.banana_growth_metrics(text,uuid,integer,numeric,uuid,boolean) to anon,authenticated;

set local statement_timeout = '25s';
set local lock_timeout = '2s';
set local plpgsql.check_asserts=on;
insert into auth.users(id,aud,role,email,email_confirmed_at,raw_user_meta_data,created_at,updated_at) values
('050a97e5-baba-4aaa-8aaa-000000000001','authenticated','authenticated','growth-050a97e5-0@example.invalid',now(),'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now()),
('050a97e5-baba-4aaa-8aaa-000000000002','authenticated','authenticated','growth-050a97e5-1@example.invalid',now(),'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now()),
('050a97e5-baba-4aaa-8aaa-000000000003','authenticated','authenticated','growth-050a97e5-2@example.invalid',now(),'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now()),
('050a97e5-baba-4aaa-8aaa-000000000004','authenticated','authenticated','growth-050a97e5-3@example.invalid',now(),'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now()),
('050a97e5-baba-4aaa-8aaa-000000000005','authenticated','authenticated','growth-050a97e5-4@example.invalid',now(),'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now()),
('050a97e5-baba-4aaa-8aaa-000000000006','authenticated','authenticated','growth-050a97e5-5@example.invalid',now(),'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now()),
('050a97e5-baba-4aaa-8aaa-000000000007','authenticated','authenticated','growth-050a97e5-6@example.invalid',now(),'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now()),
('050a97e5-baba-4aaa-8aaa-000000000008','authenticated','authenticated','growth-050a97e5-7@example.invalid',now(),'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now()),
('050a97e5-baba-4aaa-8aaa-000000000009','authenticated','authenticated','growth-050a97e5-8@example.invalid',null,'{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb,now(),now());
insert into public.profiles(id,name,city) values ('050a97e5-baba-4aaa-8aaa-000000000001','Fictional growth 0','Bosaso'),('050a97e5-baba-4aaa-8aaa-000000000002','Fictional growth 1','Bosaso'),('050a97e5-baba-4aaa-8aaa-000000000003','Fictional growth 2','Bosaso'),('050a97e5-baba-4aaa-8aaa-000000000004','Fictional growth 3','Bosaso'),('050a97e5-baba-4aaa-8aaa-000000000005','Fictional growth 4','Bosaso'),('050a97e5-baba-4aaa-8aaa-000000000006','Fictional growth 5','Bosaso'),('050a97e5-baba-4aaa-8aaa-000000000007','Fictional growth 6','Bosaso'),('050a97e5-baba-4aaa-8aaa-000000000008','Fictional growth 7','Bosaso'),('050a97e5-baba-4aaa-8aaa-000000000009','Fictional growth 8','Bosaso');
insert into banana_private.account_legal_acceptance(user_id,terms_version,privacy_version,age_confirmed,capacity_confirmed) values ('050a97e5-baba-4aaa-8aaa-000000000001','2026-12-15','2026-12-15',true,true),('050a97e5-baba-4aaa-8aaa-000000000002','2026-12-15','2026-12-15',true,true),('050a97e5-baba-4aaa-8aaa-000000000003','2026-12-15','2026-12-15',true,true),('050a97e5-baba-4aaa-8aaa-000000000004','2026-12-15','2026-12-15',true,true),('050a97e5-baba-4aaa-8aaa-000000000005','2026-12-15','2026-12-15',true,true),('050a97e5-baba-4aaa-8aaa-000000000006','2026-12-15','2026-12-15',true,true),('050a97e5-baba-4aaa-8aaa-000000000007','2026-12-15','2026-12-15',true,true),('050a97e5-baba-4aaa-8aaa-000000000009','2026-12-15','2026-12-15',true,true);
insert into banana_private.marketplace_rules_acceptance(user_id,version) values ('050a97e5-baba-4aaa-8aaa-000000000001','2026-12'),('050a97e5-baba-4aaa-8aaa-000000000002','2026-12'),('050a97e5-baba-4aaa-8aaa-000000000003','2026-12'),('050a97e5-baba-4aaa-8aaa-000000000004','2026-12'),('050a97e5-baba-4aaa-8aaa-000000000005','2026-12'),('050a97e5-baba-4aaa-8aaa-000000000006','2026-12'),('050a97e5-baba-4aaa-8aaa-000000000007','2026-12'),('050a97e5-baba-4aaa-8aaa-000000000009','2026-12');
insert into banana_private.moderators(user_id) values ('050a97e5-baba-4aaa-8aaa-000000000007');
insert into public.listings(id,seller_id,title,description,price,city,category,sold,banana_published,hidden) values ('050a97e5-baba-4aaa-8aaa-000000000020','050a97e5-baba-4aaa-8aaa-000000000001','Fictional growth test','Rollback only',100,'Bosaso','Other',false,true,false);
update public.listings set banana_review_state='approved' where id='050a97e5-baba-4aaa-8aaa-000000000020';
insert into public.chats(id,listing_id,buyer_id,seller_id) values('050a97e5-baba-4aaa-8aaa-000000000030','050a97e5-baba-4aaa-8aaa-000000000020','050a97e5-baba-4aaa-8aaa-000000000002','050a97e5-baba-4aaa-8aaa-000000000001');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000002',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000002"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000030','050a97e5-baba-4aaa-8aaa-000000000002','Fictional buyer message',now()-interval '20 minutes');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000001',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000001"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000030','050a97e5-baba-4aaa-8aaa-000000000001','Fictional seller reply',now()-interval '10 minutes');
insert into public.chats(id,listing_id,buyer_id,seller_id) values('050a97e5-baba-4aaa-8aaa-000000000031','050a97e5-baba-4aaa-8aaa-000000000020','050a97e5-baba-4aaa-8aaa-000000000003','050a97e5-baba-4aaa-8aaa-000000000001');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000003',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000003"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000031','050a97e5-baba-4aaa-8aaa-000000000003','Fictional buyer message',now()-interval '20 minutes');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000001',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000001"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000031','050a97e5-baba-4aaa-8aaa-000000000001','Fictional seller reply',now()-interval '10 minutes');
insert into public.chats(id,listing_id,buyer_id,seller_id) values('050a97e5-baba-4aaa-8aaa-000000000032','050a97e5-baba-4aaa-8aaa-000000000020','050a97e5-baba-4aaa-8aaa-000000000004','050a97e5-baba-4aaa-8aaa-000000000001');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000004',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000004"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000032','050a97e5-baba-4aaa-8aaa-000000000004','Fictional buyer message',now()-interval '20 minutes');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000001',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000001"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000032','050a97e5-baba-4aaa-8aaa-000000000001','Fictional seller reply',now()-interval '10 minutes');
insert into public.chats(id,listing_id,buyer_id,seller_id) values('050a97e5-baba-4aaa-8aaa-000000000033','050a97e5-baba-4aaa-8aaa-000000000020','050a97e5-baba-4aaa-8aaa-000000000005','050a97e5-baba-4aaa-8aaa-000000000001');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000005',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000005"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000033','050a97e5-baba-4aaa-8aaa-000000000005','Fictional buyer message',now()-interval '20 minutes');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000001',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000001"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000033','050a97e5-baba-4aaa-8aaa-000000000001','Fictional seller reply',now()-interval '10 minutes');
insert into public.chats(id,listing_id,buyer_id,seller_id) values('050a97e5-baba-4aaa-8aaa-000000000034','050a97e5-baba-4aaa-8aaa-000000000020','050a97e5-baba-4aaa-8aaa-000000000006','050a97e5-baba-4aaa-8aaa-000000000001');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000006',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000006"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000034','050a97e5-baba-4aaa-8aaa-000000000006','Fictional buyer message',now()-interval '20 minutes');
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000001',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000001"}',true);
insert into public.messages(chat_id,sender_id,body,created_at) values ('050a97e5-baba-4aaa-8aaa-000000000034','050a97e5-baba-4aaa-8aaa-000000000001','Fictional seller reply',now()-interval '10 minutes');
reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{"role":"anon"}',true);
set local role anon;
do $test$ begin
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'views_30_days'='0'::jsonb;
begin perform public.banana_growth_metrics('view','050a97e5-baba-4aaa-8aaa-000000000020'); raise exception 'guest view unexpectedly permitted'; exception when insufficient_privilege then null; end;
begin perform public.banana_growth_metrics('watch','050a97e5-baba-4aaa-8aaa-000000000020'); raise exception 'guest watch unexpectedly permitted'; exception when insufficient_privilege then null; end;
begin perform count(*) from banana_growth_private.views; raise exception 'guest table read unexpectedly permitted'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000008',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000008"}',true);
set local role authenticated;
do $test$ begin
begin perform public.banana_growth_metrics('watch','050a97e5-baba-4aaa-8aaa-000000000020'); raise exception 'no rules watch unexpectedly permitted'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000009',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000009"}',true);
set local role authenticated;
do $test$ begin
begin perform public.banana_growth_metrics('view','050a97e5-baba-4aaa-8aaa-000000000020'); raise exception 'unconfirmed view unexpectedly permitted'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000001',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000001"}',true);
set local role authenticated;
do $test$ begin
assert public.banana_growth_metrics('view','050a97e5-baba-4aaa-8aaa-000000000020')->'ok' = 'false'::jsonb, 'view ok';
begin perform public.banana_growth_metrics('rate','050a97e5-baba-4aaa-8aaa-000000000020',5); raise exception 'seller self-rating unexpectedly permitted'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000002',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000002"}',true);
set local role authenticated;
do $test$ begin
assert public.banana_growth_metrics('view','050a97e5-baba-4aaa-8aaa-000000000020')->'ok' = 'true'::jsonb, 'view ok';
assert public.banana_growth_metrics('view','050a97e5-baba-4aaa-8aaa-000000000020')->'ok' = 'false'::jsonb, 'view ok';
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'views_30_days' = '1'::jsonb, 'stats views_30_days';
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'can_rate' = 'true'::jsonb, 'stats can_rate';
assert public.banana_growth_metrics('rate','050a97e5-baba-4aaa-8aaa-000000000020',5)->'ok' = 'true'::jsonb, 'rate ok';
assert public.banana_growth_metrics('rate','050a97e5-baba-4aaa-8aaa-000000000020',1)->'ok' = 'false'::jsonb, 'rate ok';
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'rating_average' = 'null'::jsonb, 'stats rating_average';
assert public.banana_growth_metrics('watch','050a97e5-baba-4aaa-8aaa-000000000020')->'ok' = 'true'::jsonb, 'watch ok';
assert public.banana_growth_metrics('watch','050a97e5-baba-4aaa-8aaa-000000000020')->'ok' = 'true'::jsonb, 'watch ok';
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'watching' = 'true'::jsonb, 'stats watching';
begin perform public.banana_growth_metrics('moderate_queue'); raise exception 'buyer moderation unexpectedly permitted'; exception when insufficient_privilege then null; end;
begin perform count(*) from banana_growth_private.watches; raise exception 'buyer raw access unexpectedly permitted'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000003',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000003"}',true);
set local role authenticated;
do $test$ begin
assert public.banana_growth_metrics('rate','050a97e5-baba-4aaa-8aaa-000000000020',4)->'ok' = 'true'::jsonb, 'rate ok';
assert public.banana_growth_metrics('alerts')='[]'::jsonb;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000004',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000004"}',true);
set local role authenticated;
do $test$ begin
assert public.banana_growth_metrics('rate','050a97e5-baba-4aaa-8aaa-000000000020',4)->'ok' = 'true'::jsonb, 'rate ok';
assert public.banana_growth_metrics('alerts')='[]'::jsonb;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000007',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000007"}',true);
set local role authenticated;
do $test$ begin
assert jsonb_array_length(public.banana_growth_metrics('moderate_queue'))=3;
assert public.banana_growth_metrics('moderate_rating','050a97e5-baba-4aaa-8aaa-000000000020',null,null,'050a97e5-baba-4aaa-8aaa-000000000002',true)->'ok'='true'::jsonb;
assert public.banana_growth_metrics('moderate_rating','050a97e5-baba-4aaa-8aaa-000000000020',null,null,'050a97e5-baba-4aaa-8aaa-000000000003',true)->'ok'='true'::jsonb;
assert public.banana_growth_metrics('moderate_rating','050a97e5-baba-4aaa-8aaa-000000000020',null,null,'050a97e5-baba-4aaa-8aaa-000000000004',true)->'ok'='true'::jsonb;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{"role":"anon"}',true);
set local role anon;
do $test$ begin
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'rating_buyers' = '3'::jsonb, 'stats rating_buyers';
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'rating_average' = '4.3'::jsonb, 'stats rating_average';
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'response_minutes' = '15'::jsonb, 'stats response_minutes';
end $test$;
reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{"role":"anon"}',true);
update public.listings set price=80 where id='050a97e5-baba-4aaa-8aaa-000000000020';
update public.listings set banana_review_state='approved' where id='050a97e5-baba-4aaa-8aaa-000000000020';
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000002',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000002"}',true);
set local role authenticated;
do $test$ begin
assert jsonb_array_length(public.banana_growth_metrics('alerts'))=1;
assert public.banana_growth_metrics('alerts')->0->'current_price'='80'::jsonb;
begin perform public.banana_growth_metrics('ack','050a97e5-baba-4aaa-8aaa-000000000020',null,99); raise exception 'stale price acknowledgement unexpectedly permitted'; exception when insufficient_privilege then null; end;
assert public.banana_growth_metrics('ack','050a97e5-baba-4aaa-8aaa-000000000020',null,80)->'ok' = 'true'::jsonb, 'ack ok';
assert public.banana_growth_metrics('alerts')='[]'::jsonb;
end $test$;
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000003',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000003"}',true);
set local role authenticated;
do $test$ begin
assert public.banana_growth_metrics('alerts')='[]'::jsonb;
assert public.banana_growth_metrics('watches')='[]'::jsonb;
end $test$;
reset role;
insert into public.banana_user_blocks(blocker_id,blocked_id) values ('050a97e5-baba-4aaa-8aaa-000000000001','050a97e5-baba-4aaa-8aaa-000000000002');
reset role;
select set_config('request.jwt.claim.sub','050a97e5-baba-4aaa-8aaa-000000000002',true),set_config('request.jwt.claims','{"role":"authenticated","sub":"050a97e5-baba-4aaa-8aaa-000000000002"}',true);
set local role authenticated;
do $test$ begin
begin perform public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020'); raise exception 'blocked stats unexpectedly permitted'; exception when insufficient_privilege then null; end;
assert public.banana_growth_metrics('watches')->0->'available'='false'::jsonb;
assert public.banana_growth_metrics('unwatch','050a97e5-baba-4aaa-8aaa-000000000020')->'ok' = 'true'::jsonb, 'unwatch ok';
end $test$;
reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{"role":"anon"}',true);
set local role anon;
do $test$ begin
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'rating_average' = 'null'::jsonb, 'stats rating_average';
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'response_minutes' = 'null'::jsonb, 'stats response_minutes';
assert public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020')->'views_30_days' = '0'::jsonb, 'stats views_30_days';
end $test$;
reset role;
update public.listings set hidden=true where id='050a97e5-baba-4aaa-8aaa-000000000020';
reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{"role":"anon"}',true);
set local role anon;
do $test$ begin
begin perform public.banana_growth_metrics('stats','050a97e5-baba-4aaa-8aaa-000000000020'); raise exception 'hidden listing stats unexpectedly permitted'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
rollback;
select 'rollback-only scenario passed' as result, to_regnamespace('banana_growth_private') is null as candidate_removed, not exists(select 1 from auth.users where id in ('050a97e5-baba-4aaa-8aaa-000000000001','050a97e5-baba-4aaa-8aaa-000000000002','050a97e5-baba-4aaa-8aaa-000000000003','050a97e5-baba-4aaa-8aaa-000000000004','050a97e5-baba-4aaa-8aaa-000000000005','050a97e5-baba-4aaa-8aaa-000000000006','050a97e5-baba-4aaa-8aaa-000000000007','050a97e5-baba-4aaa-8aaa-000000000008','050a97e5-baba-4aaa-8aaa-000000000009')) as fictional_accounts_removed, not exists(select 1 from public.listings where id='050a97e5-baba-4aaa-8aaa-000000000020') as fictional_listing_removed;
