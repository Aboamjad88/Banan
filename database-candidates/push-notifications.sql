-- Candidate only. Do not apply until explicitly approved for Banana-Test.
begin;
create schema banana_push_private;
revoke all on schema banana_push_private from public, anon, authenticated;
-- Stage enrollment is closed until the owner authorizes a specific tester.
create table banana_push_private.test_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table banana_push_private.test_accounts enable row level security;
create table banana_push_private.devices (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id uuid not null references auth.sessions(id) on delete cascade,
  token text not null unique check (length(token) <= 256),
  language text not null check (language in ('en','so')),
  updated_at timestamptz not null default now()
);
create table banana_push_private.outbox (
  id bigint generated always as identity primary key,
  recipient uuid not null references auth.users(id) on delete cascade,
  actor uuid references auth.users(id) on delete cascade,
  kind text not null check (kind in ('message','approved','price_drop','sold')),
  listing_id uuid not null references public.listings(id) on delete cascade,
  message_id uuid references public.messages(id) on delete cascade,
  listing_revision integer,
  created_at timestamptz not null default now(),
  state text not null default 'pending' check (state in ('pending','claimed','sent','failed','skipped')),
  claimed_at timestamptz,
  device_session uuid,
  device_updated_at timestamptz,
  ticket text,
  receipt_state text check (receipt_state in ('accepted','failed'))
);
create unique index push_listing_event_once on banana_push_private.outbox(recipient,kind,listing_id,listing_revision) where kind<>'message';
create index push_pending on banana_push_private.outbox(id) where state='pending';
alter table banana_push_private.devices enable row level security;
alter table banana_push_private.outbox enable row level security;
revoke all on all tables in schema banana_push_private from public,anon,authenticated;

-- Explicit opt-in, verified account and session. Only the most recent device
-- per account is supported in this first candidate.
create function banana_push_private.set_device(p_enabled boolean,p_token text,p_language text)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); s uuid := (auth.jwt()->>'session_id')::uuid;
begin
  if u is null or s is null then raise exception 'Unavailable' using errcode='42501'; end if;
  if p_enabled is false then
    delete from banana_push_private.devices where user_id=u and session_id=s;
    return true;
  end if;
  if p_enabled is distinct from true or p_token is null or
    p_token !~ '^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]{10,200}\]$' or
    p_language not in ('en','so') or p_language is null or
    not banana_growth_private.active_account(u) or
    not exists(select 1 from banana_push_private.test_accounts a where a.user_id=u) or
    not exists(select 1 from auth.sessions a where a.id=s and a.user_id=u and (a.not_after is null or a.not_after>now()))
  then raise exception 'Unavailable' using errcode='42501'; end if;
  -- A token can never remain registered to two accounts on a shared device.
  perform pg_advisory_xact_lock(hashtextextended('banana-push/'||p_token,0));
  delete from banana_push_private.devices where token=p_token and user_id<>u;
  insert into banana_push_private.devices(user_id,session_id,token,language)
  values(u,s,p_token,p_language) on conflict(user_id) do update
  set session_id=excluded.session_id,token=excluded.token,language=excluded.language,updated_at=now();
  return true;
end $$;
revoke all on function banana_push_private.set_device(boolean,text,text) from public,anon,authenticated;
grant usage on schema banana_push_private to authenticated;
grant execute on function banana_push_private.set_device(boolean,text,text) to authenticated;
create function public.banana_push_set_device(p_enabled boolean,p_token text default null,p_language text default 'en')
returns boolean language sql security invoker set search_path='' as $$
  select banana_push_private.set_device(p_enabled,p_token,p_language)
$$;
revoke all on function public.banana_push_set_device(boolean,text,text) from public,anon,authenticated;
grant execute on function public.banana_push_set_device(boolean,text,text) to authenticated;

create function banana_push_private.queue_message() returns trigger
language plpgsql security definer set search_path='' as $$
declare c public.chats%rowtype; recipient uuid;
begin
  select * into c from public.chats where id=new.chat_id;
  if new.sender_id=c.buyer_id then recipient:=c.seller_id;
  elsif new.sender_id=c.seller_id then recipient:=c.buyer_id;
  else return new; end if;
  if recipient<>new.sender_id and banana_growth_private.unblocked(recipient,new.sender_id)
    and banana_growth_private.active_account(recipient)
    and exists(select 1 from banana_push_private.devices d where d.user_id=recipient)
  then
    insert into banana_push_private.outbox(recipient,actor,kind,listing_id,message_id)
      values(recipient,new.sender_id,'message',c.listing_id,new.id);
  end if;
  return new;
exception when others then
  raise warning 'Banana push message queue unavailable';
  return new;
end $$;
create trigger banana_push_message after insert on public.messages
for each row execute function banana_push_private.queue_message();

create function banana_push_private.queue_listing() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.banana_published and not new.hidden and new.banana_review_state='approved' then
    if old.banana_review_state is distinct from 'approved' and not new.sold then
      insert into banana_push_private.outbox(recipient,kind,listing_id,listing_revision)
      select new.seller_id,'approved',new.id,new.banana_revision from banana_push_private.devices d where d.user_id=new.seller_id on conflict do nothing;
    end if;
    if new.sold and not old.sold then
      insert into banana_push_private.outbox(recipient,actor,kind,listing_id,listing_revision)
      select f.user_id,new.seller_id,'sold',new.id,new.banana_revision
      from public.favorites f join banana_push_private.devices d on d.user_id=f.user_id
      where f.listing_id=new.id and f.user_id<>new.seller_id
        and banana_growth_private.unblocked(f.user_id,new.seller_id) on conflict do nothing;
    elsif not new.sold and (new.price<old.price or old.banana_review_state is distinct from 'approved' or not old.banana_published) then
      insert into banana_push_private.outbox(recipient,actor,kind,listing_id,listing_revision)
      select w.watcher_id,new.seller_id,'price_drop',new.id,new.banana_revision
      from banana_growth_private.watches w join banana_push_private.devices d on d.user_id=w.watcher_id
      where w.listing_id=new.id and w.watcher_id<>new.seller_id and new.price<w.baseline
        and banana_growth_private.unblocked(w.watcher_id,new.seller_id) on conflict do nothing;
    end if;
  end if;
  return new;
exception when others then
  raise warning 'Banana push listing queue unavailable';
  return new;
end $$;
create trigger banana_push_listing after update on public.listings
for each row execute function banana_push_private.queue_listing();
revoke all on function banana_push_private.queue_message() from public,anon,authenticated;
revoke all on function banana_push_private.queue_listing() from public,anon,authenticated;

-- Trusted worker only. Recheck eligibility and block status at dispatch.
-- At most one attempt per event until receipt/retry reconciliation is implemented.
create function public.banana_push_claim()
returns table(event_id bigint,token text,language text,kind text)
language sql security definer set search_path='' as $$
  with picked as (
    select q.id from banana_push_private.outbox q
    where q.state='pending' and q.created_at>now()-interval '15 minutes'
    order by q.id limit 50 for update skip locked
  ), claimed as (
    update banana_push_private.outbox q set state='claimed',claimed_at=now(),
      device_session=d.session_id,device_updated_at=d.updated_at
    from picked p left join banana_push_private.outbox item on item.id=p.id
      left join banana_push_private.devices d on d.user_id=item.recipient
    where q.id=p.id returning q.*
  )
  select q.id,d.token,d.language,q.kind
  from claimed q join banana_push_private.devices d on d.user_id=q.recipient
    and d.session_id=q.device_session and d.updated_at=q.device_updated_at
    join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id
    join public.listings l on l.id=q.listing_id
  where d.updated_at<=q.created_at
    and (s.not_after is null or s.not_after>now())
    and banana_growth_private.active_account(q.recipient)
    and exists(select 1 from banana_push_private.test_accounts a where a.user_id=q.recipient)
    and (q.actor is null or (banana_growth_private.active_account(q.actor)
      and banana_growth_private.unblocked(q.recipient,q.actor)))
    and (q.kind='message' or q.listing_revision=l.banana_revision)
    and (q.kind='message' and exists(select 1 from public.messages m where m.id=q.message_id
      and not exists(select 1 from public.banana_message_reads r where r.user_id=q.recipient and r.message_id=m.id))
      or q.kind='approved' and l.seller_id=q.recipient and l.banana_review_state='approved' and l.banana_published and not l.hidden
      or q.kind='sold' and l.sold and l.banana_published and not l.hidden and l.banana_review_state='approved'
        and exists(select 1 from public.favorites f where f.user_id=q.recipient and f.listing_id=l.id)
      or q.kind='price_drop' and not l.sold and l.banana_published and not l.hidden and l.banana_review_state='approved'
        and exists(select 1 from banana_growth_private.watches w where w.watcher_id=q.recipient and w.listing_id=l.id and l.price<w.baseline));
$$;
revoke all on function public.banana_push_claim() from public,anon,authenticated;
grant execute on function public.banana_push_claim() to service_role;
-- Store only provider ticket IDs, never provider error messages or token copies.
create function public.banana_push_finish(p_id bigint,p_ticket text,p_invalid boolean default false)
returns void language plpgsql security definer set search_path='' as $$
declare q banana_push_private.outbox%rowtype;
begin
  update banana_push_private.outbox set state=case when p_ticket is null then 'failed' else 'sent' end,
    ticket=p_ticket where id=p_id and state='claimed'
    and (p_ticket is null or (length(p_ticket)<=128 and p_ticket ~ '^[A-Za-z0-9_-]+$'))
    returning * into q;
  if found and p_invalid and p_ticket is null then
    delete from banana_push_private.devices where user_id=q.recipient and session_id=q.device_session
      and updated_at=q.device_updated_at;
  end if;
end $$;
create function public.banana_push_receipts()
returns table(event_id bigint,ticket text) language sql security definer set search_path='' as $$
  select q.id,q.ticket from banana_push_private.outbox q
  where q.state='sent' and q.receipt_state is null and q.ticket is not null
    and q.claimed_at between now()-interval '23 hours' and now()-interval '15 minutes'
  order by q.claimed_at limit 100
$$;
create function public.banana_push_receipt(p_id bigint,p_accepted boolean,p_invalid boolean default false)
returns void language plpgsql security definer set search_path='' as $$
declare q banana_push_private.outbox%rowtype;
begin
  if p_accepted is null then return; end if;
  update banana_push_private.outbox set receipt_state=case when p_accepted then 'accepted' else 'failed' end
  where id=p_id and state='sent' and receipt_state is null returning * into q;
  if found and not p_accepted and p_invalid then
    delete from banana_push_private.devices where user_id=q.recipient and session_id=q.device_session
      and updated_at=q.device_updated_at;
  end if;
end $$;
revoke all on function public.banana_push_finish(bigint,text,boolean) from public,anon,authenticated;
revoke all on function public.banana_push_receipts() from public,anon,authenticated;
revoke all on function public.banana_push_receipt(bigint,boolean,boolean) from public,anon,authenticated;
grant execute on function public.banana_push_finish(bigint,text,boolean) to service_role;
grant execute on function public.banana_push_receipts() to service_role;
grant execute on function public.banana_push_receipt(bigint,boolean,boolean) to service_role;
commit;
