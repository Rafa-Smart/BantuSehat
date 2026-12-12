'use client';

import type { DoctorDashboardState } from './use-doctor-dashboard';

export function DoctorProfileForm({ dash }: { dash: DoctorDashboardState }) {
  const { saveProfile, displayName, setDisplayName, bio, setBio, busy } = dash;

  return (
    <form onSubmit={saveProfile} className="rounded-[28px] bg-white p-6 sm:p-8">
      <h2 className="text-xl font-bold text-navy-900">Profil komunitas</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-navy-900">
          Nama tampilan
          <input
            required
            minLength={2}
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-2 block w-full rounded-xl border border-sky-200 p-3"
          />
        </label>
        <label className="text-sm font-semibold text-navy-900">
          Bio
          <textarea
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-2 block min-h-20 w-full rounded-xl border border-sky-200 p-3"
          />
        </label>
      </div>
      <button
        disabled={busy}
        className="mt-4 rounded-full bg-navy-900 px-5 py-2.5 text-sm font-bold text-white"
      >
        Simpan profil
      </button>
    </form>
  );
}
