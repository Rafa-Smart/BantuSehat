/// Kebijakan sandi saat pendaftaran. Harus sama dengan web/src/domain/entities/password-policy.ts.
const int passwordMinLength = 10;

const String passwordTooShortMessage =
    'Kata sandi harus terdiri dari minimal $passwordMinLength karakter.';

/// Batas masuk: akun lama dengan sandi pendek tetap bisa masuk. Sandi baru wajib passwordMinLength.
const int passwordLoginMinLength = 6;

const String passwordLoginTooShortMessage =
    'Kata sandi harus minimal $passwordLoginMinLength karakter.';
