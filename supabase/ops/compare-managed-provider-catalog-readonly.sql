-- Operator-only read-only catalog comparison for preflight; run separately on
-- the verified production and staging projects; compare returned metadata offline.
-- No user rows, credentials or function bodies are selected. Bucket configuration
-- only. This is NOT a migration, restore, permission change or readiness proof.
-- Column fingerprints include order, type and nullability only, not defaults,
-- constraints, function/policy definitions or grants. Compare these separately.
-- Equal counts are not proof of equivalent security or managed service recovery.
WITH tbl AS (
 SELECT n.nspname AS schema_name,c.relname AS table_name,c.relrowsecurity AS rls,c.relforcerowsecurity AS force_rls,
 (SELECT md5(string_agg(a.attname||':'||pg_catalog.format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text,',' ORDER BY a.attnum)) FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped) AS column_shape,
 (SELECT count(*) FROM pg_policy p WHERE p.polrelid=c.oid) AS policy_count,
 (SELECT count(*) FROM pg_constraint con WHERE con.conrelid=c.oid) AS constraint_count,
 (SELECT count(*) FROM pg_trigger t WHERE t.tgrelid=c.oid AND NOT t.tgisinternal) AS trigger_count
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('auth','storage','public') AND c.relkind IN ('r','p')
)
SELECT current_setting('server_version') AS pg_version,
 (SELECT jsonb_agg(to_jsonb(tbl) ORDER BY schema_name,table_name) FROM tbl) AS tables,
 (SELECT jsonb_agg(jsonb_build_object('name',extname,'version',extversion) ORDER BY extname) FROM pg_extension) AS extensions,
 (SELECT jsonb_agg(jsonb_build_object('role',rolname,'login',rolcanlogin,'bypassrls',rolbypassrls) ORDER BY rolname) FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role','authenticator','supabase_auth_admin','supabase_storage_admin','postgres')) AS roles,
 (SELECT jsonb_agg(jsonb_build_object('schema',schemaname,'table',tablename) ORDER BY schemaname,tablename) FROM pg_publication_tables WHERE pubname='supabase_realtime') AS realtime_tables,
 (SELECT jsonb_build_object('public',public,'file_size_limit',file_size_limit,'allowed_mime_types',allowed_mime_types) FROM storage.buckets WHERE id='photos') AS photo_bucket
