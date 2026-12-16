begin;

-- Preserve the existing conversation/public-listing restriction so callers
-- cannot probe blocking relationships for unrelated accounts. Require current
-- database-owned eligibility and marketplace rules for every chat operation.
create or replace function public.banana_chat_allowed(p_buyer uuid, p_seller uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) in (p_buyer, p_seller) and p_buyer <> p_seller
    and (
      exists (select 1 from public.chats c where c.buyer_id = p_buyer and c.seller_id = p_seller)
      or ((select auth.uid()) = p_buyer and exists (
        select 1 from public.listings l where l.seller_id = p_seller
          and l.banana_published and l.banana_review_state = 'approved' and not l.hidden
      ))
    )
    and public.banana_marketplace_rules_accepted()
    and not exists (
      select 1 from public.banana_user_blocks b
      where (b.blocker_id, b.blocked_id) in ((p_buyer, p_seller), (p_seller, p_buyer))
    ), false
  );
$$;

revoke all on function public.banana_chat_allowed(uuid, uuid) from public, anon, authenticated;
grant execute on function public.banana_chat_allowed(uuid, uuid) to authenticated;

commit;
