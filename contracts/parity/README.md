# Contoh data paritas Android–web

Satu folder per fitur, satu file JSON per kasus:

```json
{ "description": "…", "input": …, "expected": … }
```

- `input`: respons backend mentah, hasil scan, atau data file (nama, ukuran).
- `expected`: hasil ternormalisasi dalam JSON netral snake_case, atau pesan error persis.

Dibaca oleh `web/tests/contract/parity/*.test.ts` dan `mobile/test/parity/*_test.dart`.
Web adalah sumber kebenaran: bila web berubah, perbarui fixture lalu samakan Android.
