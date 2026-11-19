# Integrasi SATUSEHAT (adapter opt-in)

Adapter `SatusehatClient` adalah lapisan transport FHIR R4 dan belum dipanggil oleh route atau use case HEALTY. Pengaturan default `SATUSEHAT_ENABLED=false`; tidak ada pengiriman rekam medis secara otomatis.

## Persiapan operator

1. Ikuti [panduan autentikasi resmi](https://satusehat.kemkes.go.id/platform/docs/id/api-catalogue/authentication/) dan proses [kemitraan/interoperabilitas](https://satusehat.kemkes.go.id/platform/docs/id/postman-workshop/endpoint-information/). Akses produksi memerlukan organisasi/mitra yang memenuhi proses verifikasi Kemenkes. Satu kredensial terikat pada Organization ID.
2. Mulai dari sandbox dan identitas uji. Pastikan profil FHIR, pemetaan identifier, alur persetujuan, dasar pemrosesan, dan tujuan penggunaan cocok dengan panduan use case resmi. Jangan gunakan identitas/rekam medis nyata di sandbox.
3. Simpan Client ID, Client Secret, dan Organization ID hanya pada secret store backend. Jangan masukkan ke mobile, log, manifest evaluasi, atau git.
4. Integrasi produksi belum boleh diaktifkan hanya dengan mengubah env. Sebelum itu, tim harus membuat use case dan alur persetujuan yang ditinjau pemilik klinis, keamanan, dan organisasi, serta pengujian kontrak terhadap sandbox.

## Variabel backend

```dotenv
SATUSEHAT_ENABLED=false
SATUSEHAT_ENVIRONMENT=sandbox
SATUSEHAT_CLIENT_ID=
SATUSEHAT_CLIENT_SECRET=
SATUSEHAT_ORGANIZATION_ID=
```

Adapter membatasi host ke endpoint sandbox/produksi resmi, mengambil token OAuth client-credentials, tidak mengikuti redirect, tidak mengulang POST, dan hanya mengizinkan resource FHIR yang terdaftar di adapter. Ia tidak memvalidasi keseluruhan profil nasional, consent, hak akses, atau kecocokan klinis payload. Karena belum ada route yang menggunakannya, jangan menganggap fitur kirim/baca data SATUSEHAT sudah tersedia.

Rujukan: [Autentikasi SATUSEHAT](https://satusehat.kemkes.go.id/platform/docs/id/api-catalogue/authentication/), [informasi endpoint](https://satusehat.kemkes.go.id/platform/docs/id/postman-workshop/endpoint-information/), dan [katalog API](https://satusehat.kemkes.go.id/platform/docs/id/api-catalogue/).
