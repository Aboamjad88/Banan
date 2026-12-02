begin;

-- Sample replies are no longer part of marketplace messaging.
do $$
declare
  routine record;
begin
  for routine in
    select p.oid::regprocedure as signature
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'sample_reply' and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', routine.signature);
  end loop;
end;
$$;

commit;
