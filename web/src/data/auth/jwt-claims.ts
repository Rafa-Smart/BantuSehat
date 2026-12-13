// Dipindah ke domain (fungsi murni). Re-export ini menjaga path lama tetap berlaku.
export { readAuthUserClaims } from '@/domain/auth/jwt-claims';
export type { AuthUserClaims } from '@/domain/auth/jwt-claims';
