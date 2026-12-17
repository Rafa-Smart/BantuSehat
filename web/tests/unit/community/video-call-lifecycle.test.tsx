// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Appointment } from '@/domain/entities/community';
import { VideoCallScreen } from '@/presentation/community/video-call-screen';

const mocks = vi.hoisted(() => ({
  appointment: vi.fn(),
  request: vi.fn(),
  createFrame: vi.fn(),
}));

vi.mock('@/composition/community', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/composition/community')>(),
  communityRequest: mocks.request,
  getCommunityAppointment: mocks.appointment,
}));

vi.mock('@daily-co/daily-js', () => ({ default: { createFrame: mocks.createFrame } }));
vi.mock('@/presentation/community/session-soap-panel', () => ({ SessionSoapPanel: () => null }));

function appointment(kind: 'video' | 'in_person' = 'video'): Appointment {
  return {
    id: 'visit',
    patient_id: 'patient',
    doctor_id: 'doctor',
    status: 'confirmed',
    note: '',
    slot_id: 'slot',
    doctor_slots: {
      id: 'slot',
      starts_at: new Date(Date.now() - 60_000).toISOString(),
      ends_at: new Date(Date.now() + 19 * 60_000).toISOString(),
      kind,
    },
  };
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('keeps join disabled while details load and for confirmed in-person appointments', async () => {
  let complete!: (value: Appointment) => void;
  mocks.appointment.mockReturnValue(new Promise<Appointment>((resolve) => { complete = resolve; }));
  mocks.request.mockResolvedValue({ user_id: 'patient', role: 'patient' });

  render(<VideoCallScreen appointmentId="visit" />);
  const join = screen.getByRole('button', { name: 'Masuk konsultasi' }) as HTMLButtonElement;
  expect(join.disabled).toBe(true);
  await act(async () => complete(appointment('in_person')));
  expect(join.disabled).toBe(true);
  expect(screen.getByText('Ruang video hanya tersedia untuk janji jenis Video call.')).toBeTruthy();
});

it('ignores a join response after leaving the appointment page', async () => {
  let resolveJoin!: (value: { room_url: string; token: string; expires_at: string }) => void;
  mocks.appointment.mockResolvedValue(appointment());
  mocks.request.mockImplementation((path: string) =>
    path === '/me'
      ? Promise.resolve({ user_id: 'patient', role: 'patient' })
      : new Promise((resolve) => { resolveJoin = resolve; }),
  );

  const view = render(<VideoCallScreen appointmentId="visit" />);
  await act(async () => {});
  const join = screen.getByRole('button', { name: 'Masuk konsultasi' }) as HTMLButtonElement;
  expect(join.disabled).toBe(false);
  fireEvent.click(join);
  expect(mocks.request).toHaveBeenCalledWith('/appointments/visit/join', { method: 'POST' });
  expect(screen.queryByText('Pre-call Lobby')).toBeNull();
  view.unmount();
  await act(async () => resolveJoin({
    room_url: 'https://example.daily.co/room',
    token: 'fixture',
    expires_at: new Date(Date.now() + 300_000).toISOString(),
  }));
  expect(mocks.createFrame).not.toHaveBeenCalled();
});

it('closes the failed frame and explains when Daily blocks the account', async () => {
  const listeners = new Map<string, (event: unknown) => void>();
  const call = {
    iframe: () => null,
    on: (name: string, listener: (event: unknown) => void) => { listeners.set(name, listener); },
    join: () => new Promise(() => {}),
    meetingState: () => 'error',
    destroy: vi.fn(),
  };
  mocks.createFrame.mockReturnValue(call);
  mocks.appointment.mockResolvedValue(appointment());
  mocks.request.mockImplementation((path: string) => Promise.resolve(path === '/me'
    ? { user_id: 'patient', role: 'patient' }
    : { room_url: 'https://example.daily.co/room', token: 'fixture' },
  ));

  render(<VideoCallScreen appointmentId="visit" />);
  await act(async () => {});
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Masuk konsultasi' })));
  expect(listeners.has('error')).toBe(true);
  await act(async () => listeners.get('error')?.({ errorMsg: 'account-missing-payment-method' }));

  expect(call.destroy).toHaveBeenCalledOnce();
  expect(screen.getByRole('status').textContent).toContain('Layanan video sedang tidak tersedia.');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Masuk konsultasi' }).disabled).toBe(false);
});
