begin;

create function banana_private.validate_listing_content()
returns trigger language plpgsql set search_path = ''
as $$
declare
  new_content jsonb := to_jsonb(new);
begin
  if current_user <> 'authenticated' then return new; end if;

  -- Older rows can have translated text provided by staff. Seller clients
  -- currently submit the main title and description for moderation.
  if tg_op = 'INSERT' then
    if nullif(btrim(new_content ->> 'title_so'), '') is not null
        or nullif(btrim(new_content ->> 'desc_so'), '') is not null then
      raise exception 'Supply the main title and description for review' using errcode = '22023';
    end if;
  else
    if (new_content ->> 'title_so', new_content ->> 'desc_so')
        is distinct from (to_jsonb(old) ->> 'title_so', to_jsonb(old) ->> 'desc_so') then
      raise exception 'Supply the main title and description for review' using errcode = '22023';
    end if;
    if (new.title, new.description, new.price, new.city, new.category)
        is not distinct from (old.title, old.description, old.price, old.city, old.category) then
      return new;
    end if;
  end if;

  if coalesce(char_length(btrim(new.title)), 0) not between 3 and 100
      or char_length(coalesce(new.description, '')) > 2000
      or new.price is null or new.price::text in ('NaN', 'Infinity', '-Infinity')
      or new.price <= 0 or new.price > 99999999.99
      or coalesce(char_length(btrim(new.city)), 0) not between 1 and 80
      or coalesce(char_length(btrim(new.category)), 0) not between 1 and 80 then
    raise exception 'Invalid listing title, price, description, city, or category' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function banana_private.validate_listing_content() from public, anon, authenticated;
create trigger banana_validate_listing_content before insert or update on public.listings
for each row execute function banana_private.validate_listing_content();

commit;
