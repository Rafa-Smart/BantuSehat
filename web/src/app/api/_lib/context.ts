// Wiring auth dipindah ke composition root; re-export menjaga import relatif di app/api.
export { authRepository, createAuthRepository, env, sessionResolver } from '@/composition/auth';
