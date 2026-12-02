begin;

-- Existing hidden listings stay off the public feed, including through RPCs.
create policy banana_hide_legacy_listings on public.listings as restrictive
for select to anon, authenticated
using (not hidden or seller_id = (select auth.uid()));

create function banana_private.protect_listing_state()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      new.banana_published := false;
      new.hidden := false;
    elsif new.hidden is distinct from old.hidden then
      raise exception 'Listing visibility is managed by moderation' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function banana_private.protect_listing_state() from public, anon, authenticated;
create trigger banana_protect_listing_state
before insert or update on public.listings
for each row execute function banana_private.protect_listing_state();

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
    and l.banana_published and l.banana_review_state = 'approved' and not l.hidden;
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

create policy banana_no_new_chats_on_hidden_listings on public.chats as restrictive
for insert to authenticated
with check (exists (select 1 from public.listings l where l.id = chats.listing_id and not l.hidden));

create index banana_listing_photos_path_idx on public.listing_photos (path);

-- Consult only attached photo metadata. The folder must match the listing's
-- owner and ID, even for metadata written before native draft uploads.
create function banana_private.can_sign_listing_photo(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.listing_photos p join public.listings l on l.id = p.listing_id
    where p.path = p_name
      and p_name like l.seller_id::text || '/' || l.id::text || '/%'
      and (
        l.seller_id = (select auth.uid())
        or (l.banana_published and not l.hidden and l.banana_review_state = 'approved')
        or (l.banana_published and l.banana_review_state = 'pending' and exists (
          select 1 from banana_private.moderators m where m.user_id = (select auth.uid())
        ))
      )
  );
$$;
revoke all on function banana_private.can_sign_listing_photo(text) from public, anon, authenticated;
grant execute on function banana_private.can_sign_listing_photo(text) to anon, authenticated;

-- Banana-Test has no permissive Storage policy for this bucket. Keep the
-- restrictive checks from 001/010 and add their matching upload permission.
create policy banana_insert_draft_photo on storage.objects for insert to authenticated
with check (bucket_id = 'photos');

create policy banana_sign_listing_photo on storage.objects for select to anon, authenticated
using (bucket_id = 'photos');

-- Storage uses SELECT for signing and for listing bucket contents. Limit it
-- to signing even if a broader permissive policy is present somewhere else.
create policy banana_only_sign_visible_photos on storage.objects as restrictive
for select to anon, authenticated using (
  bucket_id <> 'photos' or (
    storage.allow_any_operation(array['object.sign', 'object.sign_many'])
    and banana_private.can_sign_listing_photo(name)
  )
);

-- User clients upload fresh files. The cleanup worker owns deletion.
create policy banana_no_photo_updates on storage.objects as restrictive
for update to anon, authenticated using (bucket_id <> 'photos') with check (bucket_id <> 'photos');
create policy banana_no_photo_deletes on storage.objects as restrictive
for delete to anon, authenticated using (bucket_id <> 'photos');

commit;
