// Harness characterization dashboard admin (Task 10). Mengunci SSR, otorisasi admin, verifikasi dokter (setujui, tolak,
// catatan minimal, galat 409), manajemen dokter (cari, tangguhkan, aktifkan), moderasi laporan posting dan komentar,
// kapasitas dan log audit, galat muat, dan unmount saat muat tertahan serta sebelum timer muat berjalan.
import { vi } from 'vitest';
import type { AdminApplication, AdminAuditLog, AdminCommentReport, AdminReport, AdminUsage, CommunityMember } from '@/composition/community';
import { communityFake, deferred, routerFake, soapFake, state, type Scenario } from './support/community-support';

export { communityFake, routerFake, soapFake };
export type { Scenario };

const ADMIN: CommunityMember = { user_id: 'u-ad', display_name: 'Admin BantuSehat', role: 'admin' };
export const CONFLICT_REVIEW = 'Pengajuan ini sudah ditinjau admin lain. Muat ulang halaman.';

const app = (id: string, name: string, over: Partial<AdminApplication> = {}): AdminApplication => ({
  user_id: id, display_name: name, role: 'doctor_applicant', doctor_status: 'pending', specialty: 'Dokter Umum',
  license_reference: `STR-${id}`, verification_note: '', has_proof: true, ...over,
});

const APPLICATIONS: AdminApplication[] = [
  app('a-1', 'dr. Ayu', { specialty: 'Penyakit Dalam' }),
  app('a-2', 'dr. Bayu', { has_proof: false }),
  app('a-3', 'dr. Citra', { doctor_status: 'rejected', verification_note: 'Foto buram.' }),
];
const DOCTORS: AdminApplication[] = [
  app('d-1', 'dr. Dewi', { role: 'doctor', doctor_status: 'approved', specialty: 'Anak' }),
  app('d-2', 'dr. Eko', { role: 'doctor', doctor_status: 'suspended', specialty: undefined }),
];
const REPORTS: AdminReport[] = [
  { id: 'r-1', post_id: 'p-1', reason: 'Spam promosi', post_caption: 'Beli obat murah di sini', post_image_url: 'https://example.test/foto.jpg', created_at: '2026-01-14T02:00:00.000Z' },
  { id: 'r-2', post_id: 'p-2', reason: 'Informasi menyesatkan', created_at: '2026-01-14T03:00:00.000Z' },
];
const COMMENT_REPORTS: AdminCommentReport[] = [
  { id: 'cr-1', comment_id: 'c-1', post_id: 'p-1', reason: 'Ujaran kasar', comment_body: 'Isi komentar bermasalah', created_at: '2026-01-14T04:00:00.000Z' },
  { id: 'cr-2', comment_id: 'c-2', reason: 'Spam', created_at: '2026-01-14T05:00:00.000Z' },
];
const USAGE: AdminUsage = { month: '2026-01', reserved_sessions: 12, estimated_reserved_participant_minutes: 480, booking_limit: 100, remaining_booking_slots: 88 };
const LOGS: AdminAuditLog[] = [
  { id: 1, actor_id: 'u-ad', actor_name: 'Admin BantuSehat', action: 'doctor.approve', target_id: 'a-9', detail: 'Disetujui', created_at: '2026-01-14T06:00:00.000Z' },
  { id: 2, actor_id: 'u-ad', action: 'report.hide', target_id: 'r-9', detail: '', created_at: '2026-01-14T07:00:00.000Z' },
];

let gate = deferred<CommunityMember>();

function adminRoutes(extra: Record<string, unknown> = {}): void {
  state.routes = {
    'GET /me': ADMIN,
    'GET /admin/applications': APPLICATIONS,
    'GET /admin/doctors': DOCTORS,
    'GET /admin/reports': REPORTS,
    'GET /admin/comment-reports': COMMENT_REPORTS,
    'GET /admin/usage': USAGE,
    'GET /admin/audit?limit=25': LOGS,
    ...extra,
  };
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'admin: muat, hitung, tab verifikasi, filter ditolak, setujui dan tolak pengajuan',
    setup: () => adminRoutes({ 'POST /admin/applications/a-1/review': {}, 'POST /admin/applications/a-2/review': {} }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Ditolak (1)', 'filter ditolak');
      await d.click('Menunggu (2)', 'filter menunggu');
      await d.click('Tolak', 'tolak tanpa catatan', 0);
      await d.fill('input[placeholder^="Catatan verifikasi"]', 'Foto STR kabur dan tidak terbaca', 'isi catatan');
      await d.click('Tolak', 'tolak dengan catatan', 0);
      await d.fill('input[placeholder^="Catatan verifikasi"]', 'ok', 'isi catatan terlalu pendek');
      await d.click('Tolak', 'tolak catatan terlalu pendek', 0);
      await d.click('Setujui', 'setujui dengan bukti', 0);
      state.routes['POST /admin/applications/a-1/review'] = new Error(CONFLICT_REVIEW);
      await d.click('Setujui', 'setujui ditolak 409', 0);
      state.routes['POST /admin/applications/a-1/review'] = new Error('Layanan verifikasi tidak tersedia.');
      await d.click('Setujui', 'setujui gagal', 0);
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Setujui', 'setujui gagal bukan Error', 0);
    },
  },
  {
    name: 'admin: dokter aktif, cari, tangguhkan dengan catatan, aktifkan kembali, dan galat',
    setup: () => adminRoutes({ 'POST /admin/doctors/d-1/status': {}, 'POST /admin/doctors/d-2/status': {} }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Dokter Aktif (2)', 'tab dokter');
      await d.select('input[type="search"]', 'dewi', 'cari dewi');
      await d.select('input[type="search"]', 'anak', 'cari spesialisasi');
      await d.select('input[type="search"]', 'zzz', 'cari tanpa hasil');
      await d.select('input[type="search"]', '', 'kosongkan pencarian');
      await d.click('Tangguhkan', 'tangguhkan tanpa catatan');
      await d.fill('input[placeholder^="Catatan penangguhan"]', 'Pelanggaran etik berat', 'isi catatan');
      await d.click('Tangguhkan', 'tangguhkan dengan catatan');
      await d.click('Aktifkan Kembali', 'aktifkan kembali');
      state.routes['POST /admin/doctors/d-2/status'] = new Error('Status dokter sudah diubah admin lain.');
      await d.click('Aktifkan Kembali', 'aktifkan ditolak 409');
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Aktifkan Kembali', 'aktifkan gagal bukan Error');
    },
  },
  {
    name: 'admin: moderasi laporan posting dan komentar, dengan galat',
    setup: () => adminRoutes({
      'POST /admin/reports/r-1/review': {},
      'POST /admin/reports/r-2/review': {},
      'POST /admin/comment-reports/cr-1/review': {},
      'POST /admin/comment-reports/cr-2/review': {},
    }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Moderasi Laporan (4)', 'tab laporan');
      await d.click('Sembunyikan', 'sembunyikan posting', 0);
      await d.click('Abaikan', 'abaikan posting', 0);
      state.routes['POST /admin/reports/r-1/review'] = new Error('Laporan sudah diproses admin lain.');
      await d.click('Sembunyikan', 'sembunyikan ditolak 409', 0);
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Abaikan', 'abaikan gagal bukan Error', 0);
      delete state.fns.communityRequest;
      await d.click('Sembunyikan komentar', 'sembunyikan komentar', 0);
      await d.click('Abaikan', 'abaikan komentar', 2);
      state.routes['POST /admin/comment-reports/cr-1/review'] = new Error('Komentar sudah disembunyikan.');
      await d.click('Sembunyikan komentar', 'sembunyikan komentar gagal', 0);
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Abaikan', 'abaikan komentar gagal bukan Error', 2);
    },
  },
  {
    name: 'admin: kapasitas dan log audit, kosong dan berisi',
    setup: () => adminRoutes(),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Kapasitas & Log Audit', 'tab audit');
    },
  },
  {
    name: 'admin: tanpa laporan, tanpa log, tanpa kuota, dan daftar kosong',
    setup: () => adminRoutes({
      'GET /admin/applications': [],
      'GET /admin/doctors': [],
      'GET /admin/reports': [],
      'GET /admin/comment-reports': [],
      'GET /admin/audit?limit=25': [],
    }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Dokter Aktif (0)', 'tab dokter kosong');
      await d.click('Moderasi Laporan (0)', 'tab laporan kosong');
      await d.click('Kapasitas & Log Audit', 'tab audit kosong');
      await d.click('Verifikasi Dokter (0)', 'tab verifikasi kosong');
    },
  },
  {
    name: 'bukan admin: akses ditolak, dan galat muat dashboard',
    setup: () => {
      state.routes = { 'GET /me': { user_id: 'u-p', display_name: 'Budi', role: 'patient' } };
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
    },
  },
  {
    name: 'galat muat: pesan galat server',
    setup: () => adminRoutes({ 'GET /admin/usage': new Error('Kuota Daily tidak tersedia.') }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Moderasi Laporan (0)', 'tab laporan tetap tampil');
    },
  },
  {
    name: 'galat muat: galat bukan Error',
    setup: () => {
      state.fns.communityRequest = async () => Promise.reject('putus');
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
    },
  },
  {
    name: 'unmount sebelum timer muat berjalan; timer dibersihkan',
    setup: () => adminRoutes(),
    play: async () => undefined,
    // Timer muat (0 ms) masih tertunda saat unmount; pembersihan efek harus membatalkannya.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'unmount saat muat tertahan: respons tiba sesudah unmount dan permintaan lanjutan tetap berjalan',
    setup: () => {
      gate = deferred<CommunityMember>();
      adminRoutes();
      state.routes['GET /me'] = () => gate.promise;
    },
    play: async (d) => {
      await d.advance(0, 'muat dimulai dan tertahan');
    },
    // Layar tidak membatalkan `load` yang berjalan: sesudah unmount enam permintaan admin tetap dikirim.
    afterUnmount: async () => {
      gate.resolve(ADMIN);
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'admin: catatan penolakan tepat empat karakter ditolak, lima karakter diterima',
    setup: () => adminRoutes({ 'POST /admin/applications/a-1/review': {}, 'POST /admin/applications/a-2/review': {} }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.fill('input[placeholder^="Catatan verifikasi"]', 'abcd', 'isi empat karakter');
      await d.click('Tolak', 'tolak empat karakter', 0);
      await d.fill('input[placeholder^="Catatan verifikasi"]', 'abcde', 'isi lima karakter');
      await d.click('Tolak', 'tolak lima karakter', 0);
    },
  },
  {
    name: 'admin: catatan penangguhan tepat empat karakter ditolak, lima karakter diterima',
    setup: () => adminRoutes({ 'POST /admin/doctors/d-1/status': {}, 'POST /admin/doctors/d-2/status': {} }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Dokter Aktif (2)', 'tab dokter');
      await d.fill('input[placeholder^="Catatan penangguhan"]', 'abcd', 'isi empat karakter');
      await d.click('Tangguhkan', 'tangguhkan empat karakter');
      await d.fill('input[placeholder^="Catatan penangguhan"]', 'abcde', 'isi lima karakter');
      await d.click('Tangguhkan', 'tangguhkan lima karakter');
    },
  },
];
