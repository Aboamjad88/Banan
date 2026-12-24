-- OPERATOR CANDIDATE ONLY: remove only the temporary cutover guard on success.
-- Not a rollback to the public bucket and not a migration. External managed Storage
-- API/cache checks and operator approval are still required before executing.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '10s';
do $release$
begin
  if current_user <> 'postgres'
    or not exists (select 1 from storage.buckets where id='photos' and not public)
    or not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='banana_cutover_storage_hold' and permissive='RESTRICTIVE' and cmd='ALL')
    or not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='banana_only_sign_visible_photos' and permissive='RESTRICTIVE' and cmd='SELECT')
    or not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='banana_no_photo_updates' and permissive='RESTRICTIVE' and cmd='UPDATE')
    or not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='banana_no_photo_deletes' and permissive='RESTRICTIVE' and cmd='DELETE')
  then raise exception 'Candidate privacy policies or temporary guard unverified; stop'; end if;
end
$release$;
drop policy banana_cutover_storage_hold on storage.objects;
commit;
