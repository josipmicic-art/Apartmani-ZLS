-- Apartmani ZLS: početna shema baze
-- Pokreni cijelu datoteku jednom u Supabase SQL Editoru.

create extension if not exists "pgcrypto";

-- ───────────────────────── Korisnici ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  -- owner = vlasnik (Josip, Ivana), cleaner = servis za čišćenje, pending = bez pristupa
  role text not null default 'pending' check (role in ('owner', 'cleaner', 'pending')),
  phone text,
  created_at timestamptz not null default now()
);

-- Prvi korisnik koji se ikad prijavi postaje vlasnik. Ostale dodaje vlasnik iz aplikacije
-- (uloga i ime dolaze iz user_metadata). Samoregistrirani ostaju 'pending' bez pristupa.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  first_user boolean;
  meta_role text := new.raw_user_meta_data->>'role';
begin
  select not exists (select 1 from public.profiles) into first_user;
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    case
      when first_user then 'owner'
      when meta_role in ('owner', 'cleaner') then meta_role
      else 'pending'
    end
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_owner()
returns boolean language sql stable as $$ select coalesce(public.my_role() = 'owner', false) $$;

create or replace function public.is_member()
returns boolean language sql stable as $$ select coalesce(public.my_role() in ('owner', 'cleaner'), false) $$;

-- ───────────────────────── Objekti i apartmani ─────────────────────────
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text not null default '',
  status_note text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  short_name text not null default '',
  area_m2 numeric(6,1) not null default 0,
  max_guests int not null default 2,
  rentlio_unit_id bigint unique,
  key_box_code text not null default '',
  wifi_name text not null default '',
  wifi_password text not null default '',
  photo_path text,
  notes text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Rezervacije (iz Rentlia) ─────────────────────────
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  rentlio_id bigint unique,
  unit_id uuid references public.units(id) on delete cascade,
  rentlio_unit_id bigint,
  guest_name text not null default '',
  adults int not null default 0,
  children int not null default 0,
  arrival date not null,
  departure date not null,
  status int,
  canceled boolean not null default false,
  channel text not null default '',
  note text not null default '',
  synced_at timestamptz not null default now()
);
create index reservations_unit_dates on public.reservations (unit_id, arrival, departure);

-- ───────────────────────── Čišćenja ─────────────────────────
create table public.cleanings (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  -- rezervacija koja odlazi (null za ručno dodano čišćenje)
  checkout_reservation_id uuid unique references public.reservations(id) on delete set null,
  date date not null,
  window_start timestamptz not null,
  window_end timestamptz,            -- null = idući gost još nije rezerviran
  next_guest_name text not null default '',
  next_adults int,
  next_children int,
  next_arrival date,
  area_m2 numeric(6,1) not null default 0,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'confirmed', 'in_progress', 'done', 'canceled')),
  cleaner_name text not null default '',
  note text not null default '',
  confirmed_at timestamptz,
  started_at timestamptz,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index cleanings_date on public.cleanings (date);

-- ───────────────────────── Održavanje ─────────────────────────
create table public.maintenance_items (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  title text not null,
  room text not null default '',
  kind text not null default 'popravak' check (kind in ('popravak', 'zamjena', 'nabava', 'poboljsanje')),
  priority text not null default 'prije_sezone' check (priority in ('hitno', 'prije_sezone', 'moze_cekati')),
  status text not null default 'otvoreno' check (status in ('otvoreno', 'u_tijeku', 'rijeseno')),
  description text not null default '',
  estimate_eur numeric(10,2),
  due_date date,
  assignee text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.item_photos (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.maintenance_items(id) on delete cascade,
  path text not null,
  phase text not null default 'prije' check (phase in ('prije', 'poslije')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.item_comments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.maintenance_items(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Postavke i sinkronizacija ─────────────────────────
create table public.settings (
  key text primary key,
  value text not null default ''
);
insert into public.settings (key, value) values
  ('cleaning_price_per_m2', ''),
  ('cleaning_whatsapp', ''),
  ('checkout_time', '10:00'),
  ('checkin_time', '15:00');

create table public.sync_log (
  id bigserial primary key,
  source text not null,            -- 'cron', 'webhook', 'manual'
  ok boolean not null,
  message text not null default '',
  created_at timestamptz not null default now()
);

create table public.webhook_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

-- ───────────────────────── Sigurnost (RLS) ─────────────────────────
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.units enable row level security;
alter table public.reservations enable row level security;
alter table public.cleanings enable row level security;
alter table public.maintenance_items enable row level security;
alter table public.item_photos enable row level security;
alter table public.item_comments enable row level security;
alter table public.settings enable row level security;
alter table public.sync_log enable row level security;
alter table public.webhook_events enable row level security;

-- profili: svatko vidi sebe, članovi vide članove, vlasnik uređuje
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_member());
create policy profiles_owner_write on public.profiles for update
  using (public.is_owner()) with check (public.is_owner());

-- objekti i apartmani: članovi čitaju (servis treba šifru kutije), vlasnik uređuje
create policy properties_read on public.properties for select using (public.is_member());
create policy properties_write on public.properties for all using (public.is_owner()) with check (public.is_owner());
create policy units_read on public.units for select using (public.is_member());
create policy units_write on public.units for all using (public.is_owner()) with check (public.is_owner());

-- rezervacije (imena gostiju): samo vlasnici
create policy reservations_owner on public.reservations for all using (public.is_owner()) with check (public.is_owner());

-- čišćenja: članovi čitaju; vlasnik sve; servis mijenja status preko funkcija ispod
create policy cleanings_read on public.cleanings for select using (public.is_member());
create policy cleanings_owner on public.cleanings for all using (public.is_owner()) with check (public.is_owner());

-- održavanje: vlasnik sve; servis čita i prijavljuje probleme
create policy items_read on public.maintenance_items for select using (public.is_member());
create policy items_insert on public.maintenance_items for insert with check (public.is_member());
create policy items_owner on public.maintenance_items for update using (public.is_owner()) with check (public.is_owner());
create policy items_owner_delete on public.maintenance_items for delete using (public.is_owner());

create policy photos_read on public.item_photos for select using (public.is_member());
create policy photos_insert on public.item_photos for insert with check (public.is_member());
create policy photos_delete on public.item_photos for delete using (public.is_owner());

create policy comments_read on public.item_comments for select using (public.is_member());
create policy comments_insert on public.item_comments for insert with check (public.is_member() and author_id = auth.uid());

create policy settings_read on public.settings for select using (public.is_member());
create policy settings_write on public.settings for all using (public.is_owner()) with check (public.is_owner());

create policy sync_log_read on public.sync_log for select using (public.is_owner());
-- webhook_events: bez politika = dostupno samo serveru (service role)

-- Servis za čišćenje: potvrda, početak i završetak čišćenja
create or replace function public.cleaning_set_status(p_id uuid, p_status text, p_cleaner text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member() then
    raise exception 'Nemaš pristup';
  end if;
  if p_status not in ('confirmed', 'in_progress', 'done') then
    raise exception 'Nepoznat status';
  end if;
  update public.cleanings set
    status = p_status,
    cleaner_name = coalesce(nullif(p_cleaner, ''), cleaner_name),
    confirmed_at = case when p_status = 'confirmed' then now() else coalesce(confirmed_at, now()) end,
    started_at = case when p_status = 'in_progress' then now() else started_at end,
    done_at = case when p_status = 'done' then now() else done_at end
  where id = p_id and status <> 'canceled';
end $$;

-- ───────────────────────── Spremište fotografija ─────────────────────────
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

create policy photos_bucket_read on storage.objects for select
  using (bucket_id = 'photos' and public.is_member());
create policy photos_bucket_insert on storage.objects for insert
  with check (bucket_id = 'photos' and public.is_member());
create policy photos_bucket_delete on storage.objects for delete
  using (bucket_id = 'photos' and public.is_owner());

-- ───────────────────────── Početni podaci ─────────────────────────
with zadar as (
  insert into public.properties (name, location, status_note, sort)
  values ('Apartmani Zadar', 'Zadar', '', 0)
  returning id
)
insert into public.units (property_id, name, short_name, area_m2, max_guests, sort)
select zadar.id, u.name, u.short_name, 35, 2, u.sort
from zadar, (values ('Apartman 21', 'Ap. 21', 0), ('Apartman 23', 'Ap. 23', 1), ('Apartman 31', 'Ap. 31', 2)) as u(name, short_name, sort);

insert into public.properties (name, location, status_note, sort)
values ('Kuća na jezeru Švica', 'Švica, Lika', 'U pripremi · planirani najam od svibnja 2027.', 1);
