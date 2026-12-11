// Logika sesi request dipindah ke composition root; re-export menjaga import relatif di app/api.
export { resolveRequestSession } from '@/composition/auth';
