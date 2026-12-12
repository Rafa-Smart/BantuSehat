'use client';

import type { Dispatch, SetStateAction } from 'react';
import type { EmergencyIceProfile } from '@/domain/entities/emergency-ice';

interface IceEditFieldsProps {
  editForm: EmergencyIceProfile;
  setEditForm: Dispatch<SetStateAction<EmergencyIceProfile>>;
}

export function IceEditFields({ editForm, setEditForm }: IceEditFieldsProps) {
  return (
    <>
      <div>
        <label className="block text-text-body font-semibold mb-1">
          Nama Lengkap Pasien:
        </label>
        <input
          type="text"
          required
          value={editForm.fullName}
          onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
          className="w-full p-2.5 rounded-xl bg-surface-pure border border-sky-200 text-text-main focus:outline-none focus:border-sky-500"
        />
      </div>

      <div>
        <label className="block text-text-body font-semibold mb-1">
          Golongan Darah &amp; Rhesus:
        </label>
        <select
          value={editForm.bloodType}
          onChange={(e) => setEditForm({ ...editForm, bloodType: e.target.value })}
          className="w-full p-2.5 rounded-xl bg-surface-pure border border-sky-200 text-text-main focus:outline-none focus:border-sky-500"
        >
          <option value="Belum dicatat">Belum dicatat</option>
          <option value="A (Rhesus +)">A (Rhesus +)</option>
          <option value="A (Rhesus -)">A (Rhesus -)</option>
          <option value="B (Rhesus +)">B (Rhesus +)</option>
          <option value="B (Rhesus -)">B (Rhesus -)</option>
          <option value="AB (Rhesus +)">AB (Rhesus +)</option>
          <option value="AB (Rhesus -)">AB (Rhesus -)</option>
          <option value="O (Rhesus +)">O (Rhesus +)</option>
          <option value="O (Rhesus -)">O (Rhesus -)</option>
        </select>
      </div>

      <div>
        <label className="block text-text-body font-semibold mb-1">
          Alergi Obat / Makanan:
        </label>
        <input
          type="text"
          placeholder="Misal: Penisilin, Parasetamol, Seafood"
          value={editForm.allergies}
          onChange={(e) => setEditForm({ ...editForm, allergies: e.target.value })}
          className="w-full p-2.5 rounded-xl bg-surface-pure border border-sky-200 text-text-main focus:outline-none focus:border-sky-500"
        />
      </div>

      <div>
        <label className="block text-text-body font-semibold mb-1">
          Riwayat Penyakit Kronis / Komorbid:
        </label>
        <input
          type="text"
          placeholder="Misal: Asma, Hipertensi, Diabetes"
          value={editForm.chronicConditions}
          onChange={(e) => setEditForm({ ...editForm, chronicConditions: e.target.value })}
          className="w-full p-2.5 rounded-xl bg-surface-pure border border-sky-200 text-text-main focus:outline-none focus:border-sky-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="sm:col-span-1">
          <label className="block text-text-body font-semibold mb-1">
            Hubungan ICE:
          </label>
          <input
            type="text"
            placeholder="Istri / Suami / Ayah"
            value={editForm.emergencyContactRelation}
            onChange={(e) => setEditForm({ ...editForm, emergencyContactRelation: e.target.value })}
            className="w-full p-2.5 rounded-xl bg-surface-pure border border-sky-200 text-text-main focus:outline-none focus:border-sky-500"
          />
        </div>
        <div className="sm:col-span-1">
          <label className="block text-text-body font-semibold mb-1">
            Nama Kontak ICE:
          </label>
          <input
            type="text"
            placeholder="Nama kontak"
            value={editForm.emergencyContactName}
            onChange={(e) => setEditForm({ ...editForm, emergencyContactName: e.target.value })}
            className="w-full p-2.5 rounded-xl bg-surface-pure border border-sky-200 text-text-main focus:outline-none focus:border-sky-500"
          />
        </div>
        <div className="sm:col-span-1">
          <label className="block text-text-body font-semibold mb-1">
            No. Telp ICE:
          </label>
          <input
            type="tel"
            placeholder="08123456789"
            value={editForm.emergencyContactPhone}
            onChange={(e) => setEditForm({ ...editForm, emergencyContactPhone: e.target.value })}
            className="w-full p-2.5 rounded-xl bg-surface-pure border border-sky-200 text-text-main focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-text-body font-semibold mb-1">
          Catatan Medis Darurat Tambahan:
        </label>
        <textarea
          rows={2}
          placeholder="Instruksi khusus jika pasien tidak sadar..."
          value={editForm.additionalNotes}
          onChange={(e) => setEditForm({ ...editForm, additionalNotes: e.target.value })}
          className="w-full p-2.5 rounded-xl bg-surface-pure border border-sky-200 text-text-main focus:outline-none focus:border-sky-500 resize-none"
        />
      </div>
    </>
  );
}
