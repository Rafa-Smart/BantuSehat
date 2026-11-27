# Architecture Design Spec: Profile & Settings with Google Multi-Account Switcher

**Dokumen ID:** `HEALTY-SPEC-2026-11-24-PROFILE-MULTI-ACCOUNT`  
**Status:** Approved by Human Partner  
**Penulis:** AI Architecture & Healthcare UX Specialist  
**Tanggal:** 24 November 2026  
**Target:** Web Client (Next.js Desktop Bento Layout) & Mobile Client (Flutter Android)  
**Kepatuhan Regulasi:** Permenkes No. 24/2022 (RME & Isolasi Data Pasien), UU PDP No. 27/2022 (Perlindungan Data Pribadi)

---

## 1. Latar Belakang & Tujuan (Context & Objectives)

Aplikasi HEALTY saat ini telah mengintegrasikan seluruh alur klinis (skrining 9 modul PNPK, pemindaian lab/kulit/luka, konsultasi dokter AI KMK 1186, radar faskes BPOM, dan lembar SOAP RME). Namun, pengguna belum memiliki:
1. **Halaman Profil & Pengaturan Terpadu:** Tempat mengelola data diri pasien, preferensi tampilan (Mode Kontras Tinggi untuk lansia), serta privasi medis.
2. **Dukungan Multi-Akun Google (Account Switcher):** Dalam konteks kesehatan keluarga di Indonesia, satu perangkat (laptop rumah atau smartphone) sering digunakan oleh satu anggota keluarga untuk memeriksa kondisi lansia, anak, atau diri sendiri. Pengguna membutuhkan pergantian akun yang instan (*1-klik tanpa logout berulang-ulang*) seperti pengalaman Google Workspace / Gmail.
3. **Isolasi Rekam Medis Tanpa Kompromi:** Data medis pasien antar-akun harus 100% terisolasi berdasarkan UUID Supabase Auth masing-masing, sehingga privasi data kesehatan tetap terjaga.

---

## 2. Pilihan Pendekatan: Client-Side Multi-Session Vault (Opsi A)

Sesuai persetujuan pengguna, arsitektur yang digunakan adalah **Client-Side Multi-Session Vault**:
* Masing-masing akun yang masuk melalui Google OAuth tetap merupakan akun Supabase mandiri yang memiliki UUID unik dan aturan *Row Level Security* (RLS) di PostgreSQL.
* Kredensial penyegaran sesi (`refreshToken`) disimpan dalam brankas aman lokal (*secure vault*).
* Pergantian akun aktif dilakukan seketika (1-klik) dengan meminta token akses baru ke Supabase (`setSession` / `refreshSession`) dan membersihkan cache in-memory sementara dari akun sebelumnya.

---

## 3. Struktur Data & Model Sesi (`StoredAccountSession`)

### TypeScript (Web)
```typescript
export interface StoredAccountSession {
  userId: string;          // UUID Supabase Auth
  email: string;           // Alamat email Google
  displayName: string;     // Nama lengkap dari Google profile
  avatarUrl?: string;      // URL avatar profil Google
  provider: 'google' | 'email';
  refreshToken: string;    // Token untuk refresh sesi saat beralih akun
  lastActiveAt: string;    // ISO timestamp
}

export interface MultiAccountRegistry {
  activeUserId: string;
  accounts: StoredAccountSession[]; // Maksimal 5 akun per perangkat
}
```

### Dart (Flutter Mobile)
```dart
class StoredAccountSession {
  final String userId;
  final String email;
  final String displayName;
  final String? avatarUrl;
  final String provider;
  final String refreshToken;
  final DateTime lastActiveAt;

  const StoredAccountSession({
    required this.userId,
    required this.email,
    required this.displayName,
    this.avatarUrl,
    required this.provider,
    required this.refreshToken,
    required this.lastActiveAt,
  });

  Map<String, dynamic> toJson();
  factory StoredAccountSession.fromJson(Map<String, dynamic> json);
}
```

---

## 4. Alur Integrasi Google OAuth & Supabase

### 4.1. Web Client (Next.js PKCE Flow)
1. **Inisiasi Login / Tambah Akun:**
   Pengguna mengklik tombol *"Masuk dengan Google"* atau *"Tambahkan Akun Google"* di Pengaturan.
   ```typescript
   await supabase.auth.signInWithOAuth({
     provider: 'google',
     options: {
       redirectTo: `${window.location.origin}/api/auth/callback?next=/app/pengaturan`,
       queryParams: { prompt: 'select_account' }, // Menampilkan pemilih akun Google
     },
   });
   ```
2. **Route Handler Callback (`web/src/app/api/auth/callback/route.ts`):**
   * Menukarkan `code` otorisasi dengan sesi Supabase via `exchangeCodeForSession(code)`.
   * Membaca identitas pengguna (`email`, `full_name`, `avatar_url`, `refresh_token`).
   * Menambahkan entri ke dalam `healty_account_vault`.
   * Mengatur cookie sesi aktif (`healty_access_token`, `healty_refresh_token`).
   * Mengarahkan kembali ke halaman target (`/app/pengaturan`).

### 4.2. Mobile Client (Flutter Deep Link)
1. **Inisiasi Login / Tambah Akun:**
   ```dart
   await supabase.auth.signInWithOAuth(
     OAuthProvider.google,
     redirectTo: 'id.healty.mobile://login-callback',
     queryParams: {'prompt': 'select_account'},
   );
   ```
2. **Deep Link Handling:**
   * Diatur pada `AndroidManifest.xml` dengan host `login-callback` dan scheme `id.healty.mobile`.
   * Listener autentikasi menangkap sesi baru, mendaftarkannya ke `FlutterSecureStorage` dengan key `healty_account_vault`, dan memperbarui `HealtyAppState`.

### 4.3. Pergantian Akun Instan (1-Klik)
1. Pengguna memilih akun target dari daftar di layar Pengaturan.
2. Manajer Vault mengambil `refreshToken` milik akun target.
3. Memanggil Supabase `setSession(refreshToken)` untuk memvalidasi dan mengaktifkan sesi.
4. **Pembersihan Keamanan Medis (Permenkes No. 24/2022):**
   * Mengosongkan draf chat klinis aktif.
   * Menghapus cache sesi RME sementara yang belum disimpan.
5. Memuat ulang state akun aktif dan data rekam medis milik akun target.

---

## 5. Rancangan Antarmuka UI/UX (Desktop Web & Mobile)

### 5.1. Web Client Desktop (`/app/pengaturan`)
* **Sidebar Integration (`AdaptiveSideNav`):**
  * Menambahkan destinasi navigasi baru: **"Pengaturan"** (`/app/pengaturan`).
  * Avatar interaktif di bagian bawah sidebar dengan popover cepat (*Quick Account Switcher*).
* **Bento Grid Desktop Layout:**
  * **Card 1: Hero Profil Akun Aktif (Span 8):** Foto profil Google, nama lengkap, email, badge penyedia akun Google, NIK tersamar, dan status verifikasi akun.
  * **Card 2: Multi-Account Switcher Vault (Span 4):**
    * Daftar semua akun Google yang tersimpan di perangkat ini.
    * Akun aktif ditandai dengan badge hijau *"Sedang Digunakan"*.
    * Tombol 1-klik *"Beralih ke Akun Ini"* untuk akun lain.
    * Tombol *"Hapus dari Perangkat"*.
    * Tombol aksi utama: **"+ Tambahkan Akun Google Lain"**.
  * **Card 3: Preferensi Tampilan & Aksesibilitas (Span 6):**
    * Toggle Mode Kontras Tinggi (*High Contrast Mode*) untuk kenyamanan membaca pasien lansia.
    * Pengaturan notifikasi pengingat minum obat.
  * **Card 4: Privasi & Hak Pasien UU PDP (Span 6):**
    * Tinjauan hak data rekam medis pasien sesuai UU PDP No. 27/2022.
    * Tombol *"Unduh Salinan Rekam Medis"*.
    * Tombol *"Keluar dari Akun Ini"* dan *"Keluar dari Semua Akun di Perangkat"*.

### 5.2. Mobile Client (`ProfileSettingsScreen`)
* **Entry Point:** Avatar profil di AppBar kanan atas `HomeScreen`.
* **Struktur Tampilan:**
  1. Header Profil: Foto profil Google, nama, dan email.
  2. Multi-Account Section: List akun tersimpan dengan radio selector, tombol tambah akun Google, dan indikator loading saat transisi akun.
  3. Preferensi: Switch Kontras Tinggi & pengingat suara alarm.
  4. Seksi Keluar: Tombol logout terisolasi.

---

## 6. Persyaratan Konfigurasi Lingkungan (Untuk Pengguna)

Semua kode sistem autentikasi, vault, dan antarmuka akan dibangun secara otomatis oleh asisten. Pengguna nantinya hanya perlu melengkapi kredensial berikut di dashboard Supabase / Google Cloud:

1. **Google Cloud Console (Credentials &rarr; OAuth 2.0 Client IDs):**
   * **Authorized JavaScript Origins:**
     * `http://localhost:3000`
     * Domain web produksi HEALTY
   * **Authorized Redirect URIs:**
     * `https://ygmrbyoebraipdptwloi.supabase.co/auth/v1/callback`
2. **Supabase Dashboard (Authentication &rarr; Providers &rarr; Google):**
   * Status: **Enabled**
   * Masukkan **Client ID** dari Google Console.
   * Masukkan **Client Secret** dari Google Console.
3. **Supabase Dashboard (Authentication &rarr; URL Configuration):**
   * **Redirect URLs Tambahan:**
     * `http://localhost:3000/api/auth/callback`
     * `id.healty.mobile://login-callback`

---

## 7. Rencana Pengujian & Verifikasi (Quality Gate)
* **Unit Test Vault:** Memastikan operasi `addAccount`, `switchAccount`, dan `removeAccount` bekerja tanpa memori bocor.
* **Isolasi Sesi:** Memastikan data rekam medis (SOAP) dan riwayat skrining akun A tidak tampil ketika akun beralih ke akun B.
* **Integrasi Web:** `npm run lint` dan `npm run build` sukses 100% tanpa kesalahan TypeScript.
* **Integrasi Mobile:** `flutter analyze` 0 issues dan `flutter test` lulus 100%.
