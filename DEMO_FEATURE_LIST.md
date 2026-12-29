# Daftar Fitur Demo BantuSehat (urutan rekam)

Hanya urutan dan tujuan tiap bagian. Naskah per take menyusul.
Akun: **P** = Pasien (Sari Wulandari), **D** = Dokter (dr. Laras Pramesti), **HP** = Android.

## BLOK A. Pembuka dan halaman publik
| # | Fitur | Akun |
|---|---|---|
| 1 | Perkenalan (wajah penuh) | - |
| 2 | Landing page: hero dan masalah | publik |
| 3 | Landing page: desain, palet, font, maskot Bino | publik |
| 4 | Landing page: responsif (mode ponsel 375 px) | publik |
| 5 | Landing page: alur "Satu hari", 9 fitur utama (= solusi), bagian dokter | publik |
| 6 | Footer: Kebijakan privasi, Batasan medis, Bantuan, Darurat 119 | publik |

## BLOK B. Masuk ke aplikasi
| # | Fitur | Akun |
|---|---|---|
| 7 | Daftar akun baru (alur registrasi) | - |
| 8 | Persetujuan data (consent UU PDP) | - |
| 9 | Masuk (login) | P |
| 10 | Beranda: tur ringkas kartu dan sidebar | P |
| 11 | SOS 119 dan profil darurat (batalkan hitung mundur!) | P |
| 12 | Pengaturan: profil, kontak terpercaya | P |

## BLOK C. Deteksi Dini (dari yang paling kecil)
| # | Fitur | Akun |
|---|---|---|
| 13 | Katalog Deteksi Dini (4 domain) | P |
| 14 | Penglihatan: ketajaman, buta warna, kontras | P |
| 15 | Pendengaran: nada murni (pakai headphone) | P |
| 16 | (Dilewati: tes tinnitus belum ada di aplikasi) | - |
| 17 | Kognitif: PVT, memori tertunda, Stroop, menggambar jam | P |
| 18 | Motorik dan keseimbangan: spiral, finger tapping, Romberg, tremor | P |
| 19 | Tes penyakit (FINDRISC dan modul lain): pertanyaan bercabang | P |
| 20 | Hasil tes, lalu tombol lanjut ke Chat AI | P |

## BLOK D. Chat AI dan wawancara (alur inti)
| # | Fitur | Akun |
|---|---|---|
| 21 | Chat AI: pertanyaan umum, jawaban dengan sitasi (RAG) | P |
| 22 | Chat AI: triase darurat ("nyeri dada dan sesak" -> 119) | P |
| 23 | Chat AI: sangkalan dipahami ("tidak pingsan, cuma pusing" -> bukan darurat) | P |
| 24 | Chat AI: AI bertanya balik (pilihan 1-4) | P |
| 25 | Chat AI: draf pengingat obat (hanya bila diminta) | P |
| 26 | Wawancara terpandu (9 topik, pertanyaan bercabang) | P |
| 27 | Ringkasan wawancara, lalu Simpan ke SOAP | P |
| 28 | Catatan: draf SOAP terbentuk, tinjau dan edit | P |
| 29 | Bagikan SOAP (QR atau tautan) | P |

## BLOK E. Alat bantu
| # | Fitur | Akun |
|---|---|---|
| 30 | Radar faskes dan apotek (dibuka dari hasil wawancara/deteksi dini) | P |
| 31 | Pindai: DermaScan | P |
| 32 | Pindai: WoundScan | P |
| 33 | Pindai: LabScan (OCR hasil lab) | P |
| 34 | Pindai: PPG (detak jantung lewat kamera) | P |
| 35 | Pengingat obat: buat, jadwal, kanal Telegram/Web Push | P |
| 36 | Catatan: riwayat pemeriksaan lengkap | P |

## BLOK F. Sosial dan konsultasi dokter
| # | Fitur | Akun |
|---|---|---|
| 37 | Komunitas: baca, buat postingan | P |
| 38 | Chats: pesan langsung ke dokter | P |
| 39 | **Pindah ke akun dokter**: Portal Dokter | D |
| 40 | Dokter: buat jadwal praktik (Kalender Jadwal) | D |
| 41 | **Kembali ke pasien**: cari dokter di Konsultasi | P |
| 42 | Pasien: pilih jadwal kosong, kirim permintaan | P |
| 43 | Dokter: Permintaan Konsultasi, setujui | D |
| 44 | Pasien: bagikan SOAP ke dokter sebelum konsultasi | P |
| 45 | Dokter: buka SOAP pasien | D |
| 46 | Konsultasi video (scene LAYAR-SAJA, kamera dipakai Daily) | P + D |
| 47 | Dokter: jawab di Chats / lihat catatan setelah konsultasi | D |

## BLOK G. Admin dan mobile
| # | Fitur | Akun |
|---|---|---|
| 48 | Panel Admin: verifikasi dokter, moderasi | Admin |
| 49 | Android (Flutter): login, Beranda, Chat AI | HP |
| 50 | Android: Deteksi Dini, Pindai, Radar, Catatan | HP |

## BLOK H. Di balik layar (urutan mengikuti slide Canva 10-14)
| # | Topik |
|---|---|
| 51 | Logika code: triase deterministik, 35 modul, 293 pertanyaan |
| 52 | Keamanan: 4 pintu, RLS, 20 tes akses tanpa izin |
| 53 | Kerapian: arsitektur berlapis, 18 tes arsitektur |
| 54 | Database: 50 tabel, 66 relasi |
| 55 | Performa: 416 -> 167 ms |
| 56 | Easy Dev: `git clone` -> `docker compose up` |
| 57 | Penutup (wajah penuh) |

## Dependensi urutan (jangan dibalik)

- **40 sebelum 42**: jadwal dokter harus ada, kalau tidak pasien tidak bisa memilih slot.
- **43 sebelum 46**: video hanya bisa dimulai setelah janji disetujui.
- **27 sebelum 44**: SOAP harus ada sebelum dibagikan.
- **20 dan 27 menuju 30**: Radar dibuka dari hasil, alurnya mengalir.
- **39-47** dua akun bergantian: pakai dua container Firefox. Nomor 46 butuh kedua tab terbuka.
- **7 (registrasi)**: pakai email uji; siapkan verifikasi email dulu bila ada.

## Keputusan yang belum final

1. Nomor 7-8: didemokan sungguhan atau cukup sampai layar consent lalu pindah ke login Sari?
2. Nomor 48 (Admin): masuk video atau dilewati?
3. Blok G (Android): apakah ada HP yang bisa dicolok ke laptop? adb belum mendeteksi perangkat.

## Belum diverifikasi langsung di aplikasi (cek saat gladi)

- Nomor 5 (isi bagian dokter di landing), 25 (draf pengingat), 38 (DM dokter), 47 (aksi dokter pasca-konsultasi).
- Apakah tombol 119 terlihat di halaman Masuk.
