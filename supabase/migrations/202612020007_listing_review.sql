begin;

alter table public.listings
  add column banana_review_state text not null default 'approved'
    check (banana_review_state in ('approved', 'pending', 'rejected')),
  add column banana_revision integer not null default 1;
alter table public.listings alter column banana_review_state set default 'pending';

-- Services and moderators can make review decisions. Marketplace edits send
-- the revised listing back to the queue.
create function banana_private.track_listing_review()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.banana_review_state := 'pending';
    new.banana_revision := 1;
  elsif (new.title, new.description, new.price, new.city, new.category)
       is distinct from (old.title, old.description, old.price, old.city, old.category) then
    new.banana_review_state := 'pending';
    new.banana_revision := old.banana_revision + 1;
  elsif current_user in ('authenticated', 'anon') then
    new.banana_review_state := old.banana_review_state;
    new.banana_revision := old.banana_revision;
  end if;

  if tg_op = 'UPDATE' and current_user in ('authenticated', 'anon') then
    new.banana_published := old.banana_published;
  end if;
  return new;
end;
$$;
revoke all on function banana_private.track_listing_review() from public, anon, authenticated;

create trigger banana_listing_review_state
before insert or update on public.listings
for each row execute function banana_private.track_listing_review();

drop policy banana_listing_visibility on public.listings;
create policy banana_listing_visibility
on public.listings as restrictive for select to anon, authenticated
using ((banana_published and banana_review_state = 'approved') or seller_id = (select auth.uid()));

alter table public.listing_photos enable row level security;
create policy banana_listing_photo_visibility
on public.listing_photos as restrictive for select to anon, authenticated
using (exists (select 1 from public.listings l where l.id = listing_photos.listing_id));

-- Only the validated publication RPC may attach JPEG metadata. Updates to an
-- approved listing cannot swap photos without returning to the review process.
revoke insert, update on public.listing_photos from public, anon, authenticated;

create or replace function public.banana_can_write_listing_photo(p_name text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  seller uuid := auth.uid();
  listing_folder text := split_part(p_name, '/', 2);
begin
  if seller is null or split_part(p_name, '/', 1) <> seller::text
      or listing_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or split_part(p_name, '/', 3) !~ '^[0-3]\.jpg$'
      or p_name <> seller::text || '/' || listing_folder || '/' || split_part(p_name, '/', 3) then
    return false;
  end if;

  -- This lock conflicts with publication (FOR UPDATE) and listing removal.
  perform 1 from public.listings where id = listing_folder::uuid and seller_id = seller
    and not banana_published for key share;
  return found;
end;
$$;

create table banana_private.listing_review_decisions (
  listing_id uuid not null,
  revision integer not null,
  approved boolean not null,
  moderator_id uuid not null,
  reviewed_at timestamptz not null default now(),
  primary key (listing_id, revision)
);

create function public.banana_pending_listings()
returns table (id uuid, title text, description text, city text, category text, price numeric, revision integer, paths text[])
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;

  return query
  select l.id, l.title::text, l.description::text, l.city::text, l.category::text, l.price::numeric,
    l.banana_revision, array(
      select p.path::text from public.listing_photos p where p.listing_id = l.id order by p.position limit 4
    )
  from public.listings l
  where l.banana_published and l.banana_review_state = 'pending'
  order by l.created_at, l.id limit 50;
end;
$$;

create function public.banana_review_listing(p_id uuid, p_revision integer, p_approve boolean)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  if p_approve is null then raise exception 'Review decision is required' using errcode = '22023'; end if;

  if p_approve and not exists (
    select 1 from public.listing_photos p join storage.objects o
      on o.bucket_id = 'photos' and o.name = p.path
    where p.listing_id = p_id
  ) then
    raise exception 'A listing needs a photo before approval' using errcode = '22023';
  end if;

  update public.listings
  set banana_review_state = case when p_approve then 'approved' else 'rejected' end
  where id = p_id and banana_published and banana_review_state = 'pending' and banana_revision = p_revision;
  if not found then return false; end if;
  insert into banana_private.listing_review_decisions (listing_id, revision, approved, moderator_id)
  values (p_id, p_revision, p_approve, auth.uid());
  return true;
end;
$$;

create or replace function public.banana_open_chat(p_listing_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  buyer uuid := auth.uid();
  seller uuid;
  chat uuid;
begin
  if buyer is null then raise exception 'Sign in to chat' using errcode = '42501'; end if;
  select l.seller_id into seller from public.listings l where l.id = p_listing_id
    and l.banana_published and l.banana_review_state = 'approved' for key share;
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

drop policy banana_new_chat on public.chats;
create policy banana_new_chat on public.chats as restrictive
for insert to authenticated
with check (
  buyer_id = (select auth.uid()) and public.banana_chat_allowed(buyer_id, seller_id)
  and exists (
    select 1 from public.listings l
    where l.id = chats.listing_id and l.seller_id = chats.seller_id
      and l.banana_published and l.banana_review_state = 'approved'
  )
);

revoke all on function public.banana_pending_listings() from public, anon, authenticated;
revoke all on function public.banana_review_listing(uuid, integer, boolean) from public, anon, authenticated;
grant execute on function public.banana_pending_listings() to authenticated;
grant execute on function public.banana_review_listing(uuid, integer, boolean) to authenticated;

commit;
