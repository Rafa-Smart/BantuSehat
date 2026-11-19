-- BPOM NIE identifies a registered product and is the idempotency key for
-- trusted catalog imports. Stop before creating the index if old imports
-- already contain duplicate non-empty NIE values; preserve rows for review.
do $$
begin
  if exists (
    select 1
    from public.medicines
    where nullif(btrim(bpom_registration_number), '') is not null
    group by btrim(bpom_registration_number)
    having count(*) > 1
  ) then
    raise exception 'Duplicate BPOM registration numbers exist; review and reconcile those rows before applying the unique index.';
  end if;
end;
$$;

create unique index if not exists idx_medicines_bpom_registration_unique
  on public.medicines (bpom_registration_number);
