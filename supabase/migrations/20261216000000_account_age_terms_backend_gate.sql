begin;

create table banana_private.account_legal_acceptance (
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null check (terms_version = '2026-12-15'),
  privacy_version text not null check (privacy_version = '2026-12-15'),
  age_confirmed boolean not null check (age_confirmed),
  capacity_confirmed boolean not null check (capacity_confirmed),
  accepted_at timestamptz not null default now(),
  primary key (user_id, terms_version, privacy_version)
);

alter table banana_private.account_legal_acceptance enable row level security;
revoke all on table banana_private.account_legal_acceptance from public, anon, authenticated;

create or replace function public.banana_account_eligibility_accepted()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from banana_private.account_legal_acceptance
    where user_id = auth.uid()
      and terms_version = '2026-12-15'
      and privacy_version = '2026-12-15'
      and age_confirmed
      and capacity_confirmed
  );
$$;

create or replace function public.banana_accept_account_eligibility(
  p_terms_version text,
  p_privacy_version text,
  p_age_confirmed boolean,
  p_capacity_confirmed boolean
)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null
      or p_terms_version is distinct from '2026-12-15'
      or p_privacy_version is distinct from '2026-12-15'
      or p_age_confirmed is distinct from true
      or p_capacity_confirmed is distinct from true then
    raise exception 'Sign in and confirm the current age, capacity and notice requirements'
      using errcode = '42501';
  end if;

  insert into banana_private.account_legal_acceptance
    (user_id, terms_version, privacy_version, age_confirmed, capacity_confirmed)
  values (auth.uid(), p_terms_version, p_privacy_version, true, true)
  on conflict (user_id, terms_version, privacy_version) do nothing;
  return true;
end;
$$;

create or replace function public.banana_marketplace_rules_accepted()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.banana_account_eligibility_accepted()
    and exists (
      select 1 from banana_private.marketplace_rules_acceptance
      where user_id = auth.uid() and version = '2026-12'
    );
$$;

create or replace function public.banana_accept_marketplace_rules(p_version text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or p_version is distinct from '2026-12'
      or not public.banana_account_eligibility_accepted() then
    raise exception 'Sign in and confirm current account eligibility before accepting marketplace rules'
      using errcode = '42501';
  end if;
  insert into banana_private.marketplace_rules_acceptance (user_id, version)
  values (auth.uid(), p_version) on conflict do nothing;
  return true;
end;
$$;

revoke all on function public.banana_account_eligibility_accepted() from public, anon, authenticated;
revoke all on function public.banana_accept_account_eligibility(text,text,boolean,boolean) from public, anon, authenticated;
revoke all on function public.banana_marketplace_rules_accepted() from public, anon, authenticated;
revoke all on function public.banana_accept_marketplace_rules(text) from public, anon, authenticated;
grant execute on function public.banana_account_eligibility_accepted() to authenticated;
grant execute on function public.banana_accept_account_eligibility(text,text,boolean,boolean) to authenticated;
grant execute on function public.banana_marketplace_rules_accepted() to authenticated;
grant execute on function public.banana_accept_marketplace_rules(text) to authenticated;

commit;
