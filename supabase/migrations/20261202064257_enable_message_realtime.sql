begin;

-- DELETE events are not checked against row policies by Postgres Changes.
-- Keep the existing publication dedicated to staging chat traffic and fail
-- if a project has other consumers whose event contract would change.
do $$
begin
  if not exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime' and not puballtables)
     or exists (
       select 1 from pg_catalog.pg_publication_namespace pn
       join pg_catalog.pg_publication p on p.oid = pn.pnpubid
       where p.pubname = 'supabase_realtime'
     )
     or exists (
       select 1 from pg_catalog.pg_publication_tables
       where pubname = 'supabase_realtime'
         and (schemaname, tablename) not in (('public', 'chats'), ('public', 'messages'))
     ) then
    raise exception 'Review the existing Realtime publication before enabling marketplace chat';
  end if;
end;
$$;

alter publication supabase_realtime set (publish = 'insert, update');
alter publication supabase_realtime set table public.chats, public.messages;

commit;
