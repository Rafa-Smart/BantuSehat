'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  DEFAULT_ICE_PROFILE,
  EMERGENCY_FIRST_AID_GUIDES,
  type EmergencyIceProfile,
} from '@/domain/entities/emergency-ice';

const LOCAL_STORAGE_ICE_KEY = 'healty_ice_profile';

export function EmergencySosScreen() {
  const [profile, setProfile] = useState<EmergencyIceProfile>(DEFAULT_ICE_PROFILE);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editForm, setEditForm] = useState<EmergencyIceProfile>(DEFAULT_ICE_PROFILE);

  // GPS Coordinates state
  const [coords, setCoords] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [activeGuideId, setActiveGuideId] = useState<string | null>('cpr');

  // Load ICE Profile from localStorage on client
  useEffect(() => {
    let isCancelled = false;
    const timer = setTimeout(() => {
      if (isCancelled) return;
      try {
        const saved = localStorage.getItem(LOCAL_STORAGE_ICE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<EmergencyIceProfile>;
          setProfile({ ...DEFAULT_ICE_PROFILE, ...parsed });
        }
      } catch {
        // Use default profile
      }
    }, 0);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, []);

  // Fetch live GPS location
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      let isCancelled = false;
      const timer = setTimeout(() => {
        if (isCancelled) return;
        setIsLocating(true);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (isCancelled) return;
            setCoords({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: Math.round(pos.coords.accuracy),
            });
            setIsLocating(false);
          },
          () => {
            if (isCancelled) return;
            setLocationError('Izin lokasi belum diberikan. Aktifkan GPS untuk akurasi posisi ambulans.');
            setIsLocating(false);
          },
          { enableHighAccuracy: true, timeout: 8000 },
        );
      }, 0);

      return () => {
        isCancelled = true;
        clearTimeout(timer);
      };
    }
  }, []);

  const handleOpenEdit = () => {
    setEditForm({ ...profile });
    setIsEditingProfile(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: EmergencyIceProfile = {
      ...editForm,
      updatedAtIso: new Date().toISOString(),
    };
    setProfile(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_ICE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore
    }
    setIsEditingProfile(false);
  };

  const handleCopyCoords = async () => {
    if (!coords) return;
    const text = `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopiedCoords(true);
        setTimeout(() => setCopiedCoords(false), 2000);
      }
    } catch {
      // Fallback
    }
  };

  const emergencyShareMessage = coords
    ? `DARURAT MEDIS HEALTY: Saya membutuhkan ambulans/bantuan darurat medis di lokasi ini: https://maps.google.com/?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)} (Akurasi: ±${coords.accuracy}m). Profil ICE Pasien: ${profile.fullName}, Golongan Darah: ${profile.bloodType}, Alergi: ${profile.allergies}.`
    : `DARURAT MEDIS HEALTY: Saya membutuhkan bantuan medis segera! Profil ICE Pasien: ${profile.fullName}, Golongan Darah: ${profile.bloodType}, Alergi: ${profile.allergies}.`;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(emergencyShareMessage)}`;
  const smsUrl = `sms:?body=${encodeURIComponent(emergencyShareMessage)}`;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 px-4 py-6 sm:py-8 font-sans">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Navigation Bar */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700 transition"
          >
            <span>←</span>
            <span>Kembali ke Beranda</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-400">
              MODE GAWAT DARURAT
            </span>
          </div>
        </div>

        {/* 1. Header Hero */}
        <div className="text-center space-y-2 pt-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-rose-600/20 border-2 border-rose-500 text-3xl shadow-lg shadow-rose-950/50 select-none animate-bounce">
            🚨
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Layanan Darurat 119 &amp; ICE
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
            Akses langsung ambulans Kemenkes 119, koordinat penjemputan GPS, dan data medis darurat pasien.
          </p>
        </div>

        {/* 2. Direct Calling Actions (119 Ambulans & ICE Contact) */}
        <div className="space-y-3">
          <a
            href="tel:119"
            aria-label="Panggil Ambulans 119 sekarang"
            className="group relative flex items-center justify-between p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-rose-600 via-rose-500 to-rose-600 text-white shadow-xl shadow-rose-950/60 border-2 border-rose-400 hover:scale-[1.01] active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-2xl shrink-0">
                📞
              </div>
              <div className="text-left">
                <div className="text-xs font-bold uppercase tracking-wider text-rose-100">
                  Panggilan Darurat Bebas Pulsa
                </div>
                <div className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  PANGGIL 119
                </div>
                <div className="text-xs text-rose-100 mt-0.5">
                  Layanan Gawat Darurat Medis &amp; Ambulans Indonesia
                </div>
              </div>
            </div>
            <div className="text-xl font-bold bg-white text-rose-600 px-3 py-1.5 rounded-xl shadow-md shrink-0">
              HUBUNGI
            </div>
          </a>

          {profile.emergencyContactPhone && (
            <a
              href={`tel:${profile.emergencyContactPhone}`}
              aria-label={`Hubungi kontak darurat ${profile.emergencyContactName}`}
              className="flex items-center justify-between p-4 rounded-2xl bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700/80 active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30 flex items-center justify-center text-lg shrink-0">
                  📱
                </div>
                <div className="text-left">
                  <div className="text-[11px] font-bold text-sky-400 uppercase tracking-wider">
                    Kontak Darurat Keluarga (ICE)
                  </div>
                  <div className="text-sm font-bold text-white">
                    {profile.emergencyContactName} ({profile.emergencyContactRelation})
                  </div>
                  <div className="text-xs text-slate-300 font-mono">
                    {profile.emergencyContactPhone}
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-sky-400 bg-sky-950 px-2.5 py-1 rounded-lg border border-sky-800">
                Panggil ICE
              </span>
            </a>
          )}
        </div>

        {/* 3. Live Emergency GPS Locator */}
        <div className="p-4 sm:p-5 rounded-3xl bg-slate-800/90 border border-slate-700 space-y-3 text-left">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base">📍</span>
              <h2 className="text-sm font-bold text-white">
                Koordinat Lokasi Penjemputan GPS
              </h2>
            </div>
            {isLocating && (
              <span className="text-[11px] text-amber-400 animate-pulse font-medium">
                Mencari satelit…
              </span>
            )}
          </div>

          {coords ? (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between p-3 rounded-2xl bg-slate-900 border border-slate-800 font-mono text-xs">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase">Lintang &amp; Bujur</div>
                  <div className="text-emerald-400 font-bold text-sm sm:text-base mt-0.5 select-all">
                    {coords.latitude.toFixed(6)}, {coords.longitude.toFixed(6)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase">Akurasi GPS</div>
                  <div className="text-slate-200 font-semibold mt-0.5">
                    ±{coords.accuracy} meter
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyCoords}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white transition active:scale-95"
                >
                  <span>{copiedCoords ? '✓' : '⧉'}</span>
                  <span>{copiedCoords ? 'Koordinat Tersalin' : 'Salin Koordinat'}</span>
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition active:scale-95"
                >
                  <span>💬</span>
                  <span>Bagikan ke WhatsApp</span>
                </a>

                <a
                  href={smsUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white transition active:scale-95"
                >
                  <span>✉️</span>
                  <span>Kirim SMS Darurat</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400 py-1">
              {locationError || 'Mendeteksi posisi perangkat untuk tim medis ambulans…'}
            </div>
          )}
        </div>

        {/* 4. Profil Medis Darurat (ICE) */}
        <div className="p-4 sm:p-5 rounded-3xl bg-slate-800/90 border border-slate-700 space-y-4 text-left">
          <div className="flex items-center justify-between pb-2 border-b border-slate-700/80">
            <div className="flex items-center gap-2">
              <span className="text-base">🪪</span>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Profil Medis Darurat (ICE)
                </h2>
                <p className="text-[11px] text-slate-400">
                  Data vital untuk dokter IGD &amp; paramedis ambulans
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenEdit}
              className="text-xs font-bold text-sky-400 hover:text-sky-300 bg-sky-950/60 border border-sky-800 px-3 py-1.5 rounded-xl transition"
            >
              Ubah Data ICE
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Nama Lengkap Pasien</div>
              <div className="text-white font-bold text-sm mt-0.5">{profile.fullName}</div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-rose-400 uppercase">Golongan Darah &amp; Rhesus</div>
              <div className="text-rose-200 font-black text-sm mt-0.5">{profile.bloodType}</div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-amber-400 uppercase">Alergi Obat / Makanan</div>
              <div className="text-amber-200 font-semibold mt-0.5">{profile.allergies}</div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-sky-400 uppercase">Riwayat Penyakit Kronis / Komorbid</div>
              <div className="text-sky-200 font-semibold mt-0.5">{profile.chronicConditions}</div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 text-xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Catatan Penanganan Medis Tambahan</div>
            <div className="text-slate-200 mt-1 leading-relaxed">{profile.additionalNotes}</div>
          </div>
        </div>

        {/* 5. Panduan P3K Pertolongan Pertama Gawat Darurat */}
        <div className="p-4 sm:p-5 rounded-3xl bg-slate-800/90 border border-slate-700 space-y-4 text-left">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-700/80">
            <span className="text-base">🩹</span>
            <div>
              <h2 className="text-sm font-bold text-white">
                Panduan P3K Pertolongan Pertama Darurat
              </h2>
              <p className="text-[11px] text-slate-400">
                Langkah tindakan penyelamatan nyawa sebelum tim medis 119 tiba
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {EMERGENCY_FIRST_AID_GUIDES.map((guide) => {
              const isOpen = activeGuideId === guide.id;
              return (
                <div
                  key={guide.id}
                  className="rounded-2xl border border-slate-700 overflow-hidden bg-slate-900 transition"
                >
                  <button
                    type="button"
                    onClick={() => setActiveGuideId(isOpen ? null : guide.id)}
                    className="w-full flex items-center justify-between p-3.5 text-left hover:bg-slate-800/80 transition"
                  >
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>{guide.title}</span>
                        {guide.urgency === 'critical' && (
                          <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-950 text-rose-400 border border-rose-800">
                            Kritis
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{guide.subtitle}</div>
                    </div>
                    <span className="text-slate-400 text-xs font-mono">{isOpen ? '▲' : '▼'}</span>
                  </button>

                  {isOpen && (
                    <div className="p-4 pt-1 border-t border-slate-800 space-y-3 text-xs">
                      <ol className="space-y-1.5 text-slate-200 list-decimal pl-4 leading-relaxed">
                        {guide.steps.map((step, sIdx) => (
                          <li key={sIdx}>{step}</li>
                        ))}
                      </ol>

                      <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-800/70 text-amber-200 text-[11px] leading-relaxed">
                        ⚠️ <strong>Peringatan Khusus:</strong> {guide.warningNote}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 6. Medical Legal Disclaimer */}
        <div className="text-center text-xs text-slate-500 pt-2 pb-6 space-y-1">
          <p>
            Layanan Darurat HEALTY memfasilitasi panggilan ke Sentra Komunikasi 119 Kemenkes RI.
          </p>
          <p>
            Data profil ICE disimpan secara privat pada penyimpanan lokal perangkat Anda (UU PDP No. 27/2022).
          </p>
        </div>
      </div>

      {/* Modal Edit Profil ICE */}
      {isEditingProfile && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-5 sm:p-6 text-left space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-base font-bold text-white">
                Perbarui Profil Medis ICE
              </h3>
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Nama Lengkap Pasien:
                </label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Golongan Darah &amp; Rhesus:
                </label>
                <select
                  value={editForm.bloodType}
                  onChange={(e) => setEditForm({ ...editForm, bloodType: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-sky-500"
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
                <label className="block text-slate-300 font-semibold mb-1">
                  Alergi Obat / Makanan:
                </label>
                <input
                  type="text"
                  placeholder="Misal: Penisilin, Parasetamol, Seafood"
                  value={editForm.allergies}
                  onChange={(e) => setEditForm({ ...editForm, allergies: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Riwayat Penyakit Kronis / Komorbid:
                </label>
                <input
                  type="text"
                  placeholder="Misal: Asma, Hipertensi, Diabetes"
                  value={editForm.chronicConditions}
                  onChange={(e) => setEditForm({ ...editForm, chronicConditions: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-1">
                  <label className="block text-slate-300 font-semibold mb-1">
                    Hubungan ICE:
                  </label>
                  <input
                    type="text"
                    placeholder="Istri / Suami / Ayah"
                    value={editForm.emergencyContactRelation}
                    onChange={(e) => setEditForm({ ...editForm, emergencyContactRelation: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-slate-300 font-semibold mb-1">
                    Nama Kontak ICE:
                  </label>
                  <input
                    type="text"
                    placeholder="Nama kontak"
                    value={editForm.emergencyContactName}
                    onChange={(e) => setEditForm({ ...editForm, emergencyContactName: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-slate-300 font-semibold mb-1">
                    No. Telp ICE:
                  </label>
                  <input
                    type="tel"
                    placeholder="08123456789"
                    value={editForm.emergencyContactPhone}
                    onChange={(e) => setEditForm({ ...editForm, emergencyContactPhone: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Catatan Medis Darurat Tambahan:
                </label>
                <textarea
                  rows={2}
                  placeholder="Instruksi khusus jika pasien tidak sadar..."
                  value={editForm.additionalNotes}
                  onChange={(e) => setEditForm({ ...editForm, additionalNotes: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-sky-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-white bg-rose-600 hover:bg-rose-500 font-bold"
                >
                  Simpan Profil ICE
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
