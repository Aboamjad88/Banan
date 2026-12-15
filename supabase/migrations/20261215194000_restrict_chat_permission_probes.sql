begin;

-- A caller may check an existing conversation, or initiate contact as the
-- buyer of a seller with a publicly available listing. Arbitrary account
-- pairs must not reveal whether either account blocked the other.
create or replace function public.banana_chat_allowed(p_buyer uuid, p_seller uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) in (p_buyer, p_seller) and p_buyer <> p_seller
    and (
      exists (select 1 from public.chats c where c.buyer_id = p_buyer and c.seller_id = p_seller)
      or ((select auth.uid()) = p_buyer and exists (
        select 1 from public.listings l where l.seller_id = p_seller
          and l.banana_published and l.banana_review_state = 'approved' and not l.hidden
      ))
    )
    and not exists (
      select 1 from public.banana_user_blocks b
      where (b.blocker_id, b.blocked_id) in ((p_buyer, p_seller), (p_seller, p_buyer))
    ), false
  );
$$;

-- Serialize opening against listing removal or moderation changes.
create or replace function public.banana_open_chat(p_listing_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  buyer uuid := auth.uid();
  seller uuid;
  chat uuid;
begin
  if buyer is null then raise exception 'Sign in to chat' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_listing_id::text || '/' || buyer::text, 0));
  select l.seller_id into seller from public.listings l where l.id = p_listing_id
    and l.banana_published and l.banana_review_state = 'approved' and not l.hidden
    for share;
  if not found or not public.banana_chat_allowed(buyer, seller) then
    raise exception 'Chat unavailable' using errcode = '42501';
  end if;
  select c.id into chat from public.chats c
  where c.listing_id = p_listing_id and c.buyer_id = buyer and c.seller_id = seller
  order by c.id limit 1;
  if chat is null then
    insert into public.chats (listing_id, buyer_id, seller_id)
    values (p_listing_id, buyer, seller) returning id into chat;
  end if;
  return chat;
end;
$$;

alter policy banana_new_chat on public.chats with check (
  buyer_id = (select auth.uid()) and public.banana_chat_allowed(buyer_id, seller_id)
  and exists (
    select 1 from public.listings l where l.id = chats.listing_id
      and l.seller_id = chats.seller_id and l.banana_published
      and l.banana_review_state = 'approved' and not l.hidden
  )
);

revoke all on function public.banana_chat_allowed(uuid, uuid), public.banana_open_chat(uuid)
  from public, anon, authenticated;
grant execute on function public.banana_chat_allowed(uuid, uuid), public.banana_open_chat(uuid)
  to authenticated;
commit;
