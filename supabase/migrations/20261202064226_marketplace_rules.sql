begin;

create table banana_private.marketplace_rules_acceptance (
  user_id uuid not null references auth.users(id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);

create function public.banana_marketplace_rules_accepted()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from banana_private.marketplace_rules_acceptance
    where user_id = auth.uid() and version = '2026-12'
  );
$$;

create function public.banana_accept_marketplace_rules(p_version text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or p_version is distinct from '2026-12' then
    raise exception 'Sign in and accept the current marketplace rules' using errcode = '42501';
  end if;
  insert into banana_private.marketplace_rules_acceptance (user_id, version)
  values (auth.uid(), p_version) on conflict do nothing;
  return true;
end;
$$;

create policy banana_listing_rules_accepted on public.listings as restrictive
for insert to authenticated with check (public.banana_marketplace_rules_accepted());
create policy banana_message_rules_accepted on public.messages as restrictive
for insert to authenticated with check (public.banana_marketplace_rules_accepted());

create function banana_private.require_rules_for_listing_edits()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user = 'authenticated'
      and (new.title, new.description, new.city, new.category)
         is distinct from (old.title, old.description, old.city, old.category)
      and not public.banana_marketplace_rules_accepted() then
    raise exception 'Accept the current marketplace rules' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger banana_require_rules_for_listing_edits
before update on public.listings
for each row execute function banana_private.require_rules_for_listing_edits();

revoke all on function public.banana_marketplace_rules_accepted() from public, anon, authenticated;
revoke all on function public.banana_accept_marketplace_rules(text) from public, anon, authenticated;
revoke all on function banana_private.require_rules_for_listing_edits() from public, anon, authenticated;
grant execute on function public.banana_marketplace_rules_accepted() to authenticated;
grant execute on function public.banana_accept_marketplace_rules(text) to authenticated;

commit;
