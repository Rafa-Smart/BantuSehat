// Harness characterization dashboard dokter (Task 10). Mengunci SSR, muat profil/janji/slot, terima dan tolak permintaan
// (termasuk batas konfirmasi dan galat 409), tandai selesai, batalkan, catatan klinis, tambah/tutup jadwal, profil, pengajuan
// dokter (formulir, bukti, galat unggah), kartu menunggu/ditolak/ditangguhkan, dan unmount sebelum timer muat berjalan.
import { vi } from 'vitest';
import type { Appointment, CommunityMember } from '@/composition/community';
import { communityFake, deferred, soapFake, routerFake, state, type Scenario } from './support/community-support';

export { communityFake, soapFake, routerFake };
export type { Scenario };

export const DOCTOR: CommunityMember = { user_id: 'u-dr', display_name: 'dr. Sinta', bio: 'Dokter umum.', role: 'doctor', specialty: 'Dokter Umum', doctor_status: 'approved' };
const PATIENT: CommunityMember = { user_id: 'u-p', display_name: 'Budi', role: 'patient', doctor_status: 'none' };

export const CONFLICT_ACTION = 'Janji ini sudah dikonfirmasi dokter lain. Muat ulang halaman.';

let gate = deferred<CommunityMember>();

const slot = (id: string, start: string, end: string) => ({ id, starts_at: start, ends_at: end });

// Waktu beku: 2026-01-15T02:00:00Z.
export const APPOINTMENTS: Appointment[] = [
  { id: 'a-1', status: 'requested', note: 'Batuk lama', doctor_id: 'u-dr', patient_id: 'p-1', patient_name: 'Siti', doctor_slots: slot('s-a1', '2026-01-15T05:00:00.000Z', '2026-01-15T05:20:00.000Z') },
  { id: 'a-2', status: 'requested', note: '', doctor_id: 'u-dr', patient_id: 'p-2', doctor_slots: slot('s-a2', '2026-01-15T02:03:00.000Z', '2026-01-15T02:23:00.000Z') },
  { id: 'a-3', status: 'confirmed', note: 'Demam', doctor_id: 'u-dr', patient_id: 'p-3', patient_name: 'Rudi', doctor_note: 'Perbanyak minum.', doctor_slots: slot('s-a3', '2026-01-15T01:50:00.000Z', '2026-01-15T02:10:00.000Z') },
  { id: 'a-4', status: 'confirmed', note: '', doctor_id: 'u-dr', patient_id: 'p-4', patient_name: 'Wati', doctor_slots: slot('s-a4', '2026-01-15T06:00:00.000Z', '2026-01-15T06:20:00.000Z') },
  { id: 'a-5', status: 'completed', note: '', doctor_id: 'u-dr', patient_id: 'p-5', patient_name: 'Anto', doctor_note: 'Kontrol 1 minggu.', doctor_slots: slot('s-a5', '2026-01-15T01:00:00.000Z', '2026-01-15T01:20:00.000Z') },
  { id: 'a-6', status: 'declined', note: '', doctor_id: 'u-dr', patient_id: 'p-6' },
];
const SLOTS = [slot('s-1', '2026-01-16T03:00:00.000Z', '2026-01-16T03:20:00.000Z'), slot('s-2', '2026-01-16T04:00:00.000Z', '2026-01-16T04:20:00.000Z')];

function doctorRoutes(extra: Record<string, unknown> = {}): void {
  state.routes = {
    'GET /me': DOCTOR,
    'GET /appointments': APPOINTMENTS,
    'GET /doctor/slots': SLOTS,
    ...extra,
  };
}

function applicant(me: CommunityMember, extra: Record<string, unknown> = {}): void {
  state.routes = { 'GET /me': me, ...extra };
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'dokter: muat, hitung, tab, terima dan tolak permintaan, batas konfirmasi',
    setup: () => doctorRoutes({ 'POST /appointments/a-1/action': {}, 'POST /appointments/a-2/action': {} }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Terima', 'terima permintaan pertama');
      await d.click('Tolak', 'tolak permintaan pertama');
      await d.clickStarting('Terkonfirmasi (', 'tab terkonfirmasi');
      await d.clickStarting('Riwayat (', 'tab riwayat');
      await d.clickStarting('Menunggu (', 'tab menunggu');
      state.routes['POST /appointments/a-1/action'] = new Error(CONFLICT_ACTION);
      await d.click('Terima', 'terima ditolak 409');
      state.routes['POST /appointments/a-1/action'] = new Error('Layanan tidak tersedia.');
      await d.click('Tolak', 'tolak gagal');
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Tolak', 'tolak gagal bukan Error');
    },
  },
  {
    name: 'dokter: konsultasi terkonfirmasi, tandai selesai, batalkan, dan catatan klinis',
    setup: () => {
      doctorRoutes({
        'POST /appointments/a-3/action': {},
        'POST /appointments/a-4/action': {},
        'PATCH /appointments/a-3/note': {},
      });
      state.confirms = [false, true, true, true];
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.clickStarting('Terkonfirmasi (', 'tab terkonfirmasi');
      await d.click('Tandai Selesai', 'tandai selesai dibatalkan konfirmasi', 0);
      await d.click('Tandai Selesai', 'tandai selesai sukses', 0);
      await d.click('Batalkan janji', 'batalkan janji');
      await d.select('textarea[maxlength="5000"]', 'Kontrol 3 hari lagi.', 'ubah catatan klinis');
      await d.click('Simpan Catatan Klinis', 'simpan catatan klinis', 0);
      state.routes['PATCH /appointments/a-3/note'] = new Error('Catatan terkunci.');
      await d.click('Simpan Catatan Klinis', 'simpan catatan gagal', 0);
      state.routes['PATCH /appointments/a-3/note'] = 'x';
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Simpan Catatan Klinis', 'simpan catatan gagal bukan Error', 0);
      await d.click('Batalkan janji', 'batalkan janji gagal bukan Error');
      await d.click('Tandai Selesai', 'tandai selesai gagal bukan Error', 0);
    },
  },
  {
    name: 'dokter: tambah jadwal, tutup jadwal, simpan profil, dan galat',
    setup: () => doctorRoutes({ 'POST /doctor/slots/bulk': {}, 'DELETE /doctor/slots/s-1': {}, 'PUT /me': {} }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.clickSelector('button[aria-label^="2026-01-17"]', 'pilih tanggal untuk form jadwal');
      await d.submit('aside form', 'tambah jadwal kosong diabaikan');
      await d.clickSelector('button[aria-label^="2026-01-17"]', 'pilih tanggal 17');
      await d.submit('aside form', 'tambah jadwal');
      state.routes['POST /doctor/slots/bulk'] = new Error('Slot bentrok dengan jadwal lain.');
      await d.clickSelector('button[aria-label^="2026-01-18"]', 'pilih tanggal 18');
      await d.submit('aside form', 'tambah jadwal gagal');
      state.routes['POST /doctor/slots/bulk'] = 'x';
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.submit('aside form', 'tambah jadwal gagal bukan Error');
      delete state.fns.communityRequest;
      await d.clickSelector('button[aria-label^="2026-01-16"]', 'buka detail tanggal');
      await d.click('Tutup', 'tutup jadwal', 0);
      state.routes['DELETE /doctor/slots/s-1'] = new Error('Slot sudah dipesan.');
      await d.click('Tutup', 'tutup jadwal gagal', 0);
      await d.fill('input[minlength="2"]', '  dr. Sinta Dewi ', 'ubah nama');
      await d.fill('textarea[maxlength="500"]', ' Praktik sejak 2015 ', 'ubah bio');
      await d.submit('form.rounded-\\[28px\\]', 'simpan profil');
      state.routes['PUT /me'] = new Error('Nama sudah dipakai.');
      await d.submit('form.rounded-\\[28px\\]', 'simpan profil gagal');
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Tutup', 'tutup jadwal gagal bukan Error', 0);
      await d.submit('form.rounded-\\[28px\\]', 'simpan profil gagal bukan Error');
    },
  },
  {
    name: 'dokter: SOAP pasien tersimpan dan profil tanpa janji',
    setup: () => {
      doctorRoutes();
      state.routes['GET /appointments'] = [];
      state.soapHistory = [{ id: 'r-1', saved_at: '2026-01-14T02:00:00.000Z', snapshot: { patient_name: 'Siti', record_number: 'RM-001' } }];
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
    },
  },
  {
    name: 'tamu: belum masuk dan muat profil gagal',
    setup: () => {
      state.routes = { 'GET /me': new Error('Sesi berakhir. Masuk kembali.') };
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
    },
  },
  {
    name: 'tamu: profil tidak bisa dimuat dan galat bukan Error',
    setup: () => {
      state.fns.communityRequest = async () => Promise.reject('putus');
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
    },
  },
  {
    name: 'pasien: ajukan akun dokter dengan bukti, tanpa bukti, dan galat',
    setup: () => applicant(PATIENT, { 'POST /doctor/apply': {}, 'POST /doctor/proof': {} }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.fill('input[placeholder^="Contoh: Dokter Umum"]', '  Penyakit Dalam ', 'isi bidang');
      await d.fill('input[placeholder^="Contoh: STR"]', ' STR-12345 ', 'isi izin');
      await d.setFiles('input[type="file"]', [new File(['x'], 'str.png', { type: 'image/png' })], 'pilih bukti');
      await d.submit('form.grid', 'kirim dengan bukti');
      state.routes['GET /me'] = { ...PATIENT, doctor_status: 'none' };
      await d.fill('input[placeholder^="Contoh: Dokter Umum"]', 'Penyakit Dalam', 'isi bidang lagi');
      await d.fill('input[placeholder^="Contoh: STR"]', 'STR-12345', 'isi izin lagi');
      await d.submit('form.grid', 'kirim tanpa bukti');
      state.routes['POST /doctor/apply'] = new Error('Nomor STR sudah terdaftar pada akun lain.');
      await d.submit('form.grid', 'kirim ditolak 409');
      state.routes['POST /doctor/apply'] = {};
      state.routes['POST /doctor/proof'] = new Error('Foto bukti terlalu besar.');
      await d.setFiles('input[type="file"]', [new File(['x'], 'str2.png', { type: 'image/png' })], 'pilih bukti lagi');
      await d.submit('form.grid', 'kirim, bukti gagal diunggah');
      state.routes['POST /doctor/proof'] = 'x';
      state.routes['POST /doctor/apply'] = 'x';
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.submit('form.grid', 'kirim gagal bukan Error');
    },
  },
  {
    name: 'pelamar: menunggu pemeriksaan, unggah bukti susulan, perbarui pengajuan',
    setup: () => applicant(
      { user_id: 'u-a', display_name: 'dr. Baru', role: 'doctor_applicant', doctor_status: 'pending', specialty: 'Anak', has_proof: false },
      { 'POST /doctor/proof': {}, 'POST /doctor/apply': {} },
    ),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.submit('form[class*="amber"]', 'unggah tanpa berkas diabaikan');
      await d.setFiles('input[type="file"]', [new File(['x'], 'bukti.png', { type: 'image/png' })], 'pilih bukti susulan');
      await d.submit('form[class*="amber"]', 'unggah bukti susulan');
      state.routes['POST /doctor/proof'] = new Error('Foto bukti rusak.');
      await d.setFiles('input[type="file"]', [new File(['y'], 'bukti2.png', { type: 'image/png' })], 'pilih bukti lagi');
      await d.submit('form[class*="amber"]', 'unggah bukti gagal');
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.submit('form[class*="amber"]', 'unggah bukti gagal bukan Error');
      await d.click('Perbarui Pengajuan', 'perbarui pengajuan');
      await d.click('Batal', 'batal perbarui');
    },
  },
  {
    name: 'pelamar ditolak: ajukan ulang dengan dan tanpa catatan',
    setup: () => applicant({ user_id: 'u-a', display_name: 'dr. Baru', role: 'doctor_applicant', doctor_status: 'rejected', verification_note: 'Foto STR tidak terbaca.' }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Ajukan Ulang Verifikasi', 'ajukan ulang');
      state.routes['GET /me'] = { user_id: 'u-a', display_name: 'dr. Baru', role: 'doctor_applicant', doctor_status: 'rejected' };
      await d.click('Batal', 'batal ajukan ulang');
    },
  },
  {
    name: 'pelamar ditangguhkan dengan catatan',
    setup: () => applicant({ user_id: 'u-a', display_name: 'dr. Baru', role: 'doctor_applicant', doctor_status: 'suspended', verification_note: 'Pelanggaran etik.' }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
    },
  },
  {
    name: 'pelamar ditangguhkan tanpa catatan',
    setup: () => applicant({ user_id: 'u-a', display_name: 'dr. Baru', role: 'doctor_applicant', doctor_status: 'suspended' }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
    },
  },
  {
    name: 'admin membuka dashboard dokter: tidak ada kartu pengajuan',
    setup: () => applicant({ user_id: 'u-ad', display_name: 'Admin', role: 'admin' }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
    },
  },
  {
    name: 'unmount sebelum timer muat berjalan; timer dibersihkan',
    setup: () => doctorRoutes(),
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
      doctorRoutes();
      state.routes['GET /me'] = () => gate.promise;
    },
    play: async (d) => {
      await d.advance(0, 'muat dimulai dan tertahan');
    },
    // Layar tidak membatalkan `load` yang berjalan: sesudah unmount permintaan janji dan jadwal tetap dikirim.
    afterUnmount: async () => {
      gate.resolve(DOCTOR);
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'pelamar: perbarui pengajuan, bukti gagal diunggah kembali ke kartu menunggu dan bukti dilepas',
    setup: () => applicant(
      { user_id: 'u-a', display_name: 'dr. Baru', role: 'doctor_applicant', doctor_status: 'pending', specialty: 'Anak', has_proof: true },
      { 'POST /doctor/apply': {}, 'POST /doctor/proof': new Error('Foto bukti rusak.') },
    ),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Perbarui Pengajuan', 'perbarui pengajuan');
      await d.fill('input[placeholder^="Contoh: STR"]', 'STR-98765', 'isi izin');
      await d.setFiles('input[type="file"]', [new File(['x'], 'str.png', { type: 'image/png' })], 'pilih bukti');
      await d.submit('form.grid', 'kirim, bukti gagal diunggah');
      await d.click('Perbarui Pengajuan', 'perbarui lagi');
      await d.submit('form.grid', 'kirim tanpa bukti baru');
    },
  },
];
