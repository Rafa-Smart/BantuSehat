// Titik rakit beranda. Kelas diekspor (bukan instance) agar page tetap membuat repositori per request.
export { HomeDashboardRepositoryImpl } from '@/data/home/home-dashboard-repository-impl';
export { checkServerReadiness, type ServerReadiness } from '@/data/home/health-client';
