// Harness characterization CommentThread (Task 10). Mengunci SSR, pohon komentar (balasan, dihapus, diubah, badge dokter),
// urutan, lipat/tampilkan balasan, kirim komentar dan balasan, ubah, hapus, suka (optimistik dan pemulihan), laporan,
// pemberitahuan galat (termasuk galat 409 dengan teks yang sama persis), dan unmount sebelum timer muat berjalan.
import type { ComponentType } from 'react';
import { vi } from 'vitest';
import type { CommunityComment, CommunityMember } from '@/composition/community';
import { communityFake, log, soapFake, state, type Scenario } from './support/community-support';

export { communityFake, soapFake };
export type { Scenario };

const ME: CommunityMember = { user_id: 'u-me', display_name: 'Budi Santoso', role: 'patient' };

const notify = (message: string) => log('onNotify', message);
const countChange = (delta: number) => log('onCountChange', delta);

const host: { me: CommunityMember | null } = { me: null };

/**
 * Pembungkus (modul layar diimpor dinamis SETELAH lingkungan dibekukan): `onNotify` dan `onCountChange` stabil
 * (seperti `setError` di layar induk) agar muat tidak berulang.
 */
export async function loadCommentThreadHarness(): Promise<ComponentType> {
  const { CommentThread } = await import('@/presentation/community/comment-thread');
  return function CommentThreadHarness() {
    return <CommentThread postId="p-1" me={host.me} onNotify={notify} onCountChange={countChange} />;
  };
}

export const CONFLICT_COMMENT = 'Komentar yang sama sudah dikirim. Tunggu sebentar sebelum mengirim ulang.';

const COMMENTS: CommunityComment[] = [
  { id: 'c-1', post_id: 'p-1', parent_id: null, depth: 0, body: 'Terima kasih sudah berbagi.', created_at: '2026-01-14T03:00:00.000Z', likes_count: 2, viewer_liked: false, viewer_is_author: false, author: { user_id: 'd-1', display_name: 'dr. Ayu Lestari', role: 'doctor' } },
  { id: 'c-2', post_id: 'p-1', parent_id: 'c-1', depth: 1, body: 'Sama-sama, dok.', created_at: '2026-01-14T03:10:00.000Z', edited_at: '2026-01-14T03:15:00.000Z', likes_count: 0, viewer_liked: true, viewer_is_author: true, author: { user_id: 'u-me', display_name: 'Budi Santoso', role: 'patient' } },
  { id: 'c-3', post_id: 'p-1', parent_id: 'c-2', depth: 2, body: 'Ada tips lain?', created_at: '2026-01-14T03:20:00.000Z', likes_count: 1, viewer_liked: false, viewer_is_author: false, author: { display_name: 'Anonim', role: 'patient' } },
  { id: 'c-4', post_id: 'p-1', parent_id: null, depth: 0, body: 'Komentar ini telah dihapus.', created_at: '2026-01-14T04:00:00.000Z', deleted_at: '2026-01-14T04:30:00.000Z', likes_count: 0, viewer_liked: false, viewer_is_author: false, author: { user_id: 'u-x', display_name: 'Pengguna Lain', role: 'patient' } },
];

function withComments(me: CommunityMember | null): void {
  host.me = me;
  state.fns.listPostComments = async () => COMMENTS;
  state.fns.createPostComment = async () => ({});
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'tamu: pohon komentar, urutan, lipat balasan, suka dan laporan ditolak',
    setup: () => withComments(null),
    play: async (d) => {
      await d.advance(0, 'komentar dimuat');
      await d.click('Terbaru', 'urut terbaru');
      await d.click('Terbaik', 'urut terbaik');
      await d.click('Lipat', 'lipat balasan');
      await d.clickStarting('Tampilkan', 'tampilkan balasan');
      await d.clickLabel('Suka komentar, 2 suka', 'suka butuh masuk');
      state.prompts = ['Isi laporan komentar', 'abc', null];
      state.fns.reportPostComment = async () => Promise.reject('putus');
      await d.click('Laporkan', 'laporan gagal bukan Error', 0);
      await d.click('Laporkan', 'laporan terlalu pendek', 0);
      await d.click('Laporkan', 'laporan dibatalkan', 0);
    },
  },
  {
    name: 'masuk: kirim komentar, balasan, ubah, hapus, dan galat 409',
    setup: () => withComments(ME),
    play: async (d) => {
      await d.advance(0, 'komentar dimuat');
      await d.fill('input[aria-label="Tulis komentar"]', '   ', 'komentar kosong');
      await d.submit('form', 'kirim kosong diabaikan');
      await d.fill('input[aria-label="Tulis komentar"]', ' Komentar baru ', 'ketik komentar');
      await d.submit('form', 'kirim komentar');
      state.fns.createPostComment = async () => Promise.reject(new Error(CONFLICT_COMMENT));
      await d.fill('input[aria-label="Tulis komentar"]', 'Komentar ganda', 'ketik komentar ganda');
      await d.submit('form', 'kirim ditolak 409');
      state.fns.createPostComment = async () => ({});
      await d.click('Balas', 'buka balasan', 0);
      await d.fill('input[aria-label="Tulis balasan"]', 'Balasan saya', 'ketik balasan');
      await d.click('Balas', 'tutup balasan', 0);
      await d.click('Balas', 'buka balasan lagi', 0);
      await d.fill('input[aria-label="Tulis balasan"]', 'Balasan saya', 'ketik balasan lagi');
      await d.submit('form.mt-2\\.5', 'kirim balasan');
      state.fns.createPostComment = async () => Promise.reject('putus');
      await d.click('Balas', 'buka balasan gagal', 0);
      await d.fill('input[aria-label="Tulis balasan"]', 'Balasan gagal', 'ketik balasan gagal');
      await d.submit('form.mt-2\\.5', 'kirim balasan gagal bukan Error');
      await d.click('Ubah', 'buka ubah komentar');
      await d.fill('input[aria-label="Ubah komentar"]', '  Sama-sama, dok! ', 'ubah isi');
      await d.submit('form.mt-2.flex', 'simpan ubah');
      await d.click('Ubah', 'buka ubah lagi');
      await d.click('Batal', 'batal ubah');
    },
  },
  {
    name: 'ubah dan hapus: galat, konfirmasi, dan komentar kosong',
    setup: () => {
      withComments(ME);
      state.confirms = [false, true, true];
    },
    play: async (d) => {
      await d.advance(0, 'komentar dimuat');
      state.fns.updateComment = async () => Promise.reject(new Error('Komentar terkunci.'));
      await d.click('Ubah', 'buka ubah');
      await d.fill('input[aria-label="Ubah komentar"]', 'Isi baru', 'ubah isi');
      await d.submit('form.mt-2.flex', 'simpan ubah gagal');
      await d.fill('input[aria-label="Ubah komentar"]', '   ', 'isi kosong');
      await d.submit('form.mt-2.flex', 'ubah kosong diabaikan');
      state.fns.updateComment = async () => Promise.reject('putus');
      await d.fill('input[aria-label="Ubah komentar"]', 'Isi lagi', 'isi lagi');
      await d.submit('form.mt-2.flex', 'ubah gagal bukan Error');
      await d.click('Batal', 'batal ubah');
      await d.click('Hapus', 'hapus dibatalkan konfirmasi');
      await d.click('Hapus', 'hapus sukses');
      state.fns.removeComment = async () => Promise.reject(new Error('Tidak boleh dihapus.'));
      await d.click('Hapus', 'hapus gagal');
      state.fns.removeComment = async () => Promise.reject('putus');
      await d.click('Hapus', 'hapus gagal bukan Error');
    },
  },
  {
    name: 'suka komentar: optimistik, batal suka, dipulihkan saat galat, dan laporan',
    setup: () => {
      withComments(ME);
      state.prompts = ['Isi laporan komentar', 'Isi laporan komentar', 'Isi laporan komentar'];
    },
    play: async (d) => {
      await d.advance(0, 'komentar dimuat');
      await d.clickLabel('Suka komentar, 2 suka', 'suka komentar 1');
      await d.clickLabel('Batal suka komentar, 3 suka', 'batal suka komentar 1');
      state.fns.toggleCommentLike = async () => Promise.reject(new Error('Batas suka tercapai.'));
      await d.clickLabel('Batal suka komentar, 0 suka', 'batal suka gagal dipulihkan');
      state.fns.toggleCommentLike = async () => Promise.reject('putus');
      await d.clickLabel('Suka komentar, 1 suka', 'suka gagal bukan Error');
      await d.click('Laporkan', 'laporan terkirim', 0);
      state.fns.reportPostComment = async () => Promise.reject(new Error('Masuk dulu.'));
      await d.click('Laporkan', 'laporan gagal', 0);
      state.fns.reportPostComment = async () => Promise.reject('putus');
      await d.click('Laporkan', 'laporan gagal bukan Error', 0);
    },
  },
  {
    name: 'muat gagal, daftar kosong, dan pindah urutan saat memuat',
    setup: () => {
      host.me = ME;
      state.fns.listPostComments = async () => Promise.reject(new Error('Komentar tidak tersedia.'));
    },
    play: async (d) => {
      await d.advance(0, 'muat gagal');
      state.fns.listPostComments = async () => Promise.reject('putus');
      await d.click('Terbaru', 'muat gagal bukan Error');
      state.fns.listPostComments = async () => [];
      await d.click('Terbaik', 'daftar kosong');
    },
  },
  {
    name: 'unmount sebelum timer muat berjalan; timer dibersihkan',
    setup: () => withComments(ME),
    play: async () => undefined,
    // Timer muat (0 ms) masih tertunda saat unmount; pembersihan efek harus membatalkannya.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
];
