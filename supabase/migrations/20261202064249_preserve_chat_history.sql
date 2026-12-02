begin;

-- Listing removal archives the conversation. Account deletion still follows
-- the participant foreign keys to auth.users.
alter table public.chats
  alter column listing_id drop not null,
  drop constraint if exists chats_listing_id_fkey,
  add constraint chats_listing_id_fkey foreign key (listing_id)
    references public.listings (id) on delete set null;

alter policy banana_send_only_as_self on public.messages
with check (
  sender_id = (select auth.uid())
  and exists (select 1 from public.chats c where c.id = chat_id and c.listing_id is not null)
);

-- Serialize sending against the FK update that archives a conversation.
create function banana_private.require_open_conversation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.chats c
  where c.id = new.chat_id and c.listing_id is not null
    and public.banana_chat_allowed(c.buyer_id, c.seller_id)
  for no key update;
  if not found then
    raise exception 'This conversation is read-only' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function banana_private.require_open_conversation() from public, anon, authenticated;

create trigger banana_require_open_conversation
before insert on public.messages
for each row execute function banana_private.require_open_conversation();

-- The predicate runs from the INSERT trigger. The preview routine remains
-- callable by its existing trigger after direct execution is revoked.
alter function public.update_chat_preview() set search_path = '';
revoke all on function public.update_chat_preview() from public, anon, authenticated;

commit;
