begin;

alter table public.listings add column banana_published boolean not null default true;

create policy banana_listing_visibility
on public.listings as restrictive for select to anon, authenticated
using (banana_published or seller_id = (select auth.uid()));

create function public.banana_publish_native_listing(p_id uuid, p_photo_count integer)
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

create function public.banana_reap_listing_drafts()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.listings l where l.id in (
    select d.id from public.listings d
    where not d.banana_published and d.created_at < now() - interval '1 day'
    order by d.created_at
    limit 100 for update skip locked
  );
$$;

revoke all on function public.banana_publish_native_listing(uuid, integer) from public, anon, authenticated;
revoke all on function public.banana_reap_listing_drafts() from public, anon, authenticated;
grant execute on function public.banana_publish_native_listing(uuid, integer) to authenticated;
grant execute on function public.banana_reap_listing_drafts() to service_role;

commit;
