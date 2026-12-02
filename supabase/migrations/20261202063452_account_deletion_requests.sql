begin;

create table banana_private.account_deletion_requests (
  user_id uuid primary key,
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  completed_by uuid
);

create function public.banana_request_account_deletion()
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  requester uuid := auth.uid();
  requested timestamptz;
begin
  if requester is null or not exists (select 1 from auth.users where id = requester) then
    raise exception 'Sign in to request deletion' using errcode = '42501';
  end if;
  insert into banana_private.account_deletion_requests (user_id) values (requester)
  on conflict (user_id) do nothing;
  select r.requested_at into strict requested
  from banana_private.account_deletion_requests r where r.user_id = requester;
  return requested;
end;
$$;

create function public.banana_pending_account_deletions()
returns table (user_id uuid, requested_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators m where m.user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  return query
  select r.user_id, r.requested_at from banana_private.account_deletion_requests r
  where r.completed_at is null order by r.requested_at limit 100;
end;
$$;

create function public.banana_complete_account_deletion(p_user_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators m where m.user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  if exists (select 1 from auth.users where id = p_user_id)
      or exists (select 1 from public.listings where seller_id = p_user_id)
      or exists (select 1 from public.profiles where id = p_user_id)
      or exists (select 1 from public.private_profiles where id = p_user_id)
      or exists (select 1 from public.favorites where user_id = p_user_id)
      or exists (select 1 from public.chats where buyer_id = p_user_id or seller_id = p_user_id)
      or exists (select 1 from public.messages where sender_id = p_user_id)
      or exists (select 1 from banana_private.photo_cleanup_jobs where seller_id = p_user_id and completed_at is null)
      or exists (select 1 from storage.objects where bucket_id = 'photos' and name like p_user_id::text || '/%') then
    raise exception 'Account data or photos still exist' using errcode = '55000';
  end if;
  update banana_private.account_deletion_requests set completed_at = now(), completed_by = auth.uid()
  where user_id = p_user_id and completed_at is null;
  return found;
end;
$$;

revoke all on function public.banana_request_account_deletion() from public, anon, authenticated;
revoke all on function public.banana_pending_account_deletions() from public, anon, authenticated;
revoke all on function public.banana_complete_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.banana_request_account_deletion() to authenticated;
grant execute on function public.banana_pending_account_deletions() to authenticated;
grant execute on function public.banana_complete_account_deletion(uuid) to authenticated;

commit;
