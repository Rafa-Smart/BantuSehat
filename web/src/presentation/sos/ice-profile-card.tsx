'use client';

import type { EmergencyIceProfile } from '@/domain/entities/emergency-ice';
import { UiGlyph } from '../components/ui-glyph';

interface IceProfileCardProps {
  profile: EmergencyIceProfile;
  onEdit: () => void;
}

export function IceProfileCard({ profile, onEdit }: IceProfileCardProps) {
  return (
      <div className="p-4 sm:p-5 rounded-3xl bg-surface-pure border border-sky-200 space-y-4 text-left">
        <div className="flex flex-wrap gap-3 items-center justify-between pb-2 border-b border-sky-200/80">
          <div className="flex items-center gap-2">
            <UiGlyph name="user" size={17} />
            <div>
              <h2 className="text-sm font-bold text-text-main">
                Profil Medis Darurat (ICE)
              </h2>
              <p className="text-xs text-text-muted">
                Data vital untuk dokter IGD &amp; paramedis ambulans
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onEdit}
            className="text-xs font-bold text-sky-700 hover:text-navy-900 bg-sky-100 border border-sky-200 px-3 py-1.5 rounded-xl transition"
          >
            Ubah Data ICE
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-surface-pure border border-sky-200">
            <div className="text-xs font-bold text-text-muted uppercase">Nama Lengkap Pasien</div>
            <div className="text-text-main font-bold text-sm mt-0.5">{profile.fullName}</div>
          </div>

          <div className="p-3 rounded-2xl bg-surface-pure border border-sky-200">
            <div className="text-xs font-bold text-rose-700 uppercase">Golongan Darah &amp; Rhesus</div>
            <div className="text-rose-800 font-black text-sm mt-0.5">{profile.bloodType}</div>
          </div>

          <div className="p-3 rounded-2xl bg-surface-pure border border-sky-200">
            <div className="text-xs font-bold text-amber-700 uppercase">Alergi Obat / Makanan</div>
            <div className="text-amber-900 font-semibold mt-0.5">{profile.allergies}</div>
          </div>

          <div className="p-3 rounded-2xl bg-surface-pure border border-sky-200">
            <div className="text-xs font-bold text-sky-700 uppercase">Riwayat Penyakit Kronis / Komorbid</div>
            <div className="text-navy-800 font-semibold mt-0.5">{profile.chronicConditions}</div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-surface-pure border border-sky-200 text-xs">
          <div className="text-xs font-bold text-text-muted uppercase">Catatan Penanganan Medis Tambahan</div>
          <div className="text-text-body mt-1 leading-relaxed">{profile.additionalNotes}</div>
        </div>
      </div>
  );
}
