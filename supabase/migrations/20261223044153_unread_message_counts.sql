-- Generated scaffold with Supabase CLI 2.81.3, verified SQL from isolated tests.
-- Do not deploy to any hosted environment without its explicit authorization.
begin;
create table public.banana_message_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  primary key (user_id, message_id)
);
create index banana_message_reads_message_idx on public.banana_message_reads(message_id);
alter table public.banana_message_reads enable row level security;
revoke all on public.banana_message_reads from public, anon, authenticated;
grant select, insert on public.banana_message_reads to authenticated;
create policy own_message_reads_select on public.banana_message_reads for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_visible_message_reads_insert on public.banana_message_reads for insert to authenticated
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.messages m join public.chats c on c.id = m.chat_id
      where m.id = message_id
        and m.sender_id is distinct from (select auth.uid())
        and ((select auth.uid()) = c.buyer_id or (select auth.uid()) = c.seller_id)
    )
  );

create function public.banana_unread_counts(p_user_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with counts as (
    select m.chat_id, count(*) as n
    from public.messages m join public.chats c on c.id = m.chat_id
    where p_user_id = (select auth.uid())
      and (p_user_id = c.buyer_id or p_user_id = c.seller_id)
      and m.sender_id is distinct from p_user_id
      and not exists (
        select 1 from public.banana_message_reads r where r.user_id = p_user_id and r.message_id = m.id
      )
    group by m.chat_id
  )
  select jsonb_build_object('total', coalesce(sum(n), 0), 'byChat', coalesce(jsonb_object_agg(chat_id, n), '{}'::jsonb))
  from counts;
$$;
revoke all on function public.banana_unread_counts(uuid) from public, anon, authenticated;
grant execute on function public.banana_unread_counts(uuid) to authenticated;

create function public.banana_mark_messages_read(p_user_id uuid, p_message_ids uuid[])
returns void language sql volatile security invoker set search_path = '' as $$
  insert into public.banana_message_reads(user_id, message_id)
  select p_user_id, m.id from public.messages m join public.chats c on c.id = m.chat_id
  where p_user_id = (select auth.uid())
    and cardinality(p_message_ids) between 1 and 100
    and m.id = any(p_message_ids)
    and (p_user_id = c.buyer_id or p_user_id = c.seller_id)
    and m.sender_id is distinct from p_user_id
  on conflict (user_id, message_id) do nothing;
$$;
revoke all on function public.banana_mark_messages_read(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.banana_mark_messages_read(uuid, uuid[]) to authenticated;
commit;
