-- Schema-only fixture from Banana-Test's PostgreSQL catalog. No user data.
-- Auth and Storage API behavior is simulated where marked below.
create role anon;
create role authenticated;
create role service_role bypassrls;
create role supabase_storage_admin;
create role banana_stage_runner;
create schema auth;
create schema storage;
-- Existing regression fixtures represent users who supplied the signup declaration.
create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{"minimum_age_confirmed":true,"legal_capacity_confirmed":true,"terms_version_accepted":"2026-12-15","privacy_notice_version_acknowledged":"2026-12-15"}'::jsonb);
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
-- Storage sets this operation for each API request. The fixture uses a local GUC.
create function storage.allow_only_operation(name text) returns boolean language sql stable as
$$ select coalesce(current_setting('storage.operation', true) = name, false) $$;
create function storage.allow_any_operation(names text[]) returns boolean language sql stable as
$$ select coalesce(current_setting('storage.operation', true) = any(names), false) $$;
create table storage.objects (bucket_id text not null, name text not null, unique (bucket_id, name));
alter table storage.objects enable row level security;
alter table storage.objects owner to supabase_storage_admin;
grant usage on schema auth, storage to anon, authenticated, service_role, banana_stage_runner;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role, banana_stage_runner;
create table storage.buckets (id text primary key, public boolean not null);
insert into storage.buckets values ('photos', false);
create publication supabase_realtime;

create table "public"."chats" (
  "id" uuid default gen_random_uuid() not null,
  "listing_id" uuid not null,
  "buyer_id" uuid not null,
  "seller_id" uuid,
  "last_text" text,
  "last_at" timestamp with time zone default now() not null,
  "last_sender" uuid
);

create table "public"."favorites" (
  "user_id" uuid not null,
  "listing_id" uuid not null
);

create table "public"."listing_photos" (
  "id" uuid default gen_random_uuid() not null,
  "listing_id" uuid not null,
  "path" text not null,
  "position" integer default 0 not null
);

create table "public"."listings" (
  "id" uuid default gen_random_uuid() not null,
  "seller_id" uuid,
  "seller_name" text,
  "title" text not null,
  "description" text default ''::text not null,
  "price" numeric not null,
  "city" text not null,
  "category" text not null,
  "sold" boolean default false not null,
  "title_so" text,
  "desc_so" text,
  "created_at" timestamp with time zone default now() not null,
  "hidden" boolean default false not null
);

create table "public"."messages" (
  "id" uuid default gen_random_uuid() not null,
  "chat_id" uuid not null,
  "sender_id" uuid,
  "body" text not null,
  "created_at" timestamp with time zone default now() not null
);

create table "public"."private_profiles" (
  "id" uuid not null,
  "phone" text
);

create table "public"."profiles" (
  "id" uuid not null,
  "name" text not null,
  "city" text not null,
  "created_at" timestamp with time zone default now() not null
);

create table "public"."reports" (
  "id" uuid default gen_random_uuid() not null,
  "reporter_id" uuid not null,
  "listing_id" uuid,
  "reported_seller_id" uuid,
  "listing_title" text not null,
  "reason" text not null,
  "details" text default ''::text not null,
  "status" text default 'open'::text not null,
  "created_at" timestamp with time zone default now() not null
);

alter table public."chats" add constraint "chats_listing_id_buyer_id_key" UNIQUE (listing_id, buyer_id);

alter table public."chats" add constraint "chats_pkey" PRIMARY KEY (id);

alter table public."favorites" add constraint "favorites_pkey" PRIMARY KEY (user_id, listing_id);

alter table public."listing_photos" add constraint "listing_photos_listing_id_position_key" UNIQUE (listing_id, "position");

alter table public."listing_photos" add constraint "listing_photos_pkey" PRIMARY KEY (id);

alter table public."listing_photos" add constraint "listing_photos_position_check" CHECK ((("position" >= 0) AND ("position" <= 3)));

alter table public."listings" add constraint "listings_category_check" CHECK ((category = ANY (ARRAY['Electronics'::text, 'Furniture'::text, 'Clothes'::text, 'Vehicles'::text, 'Home'::text])));

alter table public."listings" add constraint "listings_city_check" CHECK ((city = ANY (ARRAY['Mogadishu'::text, 'Hargeisa'::text, 'Kismayo'::text, 'Baidoa'::text, 'Garowe'::text, 'Bosaso'::text, 'Beledweyne'::text, 'Galkayo'::text])));

alter table public."listings" add constraint "listings_description_check" CHECK ((char_length(description) <= 400));

alter table public."listings" add constraint "listings_pkey" PRIMARY KEY (id);

alter table public."listings" add constraint "listings_price_check" CHECK (((price > (0)::numeric) AND (price < (100000000)::numeric)));

alter table public."listings" add constraint "listings_title_check" CHECK (((char_length(title) >= 3) AND (char_length(title) <= 80)));

alter table public."messages" add constraint "messages_body_check" CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 1000)));

alter table public."messages" add constraint "messages_pkey" PRIMARY KEY (id);

alter table public."private_profiles" add constraint "private_profiles_phone_check" CHECK ((char_length(phone) <= 30));

alter table public."private_profiles" add constraint "private_profiles_pkey" PRIMARY KEY (id);

alter table public."profiles" add constraint "profiles_city_check" CHECK ((city = ANY (ARRAY['Mogadishu'::text, 'Hargeisa'::text, 'Kismayo'::text, 'Baidoa'::text, 'Garowe'::text, 'Bosaso'::text, 'Beledweyne'::text, 'Galkayo'::text])));

alter table public."profiles" add constraint "profiles_name_check" CHECK (((char_length(name) >= 2) AND (char_length(name) <= 60)));

alter table public."profiles" add constraint "profiles_pkey" PRIMARY KEY (id);

alter table public."reports" add constraint "reports_details_check" CHECK ((char_length(details) <= 500));

alter table public."reports" add constraint "reports_listing_title_check" CHECK (((char_length(listing_title) >= 1) AND (char_length(listing_title) <= 80)));

alter table public."reports" add constraint "reports_pkey" PRIMARY KEY (id);

alter table public."reports" add constraint "reports_reason_check" CHECK ((reason = ANY (ARRAY['scam'::text, 'inappropriate'::text, 'prohibited'::text, 'spam'::text, 'other'::text])));

alter table public."reports" add constraint "reports_status_check" CHECK ((status = ANY (ARRAY['open'::text, 'reviewing'::text, 'resolved'::text, 'dismissed'::text])));

alter table public."chats" add constraint "chats_buyer_id_fkey" FOREIGN KEY (buyer_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public."chats" add constraint "chats_listing_id_fkey" FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE;

alter table public."chats" add constraint "chats_seller_id_fkey" FOREIGN KEY (seller_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public."favorites" add constraint "favorites_listing_id_fkey" FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE;

alter table public."favorites" add constraint "favorites_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public."listing_photos" add constraint "listing_photos_listing_id_fkey" FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE;

alter table public."listings" add constraint "listings_seller_id_fkey" FOREIGN KEY (seller_id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public."messages" add constraint "messages_chat_id_fkey" FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE;

alter table public."messages" add constraint "messages_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public."private_profiles" add constraint "private_profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public."profiles" add constraint "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public."reports" add constraint "reports_listing_id_fkey" FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE SET NULL;

alter table public."reports" add constraint "reports_reported_seller_id_fkey" FOREIGN KEY (reported_seller_id) REFERENCES auth.users(id) ON DELETE SET NULL;

alter table public."reports" add constraint "reports_reporter_id_fkey" FOREIGN KEY (reporter_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX listings_created_idx ON public.listings USING btree (created_at DESC);

CREATE INDEX listings_seller_idx ON public.listings USING btree (seller_id);

CREATE INDEX chats_buyer_idx ON public.chats USING btree (buyer_id);

CREATE INDEX chats_seller_idx ON public.chats USING btree (seller_id);

CREATE INDEX messages_chat_idx ON public.messages USING btree (chat_id, created_at);

CREATE INDEX reports_created_idx ON public.reports USING btree (created_at DESC);

CREATE UNIQUE INDEX reports_once_per_listing_idx ON public.reports USING btree (reporter_id, listing_id) WHERE (listing_id IS NOT NULL);

alter table "public"."chats" enable row level security;

alter table "public"."favorites" enable row level security;

alter table "public"."listing_photos" enable row level security;

alter table "public"."listings" enable row level security;

alter table "public"."messages" enable row level security;

alter table "public"."private_profiles" enable row level security;

alter table "public"."profiles" enable row level security;

alter table "public"."reports" enable row level security;

create policy "see own chats" on "public"."chats" as permissive for select to "authenticated" using (((( SELECT auth.uid() AS uid) = buyer_id) OR ((( SELECT auth.uid() AS uid) = seller_id) AND (last_text IS NOT NULL))));

create policy "start chat as buyer" on "public"."chats" as permissive for insert to "authenticated" with check (((( SELECT auth.uid() AS uid) = buyer_id) AND (NOT (seller_id IS DISTINCT FROM ( SELECT l.seller_id
   FROM listings l
  WHERE (l.id = chats.listing_id)))) AND (buyer_id IS DISTINCT FROM seller_id)));

create policy "own favorites" on "public"."favorites" as permissive for all to "authenticated" using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "add photos to own listing" on "public"."listing_photos" as permissive for insert to "authenticated" with check (((EXISTS ( SELECT 1
   FROM listings l
  WHERE ((l.id = listing_photos.listing_id) AND (l.seller_id = ( SELECT auth.uid() AS uid))))) AND (path ~~ ((((( SELECT auth.uid() AS uid))::text || '/'::text) || (listing_id)::text) || '/%'::text))));

create policy "photos are public" on "public"."listing_photos" as permissive for select to public using (true);

create policy "remove photos from own listing" on "public"."listing_photos" as permissive for delete to "authenticated" using ((EXISTS ( SELECT 1
   FROM listings l
  WHERE ((l.id = listing_photos.listing_id) AND (l.seller_id = ( SELECT auth.uid() AS uid))))));

create policy "delete own listing" on "public"."listings" as permissive for delete to "authenticated" using ((( SELECT auth.uid() AS uid) = seller_id));

create policy "edit own listing" on "public"."listings" as permissive for update to "authenticated" using ((( SELECT auth.uid() AS uid) = seller_id)) with check ((( SELECT auth.uid() AS uid) = seller_id));

create policy "listings are public" on "public"."listings" as permissive for select to public using (true);

create policy "post own listing" on "public"."listings" as permissive for insert to "authenticated" with check ((( SELECT auth.uid() AS uid) = seller_id));

create policy "read messages in own chats" on "public"."messages" as permissive for select to "authenticated" using ((EXISTS ( SELECT 1
   FROM chats c
  WHERE ((c.id = messages.chat_id) AND ((( SELECT auth.uid() AS uid) = c.buyer_id) OR (( SELECT auth.uid() AS uid) = c.seller_id))))));

create policy "send messages in own chats" on "public"."messages" as permissive for insert to "authenticated" with check (((sender_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM chats c
  WHERE ((c.id = messages.chat_id) AND ((( SELECT auth.uid() AS uid) = c.buyer_id) OR (( SELECT auth.uid() AS uid) = c.seller_id)))))));

create policy "create own phone" on "public"."private_profiles" as permissive for insert to "authenticated" with check ((( SELECT auth.uid() AS uid) = id));

create policy "read own phone" on "public"."private_profiles" as permissive for select to "authenticated" using ((( SELECT auth.uid() AS uid) = id));

create policy "update own phone" on "public"."private_profiles" as permissive for update to "authenticated" using ((( SELECT auth.uid() AS uid) = id)) with check ((( SELECT auth.uid() AS uid) = id));

create policy "create own profile" on "public"."profiles" as permissive for insert to "authenticated" with check ((( SELECT auth.uid() AS uid) = id));

create policy "profiles are public" on "public"."profiles" as permissive for select to public using (true);

create policy "update own profile" on "public"."profiles" as permissive for update to "authenticated" using ((( SELECT auth.uid() AS uid) = id)) with check ((( SELECT auth.uid() AS uid) = id));

create policy "submit own report" on "public"."reports" as permissive for insert to "authenticated" with check (((reporter_id = ( SELECT auth.uid() AS uid)) AND (listing_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM listings l
  WHERE ((l.id = reports.listing_id) AND (l.seller_id IS NOT NULL) AND (l.seller_id <> ( SELECT auth.uid() AS uid)) AND (l.seller_id = reports.reported_seller_id) AND (l.title = reports.listing_title))))));

grant select, truncate, references, trigger, maintain on "public"."listings" to "anon";

grant insert, select, update, delete, truncate, references, trigger, maintain on "public"."listings" to "authenticated";

grant truncate, references, trigger, maintain on "public"."listings" to "service_role";

grant select, truncate, references, trigger, maintain on "public"."listing_photos" to "anon";

grant insert, select, delete, truncate, references, trigger, maintain on "public"."listing_photos" to "authenticated";

grant truncate, references, trigger, maintain on "public"."listing_photos" to "service_role";

grant truncate, references, trigger, maintain on "public"."favorites" to "anon";

grant insert, select, update, delete, truncate, references, trigger, maintain on "public"."favorites" to "authenticated";

grant truncate, references, trigger, maintain on "public"."favorites" to "service_role";

grant truncate, references, trigger, maintain on "public"."chats" to "anon";

grant insert, select, truncate, references, trigger, maintain on "public"."chats" to "authenticated";

grant truncate, references, trigger, maintain on "public"."chats" to "service_role";

grant truncate, references, trigger, maintain on "public"."messages" to "anon";

grant insert, select, truncate, references, trigger, maintain on "public"."messages" to "authenticated";

grant truncate, references, trigger, maintain on "public"."messages" to "service_role";

grant select, truncate, references, trigger, maintain on "public"."profiles" to "anon";

grant insert, select, update, truncate, references, trigger, maintain on "public"."profiles" to "authenticated";

grant truncate, references, trigger, maintain on "public"."profiles" to "service_role";

grant truncate, references, trigger, maintain on "public"."private_profiles" to "anon";

grant insert, select, update, truncate, references, trigger, maintain on "public"."private_profiles" to "authenticated";

grant truncate, references, trigger, maintain on "public"."private_profiles" to "service_role";

grant truncate, references, trigger, maintain on "public"."reports" to "anon";

grant insert, truncate, references, trigger, maintain on "public"."reports" to "authenticated";

grant truncate, references, trigger, maintain on "public"."reports" to "service_role";

CREATE OR REPLACE FUNCTION public.update_chat_preview()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.chats
  set last_text = left(new.body, 200),
      last_at = new.created_at,
      last_sender = new.sender_id
  where id = new.chat_id;
  return new;
end;
$function$;

CREATE TRIGGER messages_update_chat_preview AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION update_chat_preview();
