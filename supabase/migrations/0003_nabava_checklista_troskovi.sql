-- Dodaci: potrošni materijal, check-lista čišćenja, stvarni troškovi održavanja

-- ───────── Potrošni materijal ─────────
create table public.supply_requests (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  item text not null,
  quantity text not null default '',
  status text not null default 'nedostaje' check (status in ('nedostaje', 'kupljeno')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.supply_requests enable row level security;
create policy supplies_read on public.supply_requests for select using (public.is_member());
create policy supplies_insert on public.supply_requests for insert with check (public.is_member());
create policy supplies_owner on public.supply_requests for update using (public.is_owner()) with check (public.is_owner());
create policy supplies_owner_delete on public.supply_requests for delete using (public.is_owner());

insert into public.settings (key, value) values
  ('supply_items', 'Toaletni papir
Papirnati ručnici
Sapun za ruke
Šampon i gel za tuširanje
Deterdžent za suđe
Tablete za perilicu suđa
Kava
Čaj i šećer
Vrećice za smeće
Spužve'),
  ('cleaning_checklist', 'Promijenjena posteljina
Novi ručnici
Kupaonica očišćena
Kuhinja i suđe čisti
Hladnjak prazan i čist
Podovi usisani i oprani
Smeće izneseno
Terasa pometena
Klima i svjetla ugašeni')
on conflict (key) do nothing;

-- ───────── Check-lista i fotografije čišćenja ─────────
alter table public.cleanings add column checklist jsonb not null default '[]'::jsonb;

create table public.cleaning_photos (
  id uuid primary key default gen_random_uuid(),
  cleaning_id uuid not null references public.cleanings(id) on delete cascade,
  path text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.cleaning_photos enable row level security;
create policy cleaning_photos_read on public.cleaning_photos for select using (public.is_member());
create policy cleaning_photos_insert on public.cleaning_photos for insert with check (public.is_member());
create policy cleaning_photos_delete on public.cleaning_photos for delete using (public.is_owner());

create or replace function public.cleaning_set_checklist(p_id uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member() then raise exception 'Nemaš pristup'; end if;
  update public.cleanings set checklist = coalesce(p_items, '[]'::jsonb) where id = p_id;
end $$;

-- ───────── Stvarni trošak održavanja ─────────
alter table public.maintenance_items add column actual_eur numeric(10,2);

-- prava pristupa (novi Supabase projekti ih ne daju automatski)
grant select, insert, update, delete on public.supply_requests, public.cleaning_photos to authenticated, service_role;
grant execute on function public.cleaning_set_checklist(uuid, jsonb) to authenticated, service_role;
