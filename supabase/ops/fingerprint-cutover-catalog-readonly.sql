-- Read-only schema/security drift inventory. Operator only; no user rows,
-- secret values, function bodies or policy expressions are returned.
-- SHA-256 is a comparison fingerprint, not evidence of data integrity or a
-- full service restore. Same database baseline only: compare after review.
-- Scope: non-extension app objects and selected provider boundaries.
WITH roles AS (
 SELECT oid, rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')
), schemas AS (
 SELECT oid,nspname,nspowner FROM pg_namespace WHERE nspname IN ('public','banana_private','auth','storage')
), rels AS (
 SELECT c.*, n.nspname
 FROM pg_class c JOIN schemas n ON n.oid=c.relnamespace
 WHERE c.relkind IN ('r','p','v','m','f')
 AND (n.nspname IN ('public','banana_private')
      OR (n.nspname='auth' AND c.relname='users')
      OR (n.nspname='storage' AND c.relname IN ('objects','buckets')))
 AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid='pg_class'::regclass AND d.objid=c.oid AND d.deptype='e')
), routines AS (
 SELECT p.*, n.nspname FROM pg_proc p JOIN schemas n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('public','banana_private') AND p.prokind IN ('f','p')
 AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e')
), objects AS (
 SELECT 'schema' AS kind, nspname::text AS object_name, jsonb_build_object(
  'owner',pg_get_userbyid(nspowner),
  'effective_grants',(SELECT jsonb_agg(jsonb_build_array(rolname,has_schema_privilege(oid,s.oid,'USAGE'),has_schema_privilege(oid,s.oid,'CREATE')) ORDER BY rolname) FROM roles)) AS payload
 FROM schemas s
 UNION ALL
 SELECT 'relation', format('%I.%I',r.nspname,r.relname), jsonb_build_object(
  'owner',pg_get_userbyid(r.relowner),'kind',r.relkind,'rls',r.relrowsecurity,'force_rls',r.relforcerowsecurity,
  'options',r.reloptions,'view_sql',CASE WHEN r.relkind IN ('v','m') THEN pg_get_viewdef(r.oid,false) END,
  'columns',(SELECT jsonb_agg(jsonb_build_object('name',a.attname,'type',format_type(a.atttypid,a.atttypmod),
    'not_null',a.attnotnull,'identity',a.attidentity,'generated',a.attgenerated,
    'default',pg_get_expr(ad.adbin,ad.adrelid,false),
    'effective_grants',(SELECT jsonb_agg(jsonb_build_array(rolname,has_column_privilege(roles.oid,r.oid,a.attnum,'SELECT'),has_column_privilege(roles.oid,r.oid,a.attnum,'INSERT'),has_column_privilege(roles.oid,r.oid,a.attnum,'UPDATE'),has_column_privilege(roles.oid,r.oid,a.attnum,'REFERENCES')) ORDER BY rolname) FROM roles)
    ) ORDER BY a.attnum) FROM pg_attribute a LEFT JOIN pg_attrdef ad ON ad.adrelid=a.attrelid AND ad.adnum=a.attnum
    WHERE a.attrelid=r.oid AND a.attnum>0 AND NOT a.attisdropped),
  'table_grants',(SELECT jsonb_agg(jsonb_build_array(rolname,has_table_privilege(roles.oid,r.oid,'SELECT'),
   has_table_privilege(roles.oid,r.oid,'INSERT'),has_table_privilege(roles.oid,r.oid,'UPDATE'),has_table_privilege(roles.oid,r.oid,'DELETE'),has_table_privilege(roles.oid,r.oid,'TRUNCATE'),has_table_privilege(roles.oid,r.oid,'REFERENCES'),has_table_privilege(roles.oid,r.oid,'TRIGGER')) ORDER BY rolname) FROM roles))
 FROM rels r
 UNION ALL
 SELECT 'policy',format('%I.%I.%I',r.nspname,r.relname,p.polname),jsonb_build_object(
  'command',p.polcmd,'permissive',p.polpermissive,
  'roles',(SELECT jsonb_agg(CASE WHEN u.role_oid=0 THEN 'PUBLIC' ELSE pg_get_userbyid(u.role_oid) END ORDER BY CASE WHEN u.role_oid=0 THEN 'PUBLIC' ELSE pg_get_userbyid(u.role_oid) END) FROM unnest(p.polroles) u(role_oid)),
  'using',pg_get_expr(p.polqual,p.polrelid,false),'check',pg_get_expr(p.polwithcheck,p.polrelid,false))
 FROM pg_policy p JOIN rels r ON r.oid=p.polrelid
 UNION ALL
 SELECT 'constraint',format('%I.%I.%I',r.nspname,r.relname,c.conname),jsonb_build_object(
  'definition',pg_get_constraintdef(c.oid,false),'validated',c.convalidated,'deferrable',c.condeferrable,'deferred',c.condeferred)
 FROM pg_constraint c JOIN rels r ON r.oid=c.conrelid
 UNION ALL
 SELECT 'trigger',format('%I.%I.%I',r.nspname,r.relname,t.tgname),jsonb_build_object(
  'definition',pg_get_triggerdef(t.oid,false),'enabled',t.tgenabled)
 FROM pg_trigger t JOIN rels r ON r.oid=t.tgrelid WHERE NOT t.tgisinternal
 UNION ALL
 SELECT 'routine',format('%I.%I(%s)',p.nspname,p.proname,pg_get_function_identity_arguments(p.oid)),jsonb_build_object(
  'definition',pg_get_functiondef(p.oid),'owner',pg_get_userbyid(p.proowner),'security_definer',p.prosecdef,
  'execute_grants',(SELECT jsonb_agg(jsonb_build_array(rolname,has_function_privilege(roles.oid,p.oid,'EXECUTE')) ORDER BY rolname) FROM roles))
 FROM routines p
 UNION ALL
 SELECT 'realtime','supabase_realtime',jsonb_build_object(
  'publication',(SELECT to_jsonb(p) - 'oid' - 'pubowner' FROM pg_publication p WHERE pubname='supabase_realtime'),
  'tables',(SELECT jsonb_agg(jsonb_build_object('schema',schemaname,'table',tablename,'columns',attnames,'filter',rowfilter) ORDER BY schemaname,tablename) FROM pg_publication_tables WHERE pubname='supabase_realtime'))
 UNION ALL
 SELECT 'bucket','photos',jsonb_build_object(
  'exists',EXISTS(SELECT 1 FROM storage.buckets WHERE id='photos'),
  'configuration',(SELECT jsonb_build_object('public',public,'file_size_limit',file_size_limit,'allowed_mime_types',allowed_mime_types) FROM storage.buckets WHERE id='photos'))
)
SELECT kind,object_name,encode(sha256(convert_to(payload::text,'UTF8')),'hex') AS fingerprint
FROM objects ORDER BY kind,object_name;
