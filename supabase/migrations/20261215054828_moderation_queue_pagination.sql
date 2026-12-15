begin;

-- Keyset pagination keeps older work reachable as moderators remove items.
-- Return only the fields needed by the dashboard.
create function public.banana_admin_queue(
  p_queue text, p_reviewed boolean default false,
  p_after_at timestamptz default null, p_after_id text default null, p_limit integer default 50
)
returns table (item jsonb, cursor_at timestamptz, cursor_id text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  if p_queue is null or p_queue not in ('new', 'listings', 'messages', 'accounts')
     or p_reviewed is null or (p_reviewed and p_queue <> 'listings')
     or p_limit is null or p_limit not between 1 and 100
     or (p_after_at is null) <> (p_after_id is null)
     or (p_after_id is not null and (length(p_after_id) not between 1 and 128)) then
    raise exception 'Invalid moderation page' using errcode = '22023';
  end if;

  return query
  with entries as (
    select jsonb_build_object(
      'id', l.id, 'title', l.title, 'description', l.description, 'city', l.city,
      'category', l.category, 'price', l.price, 'revision', l.banana_revision,
      'paths', array(select p.path from public.listing_photos p
        where p.listing_id = l.id order by p.position limit 4)
    ) as payload, l.created_at as at_time, l.id::text as item_id
    from public.listings l
    where p_queue = 'new' and l.banana_published and l.banana_review_state = 'pending'
    union all
    select jsonb_build_object(
      'id', r.id::text, 'listing_title', r.listing_title, 'reason', r.reason,
      'details', r.details, 'review_decision', review.decision
    ), r.created_at, r.id::text
    from public.reports r
    left join banana_private.report_reviews review on review.report_id = r.id::text
    where p_queue = 'listings' and (review.report_id is not null) = p_reviewed
    union all
    select jsonb_build_object('id', r.id::text, 'body', r.body, 'submitted_at', r.submitted_at),
      r.submitted_at, r.id::text
    from banana_private.message_reports r
    where p_queue = 'messages' and r.reviewed_at is null
    union all
    select jsonb_build_object('user_id', r.user_id, 'requested_at', r.requested_at),
      r.requested_at, r.user_id::text
    from banana_private.account_deletion_requests r
    where p_queue = 'accounts' and r.completed_at is null
  )
  select e.payload, e.at_time, e.item_id from entries e
  where p_after_at is null or (e.at_time, e.item_id) > (p_after_at, p_after_id)
  order by e.at_time, e.item_id
  limit p_limit;
end;
$$;

revoke all on function public.banana_admin_queue(text, boolean, timestamptz, text, integer)
  from public, anon, authenticated;
grant execute on function public.banana_admin_queue(text, boolean, timestamptz, text, integer)
  to authenticated;

-- Once reviewed, the copied message body is no longer needed in the queue.
-- Preserve the review record and leave historical retention to the owner.
create or replace function public.banana_close_message_report(p_id bigint)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from banana_private.moderators where user_id = auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  update banana_private.message_reports
    set reviewed_at = now(), reviewed_by = auth.uid(), body = ''
    where id = p_id and reviewed_at is null;
  return found;
end;
$$;
revoke all on function public.banana_close_message_report(bigint) from public, anon, authenticated;
grant execute on function public.banana_close_message_report(bigint) to authenticated;

commit;
