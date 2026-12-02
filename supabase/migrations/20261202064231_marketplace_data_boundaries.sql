begin;

-- Marketplace policies stay bounded even if the pre-existing project has
-- broader permissive policies on these tables.
alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;
alter table public.favorites enable row level security;

revoke insert, update, delete on public.profiles, public.listings from public, anon;
revoke all on public.private_profiles, public.favorites from public, anon;
revoke insert on public.reports from public, anon;
revoke delete on public.listing_photos from public, anon, authenticated;

create policy banana_private_profile_owner on public.private_profiles as restrictive to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy banana_favorite_owner on public.favorites as restrictive to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy banana_insert_own_profile on public.profiles as restrictive
for insert to authenticated with check (id = (select auth.uid()));
create policy banana_update_own_profile on public.profiles as restrictive
for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy banana_delete_own_profile on public.profiles as restrictive
for delete to authenticated using (id = (select auth.uid()));

create policy banana_insert_own_listing on public.listings as restrictive
for insert to authenticated with check (seller_id = (select auth.uid()));
create policy banana_update_own_listing on public.listings as restrictive
for update to authenticated using (seller_id = (select auth.uid())) with check (seller_id = (select auth.uid()));
create policy banana_delete_own_listing on public.listings as restrictive
for delete to authenticated using (seller_id = (select auth.uid()));

-- Remove unmatched privileges while keeping legacy chat-summary triggers
-- that update chats when a message is sent.
revoke update, delete on public.messages from authenticated;
revoke delete on public.chats from authenticated;
create policy banana_update_participant_chat on public.chats as restrictive for update to authenticated
using (public.banana_chat_allowed(buyer_id, seller_id))
with check (public.banana_chat_allowed(buyer_id, seller_id));

create function banana_private.preserve_chat_identity()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and (new.id, new.buyer_id, new.seller_id) is distinct from (old.id, old.buyer_id, old.seller_id) then
    raise exception 'Conversation membership cannot be changed' using errcode = '42501';
  end if;
  -- Listing removal may clear the FK through a cascading SET NULL action.
  if current_user = 'authenticated' and new.listing_id is distinct from old.listing_id
     and not (new.listing_id is null and pg_trigger_depth() > 1) then
    raise exception 'Conversation listing cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function banana_private.preserve_chat_identity() from public, anon, authenticated;
create trigger banana_preserve_chat_identity before update on public.chats
for each row execute function banana_private.preserve_chat_identity();

create policy banana_message_body on public.messages as restrictive for insert to authenticated
with check (body is not null and body ~ '[^[:space:]]' and char_length(body) <= 2000);

create index if not exists banana_messages_latest_idx on public.messages (chat_id, created_at desc, id desc);

-- Derive previews from actual messages. Conversation summary columns may be
-- populated differently by older installations and are not evidence of a send.
create function public.banana_inbox(p_limit integer default 100)
returns table (id uuid, listing_id uuid, buyer_id uuid, seller_id uuid, last_text text, last_sender uuid, last_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.listing_id, c.buyer_id, c.seller_id, latest.body::text, latest.sender_id, latest.created_at::timestamptz
  from public.chats c
  left join lateral (
    select m.body, m.sender_id, m.created_at
    from public.messages m where m.chat_id = c.id
    order by m.created_at desc, m.id desc
    limit 1
  ) latest on true
  where (select auth.uid()) in (c.buyer_id, c.seller_id)
  order by latest.created_at desc nulls last, c.id
  limit least(300, greatest(1, coalesce(p_limit, 100)));
$$;
revoke all on function public.banana_inbox(integer) from public, anon, authenticated;
grant execute on function public.banana_inbox(integer) to authenticated;

create function banana_private.capture_listing_report()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.reason is null or new.reason not in ('scam', 'inappropriate', 'prohibited', 'spam', 'other')
      or char_length(coalesce(new.details, '')) > 500 then
    raise exception 'Invalid listing report' using errcode = '22023';
  end if;
  select l.title into new.listing_title from public.listings l
  where l.id = new.listing_id and l.seller_id = new.reported_seller_id
    and l.banana_published and l.banana_review_state = 'approved';
  if not found then
    raise exception 'This listing is unavailable for reporting' using errcode = 'P0002';
  end if;
  return new;
end;
$$;
revoke all on function banana_private.capture_listing_report() from public, anon, authenticated;
create trigger banana_capture_listing_report before insert on public.reports
for each row execute function banana_private.capture_listing_report();

commit;
