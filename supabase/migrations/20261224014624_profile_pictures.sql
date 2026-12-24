begin;

-- Small, optional, reviewed avatars. No public bucket, external URL or raw original.
create table banana_private.profile_pictures (
  user_id uuid primary key references auth.users(id) on delete cascade,
  jpeg text not null check (length(jpeg) between 16 and 65536 and jpeg ~ '^[A-Za-z0-9+/]+={0,2}$' and left(jpeg,4) = '/9j/'),
  revision uuid not null default gen_random_uuid(),
  approved boolean not null default false
);
alter table banana_private.profile_pictures enable row level security;
revoke all on banana_private.profile_pictures from public, anon, authenticated;

create function public.banana_set_profile_picture(p_jpeg text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); bytes bytea;
begin
  if actor is null or not exists (select 1 from public.profiles p where p.id=actor)
      or not exists (select 1 from auth.users u where u.id=actor) then
    raise exception 'Active seller profile required' using errcode='42501';
  end if;
  if p_jpeg is null then
    delete from banana_private.profile_pictures where user_id=actor;
    return true;
  end if;
  if length(p_jpeg) not between 16 and 65536 or p_jpeg !~ '^[A-Za-z0-9+/]+={0,2}$' then
    raise exception 'Invalid profile picture' using errcode='22023';
  end if;
  bytes := decode(p_jpeg,'base64');
  if octet_length(bytes)<12 or substring(bytes from 1 for 3)<>decode('ffd8ff','hex')
      or substring(bytes from octet_length(bytes)-1 for 2)<>decode('ffd9','hex') then
    raise exception 'JPEG required' using errcode='22023';
  end if;
  insert into banana_private.profile_pictures(user_id,jpeg) values(actor,p_jpeg)
  on conflict (user_id) do update set jpeg=excluded.jpeg, revision=gen_random_uuid(), approved=false;
  return true;
end;
$$;

create function public.banana_profile_pictures(p_ids uuid[])
returns table(user_id uuid,jpeg text,approved boolean)
language sql stable security definer set search_path = '' as $$
  select a.user_id,a.jpeg,a.approved from banana_private.profile_pictures a
  where auth.uid() is not null and exists(select 1 from auth.users u where u.id=auth.uid())
    and cardinality(p_ids) between 1 and 100 and a.user_id=any(p_ids)
    and (a.user_id=auth.uid() or (a.approved
      and not exists(select 1 from public.banana_user_blocks b where
        (b.blocker_id,b.blocked_id) in ((auth.uid(),a.user_id),(a.user_id,auth.uid())))
      and (exists(select 1 from public.listings l where l.seller_id=a.user_id and l.banana_published and l.banana_review_state='approved')
        or exists(select 1 from public.chats c where (c.buyer_id,c.seller_id) in ((auth.uid(),a.user_id),(a.user_id,auth.uid()))))));
$$;

create function public.banana_moderator_profile_pictures(p_approved boolean,p_after uuid default null)
returns table(user_id uuid,jpeg text,revision uuid,name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists(select 1 from banana_private.moderators m join auth.users u on u.id=m.user_id where m.user_id=auth.uid()) then
    raise exception 'Moderator access required' using errcode='42501';
  end if;
  return query select a.user_id,a.jpeg,a.revision,p.name::text
  from banana_private.profile_pictures a join public.profiles p on p.id=a.user_id
  where a.approved=p_approved and (p_after is null or a.user_id>p_after)
  order by a.user_id limit 20;
end;
$$;

create function public.banana_review_profile_picture(p_user_id uuid,p_revision uuid,p_approve boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from banana_private.moderators m join auth.users u on u.id=m.user_id where m.user_id=auth.uid()) then
    raise exception 'Moderator access required' using errcode='42501';
  end if;
  if p_approve is null then raise exception 'Decision required' using errcode='22023'; end if;
  if p_approve then
    update banana_private.profile_pictures set approved=true
    where user_id=p_user_id and revision=p_revision and not approved;
  else
    delete from banana_private.profile_pictures where user_id=p_user_id and revision=p_revision;
  end if;
  return found;
end;
$$;
revoke all on function public.banana_set_profile_picture(text), public.banana_profile_pictures(uuid[]),
  public.banana_moderator_profile_pictures(boolean,uuid), public.banana_review_profile_picture(uuid,uuid,boolean)
  from public, anon, authenticated;
grant execute on function public.banana_set_profile_picture(text), public.banana_profile_pictures(uuid[]),
  public.banana_moderator_profile_pictures(boolean,uuid), public.banana_review_profile_picture(uuid,uuid,boolean) to authenticated;
commit;
