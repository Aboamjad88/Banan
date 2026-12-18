begin;

-- Auth metadata is self-attestation only. Marketplace access still requires
-- the identity-bound acceptance RPCs and their server-owned records.
create function banana_private.require_signup_attestation()
returns trigger language plpgsql set search_path = '' as $$
declare
  declaration jsonb := new.raw_user_meta_data;
begin
  if jsonb_typeof(declaration) is distinct from 'object'
     or declaration -> 'minimum_age_confirmed' is distinct from 'true'::jsonb
     or declaration -> 'legal_capacity_confirmed' is distinct from 'true'::jsonb
     or declaration ->> 'terms_version_accepted' is distinct from '2026-12-15'
     or declaration ->> 'privacy_notice_version_acknowledged' is distinct from '2026-12-15'
  then
    raise exception 'Current age, capacity and notice declarations are required' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function banana_private.require_signup_attestation() from public, anon, authenticated;
create trigger banana_require_signup_attestation
before insert on auth.users for each row execute function banana_private.require_signup_attestation();

commit;
