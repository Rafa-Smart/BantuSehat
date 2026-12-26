// Harness characterization layar video call (Task 10). `@daily-co/daily-js` diganti fake perekam: createFrame, on,
// join, leave, destroy, participantCounts, dan emisi event (peserta bergabung/keluar, kamera, galat, meninggalkan rapat).
// Mengunci SSR, lobi (menunggu, dikonfirmasi, ditolak, berakhir, hitung mundur), join sukses, gagal join (galat Daily,
// galat 409 dari server), event Daily, akhiri panggilan, no-show 5 menit, catatan klinis dan tandai selesai (dokter),
// serta unmount (destroy dan interval dibersihkan, join tertahan yang dilanjutkan sesudah unmount).
import { vi } from 'vitest';
import type { Appointment, CommunityMember, JoinCredentials } from '@/composition/community';
import { communityFake, deferred, log, routerFake, soapFake, state, type Scenario } from './support/community-support';

export { communityFake, routerFake, soapFake };
export type { Scenario };

export const CONFLICT_JOIN = 'Ruang video untuk janji ini sudah ditutup oleh dokter.';

type Handler = (event?: unknown) => void;

interface DailyState {
  joinError: unknown;
  joinGate: Promise<unknown> | null;
  counts: { present: number } | undefined;
  leaveFails: boolean;
  destroyFails: boolean;
}

let daily: DailyState;
let activeCall: FakeCall | null = null;
let callCounter = 0;

class FakeCall {
  readonly id = ++callCounter;
  private readonly handlers: Record<string, Handler[]> = {};
  constructor() {
    activeCall = this;
  }
  on(event: string, handler: Handler) {
    (this.handlers[event] ??= []).push(handler);
    log('daily.on', event);
    return this;
  }
  iframe() {
    log('daily.iframe');
    return document.createElement('iframe');
  }
  async join(options: { url: string; token: string }) {
    log('daily.join', options);
    if (daily.joinGate) await daily.joinGate;
    if (daily.joinError !== null) throw daily.joinError;
  }
  async leave() {
    log('daily.leave');
    if (daily.leaveFails) throw new Error('sudah keluar');
  }
  async destroy() {
    log('daily.destroy');
    if (daily.destroyFails) throw new Error('sudah dihancurkan');
  }
  participantCounts() {
    log('daily.participantCounts');
    return daily.counts;
  }
  emit(event: string, payload?: unknown) {
    log('daily.emit', event, payload);
    for (const handler of this.handlers[event] ?? []) handler(payload);
  }
}

export const dailyFake = {
  createFrame: (_container: unknown, options: unknown) => {
    log('daily.createFrame', options);
    return new FakeCall();
  },
};

function emit(event: string, payload?: unknown): void {
  if (!activeCall) throw new Error('belum ada panggilan Daily');
  activeCall.emit(event, payload);
}

const CREDENTIALS: JoinCredentials = { room_url: 'https://bantusehat.daily.co/room-1', token: 'tok-1', starts_at: '2026-01-15T01:58:00.000Z', expires_at: '2026-01-15T02:18:00.000Z' };
const PATIENT: CommunityMember = { user_id: 'u-p', display_name: 'Budi', role: 'patient' };
const DOCTOR: CommunityMember = { user_id: 'd-1', display_name: 'dr. Sinta', role: 'doctor' };

const appt = (over: Partial<Appointment> = {}): Appointment => ({
  id: 'a-1', status: 'confirmed', note: 'Pusing dan mual', doctor_id: 'd-1', patient_id: 'u-p',
  patient_name: 'Budi', doctor_name: 'dr. Sinta', doctor_note: 'Istirahat cukup.',
  doctor_slots: { id: 's-1', starts_at: '2026-01-15T01:58:00.000Z', ends_at: '2026-01-15T02:18:00.000Z' }, ...over,
});

function video(a: Appointment | Error, me: CommunityMember | Error = PATIENT, extra: Record<string, unknown> = {}): void {
  daily = { joinError: null, joinGate: null, counts: { present: 1 }, leaveFails: false, destroyFails: false };
  activeCall = null;
  callCounter = 0;
  state.fns.getCommunityAppointment = async () => (a instanceof Error ? Promise.reject(a) : a);
  state.routes = { 'GET /me': me, 'POST /appointments/a-1/join': CREDENTIALS, ...extra };
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'pasien: lobi siap, join sukses, peserta bergabung dan keluar, lalu akhiri panggilan',
    setup: () => video(appt()),
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'join sukses');
      await d.emit('lawan bicara bergabung', () => emit('participant-joined', { participant: { local: false } }));
      await d.emit('peserta lokal diabaikan', () => emit('participant-joined', { participant: { local: true } }));
      await d.advance(1000, 'hitung mundur berjalan');
      daily.counts = { present: 1 };
      await d.emit('lawan bicara keluar', () => emit('participant-left'));
      await d.click('Akhiri panggilan', 'akhiri panggilan');
      await d.emit('kamera ditolak', () => emit('camera-error'));
      await d.emit('galat Daily dengan pesan', () => emit('error', { errorMsg: 'Koneksi terputus.' }));
      await d.emit('galat Daily tanpa pesan', () => emit('error', {}));
      await d.emit('galat Daily bukan objek', () => emit('error'));
    },
  },
  {
    name: 'pasien: join dengan lawan bicara hadir, keluar rapat, dan hitungan peserta kosong',
    setup: () => {
      video(appt());
      daily.counts = { present: 2 };
    },
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'join dengan lawan hadir');
      daily.counts = undefined;
      await d.emit('lawan bicara keluar tanpa hitungan', () => emit('participant-left'));
      await d.emit('keluar rapat', () => emit('left-meeting'));
      await d.advance(10, 'sesudah keluar rapat');
    },
  },
  {
    name: 'gagal join: galat Daily, pesan bukan Error, dan galat 409 dari server',
    setup: () => {
      video(appt());
      daily.joinError = new Error('Ruang video penuh.');
    },
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'join gagal galat Daily');
      daily.joinError = 'putus';
      await d.click('Masuk konsultasi', 'join gagal bukan Error');
      daily.joinError = null;
      state.routes['POST /appointments/a-1/join'] = new Error(CONFLICT_JOIN);
      await d.click('Masuk konsultasi', 'join ditolak 409');
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Masuk konsultasi', 'join gagal bukan Error dari server');
    },
  },
  {
    name: 'lobi: janji menunggu konfirmasi dokter',
    setup: () => video(appt({ status: 'requested' })),
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
    },
  },
  {
    name: 'lobi: hitung mundur sebelum jadwal terbuka',
    setup: () => video(appt({ doctor_slots: { id: 's-1', starts_at: '2026-01-15T05:00:00.000Z', ends_at: '2026-01-15T05:20:00.000Z' } })),
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.advance(1000, 'hitung mundur 1 detik');
      await d.advance(1000, 'hitung mundur 2 detik');
    },
  },
  {
    name: 'lobi: waktu konsultasi berakhir dan status ditolak',
    setup: () => video(appt({ doctor_slots: { id: 's-1', starts_at: '2026-01-15T01:00:00.000Z', ends_at: '2026-01-15T01:20:00.000Z' } })),
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
    },
  },
  {
    name: 'lobi: janji berstatus ditolak dokter',
    setup: () => video(appt({ status: 'declined' })),
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
    },
  },
  {
    name: 'lobi: detail dan profil gagal dimuat',
    setup: () => video(new Error('Detail konsultasi tidak ditemukan.'), new Error('Sesi berakhir.')),
    play: async (d) => {
      await d.advance(0, 'galat dimuat');
    },
  },
  {
    name: 'lobi: detail gagal bukan Error',
    setup: () => {
      video(appt());
      state.fns.getCommunityAppointment = async () => Promise.reject('putus');
    },
    play: async (d) => {
      await d.advance(0, 'galat bukan Error');
    },
  },
  {
    name: 'dokter pemilik: catatan klinis, tandai selesai, dan galat',
    setup: () => video(appt(), DOCTOR, { 'PATCH /appointments/a-1/note': { doctor_note: 'Kontrol 3 hari lagi.' }, 'POST /appointments/a-1/action': { status: 'completed' } }),
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Catatan', 'buka tab catatan');
      await d.select('textarea[maxlength="5000"]', 'Kontrol 3 hari lagi.', 'ubah catatan');
      await d.click('Simpan Catatan', 'simpan catatan');
      state.routes['PATCH /appointments/a-1/note'] = new Error('Catatan terkunci.');
      await d.click('Simpan Catatan', 'simpan catatan gagal');
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Simpan Catatan', 'simpan catatan gagal bukan Error');
      state.confirms = [false, true, true];
      await d.click('Tandai Konsultasi Selesai', 'tandai selesai dibatalkan konfirmasi');
      await d.click('Tandai Konsultasi Selesai', 'tandai selesai gagal bukan Error');
      delete state.fns.communityRequest;
      state.routes['POST /appointments/a-1/action'] = new Error('Janji sudah diselesaikan.');
      await d.click('Tandai Konsultasi Selesai', 'tandai selesai gagal');
      state.routes['POST /appointments/a-1/action'] = { status: 'completed' };
      await d.click('Tandai Konsultasi Selesai', 'tandai selesai sukses');
    },
  },
  {
    name: 'dokter pemilik: tandai selesai saat panggilan aktif meninggalkan ruang, dan SOAP sesi',
    setup: () => {
      video(appt(), DOCTOR, { 'POST /appointments/a-1/action': { status: 'completed' } });
      state.sessionSoaps = [];
    },
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'dokter join');
      await d.click('SOAP', 'buka tab SOAP');
      await d.advance(5000, 'SOAP sesi dimuat berkala');
      await d.click('Tandai Konsultasi Selesai', 'tandai selesai saat aktif');
    },
  },
  {
    name: 'no-show: lawan bicara tidak hadir 5 menit setelah jadwal, panggilan diakhiri otomatis',
    setup: () => {
      video(appt({ doctor_slots: { id: 's-1', starts_at: '2026-01-15T01:50:00.000Z', ends_at: '2026-01-15T02:10:00.000Z' } }));
      state.routes['POST /appointments/a-1/join'] = { ...CREDENTIALS, starts_at: '2026-01-15T01:50:00.000Z', expires_at: '2026-01-15T02:10:00.000Z' };
      daily.leaveFails = true;
      daily.destroyFails = true;
    },
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'join sesudah batas no-show');
      await d.advance(1000, 'tik pertama memicu akhiri otomatis');
      await d.advance(1000, 'tik kedua');
    },
  },
  {
    name: 'no-show tidak berlaku bila lawan bicara pernah hadir',
    setup: () => {
      video(appt({ doctor_slots: { id: 's-1', starts_at: '2026-01-15T01:50:00.000Z', ends_at: '2026-01-15T02:10:00.000Z' } }));
      state.routes['POST /appointments/a-1/join'] = { ...CREDENTIALS, starts_at: '2026-01-15T01:50:00.000Z', expires_at: '2026-01-15T02:10:00.000Z' };
      daily.counts = { present: 2 };
    },
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'join dengan lawan hadir');
      await d.advance(2000, 'dua tik tanpa akhiri otomatis');
    },
  },
  {
    name: 'unmount saat panggilan aktif: destroy dipanggil dan interval dibersihkan',
    setup: () => video(appt()),
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'join sukses');
    },
    // Panggilan harus di-destroy dan interval 1 dtk dihapus: tidak ada panggilan Daily sesudah unmount.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    },
  },
  {
    name: 'unmount saat join tertahan: join dilanjutkan sesudah unmount dan panggilan tidak dibersihkan',
    setup: () => {
      video(appt());
      const gate = deferred<void>();
      daily.joinGate = gate.promise;
      releaseJoin = () => gate.resolve();
    },
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'join dimulai dan tertahan');
    },
    afterUnmount: async () => {
      releaseJoin();
      await vi.advanceTimersByTimeAsync(5000);
    },
  },
  {
    name: 'unmount sebelum detail dimuat: permintaan lanjutan tidak mengubah layar',
    setup: () => {
      video(appt());
      const gate = deferred<Appointment>();
      state.fns.getCommunityAppointment = () => gate.promise;
      releaseAppointment = () => gate.resolve(appt());
    },
    play: async (d) => {
      await d.advance(0, 'muat tertahan');
    },
    afterUnmount: async () => {
      releaseAppointment();
      await vi.advanceTimersByTimeAsync(5000);
    },
  },
  {
    name: 'no-show: unmount tepat setelah join melewati batas, timer akhiri otomatis dibersihkan',
    setup: () => {
      video(appt({ doctor_slots: { id: 's-1', starts_at: '2026-01-15T01:50:00.000Z', ends_at: '2026-01-15T02:10:00.000Z' } }));
      state.routes['POST /appointments/a-1/join'] = { ...CREDENTIALS, starts_at: '2026-01-15T01:50:00.000Z', expires_at: '2026-01-15T02:10:00.000Z' };
    },
    play: async (d) => {
      await d.advance(0, 'detail dimuat');
      await d.click('Masuk konsultasi', 'join sesudah batas no-show');
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
];

let releaseJoin: () => void = () => undefined;
let releaseAppointment: () => void = () => undefined;
