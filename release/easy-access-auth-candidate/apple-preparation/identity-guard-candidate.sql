-- Banana-Test only. Do not run on production. Prevent direct Auth API use
-- from automatically attaching an Apple identity to an unprepared account.
-- Other providers, existing identity reads, and deletion are unaffected.
begin;
create function banana_apple_private.require_prepared_apple_identity()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.provider = 'apple' and (
    new.provider_id is null or not exists (
      select 1 from auth.users u
      where u.id = new.user_id
        and u.deleted_at is null
        and (u.banned_until is null or u.banned_until <= now())
        and u.email_confirmed_at is not null
        and u.raw_app_meta_data ->> 'banana_apple_preparation_subject' = new.provider_id
    )
  ) then
    raise exception 'Apple account preparation required' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function banana_apple_private.require_prepared_apple_identity() from public, anon, authenticated, service_role;
create trigger banana_require_prepared_apple_identity
before insert or update of provider,provider_id,user_id on auth.identities
for each row execute function banana_apple_private.require_prepared_apple_identity();
commit;
