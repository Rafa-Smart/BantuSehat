// Harness characterization layar chats/DM komunitas (Task 10). Mengunci SSR (rangka muat), daftar percakapan, pencarian,
// tab permintaan, pilih percakapan (muat, tandai dibaca, polling inbox 8 dtk dan percakapan 3 dtk, tab tersembunyi),
// kirim pesan (nonce tetap saat coba ulang setelah galat 409, nonce baru saat teks berubah), memulai chat dari profil
// (tautan `toMemberId`), terima/abaikan permintaan, blokir/buka blokir, muat pesan lama dan percakapan berikutnya,
// galat tiap jalur, dan unmount (interval dibersihkan, permintaan tertahan tidak dilanjutkan).
import type { ComponentType } from 'react';
import { vi } from 'vitest';
import type { CommunityMember, DmMessage, DmThread } from '@/composition/community';
import { communityFake, deferred, log, routerFake, soapFake, state, type Scenario } from './support/community-support';

export { communityFake, routerFake, soapFake };
export type { Scenario };

export const CONFLICT_SEND = 'Pesan ini sedang diproses. Coba lagi sebentar lagi.';
const ME: CommunityMember = { user_id: 'u-me', display_name: 'Budi Santoso', role: 'patient' };
const PEER_ID = '11111111-1111-4111-8111-111111111111';

const thread = (id: string, name: string, over: Partial<DmThread> = {}): DmThread => ({
  id,
  peer: { user_id: `peer-${id}`, display_name: name, role: 'patient' },
  status: 'active',
  requested_by_me: false,
  last_message_at: '2026-01-15T01:00:00.000Z',
  last_message_preview: 'Halo, apa kabar?',
  last_message_sender_id: `peer-${id}`,
  unread_count: 0,
  blocked_by_me: false,
  blocked_by_peer: false,
  ...over,
});

const message = (id: string, threadId: string, sender: string, body: string, at: string, readAt: string | null = null): DmMessage => ({
  id, thread_id: threadId, sender_id: sender, body, created_at: at, read_at: readAt,
});

export const THREADS: DmThread[] = [
  thread('t-1', 'Rina Wulandari', { unread_count: 2, last_message_preview: 'Sudah minum obat?' }),
  thread('t-2', 'Joko Susilo', { status: 'pending', requested_by_me: false, last_message_preview: 'Boleh bertanya?' }),
  thread('t-3', 'dr. Sinta', { peer: { user_id: 'peer-t-3', display_name: 'dr. Sinta', role: 'doctor', doctor_status: 'approved' }, status: 'pending', requested_by_me: true, last_message_at: null, last_message_preview: '' }),
  thread('t-4', 'Maya', { blocked_by_me: true }),
];

const MESSAGES: Record<string, DmMessage[]> = {
  't-1': [
    message('m-1', 't-1', 'peer-t-1', 'Selamat pagi', '2026-01-14T01:00:00.000Z'),
    message('m-2', 't-1', 'u-me', 'Pagi juga', '2026-01-14T01:05:00.000Z', '2026-01-14T01:06:00.000Z'),
    message('m-3', 't-1', 'u-me', 'Sudah baikan', '2026-01-15T00:50:00.000Z'),
    message('m-4', 't-1', 'peer-t-1', 'Sudah minum obat?', '2026-01-15T01:00:00.000Z'),
  ],
  't-2': [message('m-5', 't-2', 'peer-t-2', 'Boleh bertanya?', '2026-01-15T01:00:00.000Z')],
  't-3': [],
  't-4': [message('m-6', 't-4', 'peer-t-4', 'Hai', '2026-01-15T01:00:00.000Z')],
};

const host: { toMemberId?: string } = {};
const waiters: Array<() => void> = [];
/** Melepas semua long-poll yang menggantung, seolah server menemukan pesan baru. */
function releaseWait(): void { waiters.splice(0).forEach((release) => release()); }
let store: { threads: DmThread[]; messages: Record<string, DmMessage[]> };

/** Pembungkus: `toMemberId` berbeda per skenario (props suite tetap satu). */
export async function loadChatsHarness(): Promise<ComponentType> {
  const { ChatsScreen } = await import('@/presentation/community/chats-screen');
  return function ChatsHarness() {
    return <ChatsScreen toMemberId={host.toMemberId} />;
  };
}

function dm(over: { threads?: DmThread[]; messages?: Record<string, DmMessage[]> } = {}): void {
  store = { threads: (over.threads ?? THREADS).map((item) => ({ ...item })), messages: over.messages ?? MESSAGES };
  state.routes = { 'GET /me': ME };
  state.fns.listDmThreads = async (offset = 0) => store.threads.slice(offset, offset + 50);
  state.fns.getDmThread = async (id: string) => store.threads.find((item) => item.id === id) ?? Promise.reject(new Error('Percakapan tidak ditemukan.'));
  state.fns.listDmMessages = async (id: string, before?: string) => {
    const rows = store.messages[id] ?? [];
    return before ? rows.filter((item) => item.created_at < before) : rows;
  };
  state.fns.markDmRead = async (id: string) => {
    store.threads = store.threads.map((item) => (item.id === id ? { ...item, unread_count: 0 } : item));
    return { read: true };
  };
  state.fns.getDmThreadWith = async () => ({ thread: null });
  // Server long-poll: menggantung sampai `releaseWait()` dipanggil (deterministik), lalu membalas pesan terbaru.
  state.fns.waitDmUpdate = (id: string) => new Promise((resolve, reject) => {
    const current = store.threads.find((item) => item.id === id);
    if (!current) { reject(new Error('Percakapan tidak ditemukan.')); return; }
    waiters.push(() => resolve({ changed: true, messages: store.messages[id] ?? [], thread: current }));
  });
}

function manyThreads(count: number): DmThread[] {
  return Array.from({ length: count }, (_, index) => thread(`n-${index}`, `Anggota ${index}`, { last_message_at: '2026-01-15T01:00:00.000Z' }));
}

function manyMessages(threadId: string, count: number, startMinute: number): DmMessage[] {
  return Array.from({ length: count }, (_, index) => {
    const at = new Date(Date.UTC(2026, 0, 14, 0, startMinute + index)).toISOString();
    return message(`o-${startMinute}-${index}`, threadId, index % 2 ? 'u-me' : `peer-${threadId}`, `Pesan ${startMinute + index}`, at);
  });
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'daftar: muat, pencarian, tab permintaan, dan keadaan kosong',
    setup: () => { host.toMemberId = undefined; dm(); },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.select('.chats-search input', 'rina', 'cari rina');
      await d.select('.chats-search input', 'tidak ada', 'cari tanpa hasil');
      await d.select('.chats-search input', '', 'kosongkan pencarian');
      await d.click('Permintaan 1', 'tab permintaan', 0);
      await d.click('Semua', 'tab semua');
      state.fns.listDmThreads = async () => [];
      await d.click('Permintaan 1', 'tab permintaan lagi', 0);
      await d.advance(8000, 'polling inbox kosong');
      await d.click('Semua', 'tab semua kosong');
    },
  },
  {
    name: 'percakapan: pilih, tandai dibaca, polling, tab tersembunyi, dan tutup',
    setup: () => { host.toMemberId = undefined; dm(); },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.clickSelector('.chats-thread', 'pilih percakapan dengan pesan belum dibaca', 0);
      await d.advance(0, 'percakapan dimuat');
      store.messages['t-1'] = [...store.messages['t-1']!, message('m-9', 't-1', 'peer-t-1', 'Besok kontrol ya', '2026-01-15T01:30:00.000Z')];
      releaseWait();
      await d.advance(0, 'pesan baru tiba lewat long-poll');
      state.visibility = 'hidden';
      await d.advance(8000, 'tab tersembunyi tidak polling');
      state.visibility = 'visible';
      await d.advance(8000, 'tab terlihat polling inbox');
      await d.clickLabel('Kembali ke daftar chats', 'tutup percakapan');
      await d.advance(3000, 'tanpa polling percakapan');
    },
  },
  {
    name: 'kirim pesan: berhasil, Enter, galat 409 memakai nonce yang sama, dan nonce baru saat teks berubah',
    setup: () => {
      host.toMemberId = undefined;
      dm();
      state.fns.sendDm = async (id: string, body: string) => message(`s-${body.length}`, id, 'u-me', body, '2026-01-15T02:00:00.000Z');
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.clickSelector('.chats-thread', 'pilih percakapan', 0);
      await d.advance(0, 'percakapan dimuat');
      await d.fill('#dm-body', '   ', 'pesan kosong');
      await d.submit('form.chats-composer', 'kirim kosong diabaikan');
      await d.fill('#dm-body', ' Terima kasih ', 'ketik pesan');
      await d.submit('form.chats-composer', 'kirim pesan');
      state.fns.sendDm = async () => Promise.reject(new Error(CONFLICT_SEND));
      await d.fill('#dm-body', 'Pesan yang bentrok', 'ketik pesan bentrok');
      await d.submit('form.chats-composer', 'kirim ditolak 409');
      await d.submit('form.chats-composer', 'coba lagi dengan nonce sama');
      await d.fill('#dm-body', 'Pesan yang bentrok!', 'ubah teks pesan');
      await d.submit('form.chats-composer', 'kirim teks berbeda memakai nonce baru');
      state.fns.sendDm = async (id: string, body: string) => message(`s2-${body.length}`, id, 'u-me', body, '2026-01-15T02:10:00.000Z');
      await d.fill('#dm-body', 'Siap dok', 'ketik pesan akhir');
      await d.keyDown('#dm-body', { key: 'Enter', shiftKey: true }, 'Shift+Enter tidak mengirim');
      await d.keyDown('#dm-body', { key: 'Enter' }, 'Enter mengirim');
      state.fns.sendDm = async () => Promise.reject('putus');
      await d.fill('#dm-body', 'Galat bukan Error', 'ketik pesan galat');
      await d.submit('form.chats-composer', 'kirim gagal bukan Error');
    },
  },
  {
    name: 'permintaan chat: terima, abaikan, galat, blokir dan buka blokir',
    setup: () => {
      host.toMemberId = undefined;
      dm();
      state.fns.decideDm = async (id: string, accept: boolean) => ({ ...store.threads.find((item) => item.id === id)!, status: accept ? 'active' : 'declined' }) as DmThread;
      state.fns.setDmBlocked = async () => ({ blocked: true });
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.clickSelector('.chats-thread', 'pilih permintaan masuk', 1);
      await d.advance(0, 'percakapan dimuat');
      state.fns.decideDm = async () => Promise.reject(new Error('Permintaan sudah diputuskan.'));
      await d.click('Terima', 'terima gagal');
      state.fns.decideDm = async () => Promise.reject('putus');
      await d.click('Abaikan', 'abaikan gagal bukan Error');
      state.fns.decideDm = async (id: string, accept: boolean) => ({ ...store.threads.find((item) => item.id === id)!, status: accept ? 'active' : 'declined' }) as DmThread;
      await d.click('Terima', 'terima permintaan');
      await d.click('Blokir', 'blokir peserta');
      state.fns.setDmBlocked = async () => Promise.reject(new Error('Gagal memblokir.'));
      await d.click('Blokir', 'blokir gagal');
      state.fns.setDmBlocked = async () => Promise.reject('putus');
      await d.click('Blokir', 'blokir gagal bukan Error');
      await d.clickLabel('Kembali ke daftar chats', 'tutup percakapan');
      await d.clickSelector('.chats-thread', 'pilih permintaan keluar', 2);
      await d.advance(0, 'menunggu persetujuan');
      await d.clickLabel('Kembali ke daftar chats', 'tutup lagi');
      await d.clickSelector('.chats-thread', 'pilih percakapan terblokir', 3);
      await d.advance(0, 'percakapan terblokir');
      await d.click('Buka blokir', 'buka blokir');
      state.fns.decideDm = async (id: string) => ({ ...store.threads.find((item) => item.id === id)!, status: 'declined' }) as DmThread;
    },
  },
  {
    name: 'abaikan permintaan menutup percakapan',
    setup: () => {
      host.toMemberId = undefined;
      dm();
      state.fns.decideDm = async (id: string) => ({ ...store.threads.find((item) => item.id === id)!, status: 'declined' }) as DmThread;
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.clickSelector('.chats-thread', 'pilih permintaan masuk', 1);
      await d.advance(0, 'percakapan dimuat');
      await d.click('Abaikan', 'abaikan permintaan');
    },
  },
  {
    name: 'mulai chat dari profil: tanpa thread, draf, pesan pertama ditolak lalu terkirim',
    setup: () => {
      host.toMemberId = PEER_ID;
      dm();
      state.fns.getCommunityMember = async () => ({ user_id: PEER_ID, display_name: 'Anggota Baru', role: 'patient' });
      state.fns.startDm = async (_peerId: string, body: string) => {
        const created = thread('t-new', 'Anggota Baru', { status: 'pending', requested_by_me: true, last_message_preview: body });
        store.threads = [...store.threads, created];
        store.messages['t-new'] = [message('m-new', 't-new', 'u-me', body, '2026-01-15T02:00:00.000Z')];
        return created;
      };
    },
    play: async (d) => {
      await d.advance(0, 'draf percakapan dimuat');
      const realStart = state.fns.startDm!;
      state.fns.startDm = async () => Promise.reject(new Error('Pesan pertama ditolak.'));
      await d.fill('#dm-body', 'Halo, saya ingin bertanya', 'ketik pesan pertama');
      await d.submit('form.chats-composer', 'kirim pesan pertama ditolak');
      state.fns.startDm = realStart;
      await d.submit('form.chats-composer', 'kirim ulang pesan pertama dengan nonce sama');
      await d.advance(0, 'percakapan baru');
    },
  },
  {
    name: 'mulai chat dari profil: thread yang sudah ada dipilih',
    setup: () => {
      host.toMemberId = PEER_ID;
      dm({ threads: [...THREADS, thread('t-5', 'Anggota Lama', { peer: { user_id: PEER_ID, display_name: 'Anggota Lama', role: 'patient' } })], messages: { ...MESSAGES, 't-5': [] } });
      state.fns.getDmThreadWith = async () => ({ thread: store.threads.find((item) => item.id === 't-5')! });
    },
    play: async (d) => {
      await d.advance(0, 'thread yang ada dipilih');
    },
  },
  {
    name: 'mulai chat dari profil: galat memuat anggota',
    setup: () => {
      host.toMemberId = PEER_ID;
      dm();
      state.fns.getCommunityMember = async () => Promise.reject(new Error('Anggota tidak ditemukan.'));
    },
    play: async (d) => {
      await d.advance(0, 'galat memuat anggota');
    },
  },
  {
    name: 'toMemberId bukan UUID diabaikan',
    setup: () => {
      host.toMemberId = 'u-me';
      dm();
    },
    play: async (d) => {
      await d.advance(0, 'bukan UUID diabaikan');
    },
  },
  {
    name: 'toMemberId sama dengan pengguna sendiri diabaikan',
    setup: () => {
      host.toMemberId = PEER_ID;
      dm();
      state.routes['GET /me'] = { ...ME, user_id: PEER_ID };
    },
    play: async (d) => {
      await d.advance(0, 'dirinya sendiri diabaikan');
    },
  },
  {
    name: 'muat pesan lama dan percakapan berikutnya; satu halaman penuh',
    setup: () => {
      host.toMemberId = undefined;
      dm({ threads: manyThreads(50), messages: { 'n-0': manyMessages('n-0', 50, 100) } });
      store.threads = [...manyThreads(50), ...manyThreads(60).slice(50).map((item) => ({ ...item, id: `x-${item.id}` }))];
      state.fns.listDmMessages = async (id: string, before?: string) => {
        if (before) return manyMessages(id, 10, 10);
        return store.messages[id] ?? [];
      };
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.click('Muat percakapan lainnya', 'muat percakapan berikutnya');
      await d.clickSelector('.chats-thread', 'pilih percakapan', 0);
      await d.advance(0, 'percakapan dimuat');
      await d.click('Muat pesan lama', 'muat pesan lama');
      state.fns.listDmMessages = async () => Promise.reject(new Error('Pesan lama tidak tersedia.'));
      await d.advance(3000, 'polling percakapan gagal');
    },
  },
  {
    name: 'muat lebih banyak gagal: pesan lama, percakapan berikutnya, dan bukan Error',
    setup: () => {
      host.toMemberId = undefined;
      dm({ threads: manyThreads(50), messages: { 'n-0': manyMessages('n-0', 50, 100) } });
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      state.fns.listDmThreads = async () => Promise.reject(new Error('Daftar berikutnya tidak tersedia.'));
      await d.click('Muat percakapan lainnya', 'muat percakapan gagal');
      state.fns.listDmThreads = async () => Promise.reject('putus');
      await d.click('Muat percakapan lainnya', 'muat percakapan gagal bukan Error');
      state.fns.listDmThreads = async (offset = 0) => store.threads.slice(offset, offset + 50);
      await d.clickSelector('.chats-thread', 'pilih percakapan', 0);
      await d.advance(0, 'percakapan dimuat');
      state.fns.listDmMessages = async () => Promise.reject('putus');
      await d.click('Muat pesan lama', 'muat pesan lama gagal bukan Error');
    },
  },
  {
    name: 'galat memuat daftar: pesan galat dan galat bukan Error',
    setup: () => {
      host.toMemberId = undefined;
      dm();
      state.fns.listDmThreads = async () => Promise.reject(new Error('Chats tidak tersedia.'));
    },
    play: async (d) => {
      await d.advance(0, 'galat memuat daftar');
      await d.advance(8000, 'polling inbox gagal diabaikan');
    },
  },
  {
    name: 'galat memuat daftar bukan Error',
    setup: () => {
      host.toMemberId = undefined;
      dm();
      state.fns.communityRequest = async () => Promise.reject('putus');
    },
    play: async (d) => {
      await d.advance(0, 'galat bukan Error');
    },
  },
  {
    name: 'galat memuat percakapan dan galat bukan Error',
    setup: () => {
      host.toMemberId = undefined;
      dm();
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      state.fns.getDmThread = async () => Promise.reject(new Error('Percakapan tidak tersedia.'));
      await d.clickSelector('.chats-thread', 'pilih percakapan gagal', 0);
      await d.advance(0, 'galat percakapan');
      state.fns.getDmThread = async () => Promise.reject('putus');
      await d.advance(3000, 'polling gagal bukan Error');
    },
  },
  {
    name: 'unmount saat percakapan terbuka: interval dibersihkan dan tidak ada polling lanjutan',
    setup: () => { host.toMemberId = undefined; dm(); },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.clickSelector('.chats-thread', 'pilih percakapan', 0);
      await d.advance(0, 'percakapan dimuat');
    },
    // Interval inbox (8 dtk) dan percakapan (3 dtk) harus dibersihkan: tidak ada panggilan sesudah unmount.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    },
  },
  {
    name: 'unmount saat muat awal tertahan: respons tiba sesudah unmount tidak melanjutkan pemuatan thread',
    setup: () => {
      host.toMemberId = PEER_ID;
      dm();
      gate = deferred<DmThread[]>();
      state.fns.listDmThreads = () => gate.promise;
      state.fns.getDmThreadWith = async () => { log('harness.getDmThreadWith.dipanggil'); return { thread: null }; };
    },
    play: async (d) => {
      await d.advance(0, 'muat awal tertahan');
    },
    afterUnmount: async () => {
      gate.resolve(THREADS);
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'unmount saat percakapan dimuat tertahan: respons tiba sesudah unmount tidak menandai dibaca',
    setup: () => {
      host.toMemberId = undefined;
      dm();
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      messagesGate = deferred<DmMessage[]>();
      state.fns.listDmMessages = () => messagesGate.promise;
      await d.clickSelector('.chats-thread', 'pilih percakapan, muat tertahan', 0);
    },
    afterUnmount: async () => {
      messagesGate.resolve(MESSAGES['t-1']!);
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'kirim pesan: teks diubah lalu dikembalikan memakai nonce baru',
    setup: () => {
      host.toMemberId = undefined;
      dm();
      state.fns.sendDm = async () => Promise.reject(new Error(CONFLICT_SEND));
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.clickSelector('.chats-thread', 'pilih percakapan', 0);
      await d.advance(0, 'percakapan dimuat');
      await d.fill('#dm-body', 'Pesan bentrok', 'ketik pesan');
      await d.submit('form.chats-composer', 'kirim ditolak 409');
      await d.fill('#dm-body', 'Pesan lain', 'ubah teks');
      await d.fill('#dm-body', 'Pesan bentrok', 'kembalikan teks');
      await d.submit('form.chats-composer', 'kirim ulang teks yang sama setelah diubah');
    },
  },
  {
    name: 'muat pesan lama gagal dengan galat server',
    setup: () => {
      host.toMemberId = undefined;
      dm({ threads: manyThreads(50), messages: { 'n-0': manyMessages('n-0', 50, 100) } });
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.clickSelector('.chats-thread', 'pilih percakapan', 0);
      await d.advance(0, 'percakapan dimuat');
      state.fns.listDmMessages = async () => Promise.reject(new Error('Pesan lama tidak tersedia.'));
      await d.click('Muat pesan lama', 'muat pesan lama gagal');
    },
  },
  {
    name: 'daftar lebih dari 50: penyegaran inbox mempertahankan halaman tambahan',
    setup: () => {
      host.toMemberId = undefined;
      dm({ threads: manyThreads(50), messages: {} });
      store.threads = [...manyThreads(50), ...manyThreads(60).slice(50).map((item) => ({ ...item, id: `x-${item.id}` }))];
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.click('Muat percakapan lainnya', 'muat percakapan berikutnya');
      await d.advance(8000, 'inbox disegarkan');
    },
  },
  {
    name: 'unmount saat tandai dibaca tertahan: inbox tidak dimuat ulang sesudah unmount',
    setup: () => {
      host.toMemberId = undefined;
      dm();
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      readGate = deferred<{ read: boolean }>();
      state.fns.markDmRead = () => readGate.promise;
      await d.clickSelector('.chats-thread', 'pilih percakapan, tandai dibaca tertahan', 0);
      await d.advance(0, 'percakapan dimuat');
    },
    afterUnmount: async () => {
      readGate.resolve({ read: true });
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'kirim pesan: nonce direset setelah kirim berhasil',
    setup: () => {
      host.toMemberId = undefined;
      dm();
      let sentCount = 0;
      state.fns.sendDm = async (id: string, body: string) => message(`s-n${++sentCount}`, id, 'u-me', body, '2026-01-15T02:00:00.000Z');
    },
    play: async (d) => {
      await d.advance(0, 'daftar dimuat');
      await d.clickSelector('.chats-thread', 'pilih percakapan', 0);
      await d.advance(0, 'percakapan dimuat');
      await d.fill('#dm-body', 'Halo dok', 'ketik pesan');
      await d.submit('form.chats-composer', 'kirim pertama');
      await d.fill('#dm-body', 'Halo dok', 'ketik teks yang sama');
      await d.submit('form.chats-composer', 'kirim kedua memakai nonce baru');
    },
  },
];

let gate = deferred<DmThread[]>();
let readGate: ReturnType<typeof deferred<{ read: boolean }>>;
let messagesGate = deferred<DmMessage[]>();
