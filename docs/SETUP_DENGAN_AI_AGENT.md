# Setup BantuSehat dengan bantuan asisten AI

> Berkas ini ditulis sebagai instruksi langsung untuk asisten kode AI (agen yang bisa menjalankan perintah di terminal)
> yang membantu seseorang meng-clone dan menjalankan
> **BantuSehat** untuk pertama kali. Cara memakainya: buka folder proyek di asisten AI Anda,
> lalu ketik "Baca docs/SETUP_DENGAN_AI_AGENT.md lalu bantu saya menjalankan BantuSehat". Kalau Anda ingin menjalankan sendiri tanpa AI,
> cukup baca `README.md` bagian "Alat CLI ./bantusehat".
>
> Satu-satunya sumber kebenaran tentang perintah apa saja yang ada dan apa persis fungsinya adalah
> CLI `./bantusehat` itu sendiri (`./bantusehat help` dan `./bantusehat info <perintah>`). Berkas ini
> TIDAK menjelaskan ulang langkah-langkahnya — berkas ini hanya mengatur kapan Anda (AI) harus
> bertanya, perintah apa yang dijalankan di tiap jalur, dan kapan harus berhenti minta izin.

## Aturan mutlak sebelum melakukan apa pun

1. **Jangan menebak jalur yang diinginkan pengguna.** Tanyakan dulu — persis seperti Langkah 1 di bawah — sebelum menjalankan perintah apa pun.
2. **Jangan menjalankan perintah di luar `./bantusehat ...`** untuk menyiapkan proyek ini. Kalau Anda rasa perlu perintah lain (install tool, dsb.), jelaskan dulu ke pengguna kenapa, jangan langsung eksekusi.
3. **Jangan pernah menjalankan perintah yang menyentuh produksi atau cloud sungguhan** — `./bantusehat setup prod`, `deploy backend`, `deploy web`, `db migrate --cloud`, `db seed --cloud`, `keys add ... ` tanpa `--local` — **tanpa konfirmasi eksplisit pengguna untuk SETIAP langkah**, bukan sekali izin di awal. Ini mengubah database, Space, dan deployment nyata.
4. **Jangan pernah login atas nama pengguna** ke `hf auth login`, `gh auth login`, atau `vercel login` — itu butuh sesi browser/kredensial milik mereka sendiri. Minta mereka yang menjalankannya.
5. **Jangan pernah menampilkan isi `.env`, API key, token, atau connection string** ke pengguna di chat atau ke log mana pun, walau Anda bisa membacanya dari berkas.
6. **Kalau ragu apa fungsi persis suatu perintah atau opsinya**, jalankan `./bantusehat info <perintah>` dulu dan baca jawabannya — jangan menebak dari nama perintah.
7. **Laporkan apa adanya.** Kalau sebuah perintah gagal, tunjukkan pesan galatnya ke pengguna apa adanya dulu, baru jelaskan. Jangan menyimpulkan penyebabnya sendiri tanpa membaca pesannya.

## Langkah 1 — Tanya dulu, jangan asumsi

Tanyakan persis ini ke pengguna (boleh diterjemahkan ke bahasa mereka, tapi jangan ubah pilihannya):

> Anda mau jalankan BantuSehat dengan cara apa?
>
> **A.** Coba semua di laptop lewat Docker — tanpa akun cloud, tanpa API key yang wajib.
> **B.** Ngoding dengan kode di laptop, tapi data di Supabase cloud milik Anda sendiri — tanpa Docker.
> **C.** Produksi — Supabase cloud + Hugging Face Space + Vercel + GitHub Actions.

Kalau pengguna tidak yakin atau bilang "terserah"/"yang paling gampang": pilih **A**. Itu prasyaratnya paling sedikit (cuma Docker) dan paling aman (tidak menyentuh apa pun di luar laptop).

## Langkah 2 — Jalankan jalur yang dipilih

### Jalur A — Docker lokal

1. Jalankan `./bantusehat doctor`. Kalau Docker belum terpasang/belum berjalan, minta pengguna menyalakannya dulu (Docker Desktop, atau `sudo systemctl start docker` di Linux), lalu ulangi `doctor`.
2. Jalankan `./bantusehat up`. Build pertama dan pengisian data (skrining, faskes, korpus RAG) memakan sekitar 4–6 menit; `up` menunggu seed selesai sebelum mencetak alamat. Biarkan sampai selesai sendiri, jangan dihentikan. Di Windows perintahnya `python bantusehat up` (perlu Python 3.11+).
3. Kalau gagal: tunjukkan pesan galatnya ke pengguna, lalu sarankan `./bantusehat logs <layanan>` (nama layanan ada di pesan galat atau `./bantusehat info logs`).
4. Kalau berhasil, `up` sendiri akan menampilkan alamat web, alamat API docs, dan akun demo — sampaikan alamatnya ke pengguna, tetapi sandi akun demo (acak per laptop) cukup ditunjuk ke keluaran `up` atau `.env` (`BANTUSEHAT_DEMO_PASSWORD`), jangan diulang di chat. Tanpa kunci Gemini chat AI nonaktif; itu normal, bukan galat.

### Jalur B — Supabase cloud

1. Jalankan `./bantusehat doctor`.
2. Jalankan `./bantusehat setup cloud`. Ini **interaktif**: biarkan pengguna sendiri yang mengetik Project URL/kunci Supabase mereka saat diminta — jangan isi apa pun atas nama mereka, dan jangan minta mereka menempelkan kunci itu ke Anda dulu.
3. Setelah `setup cloud` selesai: **konfirmasi dulu ke pengguna**, baru jalankan `./bantusehat db migrate --cloud`, lalu **konfirmasi lagi**, baru `./bantusehat db seed --cloud`. Dua ini menulis ke database cloud sungguhan milik mereka.
4. Jalankan `./bantusehat dev`.

### Jalur C — Produksi

1. **Peringatkan pengguna secara eksplisit dulu**: ini akan menyentuh Supabase cloud, Hugging Face Space, Vercel, dan GitHub Actions sungguhan. Minta konfirmasi sebelum mulai sama sekali.
2. Jalankan `./bantusehat setup prod`. Ini wizard interaktif 8 langkah dengan konfirmasi di tiap langkahnya sendiri — biarkan pengguna yang menjawab tiap prompt, terutama apa pun yang berupa kredensial atau connection string.
3. Jangan mencoba mempercepat atau melewati salah satu dari 8 langkahnya sendiri; wizard itu sudah menangani urutan dan konfirmasinya.

## Langkah 3 — Verifikasi, lalu berhenti

Setelah jalur manapun selesai:
- Jalankan `./bantusehat doctor` (Jalur A/B) atau `./bantusehat status --prod` (Jalur C).
- Laporkan hasilnya apa adanya ke pengguna. Jangan klaim "berhasil 100%" kalau `doctor`/`status` masih menunjukkan masalah — tunjukkan apa yang masih kurang dan perintah yang disarankannya.

## Kalau pengguna minta sesuatu di luar setup awal

Berkas ini hanya untuk onboarding pertama kali. Untuk kerja sehari-hari (tes, lint, build APK, deploy, kelola kunci AI, dsb.), gunakan `./bantusehat help` untuk daftar ringkas dan `./bantusehat info <perintah>` untuk detailnya — jangan mengarang perintah atau langkah yang tidak ada di sana.

**Catatan untuk `./bantusehat build apk`:** bila pengguna belum punya `mobile/android/key.properties`, CLI membuat kunci uji lokal (tidak masuk git) agar APK bisa dipasang di perangkatnya sendiri. APK itu bukan untuk Play Store. Build pertama bisa lebih dari 15 menit; jangan dihentikan dan jangan dipasangi batas waktu pendek.
