begin;

create schema if not exists banana_private;
revoke all on schema banana_private from public, anon, authenticated;

create table banana_private.photo_cleanup_jobs (
  listing_id uuid primary key,
  seller_id uuid not null,
  attempt integer not null default 0,
  available_at timestamptz not null default now(),
  completed_at timestamptz
);

create index photo_cleanup_jobs_due
  on banana_private.photo_cleanup_jobs (available_at, listing_id)
  where completed_at is null;

create function banana_private.track_listing_lifecycle()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    insert into banana_private.photo_cleanup_jobs (listing_id, seller_id)
    values (old.id, old.seller_id);
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id or new.seller_id is distinct from old.seller_id then
      raise exception 'Listing identity cannot be changed' using errcode = '23514';
    end if;
    return new;
  end if;

  if exists (select 1 from banana_private.photo_cleanup_jobs where listing_id = new.id) then
    raise exception 'Listing ID was previously removed' using errcode = '23505';
  end if;
  return new;
end;
$$;

create trigger banana_track_listing_lifecycle
before insert or update of id, seller_id or delete on public.listings
for each row execute function banana_private.track_listing_lifecycle();

-- Serialize authenticated photo writes against deletion of the parent listing.
-- Keep existing permissive Storage policies in effect.
create function public.banana_can_write_listing_photo(p_name text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  seller uuid := auth.uid();
  listing_folder text := split_part(p_name, '/', 2);
begin
  if seller is null or split_part(p_name, '/', 1) <> seller::text
      or listing_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or split_part(p_name, '/', 3) = '' then
    return false;
  end if;
  perform 1 from public.listings
  where id = listing_folder::uuid and seller_id = seller
  for key share;
  return found;
end;
$$;

create policy banana_photo_insert_requires_listing
on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'photos' or public.banana_can_write_listing_photo(name));

create policy banana_photo_update_requires_listing
on storage.objects as restrictive for update to authenticated
using (true)
with check (bucket_id <> 'photos' or public.banana_can_write_listing_photo(name));

create function public.banana_claim_photo_cleanup()
returns table (listing_id uuid, attempt integer, paths text[])
language sql security definer set search_path = ''
as $$
  with due as (
    select j.listing_id
    from banana_private.photo_cleanup_jobs j
    where j.completed_at is null and j.available_at <= now()
    order by j.available_at, j.listing_id
    limit 5 for update skip locked
  ),
  claimed as (
    update banana_private.photo_cleanup_jobs j
    set attempt = j.attempt + 1, available_at = now() + interval '5 minutes'
    from due
    where j.listing_id = due.listing_id
    returning j.listing_id, j.seller_id, j.attempt
  )
  select c.listing_id, c.attempt, array(
    select o.name from storage.objects o
    where o.bucket_id = 'photos'
      and o.name like c.seller_id::text || '/' || c.listing_id::text || '/%'
    order by o.name
    limit 100
  )
  from claimed c;
$$;

create function public.banana_finish_photo_cleanup(
  p_listing_id uuid, p_attempt integer, p_retry boolean
)
returns void
language sql security definer set search_path = ''
as $$
  update banana_private.photo_cleanup_jobs j
  set available_at = case when coalesce(p_retry, true) then
        now() + make_interval(mins => least(60, 1 << least(j.attempt - 1, 6)))
      else now() end,
      completed_at = case when not p_retry and not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'photos'
          and o.name like j.seller_id::text || '/' || j.listing_id::text || '/%'
      ) then now() end
  where j.listing_id = p_listing_id and j.attempt = p_attempt and j.completed_at is null;
$$;

revoke all on function banana_private.track_listing_lifecycle() from public, anon, authenticated;
revoke all on function public.banana_can_write_listing_photo(text) from public, anon, authenticated;
revoke all on function public.banana_claim_photo_cleanup() from public, anon, authenticated;
revoke all on function public.banana_finish_photo_cleanup(uuid, integer, boolean) from public, anon, authenticated;
grant execute on function public.banana_can_write_listing_photo(text) to authenticated;
grant execute on function public.banana_claim_photo_cleanup() to service_role;
grant execute on function public.banana_finish_photo_cleanup(uuid, integer, boolean) to service_role;

commit;
