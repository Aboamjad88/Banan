begin;

create table public.banana_user_blocks (
  blocker_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.banana_user_blocks enable row level security;
revoke all on public.banana_user_blocks from public, anon, authenticated;
grant select, insert, delete on public.banana_user_blocks to authenticated;
create policy banana_manage_own_blocks on public.banana_user_blocks to authenticated
using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));

create function public.banana_chat_allowed(p_buyer uuid, p_seller uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.uid()) in (p_buyer, p_seller) and p_buyer <> p_seller and not exists (
    select 1 from public.banana_user_blocks b
    where (b.blocker_id, b.blocked_id) in ((p_buyer, p_seller), (p_seller, p_buyer))
  ), false);
$$;

revoke all on public.chats, public.messages from public, anon;
alter table public.chats enable row level security;
alter table public.messages enable row level security;

create policy banana_visible_chat on public.chats as restrictive
for select to authenticated
using (public.banana_chat_allowed(buyer_id, seller_id));

create policy banana_new_chat on public.chats as restrictive
for insert to authenticated
with check (
  buyer_id = (select auth.uid()) and public.banana_chat_allowed(buyer_id, seller_id)
  and exists (
    select 1 from public.listings l
    where l.id = chats.listing_id and l.seller_id = chats.seller_id and l.banana_published
  )
);

create policy banana_visible_messages on public.messages as restrictive
for select to authenticated
using (exists (select 1 from public.chats c where c.id = chat_id));

create policy banana_send_only_as_self on public.messages as restrictive
for insert to authenticated
with check (
  sender_id = (select auth.uid()) and exists (select 1 from public.chats c where c.id = chat_id)
);

create function public.banana_open_chat(p_listing_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  buyer uuid := auth.uid();
  seller uuid;
  chat uuid;
begin
  if buyer is null then raise exception 'Sign in to chat' using errcode = '42501'; end if;
  select l.seller_id into seller from public.listings l where l.id = p_listing_id and l.banana_published;
  if not public.banana_chat_allowed(buyer, seller) then
    raise exception 'Chat unavailable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_listing_id::text || '/' || buyer::text, 0));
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

revoke all on function public.banana_chat_allowed(uuid, uuid) from public, anon, authenticated;
revoke all on function public.banana_open_chat(uuid) from public, anon, authenticated;
grant execute on function public.banana_chat_allowed(uuid, uuid) to authenticated;
grant execute on function public.banana_open_chat(uuid) to authenticated;

commit;
