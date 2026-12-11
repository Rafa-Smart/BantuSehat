import { afterEach, describe, expect, it, vi } from 'vitest';
import { listCommunityPosts } from '@/data/community/community-api';
import {
  countApplicationsByStatus,
  filterDoctorApplications,
  resolveDoctorApplicationView,
  type DoctorApplicationFilter,
} from '@/data/community/doctor-application-view';
import {
  hasMoreDmMessages,
  matchesCommunitySearch,
  mergeOlderDmMessages,
  mergeRefreshedDmMessages,
} from '@/data/community/community-feed-logic';
import { loadParityCases } from './parity-fixtures';

afterEach(() => vi.unstubAllGlobals());

describe('parity: community_query (listCommunityPosts)', () => {
  for (const c of loadParityCases('community_query')) {
    it(`${c.file}: ${c.description}`, async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response('[]', { status: 200 }));
      vi.stubGlobal('fetch', fetchMock);
      const { sort, limit, offset, search } = c.input;
      await listCommunityPosts(sort, limit, offset, search);
      const url = String(fetchMock.mock.calls[0]?.[0]);
      expect(url.slice(url.indexOf('/posts?') + '/posts?'.length)).toBe(c.expected);
    });
  }
});

describe('parity: community_search', () => {
  for (const c of loadParityCases('community_search')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(matchesCommunitySearch(c.input.caption, c.input.author, c.input.search)).toBe(c.expected);
    });
  }
});

describe('parity: doctor_status', () => {
  for (const c of loadParityCases('doctor_status')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(
        resolveDoctorApplicationView({
          role: c.input.role,
          doctorStatus: c.input.doctorStatus,
          reapplying: c.input.reapplying,
          note: c.input.note ?? null,
        }),
      ).toEqual(c.expected);
    });
  }
});

describe('parity: admin_filter', () => {
  for (const c of loadParityCases('admin_filter')) {
    it(`${c.file}: ${c.description}`, () => {
      const apps = (c.input.statuses as string[]).map((doctor_status, index) => ({ index, doctor_status }));
      expect({
        indexes: filterDoctorApplications(apps, c.input.filter as DoctorApplicationFilter).map((a) => a.index),
        pendingCount: countApplicationsByStatus(apps, 'pending'),
        rejectedCount: countApplicationsByStatus(apps, 'rejected'),
      }).toEqual(c.expected);
    });
  }
});

describe('parity: dm_paging', () => {
  for (const c of loadParityCases('dm_paging')) {
    it(`${c.file}: ${c.description}`, () => {
      const toMsg = (id: string) => ({ id });
      const merged = mergeOlderDmMessages(c.input.older.map(toMsg), c.input.current.map(toMsg));
      expect({ ids: merged.map((m) => m.id), hasMore: hasMoreDmMessages(c.input.pageLength) }).toEqual(c.expected);
    });
  }
});

describe('parity: dm_refresh', () => {
  for (const c of loadParityCases('dm_refresh')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(mergeRefreshedDmMessages(c.input.current, c.input.rows).map((m) => m.id)).toEqual(c.expected);
    });
  }
});
