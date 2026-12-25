# Akun demo juri (Supabase cloud)

Dua akun utama berisi riwayat sintetis yang saling terhubung, supaya juri bisa langsung mencoba semua fitur tanpa mengisi data dari nol. Semua nama, angka, dan cerita adalah data buatan; tidak ada data orang nyata.

| Peran | Email | Persona |
|---|---|---|
| Pasien | `pasien-demo@example.com` | Sari Wulandari, 36 th, Bandung. Hipertensi derajat 1, maag berulang, alergi amoksisilin |
| Dokter | `dokter-demo@example.com` | dr. Laras Pramesti, Sp.PD (terverifikasi) |

Sandi tidak ditulis di repo. Pemilik proyek mengaturnya dengan prompt tersembunyi:

```bash
backend/.venv/bin/python scripts/seed_demo_accounts.py set-password
```

## Isi data

**Pasien (Sari)**
- 5 percakapan Chat AI: demam/DBD, tensi tinggi, maag, luka bakar, hasil kolesterol.
- 4 SOAP terenkripsi dalam grup (Infeksi & Demam, Tekanan Darah, Pencernaan, Luka & Kulit). SOAP hipertensi punya 3 entri berurutan.
- 4 hasil wawancara skrining yang dinilai mesin skrining aplikasi (DBD, hipertensi, dispepsia, sakit kepala tegang).
- 19 log tekanan darah yang menurun bertahap, detak jantung (kamera dan manual), visus, buta warna, pendengaran, antropometri, gula darah.
- 10 hasil lab (darah lengkap saat demam, profil metabolik), 1 pindai luka, 1 pindai kulit.
- 4 pengingat obat/perawatan beserta riwayat kepatuhan dosis.
- Konsultasi dengan dokter: 2 selesai, 1 terkonfirmasi mendatang, 1 menunggu. Pesan langsung dengan dr. Laras dan dr. Nadia.

**Dokter (dr. Laras)**
- 9 janji konsultasi dengan 7 pasien (selesai, terkonfirmasi, menunggu, dibatalkan, ditolak) dan catatan dokter.
- 12 slot jadwal terbuka (video dan tatap muka).
- 3 salinan SOAP pasien di portal dokter, serta SOAP yang dibagikan ke sesi konsultasi.
- 5 percakapan pesan langsung dengan pasien (1 permintaan baru menunggu persetujuan).

**Komunitas**
- 26 postingan edukasi dan cerita (DBD, hipertensi, kolesterol, diabetes, gizi, anak, kulit, TBC, kesehatan jiwa, dll.) dengan 71 komentar berutas, suka, simpan, dan ikuti.

## Menjalankan ulang

Seed bersifat idempoten: data lama kedua akun dihapus lalu ditulis ulang, dan tanggal riwayat dihitung relatif terhadap hari seed dijalankan.

```bash
backend/.venv/bin/python scripts/seed_demo_accounts.py seed
```

Skrip membaca `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, dan `DATA_ENCRYPTION_KEY` dari `.env`. Kunci enkripsi harus sama dengan yang dipakai backend produksi agar SOAP dan profil medis terbaca. Konten demo ada di `scripts/demo_seed_content.py`.

Catatan: alamat `@gmail.com` di atas bisa saja dimiliki orang lain di Gmail. Pemilik alamat asli dapat memakai fitur lupa sandi untuk mengambil alih akun demo, jadi jangan simpan data penting di akun ini.
