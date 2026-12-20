/** Kebijakan sandi saat pendaftaran. Harus sama dengan mobile/lib/domain/entities/password_policy.dart. */
export const PASSWORD_MIN_LENGTH = 10;

export const PASSWORD_TOO_SHORT_MESSAGE = `Kata sandi harus terdiri dari minimal ${PASSWORD_MIN_LENGTH} karakter.`;

/** Batas masuk: akun lama dengan sandi pendek tetap bisa masuk. Sandi baru wajib PASSWORD_MIN_LENGTH. */
export const PASSWORD_LOGIN_MIN_LENGTH = 6;

export const PASSWORD_LOGIN_TOO_SHORT_MESSAGE = `Kata sandi harus minimal ${PASSWORD_LOGIN_MIN_LENGTH} karakter.`;
