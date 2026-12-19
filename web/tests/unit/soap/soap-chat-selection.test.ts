import { describe, expect, it } from 'vitest';
import type { SoapGroupList } from '@/domain/entities/soap-group';
import {
  EMPTY_SOAP_CHAT_SELECTION,
  SOAP_RECORDS_CHAT_LIMIT,
  coveredSoapRecordIds,
  isRecordInSelectedGroup,
  toggleChatGroup,
  toggleChatRecord,
} from '@/domain/soap/soap-chat-selection';

const LIST: SoapGroupList = {
  groups: [
    {
      id: 'g-1',
      name: 'Luka jatuh',
      createdAt: '2026-12-17T08:00:00Z',
      records: [
        { recordId: 'r-1', recordNumber: 'RM-1', createdAt: '2026-12-17T08:00:00Z', title: 'Hari 1' },
        { recordId: 'r-2', recordNumber: 'RM-2', createdAt: '2026-12-18T08:00:00Z', title: 'Hari 2' },
      ],
    },
  ],
  ungrouped: [{ recordId: 'r-3', recordNumber: 'RM-3', createdAt: '2026-12-18T09:00:00Z', title: 'Tanpa grup' }],
};

describe('soap chat selection', () => {
  it('toggles groups and single records independently', () => {
    const withGroup = toggleChatGroup(EMPTY_SOAP_CHAT_SELECTION, 'g-1');
    const withRecord = toggleChatRecord(withGroup, 'r-3');
    expect(withRecord).toEqual({ groupIds: ['g-1'], recordIds: ['r-3'] });
    expect(toggleChatRecord(withRecord, 'r-3')).toEqual({ groupIds: ['g-1'], recordIds: [] });
  });

  it('caps single records at the backend limit', () => {
    let selection = EMPTY_SOAP_CHAT_SELECTION;
    for (let i = 0; i < SOAP_RECORDS_CHAT_LIMIT + 5; i += 1) {
      selection = toggleChatRecord(selection, `x-${i}`);
    }
    expect(selection.recordIds).toHaveLength(SOAP_RECORDS_CHAT_LIMIT);
  });

  it('counts records covered by a selected group once, together with single picks', () => {
    const selection = { groupIds: ['g-1'], recordIds: ['r-2', 'r-3'] };
    const covered = coveredSoapRecordIds(selection, LIST);
    expect([...covered].sort()).toEqual(['r-1', 'r-2', 'r-3']);
  });

  it('marks records as part of a selected group only while that group is selected', () => {
    expect(isRecordInSelectedGroup({ groupIds: ['g-1'], recordIds: [] }, LIST, 'r-1')).toBe(true);
    expect(isRecordInSelectedGroup({ groupIds: [], recordIds: ['r-1'] }, LIST, 'r-1')).toBe(false);
  });
});
