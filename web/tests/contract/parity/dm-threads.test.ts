// Kontrak paritas aturan daftar DM (tab permintaan, pencarian, izin kirim).
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/dm-threads.test.ts
// Flutter: mobile/test/parity/dm_threads_test.dart
import { describe, expect, it } from 'vitest';
import { canSendToThread, countDmRequests, filterDmThreads, isMemberUuid } from '@/domain/community/dm-threads';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
type T = { id: string; status: string; requested_by_me: boolean; blocked_by_me: boolean; blocked_by_peer: boolean; peer: { display_name: string } };
const t = (id: string, status: string, mine: boolean, name: string, blocks: [boolean, boolean] = [false, false]): T =>
  ({ id, status, requested_by_me: mine, blocked_by_me: blocks[0], blocked_by_peer: blocks[1], peer: { display_name: name } });
const THREADS = [
  t('1', 'active', false, 'dr. Laras Pramesti'), t('2', 'pending', false, 'Agus Setiawan'), t('3', 'pending', true, 'dr. Nadia Kusuma'),
  t('4', 'declined', true, 'Putri Ayu'), t('5', 'active', true, 'Budi Santoso', [true, false]),
];

const FEATURES = {
  dm_threads: {
    fn: (i: { show_requests: boolean; search: string }) => ({
      ids: filterDmThreads(THREADS, i.show_requests, i.search).map((x) => x.id),
      request_count: countDmRequests(THREADS),
    }),
    cases: [
      { description: 'semua tanpa pencarian', input: { show_requests: false, search: '' } },
      { description: 'permintaan masuk saja', input: { show_requests: true, search: '' } },
      { description: 'pencarian tidak peka huruf', input: { show_requests: false, search: 'DR.' } },
      { description: 'pencarian di tab permintaan', input: { show_requests: true, search: 'agus' } },
    ],
  },
  dm_can_send: {
    fn: (i: { draft: boolean; thread: string | null }) => ({ can_send: canSendToThread(i.draft, THREADS.find((x) => x.id === i.thread) ?? null) }),
    cases: [
      { description: 'rekan baru', input: { draft: true, thread: null } },
      { description: 'aktif tanpa blokir', input: { draft: false, thread: '1' } },
      { description: 'menunggu persetujuan', input: { draft: false, thread: '2' } },
      { description: 'aktif tetapi diblokir', input: { draft: false, thread: '5' } },
      { description: 'tanpa percakapan', input: { draft: false, thread: null } },
    ],
  },
  member_uuid: {
    fn: (i: { value: string }) => ({ valid: isMemberUuid(i.value) }),
    cases: ['10000000-0000-4000-8000-000000000011', 'ABCDEF01-2345-6789-ABCD-EF0123456789', 'bukan-uuid', ''].map((value) => ({ description: `uuid ${JSON.stringify(value)}`, input: { value } })),
  },
};

describe('parity: dm threads', () => {
  for (const [feature, { fn, cases }] of Object.entries(FEATURES)) {
    if (RECORD) {
      it(`record ${feature}`, () => recordParityCases(feature, cases, fn as (input: unknown) => unknown));
      continue;
    }
    for (const c of loadParityCases(feature)) {
      it(`${feature}/${c.file}: ${c.description}`, () => expect((fn as (input: unknown) => unknown)(c.input)).toEqual(c.expected));
    }
  }
});
