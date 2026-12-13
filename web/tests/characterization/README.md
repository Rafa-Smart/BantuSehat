# Tes characterization

Mengunci perilaku layar lama sebelum dipecah (Task 5–14). Ringkasan prosedur:

1. **Harness** di `<area>.harness.tsx` mengekspor skenario. Setiap skenario membekukan jam
   (`vi.useFakeTimers({ now: new Date('2026-01-15T09:00:00+07:00') })`), membuat `Math.random`
   deterministik (LCG seed 42), me-mock modul `@/data/*` dengan recording fake, menjalankan
   `renderToString`, lalu (`// @vitest-environment happy-dom`) me-render dengan `@testing-library/react`
   dan menjalankan alur utama (klik, isi, `act` + `vi.advanceTimersByTime`).
   Keluaran: `{ ssr, steps: [{ label, html }], calls }`.
2. **Golden dari kode lama:** `git worktree add <scratchpad>/base-<task> <BASE>`, symlink `node_modules`,
   salin harness, jalankan dengan `RECORD_GOLDEN=1` ke `golden/<area>.json`, hapus worktree.
   Rekam dua kali; hasilnya harus identik.
3. **Tes perbandingan** `<area>.test.tsx` memakai `toEqual` terhadap golden dan harus hijau di kode lama.
4. **Mutasi sengaja:** ubah satu teks, satu urutan efek, dan satu cabang galat; tes harus merah
   setiap kali. Kembalikan dan catat di laporan.
5. **Pecah komponen**, jalankan verifikasi penuh, hapus entri allowlist yang sudah patuh (stale harus nol).
6. **Bug lama** dicatat di laporan task, tidak diperbaiki.

`tooling-smoke.test.tsx` membuktikan happy-dom dan Testing Library berjalan.

## Support bersama (`support/`)

- `deterministic-env.ts`: `FROZEN_NOW`, `seededRandom(seed)` (LCG), `freezeEnvironment()` (timer palsu + LCG 42, mengembalikan pemulih). Berkas tes memanggilnya sebelum import dinamis di `beforeAll` (efek tingkat modul), lalu memulihkan; harness tetap membekukan ulang per skenario.
- `recording-fake.ts`: `createRecordingFake(nama, bawaan, log)` → `{ exports, use, reset }`; argumen disalin JSON ke log bersama. `use()` MENGGANTI (tidak menggabung) override sebelumnya; selalu dihitung dari implementasi bawaan.
- `golden.ts`: `createGoldenStore(area)` → `{ recording, names, expected, record, flush }`. Golden beralamat konten:
  `{ html: { <sha1>: string }, scenarios: { <nama>: { ssr: <sha1>, steps: [{label, html: <sha1>}], calls, storage } } }`;
  `expected()` mengekspansi hash kembali ke HTML (HTML tidak di-pretty-print). `RECORD_GOLDEN=1` menolak menimpa
  golden yang sudah ada kecuali `RECORD_GOLDEN_FORCE=1` juga diset. `toPlain` sebelum `toEqual`.
- `dom-steps.tsx`: `renderWithSteps(ui)` → `{ container, steps, step(label, aksi), run(aksi), unmount }`; aksi jalan di `act` async.
- Pola mock: `vi.mock('@/data/...', async () => (await import('./<area>.harness')).fake.exports)` di berkas tes; layar diimpor dinamis di `beforeAll`.
- Contoh lengkap: `cognitive-screening.{harness,test}.tsx`.

## Batas dan perbandingan

- Setiap skenario merekam paling banyak 30 langkah (`steps`). Untuk loop panjang pakai `run()` (tanpa merekam) dan rekam hanya titik penting.
- Tes membandingkan `ssr`, `calls`, dan `storage` secara terpisah, lalu tiap langkah satu per satu dengan pesan berlabel
  (`langkah <i> (<label>)`), dan terakhir satu `toEqual` objek utuh. Ketatnya sama dengan perbandingan lama.
