import { describe, expect, it } from 'vitest';
import type { ChatReminderDraft } from '@/domain/entities/chat';
import {
  describeReminderDraftIssues,
  reminderDraftPrefill,
  reminderDraftTimesLabel,
  reminderDraftTitle,
} from '@/domain/chat/chat-reminder-draft';
import { mapChatReminderDraft, mapChatReminderDrafts } from '@/domain/chat/chat-reminder-draft-mapper';
import { parseClinicalChatResponse } from '@/domain/chat/chat-mappers';

const verified: ChatReminderDraft = {
  name: 'paracetamol', matchedName: 'PARACETAMOL', bpomRef: 'EREG1.05',
  times: ['07:00', '15:00'], missing: [], verified: true,
};

describe('reminder draft helpers', () => {
  it('shows the catalog name only when verified', () => {
    expect(reminderDraftTitle(verified)).toBe('PARACETAMOL');
    expect(reminderDraftTitle({ ...verified, bpomRef: undefined, verified: false, matchedName: undefined })).toBe('paracetamol');
  });

  it('labels missing times instead of inventing them', () => {
    expect(reminderDraftTimesLabel({ ...verified, times: [] })).toBe('belum dipilih');
    expect(reminderDraftTimesLabel(verified)).toBe('07:00, 15:00');
  });

  it('turns issue codes into sentences and never shows raw codes', () => {
    const issues = describeReminderDraftIssues({
      ...verified, missing: ['time_period', 'unknown_code'], verified: false,
    });
    expect(issues[0]).toContain('pagi, siang, sore, atau malam');
    expect(issues[1]).toBe('Periksa kembali isian pengingat ini.');
  });

  it('prefill carries only the name and times, never a dosage', () => {
    expect(reminderDraftPrefill(verified)).toEqual({ title: 'PARACETAMOL', times: ['07:00', '15:00'] });
  });
});

describe('reminder draft mapping', () => {
  it('maps a verified draft and derives verified from the reference', () => {
    const draft = mapChatReminderDraft({
      name: ' paracetamol ', matched_name: 'PARACETAMOL', bpom_ref: 'EREG1.05',
      times: ['15:00', '07:00', '15:00'], missing: [], verified: false,
    });
    expect(draft).toEqual({
      name: 'paracetamol', matchedName: 'PARACETAMOL', bpomRef: 'EREG1.05',
      times: ['07:00', '15:00'], missing: [], verified: true,
    });
  });

  it('drops malformed times and entries without a name', () => {
    expect(mapChatReminderDraft({ name: 'x', times: ['25:00', '7:00', '08:30'] })?.times).toEqual(['08:30']);
    expect(mapChatReminderDraft({ times: ['08:00'] })).toBeNull();
    expect(mapChatReminderDrafts('bukan daftar')).toEqual([]);
  });

  it('parses reminder drafts from the chat response', () => {
    const message = parseClinicalChatResponse({
      reply: 'Baik.', urgency: 'green', is_emergency: false, citations: [], conversation_persisted: false,
      reminder_drafts: [{ name: 'paracetamol', bpom_ref: 'EREG1.05', times: ['15:00'], missing: [] }],
    });
    expect(message.reminderDrafts?.[0]?.verified).toBe(true);
    expect(message.reminderDrafts?.[0]?.times).toEqual(['15:00']);
  });

  it('leaves reminderDrafts undefined for ordinary replies', () => {
    const message = parseClinicalChatResponse({ reply: 'Baik.', urgency: 'green', is_emergency: false, citations: [], conversation_persisted: false });
    expect(message.reminderDrafts).toBeUndefined();
  });
});
