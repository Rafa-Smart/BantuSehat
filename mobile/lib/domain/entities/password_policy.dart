/// Kebijakan sandi saat pendaftaran. Harus sama dengan web/src/domain/entities/password-policy.ts.
const int passwordMinLength = 10;

const String passwordTooShortMessage =
    'Kata sandi harus terdiri dari minimal $passwordMinLength karakter.';
