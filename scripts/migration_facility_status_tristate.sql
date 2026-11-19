-- Preserve unknown facility capability/opening status as NULL. Legacy false
-- defaults did not distinguish an actual negative from missing source data.
alter table public.healthcare_facilities
  alter column is_24_hours drop default,
  alter column has_emergency_room drop default;

update public.healthcare_facilities
set is_24_hours = null,
    has_emergency_room = null;

-- A source is verified only when it points to a specific resource on Kemenkes.
create or replace function public.find_nearby_healthcare_facilities (
  user_latitude double precision,
  user_longitude double precision,
  radius_km double precision,
  requested_type public.facility_type default null
)
returns table (
  id uuid,
  name text,
  type public.facility_type,
  is_24_hours boolean,
  has_emergency_room boolean,
  phone_number text,
  address text,
  city text,
  latitude double precision,
  longitude double precision,
  source text,
  source_url text,
  is_verified boolean,
  verified_at timestamptz,
  distance_km double precision
)
language sql stable security definer
set search_path = ''
as $$
  with candidates as (
    select f.*,
      2 * 6371.0088 * asin(sqrt(least(1.0,
        power(sin(radians(f.latitude - user_latitude) / 2), 2) +
        cos(radians(user_latitude)) * cos(radians(f.latitude)) *
        power(sin(radians(f.longitude - user_longitude) / 2), 2)
      ))) as computed_distance
    from public.healthcare_facilities as f
    where f.is_verified is true
      and f.source_url ~* '^https://([A-Za-z0-9-]+\.)*kemkes\.go\.id/[^?#]+'
      and f.verified_at between now() - interval '180 days' and now()
      and user_latitude between -90 and 90
      and user_longitude between -180 and 180
      and radius_km between 0.5 and 50
      and (requested_type is null or f.type = requested_type)
  )
  select id, name, type, is_24_hours, has_emergency_room, phone_number, address,
    city, latitude, longitude, source, source_url, is_verified, verified_at,
    computed_distance as distance_km
  from candidates
  where computed_distance <= radius_km
  order by computed_distance
  limit 100;
$$;

revoke all on function public.find_nearby_healthcare_facilities(
  double precision, double precision, double precision, public.facility_type
) from public;
grant execute on function public.find_nearby_healthcare_facilities(
  double precision, double precision, double precision, public.facility_type
) to anon, authenticated;
