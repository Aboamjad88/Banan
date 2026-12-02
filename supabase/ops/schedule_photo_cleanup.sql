-- Run after deploying photo-cleanup with --no-verify-jwt and setting the
-- PHOTO_CLEANUP_TOKEN Edge Function secret. In Vault, store the same random
-- token as banana_photo_cleanup_token and the project base URL (no trailing /)
-- as banana_project_url. Enable Vault, pg_cron and pg_net on the project.
do $$
begin
  if (select count(*) from vault.decrypted_secrets
      where name in ('banana_project_url', 'banana_photo_cleanup_token')
        and nullif(decrypted_secret, '') is not null) <> 2 then
    raise exception 'Missing photo cleanup scheduler configuration in Vault';
  end if;
end;
$$;

select cron.schedule('banana-photo-cleanup', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'banana_project_url')
      || '/functions/v1/photo-cleanup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-photo-cleanup-token',
      (select decrypted_secret from vault.decrypted_secrets where name = 'banana_photo_cleanup_token')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 65000
  );
$job$);

-- Apply the native listings migration before scheduling draft expiry.
select cron.schedule('banana-expire-listing-drafts', '*/15 * * * *',
  'select public.banana_reap_listing_drafts()');
