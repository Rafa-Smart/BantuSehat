-- Direktori fasilitas kini bersumber dari data/seed_healthcare_facilities.json, yang
-- dihasilkan dari RS Online (SIRS) Kemenkes: satu halaman profil resmi per RS.
-- Baris lama tidak punya provenance per fasilitas: 23 baris katalog legacy menunjuk
-- beranda situs, dan 18 baris yang ditambahkan manual menunjuk URL kemkes.go.id/faskes/...
-- yang mengembalikan 404. Tidak ada tabel lain yang mereferensikan tabel ini.
delete from public.healthcare_facilities
where source_url is null
   or source_url !~ '^https://sirs\.kemkes\.go\.id/fo/home/profile_rs/[0-9]+$';

-- Kunci upsert seeder (on_conflict=source_url); NULL tetap boleh lebih dari satu.
create unique index if not exists healthcare_facilities_source_url_key
  on public.healthcare_facilities (source_url);
