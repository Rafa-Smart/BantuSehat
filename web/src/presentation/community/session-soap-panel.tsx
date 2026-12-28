'use client';

import { ConsultationSoapList } from './consultation-soap-list';
import { ConsultationSoapManager } from './consultation-soap-manager';

/** Isi tab SOAP ruang video: pasien mengirim/menarik SOAP, dokter membaca dan menyimpannya. */
export function SessionSoapPanel({ appointmentId, isDoctor }: { appointmentId: string; isDoctor: boolean }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold text-navy-900">{isDoctor ? 'SOAP dari pasien' : 'SOAP untuk dokter'}</h3>
      <p className="text-xs leading-relaxed text-text-muted">
        {isDoctor
          ? 'SOAP yang dikirim pasien muncul otomatis, lengkap dengan hasil pemeriksaan dan wawancara. Tekan simpan agar masuk ke riwayat Anda.'
          : 'Pilih SOAP dari riwayat Anda lalu kirim. Hanya dokter di konsultasi ini yang bisa membacanya.'}
      </p>
      {isDoctor ? (
        <ConsultationSoapList
          appointmentId={appointmentId}
          pollMs={5000}
          canSave
          emptyText="Pasien belum mengirim SOAP. Begitu dikirim, SOAP langsung tampil di sini."
        />
      ) : (
        <ConsultationSoapManager appointmentId={appointmentId} />
      )}
    </div>
  );
}
