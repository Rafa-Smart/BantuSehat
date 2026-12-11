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
