begin;

create schema if not exists banana_private;
revoke all on schema banana_private from public, anon, authenticated;

create table banana_private.moderators (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table banana_private.report_reviews (
  report_id text primary key,
  decision text not null check (decision in ('resolved', 'dismissed')),
  reviewed_by uuid not null,
  reviewed_at timestamptz not null default now()
);

-- The web client submits reports directly, and only the moderator RPCs read them.
revoke select, update, delete, truncate, references, trigger on public.reports
  from public, anon, authenticated;
alter table public.reports enable row level security;

create policy banana_report_authentic_target
on public.reports as restrictive for insert to authenticated
with check (
  reporter_id = (select auth.uid())
  and reported_seller_id <> reporter_id
  and exists (
    select 1 from public.listings l
    where l.id = listing_id and l.seller_id = reported_seller_id
  )
);

create function public.banana_moderation_reports(p_reviewed boolean default false)
returns table (id text, listing_title text, reason text, details text, review_decision text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;

  return query
  select r.id::text, r.listing_title::text, r.reason::text, r.details::text, review.decision
  from public.reports r
  left join banana_private.report_reviews review on review.report_id = r.id::text
  where (review.report_id is not null) = p_reviewed
  order by review.reviewed_at desc nulls last, r.id
  limit 100;
end;
$$;

create function public.banana_review_report(p_report_id text, p_decision text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  recorded_decision text;
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('resolved', 'dismissed') then
    raise exception 'Invalid review decision' using errcode = '22023';
  end if;
  if not exists (select 1 from public.reports where id::text = p_report_id) then
    raise exception 'Report does not exist' using errcode = 'P0002';
  end if;

  insert into banana_private.report_reviews (report_id, decision, reviewed_by)
  values (p_report_id, p_decision, auth.uid())
  on conflict (report_id) do nothing;

  select decision into strict recorded_decision
  from banana_private.report_reviews
  where report_id = p_report_id;
  return recorded_decision;
end;
$$;

revoke all on function public.banana_moderation_reports(boolean) from public, anon, authenticated;
revoke all on function public.banana_review_report(text, text) from public, anon, authenticated;
grant execute on function public.banana_moderation_reports(boolean) to authenticated;
grant execute on function public.banana_review_report(text, text) to authenticated;

commit;
