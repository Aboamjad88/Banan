begin;

-- Reuse the existing identity-bound age and marketplace acceptance gate.
-- Preserve ownership checks, photo validation, moderation and RPC grants.
create or replace function public.banana_publish_native_listing(p_id uuid, p_photo_count integer)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  seller uuid := auth.uid();
  published boolean;
begin
  if seller is null or p_photo_count is null or p_photo_count not between 1 and 4 then
    raise exception 'Invalid listing or photo count' using errcode = '22023';
  end if;

  -- Earlier drafts may predate the current account eligibility requirement.
  -- Recheck before privileged publication or photo attachment.
  if not public.banana_marketplace_rules_accepted() then
    raise exception 'Accept the current marketplace rules before publishing' using errcode = '42501';
  end if;

  select l.banana_published into published from public.listings l
  where l.id = p_id and l.seller_id = seller for update;
  if not found then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;
  if published then return p_id; end if;

  -- Only attach server-verified JPEG paths in the seller's listing folder.
  if exists (
    select 1 from generate_series(0, p_photo_count - 1) as photo(position)
    where not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'photos'
        and o.name = seller::text || '/' || p_id::text || '/' || photo.position::text || '.jpg'
    )
  ) then
    raise exception 'One or more uploads are missing' using errcode = '22023';
  end if;

  insert into public.listing_photos (listing_id, path, position)
  select p_id, seller::text || '/' || p_id::text || '/' || photo.position::text || '.jpg', photo.position
  from generate_series(0, p_photo_count - 1) as photo(position);

  update public.listings set banana_published = true where id = p_id;
  return p_id;
end;
$$;

-- Price changes are moderated listing edits too. Preserve owners' ability to
-- mark a listing sold or remove it without accepting the new rules.
create or replace function banana_private.require_rules_for_listing_edits()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user = 'authenticated'
      and (new.title, new.description, new.city, new.category, new.price)
         is distinct from (old.title, old.description, old.city, old.category, old.price)
      and not public.banana_marketplace_rules_accepted() then
    raise exception 'Accept the current marketplace rules' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.banana_publish_native_listing(uuid, integer) from public, anon, authenticated;
grant execute on function public.banana_publish_native_listing(uuid, integer) to authenticated;
revoke all on function banana_private.require_rules_for_listing_edits() from public, anon, authenticated;

commit;
