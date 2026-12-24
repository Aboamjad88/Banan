-- OPERATOR CANDIDATE ONLY: temporary maintenance restriction, NOT a migration.
-- Apply only on the separately approved exact production project after verified backup/recovery.
-- Does not block the public-object endpoint of a PUBLIC bucket; separately use supported
-- Storage bucket privacy setting, account for cached URLs, and verify actual API behavior.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '10s';
do $guard$
begin
  if current_user <> 'postgres' or not exists (
    select 1 from pg_class where oid='storage.objects'::regclass and relrowsecurity
  ) or not exists (select 1 from storage.buckets where id='photos')
  or exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='banana_cutover_storage_hold') then
    raise exception 'Unexpected operator, Storage state, or existing maintenance guard; stop cutover';
  end if;
end
$guard$;
create policy banana_cutover_storage_hold on storage.objects as restrictive
  for all to anon, authenticated
  using (bucket_id <> 'photos') with check (bucket_id <> 'photos');
commit;
