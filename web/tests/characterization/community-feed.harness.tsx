// Harness characterization layar feed komunitas (Task 10). Mengunci SSR, muat feed/dokter/profil/janji, tab dan urutan,
// pencarian (debounce), suka/simpan (optimistik dan pemulihan), penerbitan (sukses, media gagal, galat 409), edit/hapus,
// profil, direktori dokter, pemesanan jadwal (termasuk galat 409), pembatalan janji, komentar lewat PostCard, dan unmount
// saat timer debounce/muat masih tertunda. Modul `@/composition/community` dan `@/composition/soap` diganti fake perekam.
//
// "Galat 409": server membalas 409 dengan `detail`; `communityRequest` melempar Error(detail) dan layar menampilkan
// teks itu apa adanya. Fake menolak dengan Error yang teksnya sama persis dengan detail 409 tersebut.
import { type CommunityMember, type CommunityPost, type Appointment, type DoctorSlot } from '@/composition/community';
import { vi } from 'vitest';
import {
  routerFake,
  soapFake,
  communityFake,
  state,
  type Scenario,
} from './support/community-support';

export { communityFake, routerFake, soapFake };
export type { Scenario };

export const ME: CommunityMember = { user_id: 'u-me', display_name: 'Budi Santoso', bio: 'Hipertensi terkontrol', role: 'patient' };
export const DOCTOR_ME: CommunityMember = { user_id: 'u-dr', display_name: 'dr. Sinta', role: 'doctor', specialty: 'Dokter Umum' };

export const DOCTORS: CommunityMember[] = [
  { user_id: 'd-1', display_name: 'dr. Ayu Lestari', bio: 'Berpraktik 8 tahun.', role: 'doctor', specialty: 'Penyakit Dalam', viewer_is_following: false },
  { user_id: 'd-2', display_name: 'dr. Raka', role: 'doctor', viewer_is_following: true },
];

export const POSTS: CommunityPost[] = [
  { id: 'p-1', caption: 'Tekanan darah saya turun setelah rutin jalan pagi.', anonymous: false, created_at: '2026-01-14T02:00:00.000Z', likes_count: 3, comments_count: 1, viewer_is_author: true, viewer_liked: false, viewer_saved: false, author: { user_id: 'u-me', display_name: 'Budi Santoso', role: 'patient' } },
  { id: 'p-2', caption: 'Tips tidur nyenyak untuk penderita insomnia.', anonymous: false, created_at: '2026-01-13T05:00:00.000Z', likes_count: 5, comments_count: 0, viewer_is_author: false, viewer_liked: true, viewer_saved: true, author: { user_id: 'd-1', display_name: 'dr. Ayu Lestari', role: 'doctor', specialty: 'Penyakit Dalam' } },
  { id: 'p-3', caption: 'Pengalaman pertama kontrol gula darah.', anonymous: true, created_at: '2026-01-12T08:30:00.000Z', likes_count: 0, viewer_is_author: false, author: { display_name: 'Anonim', role: 'patient' } },
];

export const SLOTS: DoctorSlot[] = [
  { id: 's-1', starts_at: '2026-01-16T03:00:00.000Z', ends_at: '2026-01-16T03:20:00.000Z' },
  { id: 's-2', starts_at: '2026-01-16T04:00:00.000Z', ends_at: '2026-01-16T04:20:00.000Z' },
];

export const APPOINTMENTS: Appointment[] = [
  { id: 'a-1', status: 'requested', note: 'Pusing', doctor_id: 'd-1', patient_id: 'u-me', doctor_name: 'dr. Ayu Lestari', doctor_slots: SLOTS[0] },
  { id: 'a-2', status: 'confirmed', note: '', doctor_id: 'd-2', patient_id: 'u-me', doctor_note: 'Minum obat teratur.', doctor_slots: SLOTS[1] },
  { id: 'a-3', status: 'completed', note: '', doctor_id: 'd-2', patient_id: 'u-me' },
];

const COMMENTS = [
  { id: 'c-1', post_id: 'p-1', parent_id: null, depth: 0, body: 'Semangat, Pak!', created_at: '2026-01-14T03:00:00.000Z', likes_count: 1, viewer_liked: false, viewer_is_author: false, author: { user_id: 'd-1', display_name: 'dr. Ayu Lestari', role: 'doctor' } },
];

export const CONFLICT_PUBLISH = 'Cerita yang sama baru saja dikirim. Tunggu beberapa menit sebelum mengirim ulang.';
export const CONFLICT_BOOKING = 'Jadwal ini sudah dipesan pasien lain. Pilih jadwal lain.';

function loggedIn(extra: Record<string, unknown> = {}): void {
  state.routes = {
    'GET /doctors': DOCTORS,
    'GET /me': ME,
    'GET /appointments': APPOINTMENTS,
    ...extra,
  };
  state.fns.listCommunityPosts = async () => POSTS;
  state.fns.listSavedCommunityPosts = async () => [POSTS[1]!];
  state.fns.listLikedCommunityPosts = async () => [POSTS[1]!];
  state.fns.listFollowedCommunityPosts = async () => [POSTS[1]!];
}

function guest(): void {
  state.routes = {
    'GET /doctors': DOCTORS,
    'GET /me': new Error('Masuk untuk membuka komunitas.'),
  };
  state.fns.listCommunityPosts = async () => POSTS;
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'tamu: SSR, feed publik, tombol butuh masuk, dan suka/simpan ditolak',
    setup: guest,
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Buat posting', 'buat posting mengarahkan ke masuk', 0);
      await d.click('Posting tersimpan', 'tab tersimpan butuh masuk');
      await d.clickLabel('Suka, 3 suka', 'suka ditolak');
      await d.clickLabel('Simpan', 'simpan ditolak');
      await d.click('Hot', 'urut hot');
      await d.click('Top', 'urut top');
      await d.clickLabel('Tampilan ringkas', 'tampilan ringkas');
      await d.clickLabel('Tampilan kartu', 'tampilan kartu');
    },
  },
  {
    name: 'masuk: muat feed, profil, janji, direktori dokter; tab dan pencarian',
    setup: () => loggedIn(),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Posting tersimpan', 'tab tersimpan');
      await d.click('Posting disukai', 'tab disukai');
      await d.click('Yang kamu ikuti', 'tab diikuti');
      await d.click('For You', 'kembali ke for you');
      await d.select('input[placeholder="Cari di komunitas"]', 'insomnia', 'ketik pencarian');
      await d.advance(300, 'debounce pencarian selesai');
      await d.select('input[placeholder="Cari di komunitas"]', 'tidak ada', 'pencarian tanpa hasil');
      await d.advance(300, 'debounce kedua selesai');
      await d.select('input[placeholder="Cari di komunitas"]', '', 'pencarian dikosongkan');
      await d.advance(300, 'debounce ketiga selesai');
    },
  },
  {
    name: 'feed gagal dimuat, daftar kosong per tab, dan profil dokter sebagai penulis',
    setup: () => {
      loggedIn();
      state.fns.listCommunityPosts = async () => Promise.reject(new Error('Feed sedang tidak tersedia.'));
      state.fns.listSavedCommunityPosts = async () => [];
      state.fns.listLikedCommunityPosts = async () => [];
      state.fns.listFollowedCommunityPosts = async () => [];
      state.routes['GET /me'] = DOCTOR_ME;
      state.routes['GET /doctors'] = new Error('Direktori tidak tersedia');
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Posting tersimpan', 'tab tersimpan kosong');
      await d.click('Posting disukai', 'tab disukai kosong');
      await d.click('Yang kamu ikuti', 'tab diikuti kosong');
      state.fns.listCommunityPosts = async () => Promise.reject('putus');
      await d.click('For You', 'galat bukan Error');
      await d.click('Buat posting', 'buka komposer dokter');
      await d.advance(0, 'fokus komposer');
    },
  },
  {
    name: 'suka dan simpan: optimistik, batal suka, tab disukai, galat dipulihkan',
    setup: () => loggedIn(),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.clickLabel('Suka, 3 suka', 'suka posting 1');
      await d.clickLabel('Disukai, 4 suka', 'batal suka posting 1');
      await d.clickLabel('Simpan', 'simpan posting');
      await d.clickLabel('Tersimpan', 'batal simpan posting');
      state.fns.toggleCommunityPostLike = async () => Promise.reject(new Error('Batas suka tercapai.'));
      await d.clickLabel('Suka, 3 suka', 'suka gagal dipulihkan');
      state.fns.toggleCommunityPostSave = async () => Promise.reject(new Error('Simpanan penuh.'));
      await d.clickLabel('Simpan', 'simpan gagal memuat ulang feed');
      state.fns.toggleCommunityPostLike = async () => Promise.reject('putus');
      await d.clickLabel('Suka, 3 suka', 'suka gagal bukan Error');
      await d.click('Posting disukai', 'tab disukai');
      state.fns.toggleCommunityPostLike = async () => ({});
      await d.clickLabel('Disukai, 5 suka', 'batal suka di tab disukai menghapus kartu');
      await d.click('Posting tersimpan', 'tab tersimpan');
      await d.clickLabel('Tersimpan', 'batal simpan di tab tersimpan menghapus kartu');
    },
  },
  {
    name: 'suka di tab disukai gagal memuat ulang feed; simpan gagal bukan Error',
    setup: () => loggedIn(),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Posting disukai', 'tab disukai');
      state.fns.toggleCommunityPostLike = async () => Promise.reject(new Error('Gagal menyukai.'));
      await d.clickLabel('Disukai, 5 suka', 'batal suka gagal di tab disukai');
      state.fns.toggleCommunityPostSave = async () => Promise.reject('putus');
      await d.click('For You', 'kembali');
      await d.clickLabel('Simpan', 'simpan gagal bukan Error');
    },
  },
  {
    name: 'terbitkan: komposer, anonim, sukses dengan foto dan video, media gagal, dan galat 409',
    setup: () => {
      loggedIn({ 'POST /posts': { id: 'p-new' } });
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.clickSelector('.community-composer-prompt', 'buka komposer dari hero');
      await d.advance(0, 'fokus komposer');
      await d.submit('form.community-composer', 'submit kosong diabaikan');
      await d.fill('#community-caption', '  Cerita baru saya  ', 'isi cerita');
      await d.check('input[type="checkbox"]', 'centang anonim');
      await d.setFiles('input[accept="image/jpeg,image/png,image/webp"]', [new File(['a'], 'a.png', { type: 'image/png' }), new File(['b'], 'b.png', { type: 'image/png' })], 'pilih dua foto');
      await d.setFiles('input[accept="video/mp4,video/webm,video/quicktime"]', [new File(['v'], 'klip.mp4', { type: 'video/mp4' })], 'pilih video');
      await d.submit('form.community-composer', 'terbitkan dengan media');
      state.routes['POST /posts'] = new Error(CONFLICT_PUBLISH);
      await d.clickSelector('.community-composer-prompt', 'buka komposer lagi');
      await d.fill('#community-caption', 'Cerita kedua', 'isi cerita kedua');
      await d.submit('form.community-composer', 'terbitkan ditolak 409');
      state.routes['POST /posts'] = { id: 'p-new2' };
      state.fns.uploadPostPhotos = async () => Promise.reject(new Error('Foto terlalu besar.'));
      await d.setFiles('input[accept="image/jpeg,image/png,image/webp"]', [new File(['c'], 'c.png', { type: 'image/png' })], 'pilih foto gagal');
      await d.submit('form.community-composer', 'terbitkan, media gagal diunggah');
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.fill('#community-caption', 'Cerita ketiga', 'isi cerita ketiga');
      await d.submit('form.community-composer', 'terbitkan galat bukan Error');
    },
  },
  {
    name: 'komposer: video terlalu besar, media gagal bukan Error, dokter tanpa anonim',
    setup: () => {
      loggedIn({ 'POST /posts': { id: 'p-new' } });
      state.routes['GET /me'] = DOCTOR_ME;
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.clickSelector('.community-composer-prompt', 'buka komposer');
      const big = new File(['x'], 'besar.mp4', { type: 'video/mp4' });
      Object.defineProperty(big, 'size', { value: 26 * 1024 * 1024 });
      await d.setFiles('input[accept="video/mp4,video/webm,video/quicktime"]', [big], 'video terlalu besar');
      await d.setFiles('input[accept="video/mp4,video/webm,video/quicktime"]', [], 'video dikosongkan');
      await d.setFiles('input[accept="video/mp4,video/webm,video/quicktime"]', [new File(['v'], 'ok.mp4', { type: 'video/mp4' })], 'video valid');
      state.fns.uploadPostVideo = async () => Promise.reject('putus');
      await d.fill('#community-caption', 'Cerita video', 'isi cerita');
      await d.submit('form.community-composer', 'terbitkan, video gagal bukan Error');
    },
  },
  {
    name: 'edit dan hapus cerita sendiri: prompt, konfirmasi, dan galat',
    setup: () => {
      loggedIn({ 'PATCH /posts/p-1': {}, 'DELETE /posts/p-1': {} });
      state.prompts = [null, '   ', 'Tekanan darah saya turun setelah rutin jalan pagi.', 'Caption baru yang diubah', 'Caption gagal'];
      state.confirms = [false, true, true];
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Ubah', 'edit dibatalkan prompt');
      await d.click('Ubah', 'edit kosong diabaikan');
      await d.click('Ubah', 'edit tanpa perubahan diabaikan');
      await d.click('Ubah', 'edit sukses');
      state.routes['PATCH /posts/p-1'] = new Error('Cerita terkunci.');
      await d.click('Ubah', 'edit gagal');
      await d.click('Hapus', 'hapus dibatalkan konfirmasi');
      await d.click('Hapus', 'hapus sukses');
      state.routes['DELETE /posts/p-1'] = new Error('Tidak boleh dihapus.');
      await d.click('Hapus', 'hapus gagal');
      state.routes['DELETE /posts/p-1'] = 'x';
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.click('Hapus', 'hapus gagal bukan Error', 0);
    },
  },
  {
    name: 'profil komunitas: ubah, simpan, galat, dan batas bio kosong',
    setup: () => loggedIn({ 'PUT /me': { ...ME, display_name: 'Budi S.', bio: '' } }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.click('Ubah', 'buka form profil', 1);
      await d.fill('input[minlength="2"]', '  Budi S.  ', 'ubah nama');
      await d.fill('textarea[maxlength="500"]', '', 'kosongkan bio');
      await d.submit('aside form', 'simpan profil');
      await d.click('Ubah', 'buka form profil lagi', 1);
      state.routes['PUT /me'] = new Error('Nama sudah dipakai anggota lain.');
      await d.submit('aside form', 'simpan profil gagal');
      state.routes['PUT /me'] = 'x';
      state.fns.communityRequest = async () => Promise.reject('putus');
      await d.submit('aside form', 'simpan profil gagal bukan Error');
      await d.click('Tutup', 'tutup form profil');
    },
  },
  {
    name: 'direktori dokter: jadwal, pilih slot, pesan, galat 409, ikuti, dan batalkan janji',
    setup: () => loggedIn({
      'GET /doctors/d-1/slots': SLOTS,
      'GET /doctors/d-2/slots': new Error('Jadwal tidak tersedia.'),
      'POST /appointments': {},
      'PUT /members/d-1/follow': {},
      'DELETE /members/d-2/follow': {},
      'POST /appointments/a-1/action': {},
    }),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.clickStarting('Ddr. Ayu Lestari', 'buka jadwal dokter pertama');
      await d.clickSelector('button[aria-label^="2026-01-16"]', 'buka tanggal jadwal');
      await d.clickSelector('aside button.w-full.p-3', 'pilih slot pertama');
      await d.select('textarea[maxlength="500"][rows="2"]', '  Demam 2 hari  ', 'isi keluhan');
      await d.click('Batal', 'batal pilih slot');
      await d.clickSelector('aside button.w-full.p-3', 'pilih slot lagi');
      state.routes['POST /appointments'] = new Error(CONFLICT_BOOKING);
      await d.submit('aside form', 'pesan ditolak 409');
      state.routes['POST /appointments'] = {};
      await d.clickSelector('aside button.w-full.p-3', 'pilih slot setelah galat 409');
      await d.submit('aside form', 'pesan sukses');
      await d.clickStarting('Ddr. Raka', 'jadwal dokter kedua gagal');
      await d.click('Ikuti', 'ikuti dokter pertama');
      await d.click('Diikuti', 'berhenti ikuti dokter kedua');
      state.routes['PUT /members/d-1/follow'] = new Error('Batas ikuti tercapai.');
      await d.click('Ikuti', 'ikuti gagal');
      state.confirms = [false, true];
      await d.click('Batalkan janji', 'batal janji ditolak konfirmasi', 0);
      await d.click('Batalkan janji', 'batal janji sukses', 0);
      state.routes['POST /appointments/a-1/action'] = new Error('Janji tidak dapat dibatalkan.');
      state.confirms = [true];
      await d.click('Batalkan janji', 'batal janji gagal', 0);
    },
  },
  {
    name: 'komentar lewat kartu: buka, kirim, hitung, suka, laporkan, dan galat 409',
    setup: () => {
      loggedIn({ 'POST /posts/p-1/report': {} });
      state.fns.listPostComments = async () => COMMENTS;
      state.fns.createPostComment = async () => ({});
      state.prompts = ['Spam komentar berulang'];
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.clickLabel('Komentar, 1', 'buka komentar');
      await d.advance(100, 'komentar dimuat dan scroll');
      await d.fill('input[aria-label="Tulis komentar"]', 'Terima kasih infonya', 'ketik komentar');
      await d.submit('form', 'kirim komentar');
      state.fns.createPostComment = async () => Promise.reject(new Error(CONFLICT_PUBLISH));
      await d.fill('input[aria-label="Tulis komentar"]', 'Komentar ganda', 'ketik komentar ganda');
      await d.submit('form', 'kirim komentar ditolak 409');
      await d.clickLabel('Suka komentar, 1 suka', 'suka komentar');
      await d.click('Laporkan', 'laporkan posting', 0);
      await d.clickLabel('Komentar, 2', 'tutup komentar');
    },
    // Timer scroll (60 ms) dari penutupan komentar tidak dibersihkan layar; efeknya terekam di `calls`.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'peran: admin dan pelamar dokter mengubah tautan dashboard dan profil, janji gagal dimuat',
    setup: () => {
      loggedIn();
      state.routes['GET /me'] = { user_id: 'u-ad', display_name: 'Admin', role: 'admin' };
      delete state.routes['GET /appointments'];
    },
    play: async (d) => {
      await d.advance(0, 'admin dimuat; janji gagal diabaikan');
      state.routes['GET /me'] = { user_id: 'u-ap', display_name: 'Pelamar', role: 'doctor_applicant', doctor_status: 'pending' };
      await d.click('Hot', 'muat ulang sebagai pelamar dokter');
      state.routes['GET /me'] = { user_id: 'u-dr', display_name: 'dr. Sinta', role: 'doctor' };
      await d.click('Top', 'muat ulang sebagai dokter');
    },
  },
  {
    name: 'unmount sebelum timer debounce dan muat berjalan; timer dibersihkan',
    setup: () => loggedIn(),
    play: async () => undefined,
    // Timer muat (0 ms) dan debounce (300 ms) masih tertunda saat unmount; pembersihan efek harus membatalkannya.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(2000);
    },
  },
  {
    name: 'unmount sesudah muat: pencarian tertunda dibatalkan dan tidak memuat ulang',
    setup: () => loggedIn(),
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.select('input[placeholder="Cari di komunitas"]', 'kopi', 'ketik pencarian');
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(2000);
    },
  },
  {
    name: 'hapus komentar saat hitungan kartu nol: hitungan tidak negatif',
    setup: () => {
      loggedIn();
      state.fns.listPostComments = async () => [{ ...COMMENTS[0]!, id: 'c-9', post_id: 'p-2', viewer_is_author: true }];
      state.fns.removeComment = async () => ({});
      state.confirms = [true];
    },
    play: async (d) => {
      await d.advance(0, 'mount selesai');
      await d.clickLabel('Komentar, 0', 'buka komentar');
      await d.advance(100, 'komentar dimuat dan scroll');
      await d.click('Hapus', 'hapus komentar', 1);
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
];
