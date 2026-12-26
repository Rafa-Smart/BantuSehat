# Data demo Scan (BantuSehat)

Folder lokal: `/home/rafasmart/Projects/personal/PROJECTS/HEALTY/data/demo_scan/`
Semua berkas sudah diuji lewat pipeline backend sungguhan (benchmark `scripts/benchmark_scanners.py`); hanya sampel yang terbaca benar yang dimasukkan.

## Lab (`lab/`) — pilih jenis kelamin sesuai tabel, umur bebas (dewasa)
| Berkas (format: pdf, docx, xlsx, png, jpg, txt) | Gender | Hasil yang diharapkan |
|---|---|---|
| `lab_dengue.*` | Laki-laki | 4 parameter; 2 di luar rentang (Trombosit rendah, Leukosit rendah), pola mirip DBD |
| `lab_anemia.*` | Perempuan | 6 parameter, semua di luar rentang (Hb, Ht, MCV, MCH rendah); pola anemia defisiensi besi |
| `lab_metabolik.*` | Laki-laki | 11 parameter; 8 di luar rentang (gula darah, HbA1c/lipid tinggi) |
| `lab_normal.*` | Perempuan | 9 parameter; semua normal |

Catatan: versi PDF `anemia` dan `metabolik` membaca 1 baris lebih sedikit (PDF teks kehilangan satu baris); versi lain membaca semua.

## Kulit (`kulit/`) — DermaScan (foto lesi)
`kulit_melanoma`, `kulit_bcc` → risiko tinggi; `kulit_akiec` (sedang); `kulit_nevi`, `kulit_benign_keratosis`, `kulit_bkl`, `kulit_vasc` → jinak/rendah.

## Luka (`luka/`) — WoundScan (foto luka)
`luka_burn_degree1` (hijau), `luka_burn_degree2` (kuning), `luka_burn_degree3` (merah), `luka_cut_superficial`, `luka_infected_wound` (infeksi).

Hasil AI bukan diagnosis. Model kadang meleset pada gambar ambigu; 4 sampel yang pernah meleset (akiec sampel, bcc ext, nevi ext, cut sampel) sengaja tidak dimasukkan ke demo.
