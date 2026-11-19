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
  is_24_hours boolean,
  has_emergency_room boolean,
  phone_number text,
  address text not null,
  city text,
  latitude double precision not null,
  longitude double precision not null,
  verified_bpom boolean not null default false,
  source text not null default 'unknown',
  is_verified boolean not null default false,
  source_url text,
  verified_at timestamptz,
  created_at timestamptz default now()
);

alter table public.healthcare_facilities
  alter column is_24_hours drop default,
  alter column has_emergency_room drop default;

-- Indeks spasial koordinat dan tipe faskes
create index if not exists idx_healthcare_facilities_coords
  on public.healthcare_facilities (latitude, longitude);

create index if not exists idx_healthcare_facilities_type
  on public.healthcare_facilities (type);

create index if not exists idx_healthcare_facilities_emergency
  on public.healthcare_facilities (has_emergency_room)
  where has_emergency_room = true;
