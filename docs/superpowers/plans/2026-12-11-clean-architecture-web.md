# Clean Architecture Web (Rencana 2 dari 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web Next.js mematuhi aturan dependensi Clean Architecture/Ponytail sepenuhnya: presentation dan app tidak mengimpor `@/data/*` langsung, tidak ada fungsi/komponen di atas 150 baris, dan tidak ada file di atas 400 baris. Semua dibuktikan oleh gate yang diperketat dan characterization test, tanpa perubahan perilaku atau tampilan.

**Architecture:**
- Gate dulu dengan allowlist ratchet yang hanya boleh menyusut.
- Lapisan baru `src/composition/` menjadi satu-satunya titik rakit. Hanya lapisan ini yang boleh mengimpor `@/data/*`. Ia mengekspor use case dan klien yang sudah dirakit, bertipe interface domain bila interface-nya ada. Lapisan ini setara `backend/app/composition/`.
- Fungsi murni di `data/` yang tidak melakukan I/O dipindah ke `domain/`.
- Komponen raksasa dipecah menjadi subkomponen dan hook per tanggung jawab. Sebelum dipecah, perilakunya dikunci dengan golden HTML yang direkam dari kode lama.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 6, Vitest 5. Tambahan devDependency saja: `@testing-library/react`, `happy-dom`.

**Spec:** `docs/superpowers/specs/2026-12-11-clean-architecture-full-compliance-design.md`

## Global Constraints

- Cabang `claude/determined-wright-6e29sk`. Commit per task, push setelah task hijau. Tidak ada PR.
- Yang tidak boleh berubah:
  - teks yang tampil ke pengguna
  - markup/HTML yang dirender
  - kelas CSS
  - route Next.js
  - path, metode, dan isi respons BFF `src/app/api/**`
  - cookie (nama, atribut, isi)
  - fixture `contracts/parity/`
  - `package.json` `dependencies`
- Boleh menambah `devDependencies`: hanya `@testing-library/react` dan `happy-dom`.
- Baseline per 2026-12-11, dijalankan dari `web/` setelah `npm ci`:
  - `npx vitest run` menghasilkan `684 passed (684)`. Spec menyebut 9 tes merah, tetapi sekarang semuanya hijau. Ruling: baseline-nya 684/684, dan setelah ini tidak boleh ada tes merah.
  - `node scripts/check-architecture.mjs`: OK.
  - `npx tsc --noEmit`: OK.
  - `npm run tokens:check`: OK.
  - `npx eslint .`: `37 problems (30 errors, 7 warnings)`, semuanya sudah ada sebelumnya. Jumlah error dan warning tidak boleh naik. Pelanggaran lint ikut pindah bersama kodenya, tidak diperbaiki diam-diam.
- Tes lama tidak boleh dihapus, di-skip, atau dilonggarkan. Yang boleh berubah hanya import path dan target `vi.mock(...)`, dan hanya bila modulnya pindah.
- Aturan lapisan, ditegakkan `scripts/check-architecture.mjs`:
  - **presentation:** tidak boleh mengimpor `@/data/*`. Boleh mengimpor `@/composition/*`, `@/domain/*`, `@/core/*`, dan `@/presentation/*`.
  - **app:** tidak boleh mengimpor `@/data/*`, dan tetap Server Component (aturan lama).
  - **composition:** boleh mengimpor `@/data/*`, `@/domain/*`, dan `@/core/*`. Tidak boleh mengimpor `@/presentation/*` atau `@/app/*`.
  - **data:** tidak boleh mengimpor `@/presentation/*`, `@/app/*`, atau `@/composition/*`.
  - **domain:** aturan lama, ditambah tidak boleh mengimpor `@/composition/*` dan `@/core/*`.
  - **core:** tidak boleh mengimpor `@/data/*`, `@/presentation/*`, `@/app/*`, atau `@/composition/*`.
  - Import relatif yang keluar dari folder lapisannya dinilai dengan aturan yang sama: path di-resolve lebih dulu, lalu ditentukan lapisannya.
- Batas ukuran untuk semua `src/**/*.{ts,tsx}`, diukur dengan AST TypeScript dari baris awal sampai akhir node:
  - fungsi, arrow function, dan method ≤ 150 baris
  - file ≤ 400 baris
- Pemecahan komponen hanya boleh berupa extract component, hook, atau modul. Yang harus identik:
  - urutan hook
  - urutan efek
  - lifetime instance repositori/klien (per modul tetap per modul, per render tetap per render, `useMemo`/`useRef` tetap sama)
- `'use client'` dipasang di setiap file baru yang memakai hook atau event handler.
- Anti abstraksi berlebihan:
  - Interface domain baru hanya boleh dibuat bila klien itu punya ≥ 2 operasi I/O yang dipakai presentation.
  - Selain itu, composition mengekspor fungsi atau instance yang sudah ada, dengan tipe eksplisit.
  - Jangan membuat use case yang isinya hanya meneruskan satu panggilan tanpa logika.
- Fungsi di `data/` yang murni dipindah ke `domain/`. Murni artinya:
  - tidak melakukan `fetch`
  - tidak menyentuh storage, cookie, `window`, atau `document`
  - tidak mengimpor `@/core/network`

  Modul lama di `data/` tetap ada sebagai re-export bila masih diimpor oleh `data/` lain atau oleh tes. Re-export ini dihapus di Task 15 bila tidak dipakai lagi.

## Review Focus

1. **Lifetime instance tidak boleh berubah.** Repositori yang sekarang dibuat di level modul tidak boleh menjadi instance per render, dan sebaliknya. Contohnya `new ChatRepositoryImpl()` di dalam komponen, atau di level modul. Kalau berubah, state cache dan subscription ikut berubah tanpa terlihat. (Task 2–4: tes identitas instance.)
2. **HTML render server tidak boleh berubah.** `renderToString` dari setiap layar sebelum dan sesudah pemecahan harus identik byte per byte, termasuk `useId` dan urutan atribut. Kalau berbeda, hydration mismatch muncul di produksi. (Task 5–14: golden SSR.)
3. **Browser tanpa API yang dibutuhkan.** Pengguna tanpa izin mikrofon/kamera, atau di browser tanpa `AudioContext`, `getUserMedia`, atau `navigator.vibrate`, harus tetap melihat pesan galat yang sama seperti sekarang. (Task 6, 7, 9: skenario API tidak tersedia.)
4. **Cookie sesi dan galat BFF.** Cookie sesi kedaluwarsa atau rusak pada BFF `account-label` dan rute auth harus menghasilkan status dan isi galat yang sama: 400, 403, 404, dan body `detail` yang sama. (Task 2: tes route handler.)
5. **Waktu dan acak.** Timer, `Date.now()`, dan `Math.random()` di skrining kognitif, pendengaran, dan penglihatan harus memberi urutan soal dan skor identik untuk seed dan jam yang sama. (Task 5–7: jam dan acak dibekukan di harness.)

## Prosedur characterization (berlaku untuk Task 5–14)

1. **Harness.** Tulis harness di `web/tests/characterization/<area>.harness.tsx`. Harness mengekspor daftar skenario. Setiap skenario:
   - membekukan jam dengan `vi.useFakeTimers({ now: new Date('2026-01-15T09:00:00+07:00') })`
   - membuat `Math.random` deterministik (LCG seed 42)
   - me-mock modul `@/data/*` yang dipakai dengan recording fake
   - menjalankan `renderToString(<Screen .../>)`
   - lalu di `// @vitest-environment happy-dom` me-render dengan `@testing-library/react` dan menjalankan alur utama (klik, isi, `act` + `vi.advanceTimersByTime`)

   Keluaran setiap skenario: `{ ssr: string, steps: [{ label, html: container.innerHTML }], calls: [...] }`.
2. **Rekam golden dari kode lama.**
   - Buat worktree sementara: `git worktree add /tmp/claude-0/s/247077059548/scratchpad/base-<task> <BASE>`.
   - Buat symlink `node_modules` ke `web/node_modules`, lalu salin harness ke worktree.
   - Jalankan dengan `RECORD_GOLDEN=1` sehingga golden ditulis ke `web/tests/characterization/golden/<area>.json`.
   - Hapus worktree. Rekam dua kali; hasilnya harus identik.
3. **Tes perbandingan.** `web/tests/characterization/<area>.test.tsx` membandingkan keluaran dengan golden memakai `toEqual` (objek utuh). Tes harus hijau terhadap kode lama.
4. **Mutasi sengaja.** Ubah satu teks, satu urutan efek, dan satu cabang galat di komponen target. Tes harus merah setiap kali. Kembalikan, lalu catat hasilnya di laporan.
5. **Pecah komponen,** lalu jalankan seluruh verifikasi. Hapus entri allowlist yang sudah patuh. Stale entry harus nol.
6. **Bug lama** dicatat di laporan task, tidak diperbaiki.

Verifikasi standar setiap task, dijalankan dari `web/`:

```bash
npx vitest run && node scripts/check-architecture.mjs && npx tsc --noEmit && npm run tokens:check && npx eslint . | tail -1
```

Expected: tes lulus semua, gate OK, tsc OK, token OK, dan ESLint ≤ 30 errors / ≤ 7 warnings.

---

### Task 1: Alat uji, baseline, dan gate ratchet

**Files:**
- Modify: `web/package.json` dan `web/package-lock.json` (devDependencies), `web/scripts/check-architecture.mjs`, `web/tests/unit/check-architecture.test.ts`
- Create: `web/scripts/architecture-allowlist.mjs`, `web/tests/characterization/README.md` (prosedur di atas, ringkas)

**Interfaces:**
- Produces di `architecture-allowlist.mjs`:
  - `IMPORT_ALLOWLIST: Record<string, string[]>`, dengan key path file `src/...` dan nilai spec import terlarang yang masih ada
  - `FUNCTION_LENGTH_ALLOWLIST: Record<string, number>`, dengan key `src/<path>::<nama>` dan nilai panjang saat ini. Nama diambil dari nama deklarasi, nama variabel untuk arrow function, atau `Kelas.method`. Bila ada nama ganda dalam satu file, tambahkan `#<n>`.
  - `FILE_LENGTH_ALLOWLIST: Record<string, number>`
- Produces di `check-architecture.mjs`: ekspor `findViolations(files, pkg)` yang sudah ada tetap dipertahankan, dengan signature yang sama. Tambahkan ekspor `measureFunctionLengths(path, content) => Array<{ key: string, lines: number }>` dan `ratchetProblems(current, allowlist) => string[]`. Pesan stale: `hapus entri <key> dari architecture-allowlist.mjs`.

- [ ] **Step 1: Pasang dependency dan catat baseline**

Run: `cd web && npm ci && npm i -D @testing-library/react happy-dom && npx vitest run | tail -4`. Expected: `684 passed (684)`.

- [ ] **Step 2: Tulis tes gate dulu di `check-architecture.test.ts`**

Kasus yang wajib ada, masing-masing dengan berkas sintetis:
- `src/presentation/x.tsx` mengimpor `@/data/a` → pelanggaran.
- `src/presentation/x.tsx` mengimpor `../../data/a` → pelanggaran.
- `src/app/p/page.tsx` mengimpor `@/data/a` → pelanggaran.
- `src/composition/a.ts` mengimpor `@/presentation/x` → pelanggaran.
- `src/composition/a.ts` mengimpor `@/data/a` → OK.
- `src/core/a.ts` mengimpor `@/data/a` → pelanggaran.
- `src/domain/a.ts` mengimpor `@/core/x` → pelanggaran.
- Fungsi 151 baris → pelanggaran. 150 baris → OK.
- File 401 baris → pelanggaran.
- Ratchet: entri yang bertambah panjang, entri baru, dan entri stale masing-masing menghasilkan problem.

- [ ] **Step 3: Implementasi aturan baru dan isi allowlist dengan skrip satu kali**

Hitung pelanggaran memakai fungsi yang sama dengan gate, dengan `typescript` dari `devDependencies`. Perkiraan hasil:
- sekitar 65 berkas presentation dan 11 berkas app yang mengimpor `@/data/*`
- sekitar 69 fungsi di atas 150 baris
- sekitar 33 file di atas 400 baris

Cek juga apakah ada import domain → core. Bila ada, masukkan ke allowlist. Jangan diubah di task ini.

- [ ] **Step 4: Buktikan gate menggigit**

Tambahkan sementara `import '@/data/auth/jwt-claims'` ke `src/presentation/components/loading-skeleton.tsx`. Gate harus gagal. Kembalikan.

- [ ] **Step 5: Jalankan verifikasi standar, lalu commit dan push**

Pesan commit: `test(web-arch): gate ratchet lapisan composition, panjang fungsi, dan panjang file`.

### Task 2: Composition root dan BFF auth

**Files:**
- Create:
  - `web/src/composition/auth.ts`
  - `web/src/domain/auth/jwt-claims.ts` (fungsi murni dari `data/auth/jwt-claims.ts`)
  - `web/src/data/auth/account-access.ts`, berisi logika `accountAccess`, `validUserId`, dan `upstreamRequest` dari route `account-label`
- Modify: `src/app/api/_lib/{context,session}.ts`, semua `src/app/api/auth/*/route.ts`, `src/app/app/page.tsx`, `src/app/app/chat/page.tsx`, `src/data/auth/jwt-claims.ts` (menjadi re-export)
- Test: `web/tests/characterization/bff-auth.test.ts`

**Interfaces:**
- `src/composition/auth.ts` mengekspor:
  - `authRepository` dan `sessionResolver`, dipindah dari `_lib/context.ts`, dengan instance yang tetap dibuat sekali di level modul
  - fungsi cookie sesi dan akun yang dipakai app
  - `resolveAccountAccess(userId: string)`
- `src/app/api/auth/account-label/route.ts` hanya berisi `GET` dan `PUT`, masing-masing ≤ 40 baris, dan memanggil `resolveAccountAccess`.

- [ ] **Step 1: Characterization BFF**

Untuk setiap `route.ts` di `src/app/api/auth/` dan `account/delete`, panggil handler dengan `new Request(...)`. Lakukan ini dengan `vi.mock('next/headers')` sebagai cookie jar perekam, dan `vi.mock` pada `proxyToBackend` atau `fetch` upstream. Golden memuat status, header `set-cookie` (diurutkan), body JSON, dan urutan pemanggilan upstream. Skenario minimal:
- `account-label` GET dan PUT: userId tidak valid; tanpa sesi → 404; sesi root cocok; refresh lewat cookie akun; upstream `!ok`; label bukan string; CSRF ditolak → 403
- login, signup, logout, switch-account, session, callback: masing-masing satu sukses dan satu galat

Rekam dari base, lalu jalankan terhadap kode lama → hijau.

- [ ] **Step 2: Pindahkan wiring dan logika**

Pindahkan ke modul yang tercantum di Files. Instance `authRepository` dan `sessionResolver` harus tetap satu per proses. Tambahkan tes `expect(composition.authRepository).toBe(...)` yang menegaskan bahwa `_lib/context` tidak lagi membuat instance kedua.

- [ ] **Step 3: Verifikasi standar**

Hapus entri allowlist untuk berkas di `src/app/**`. Jalankan verifikasi standar, lalu commit dan push.

### Task 3: Presentation lewat composition, bagian 1 (auth, akun, SOAP, profil, pengaturan, SOS, notifikasi, consent, distribusi, shell)

**Files:**
- Create: `web/src/composition/{account,soap,profile,settings,sos,notifications,consent,shell}.ts`
- Modify: berkas di `src/presentation/**` yang mengimpor modul `@/data/` berikut:
  - `auth/*`
  - `soap/*`
  - `profile/*`
  - `settings/*`
  - `sos/*`
  - `notifications/*`
  - `patient-consent/*`
  - `distribution/*`
  - `shell/*`
  - `onboarding/*`

**Interfaces:**
- Setiap modul composition mengekspor nama yang sama dengan yang sekarang diimpor presentation dari `data/`, sehingga pemanggil hanya berubah path import-nya.
- Fungsi murni pindah ke `src/domain/<area>/` sesuai Global Constraints dan diimpor dari domain. Kandidatnya:
  - `soap/soap-mappers` (409 baris; pecah menjadi ≤ 400 saat dipindah)
  - `profile/medical-profile-payload`
  - `distribution/android-apk-url`, hanya bila memang murni. Ia menyentuh `process.env` lewat `core/config`, jadi bila tidak murni ia tetap di data dan diekspor lewat composition.

- [ ] **Step 1: Tes identitas**

Untuk setiap nama yang diekspor composition, tes `toBe` terhadap ekspor asli di `data/` atau `domain/`. Untuk kelas yang di-instansiasi di composition, tes bahwa modul composition hanya membuat satu instance. Tes lama yang memakai `vi.mock('@/data/...')` tetap bekerja tanpa diubah, karena composition mengimpor modul data yang di-mock.

- [ ] **Step 2: Ganti import**

Ganti import di presentation. Bila ada komponen yang membuat instance repositori per render, pertahankan pola itu. Composition mengekspor kelas atau factory-nya, bukan instance.

- [ ] **Step 3: Verifikasi standar**

Hapus entri `IMPORT_ALLOWLIST` yang sudah bersih. Commit dan push.

### Task 4: Presentation lewat composition, bagian 2 (komunitas, pengukuran, journey, pengingat, scanner, radar, home, chat, skrining, handshake)

**Files:**
- Create: `web/src/composition/{community,measurements,journey,reminders,scanner,radar,home,chat,screening,handshake}.ts`
- Modify: sisa berkas `src/presentation/**` di `IMPORT_ALLOWLIST`
- Pindah ke domain bila murni: `community/community-feed-logic`, `community/doctor-application-view`, `scanner/scanner-mappers` (430 baris; pecah), `chat/chat-mappers`

**Interfaces:** sama dengan Task 3. Ekspor `community-api` (469 baris) dipecah per sumber daya menjadi `posts`, `comments`, `dm`, `doctor`, `admin`, dan `moderation`, di bawah `src/data/community/api/`. `community-api.ts` tetap ada sebagai barrel re-export, supaya tes lama dan `vi.mock` tetap berlaku.

- [ ] **Step 1: Tes identitas**

Tes identitas dan tes `vi.mock`, sama seperti Task 3. Untuk `community-api`, ada satu tes yang memastikan setiap nama ekspor lama masih ada dengan identitas yang sama. Bandingkan memakai `Object.keys` terhadap base.

- [ ] **Step 2: Ganti import**

Ganti import presentation. `IMPORT_ALLOWLIST` harus kosong.

- [ ] **Step 3: Verifikasi standar, commit, push**

### Task 5: Skrining kognitif

**Target:** `src/presentation/cognitive/cognitive-screening-screen.tsx` (1648 baris; `CognitiveScreeningScreen` 1589 baris).

**Arah pemecahan:**
- Folder `src/presentation/cognitive/screening/` berisi:
  - satu hook state machine per fase, misalnya `use-cognitive-session.ts`
  - satu komponen view per subtes atau fase, yang menerima props dan tidak memegang state global
  - `cognitive-screening-screen.tsx` sebagai komposisi
- Logika skor yang murni masuk `src/domain/services/cognitive-screening.ts` bila belum ada di sana. File itu sudah 373 baris, jadi tambahkan modul domain baru bila akan melewati 400.

**Characterization wajib:**
- SSR awal
- alur lengkap satu sesi sampai halaman hasil, dengan jawaban benar semua dan salah semua
- timeout soal (`vi.advanceTimersByTime`)
- keluar di tengah sesi
- galat penyimpanan hasil, dengan fake `measurement-client` yang melempar galat

Tes lama di `tests/unit/cognitive/` tetap tidak diubah.

### Task 6: Tes pendengaran

**Target:** `src/presentation/hearing/hearing-screening-screen.tsx` (1399 baris).

**Arah pemecahan:**
- `src/presentation/hearing/screening/` berisi:
  - hook audio, yang membungkus `AudioContext` lewat adapter di `src/presentation/hearing/screening/audio-engine.ts`, karena ini API browser, bukan I/O jaringan
  - hook sesi
  - view per tahap: kalibrasi, nada murni, digits-in-noise, THI, dan hasil

**Characterization wajib:**
- SSR awal
- `AudioContext` tidak tersedia (Review Focus 3)
- izin ditolak
- alur nada murni sampai hasil, dengan `AudioContext` palsu yang merekam frekuensi dan gain
- digits-in-noise dengan jawaban benar dan salah
- kuesioner THI sampai skor

### Task 7: Suite penglihatan

**Target:** `src/presentation/vision/vision-suite-screen.tsx` (1334 baris).

**Arah pemecahan:**
- `src/presentation/vision/suite/` berisi:
  - hook sesi
  - hook kalibrasi layar, yang memakai `display-calibration-store` lewat composition
  - view per tes: ketajaman, kontras, Amsler, buta warna, dan hasil

**Characterization wajib:**
- SSR awal
- alur tiap tes sampai hasil dengan acak dibekukan
- kalibrasi belum ada dan sudah ada
- kamera atau `getUserMedia` tidak tersedia, bila dipakai

### Task 8: Chat

**Target:**
- `src/presentation/chat/chat-screen.tsx` (889 baris; `ChatScreen` 785 baris)
- `chat-message-bubble.tsx` (`ChatMessageBubble` 310 baris)

**Arah pemecahan:**
- `use-chat-session.ts`, berisi stream, kirim, batal, dan mode dalami
- `chat-composer.tsx`
- `chat-message-list.tsx`
- `chat-suggested-actions.tsx`
- `chat-message-bubble/` dipecah per jenis isi: sitasi, aksi, red-flag, dan pertanyaan lanjutan

**Characterization wajib:**
- SSR awal
- kirim pesan dengan stream event palsu: normal, darurat, krisis, dan galat jaringan
- batal di tengah stream
- handoff dari scanner (`scan-chat-handoff`)
- aksi SOS dengan `href='/sos'`, yang sekarang ditolak. Ini bug lama dan dikunci apa adanya.

Tes lama `tests/unit/chat/*` tetap tidak diubah.

### Task 9: Skrining motorik dan alur skrining

**Target:**
- `motor/motor-screening-screen.tsx` (780 baris)
- `screening/screening-screen.tsx` (755)
- `screening/components/screening-result-view.tsx` (474)
- `screening-interview-view.tsx`
- `screening-history-tab.tsx`
- `components/screening-flow-shell.tsx` (436)

**Characterization wajib:**
- SSR setiap layar
- skrining satu modul dari awal sampai hasil, dengan repo skrining palsu
- riwayat kosong, riwayat berisi, dan hapus riwayat
- motor: izin sensor ditolak (Review Focus 3), dan alur tes ketuk sampai hasil

### Task 10: Komunitas

**Target:**
- `community-screen.tsx` (755)
- `doctor-dashboard.tsx` (690)
- `admin-dashboard.tsx` (515)
- `chats-screen.tsx`
- `comment-thread.tsx`
- `video-call-screen.tsx`

**Characterization wajib:**
- SSR setiap layar
- feed: muat, like, simpan, dan komentar
- galat 409 dengan teks yang sama
- DM: daftar dan kirim
- dashboard dokter: terima dan tolak
- dashboard admin: moderasi
- video call: `@daily-co/daily-js` di-mock, gagal join

Tes lama `tests/unit/community/*` tetap tidak diubah.

### Task 11: Pengingat, pengaturan, dan SOS

**Target:**
- `reminders/reminder-screen.tsx` (708)
- `settings/settings-screen.tsx` (707)
- `settings/telegram-reminder-card.tsx`
- `sos/emergency-sos-screen.tsx` (618)
- `sos/emergency-contacts-manager.tsx` (536)
- `sos/sos-countdown-modal.tsx`

**Characterization wajib:**
- SSR
- tambah, ubah, hapus, dan tandai minum pengingat (store lokal palsu dan sinkronisasi cloud palsu)
- hubungkan dan putus Telegram
- SOS: hitung mundur 7 detik lalu kirim, batal, dan galat lokasi
- kontak: tambah, validasi nomor, dan hapus

### Task 12: Beranda, landing, shell, dan radar

**Target:**
- `home/home-dashboard.tsx` (642)
- `home/patient-dashboard-clone.tsx` (657)
- `landing/landing-page.tsx` (640)
- `shell/app-shell.tsx` (526)
- `radar/radar-screen.tsx` (636)
- `src/app/panduan/page.tsx` (`PanduanPage` 333 baris; tetap Server Component, dipecah ke komponen server di `src/presentation/guide/` tanpa `'use client'`)

**Characterization wajib:**
- SSR setiap layar
- beranda dengan data kosong dan data penuh
- shell: navigasi, preferensi kontras, dan banner journey
- radar: izin lokasi ditolak, hasil kosong, hasil berisi, dan geocode alamat
- Leaflet di-mock dan pemanggilannya direkam

### Task 13: Scanner, SOAP, dan handshake

**Target:**
- `scanner/scanner-hub-screen.tsx` (683)
- `scanner/scanner-file-picker.tsx` (548)
- `scanner/wound-results-view.tsx`
- `soap/soap-screen.tsx` (559)
- `soap/save-to-soap-dialog.tsx`
- `handshake/clinical-quick-sheet.tsx` (477)
- `handshake/prescription-form-modal.tsx`

**Characterization wajib:**
- SSR
- pilih file: tipe salah, terlalu besar, dan valid
- hasil scan luka dan kulit
- SOAP: preview, simpan, bagikan, dan galat ekspor
- handshake: isi resep sampai kirim

### Task 14: Sisanya

**Target:** semua entri yang masih tersisa di `FUNCTION_LENGTH_ALLOWLIST` dan `FILE_LENGTH_ALLOWLIST`. Perkiraannya:
- `visual-acuity-screen.tsx` (683)
- `astigmatism-screen.tsx`
- `color-vision-screen.tsx`
- `auth/login-form.tsx`
- `consent/consent-screen.tsx`
- `profile/medical-profile-onboarding-wizard.tsx`
- `onboarding/bino-onboarding-experience.tsx`
- `domain/entities/clinical-journey.ts` (426; pecah per sub-entitas dengan barrel tetap)
- sisa fungsi di atas 150 baris yang belum disentuh task sebelumnya

**Characterization wajib:** SSR dan alur utama per layar, mengikuti prosedur. Untuk berkas non-UI, tes unit fungsi publik dengan objek utuh.

### Task 15: Penutup

**Files:**
- Modify: `web/scripts/check-architecture.mjs`, `web/tests/unit/check-architecture.test.ts`, `ARCHITECTURE.md` (bagian Web), `docs/rubric/09-code-quality.md`
- Delete: `web/scripts/architecture-allowlist.mjs`, serta re-export `data/` yang sudah tidak diimpor siapa pun (cek dengan `grep -rn`)

- [ ] **Step 1: Hapus allowlist**

Gate langsung menegaskan nol pelanggaran. Tes helper ratchet yang hanya menguji allowlist ikut dihapus. Tes yang membuktikan gate menggigit, yaitu fungsi 151 baris, import `@/data` dari presentation, dan composition → presentation, tetap ada.

- [ ] **Step 2: Jalankan verifikasi standar,** ditambah `npm run build` bila jaringan memungkinkan. Bila build gagal karena jaringan (font, dan sebagainya), catat dan bandingkan dengan build di base.

- [ ] **Step 3: Perbarui dokumentasi**

Dokumentasikan lapisan `composition`, aturan import per lapisan, batas 150/400, alat characterization, serta jumlah tes akhir.

- [ ] **Step 4: Commit dan push**
