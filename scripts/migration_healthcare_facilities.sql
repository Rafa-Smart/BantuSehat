-- ==============================================================================
-- MIGRATION: HEALTHCARE FACILITIES & VERIFIED PHARMACIES TABLE
-- Fitur 5: Radar Apotek & Faskes Terdekat BPOM / OpenStreetMap
-- ==============================================================================

do $$ begin
  create type facility_type as enum ('hospital', 'clinic', 'puskesmas', 'pharmacy');
exception when duplicate_object then null; end $$;

create table if not exists public.healthcare_facilities (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  type facility_type not null,
  is_24_hours boolean default false,
  has_emergency_room boolean default false,
  phone_number text,
  address text not null,
  city text,
  latitude double precision not null,
  longitude double precision not null,
  verified_bpom boolean default true,
  source text default 'kemenkes_verified',
  created_at timestamptz default now()
);

-- Indeks spasial koordinat dan tipe faskes
create index if not exists idx_healthcare_facilities_coords
  on public.healthcare_facilities (latitude, longitude);

create index if not exists idx_healthcare_facilities_type
  on public.healthcare_facilities (type);

create index if not exists idx_healthcare_facilities_emergency
  on public.healthcare_facilities (has_emergency_room)
  where has_emergency_room = true;
