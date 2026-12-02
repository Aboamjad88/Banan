begin;

-- Once a listing has been submitted, the backend cleanup worker owns photo
-- removal. Users can still remove the whole listing through the existing flow.
create policy banana_keep_submitted_photos
on storage.objects as restrictive for delete to authenticated
using (bucket_id <> 'photos' or public.banana_can_write_listing_photo(name));

create or replace function public.banana_review_listing(p_id uuid, p_revision integer, p_approve boolean)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid;
  total integer;
  available integer;
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'Review decision is required' using errcode = '22023';
  end if;

  select l.seller_id into owner_id from public.listings l
  where l.id = p_id and l.banana_published and l.banana_review_state = 'pending'
    and l.banana_revision = p_revision
  for update;
  if not found then return false; end if;

  if p_approve then
    select count(*), count(o.name) into total, available
    from public.listing_photos p
    left join storage.objects o on o.bucket_id = 'photos' and o.name = p.path
      and o.name like owner_id::text || '/' || p_id::text || '/%'
    where p.listing_id = p_id;

    if total not between 1 and 4 or available <> total then
      raise exception 'Every listing photo needs to be available for approval' using errcode = '22023';
    end if;
  end if;

  update public.listings
  set banana_review_state = case when p_approve then 'approved' else 'rejected' end
  where id = p_id;
  insert into banana_private.listing_review_decisions (listing_id, revision, approved, moderator_id)
  values (p_id, p_revision, p_approve, auth.uid());
  return true;
end;
$$;

commit;
