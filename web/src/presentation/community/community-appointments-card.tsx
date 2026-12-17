'use client';

import Link from 'next/link';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import { formatAppointmentStatus } from '@/composition/community';
import { SlotKindBadge } from './slot-badge';
import type { CommunityScreenState } from './use-community-screen';
import { VideoRoomLink } from './video-room-link';

export function CommunityAppointmentsCard({ screen }: { screen: CommunityScreenState }) {
  const { appointments } = screen.feed;
  const { cancelAppointment } = screen.rail;

  return (
        <div className="rounded-[28px] border border-sky-100 bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-navy-900">Janji Anda</h2>
            <Link href="/app/konsultasi" className="text-xs font-bold text-sky-700 hover:underline">
              Lihat semua
            </Link>
          </div>
          {appointments.slice(0, 4).map((item) => (
            <div key={item.id} className="border-t border-sky-100 py-3 text-sm">
              <p className="font-semibold text-navy-900">
                {item.doctor_name || 'Dokter Terverifikasi'}
              </p>
              <p className="text-xs text-text-muted">
                {item.doctor_slots?.starts_at ? formatCommunityDateTime(item.doctor_slots.starts_at) : 'Konsultasi dokter'}
              </p>
              {item.doctor_slots && <SlotKindBadge slot={item.doctor_slots} />}
              <p className="mt-0.5 text-xs font-semibold text-sky-800">
                Status: {formatAppointmentStatus(item.status)}
              </p>
              {item.doctor_note && (
                <p className="mt-1.5 rounded-xl bg-teal-50 px-2.5 py-1.5 text-xs text-teal-900">
                  Catatan dokter: {item.doctor_note}
                </p>
              )}
              {item.status === 'confirmed' && item.doctor_slots?.kind !== 'in_person' && (
                <VideoRoomLink
                  appointmentId={item.id}
                  className="mt-2 inline-block font-bold text-teal-800 underline"
                >
                  Masuk video
                </VideoRoomLink>
              )}
              {(item.status === 'requested' || item.status === 'confirmed') && (
                <button
                  type="button"
                  onClick={() => void cancelAppointment(item.id)}
                  className="mt-2 block text-xs font-bold text-rose-700"
                >
                  Batalkan janji
                </button>
              )}
            </div>
          ))}
        </div>
  );
}
