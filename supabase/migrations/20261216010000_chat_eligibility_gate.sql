begin;

-- A signed-in account must pass the same database-owned eligibility and
-- marketplace-rules gate before any chat can be opened or read. The function
-- is also used by the restrictive chat RLS policies, so this protects direct
-- table inserts as well as banana_open_chat().
create or replace function public.banana_chat_allowed(p_buyer uuid, p_seller uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) in (p_buyer, p_seller)
      and p_buyer <> p_seller
      and public.banana_marketplace_rules_accepted()
      and not exists (
        select 1 from public.banana_user_blocks b
        where (b.blocker_id, b.blocked_id) in ((p_buyer, p_seller), (p_seller, p_buyer))
      ),
    false
  );
$$;

revoke all on function public.banana_chat_allowed(uuid, uuid) from public, anon, authenticated;
grant execute on function public.banana_chat_allowed(uuid, uuid) to authenticated;

commit;
