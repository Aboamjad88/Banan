-- OFFLINE-REHEARSED OPERATOR CANDIDATE ONLY, not a migration or RPC.
-- Never run against a live project without verified backup/restore, an
-- approved cutover maintenance window, verified target, reviewed manifest,
-- and separate authorization. Caller must open an explicit transaction,
-- create and populate the pg_temp manifest ON COMMIT DROP, and set the
-- expected count locally (see docs/production-cutover-legacy-review.md).
-- A reviewed manifest may contain NULL seller IDs for legacy ownerless rows.
-- Match NULL only to NULL. Never assign or infer an owner in this procedure.
-- No listing or related records are deleted. No public privileges are added.
set local lock_timeout = '2s';
set local statement_timeout = '10s';
set local search_path = pg_catalog, pg_temp;

do $hold$
declare
  configured_count text := nullif(current_setting('banana.cutover_expected_legacy_listings', true), '');
  expected integer;
  manifest_count integer;
  matched_count integer;
  candidate_count integer;
  changed_count integer;
begin
  if current_user <> 'postgres' then
    raise exception 'Database operator required' using errcode = '42501';
  end if;
  if configured_count is null or configured_count !~ '^[1-9][0-9]{0,5}$'
      or to_regclass('pg_temp.banana_legacy_hold_manifest') is null then
    raise exception 'Explicit cutover manifest and count required' using errcode = '22023';
  end if;
  expected := configured_count::integer;
  select count(*) into manifest_count from pg_temp.banana_legacy_hold_manifest;
  if manifest_count <> expected or (select count(distinct listing_id)
      from pg_temp.banana_legacy_hold_manifest) <> expected then
    raise exception 'Cutover manifest count mismatch' using errcode = '22023';
  end if;

  -- Keep concurrent listing writes and moderation decisions from changing
  -- the candidate set between verification and the update. Fail quickly if
  -- maintenance mode has not quiesced the necessary writers.
  lock table public.listings in share row exclusive mode;
  lock table banana_private.listing_review_decisions in share row exclusive mode;

  -- Legacy rows grandfathered by the review migration are initially published,
  -- approved at revision one and have no moderation decision. Do not touch
  -- rows that received a review decision, are drafts, pending, or rejected.
  select count(*) into candidate_count
  from public.listings l
  where l.banana_published and l.banana_review_state = 'approved'
    and l.banana_revision = 1
    and not exists (select 1 from banana_private.listing_review_decisions d where d.listing_id = l.id);

  select count(*) into matched_count
  from public.listings l
  join pg_temp.banana_legacy_hold_manifest m on m.listing_id = l.id and m.seller_id is not distinct from l.seller_id
  where l.banana_published and l.banana_review_state = 'approved'
    and l.banana_revision = 1
    and not exists (select 1 from banana_private.listing_review_decisions d where d.listing_id = l.id);
  if candidate_count <> expected or matched_count <> expected then
    raise exception 'Legacy listing state or manifest changed; stop cutover' using errcode = '55000';
  end if;

  update public.listings l
  set banana_review_state = 'pending'
  from pg_temp.banana_legacy_hold_manifest m
  where l.id = m.listing_id and l.seller_id is not distinct from m.seller_id
    and l.banana_published and l.banana_review_state = 'approved' and l.banana_revision = 1
    and not exists (select 1 from banana_private.listing_review_decisions d where d.listing_id = l.id);
  get diagnostics changed_count = row_count;
  if changed_count <> expected or (select count(*)
      from public.listings l join pg_temp.banana_legacy_hold_manifest m
        on m.listing_id = l.id and m.seller_id is not distinct from l.seller_id
      where l.banana_published and l.banana_review_state = 'pending' and l.banana_revision = 1) <> expected then
    raise exception 'Legacy hold verification failed; roll back' using errcode = '55000';
  end if;
  raise notice 'Legacy hold candidate updated and verified % listing(s)', changed_count;
end
$hold$;
