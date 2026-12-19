// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SoapGroupList } from '@/domain/entities/soap-group';
import { EMPTY_SOAP_CHAT_SELECTION } from '@/domain/soap/soap-chat-selection';
import { ChatSoapContextDialog } from '@/presentation/chat/chat-soap-context-dialog';

const LIST: SoapGroupList = {
  groups: [
    {
      id: 'g-1',
      name: 'Luka jatuh',
      createdAt: '2026-12-17T08:00:00Z',
      records: [{ recordId: 'r-1', recordNumber: 'RM-1', createdAt: '2026-12-17T08:00:00Z', title: 'Hari 1' }],
    },
  ],
  ungrouped: [{ recordId: 'r-2', recordNumber: 'RM-2', createdAt: '2026-12-18T08:00:00Z', title: 'Tanpa grup' }],
};

function renderDialog(overrides: Partial<Parameters<typeof ChatSoapContextDialog>[0]> = {}) {
  const props = {
    list: LIST,
    selection: EMPTY_SOAP_CHAT_SELECTION,
    coveredCount: 0,
    isLoading: false,
    loadFailed: false,
    onToggleGroup: vi.fn(),
    onToggleRecord: vi.fn(),
    onClear: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<ChatSoapContextDialog {...props} />);
  return props;
}

afterEach(cleanup);

describe('ChatSoapContextDialog', () => {
  it('lists groups collapsed and expands them to show per-record checkboxes', () => {
    renderDialog();
    expect(screen.queryByLabelText('Pilih catatan Hari 1')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Luka jatuh/ }));
    expect(screen.getByLabelText('Pilih catatan Hari 1')).toBeTruthy();
  });

  it('toggles a whole group and a single ungrouped record through their callbacks', () => {
    const props = renderDialog();
    fireEvent.click(screen.getByLabelText('Pakai grup Luka jatuh'));
    expect(props.onToggleGroup).toHaveBeenCalledWith('g-1');
    fireEvent.click(screen.getByLabelText('Pilih catatan Tanpa grup'));
    expect(props.onToggleRecord).toHaveBeenCalledWith('r-2');
  });

  it('marks records of a selected group as following the group and disables their checkboxes', () => {
    renderDialog({ selection: { groupIds: ['g-1'], recordIds: [] }, coveredCount: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Luka jatuh/ }));
    const record = screen.getByLabelText('Pilih catatan Hari 1') as HTMLInputElement;
    expect(record.checked).toBe(true);
    expect(record.disabled).toBe(true);
    expect(screen.getByText(/ikut grup/)).toBeTruthy();
  });

  it('closes on Escape and shows the empty state when there are no records', () => {
    const props = renderDialog({ list: { groups: [], ungrouped: [] } });
    expect(screen.getByText(/Belum ada catatan SOAP/)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalled();
  });
});
