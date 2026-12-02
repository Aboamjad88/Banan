begin;

alter table banana_private.report_reviews add column listing_removed boolean not null default false;

create function public.banana_remove_reported_listing(p_report_id text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  moderator uuid := auth.uid();
  report public.reports%rowtype;
begin
  if not exists (select 1 from banana_private.moderators where user_id = moderator) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;

  select * into report from public.reports where id::text = p_report_id;
  if not found then raise exception 'Report does not exist' using errcode = 'P0002'; end if;

  insert into banana_private.report_reviews (report_id, decision, reviewed_by)
  values (p_report_id, 'resolved', moderator)
  on conflict (report_id) do nothing;
  if not found then return 'already_reviewed'; end if;

  delete from public.listings l
  where l.id = report.listing_id and l.seller_id = report.reported_seller_id;
  if not found then return 'already_removed'; end if;

  update banana_private.report_reviews set listing_removed = true where report_id = p_report_id;
  return 'removed';
end;
$$;

create table banana_private.message_reports (
  id bigint generated always as identity primary key,
  message_id uuid not null,
  reporter_id uuid not null,
  sender_id uuid not null,
  body text not null check (length(body) <= 4000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  unique (message_id, reporter_id)
);

create function public.banana_report_message(p_message_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  reporter uuid := auth.uid();
begin
  insert into banana_private.message_reports (message_id, reporter_id, sender_id, body)
  select m.id, reporter, m.sender_id, left(m.body, 4000)
  from public.messages m join public.chats c on m.chat_id = c.id
  where m.id = p_message_id and m.sender_id <> reporter
    and reporter in (c.buyer_id, c.seller_id)
  on conflict (message_id, reporter_id) do nothing;
  if not found and not exists (
    select 1 from banana_private.message_reports where message_id = p_message_id and reporter_id = reporter
  ) then
    raise exception 'Message unavailable' using errcode = '42501';
  end if;
end;
$$;

create function public.banana_pending_message_reports()
returns table (id bigint, body text, submitted_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  return query
  select r.id, r.body, r.submitted_at from banana_private.message_reports r
  where r.reviewed_at is null order by r.submitted_at limit 100;
end;
$$;

create function public.banana_close_message_report(p_id bigint)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  update banana_private.message_reports set reviewed_at = now(), reviewed_by = auth.uid()
  where id = p_id and reviewed_at is null;
  return found;
end;
$$;

revoke all on function public.banana_remove_reported_listing(text) from public, anon, authenticated;
revoke all on function public.banana_report_message(uuid) from public, anon, authenticated;
revoke all on function public.banana_pending_message_reports() from public, anon, authenticated;
revoke all on function public.banana_close_message_report(bigint) from public, anon, authenticated;
grant execute on function public.banana_remove_reported_listing(text) to authenticated;
grant execute on function public.banana_report_message(uuid) to authenticated;
grant execute on function public.banana_pending_message_reports() to authenticated;
grant execute on function public.banana_close_message_report(bigint) to authenticated;

commit;
