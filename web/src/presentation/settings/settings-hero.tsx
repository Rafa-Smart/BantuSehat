'use client';

import Image from 'next/image';
import { SettingsGearIcon } from '../components/icons';

interface SettingsHeroProps {
  onAddGoogleAccount?: () => void;
}

export function SettingsHero({ onAddGoogleAccount }: SettingsHeroProps) {
  return (
    <header className="settings-hero">
      <div className="settings-hero__copy">
        <div className="settings-hero__eyebrow">
          <SettingsGearIcon size={14} />
          <span>Pengaturan Akun &amp; Keamanan Medis</span>
        </div>
        <h1>Profil &amp; Multi-Akun Keluarga</h1>
        <p>
          Kelola sesi keluarga, profil medis pasien, preferensi notifikasi multi-kanal, keterbacaan
          lansia, dan hak privasi data sesuai UU PDP No. 27/2022.
        </p>
        <div className="settings-hero__actions">
          <button
            type="button"
            onClick={onAddGoogleAccount}
            className="settings-hero__cta"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12.545,10.239v3.821h5.445c-0.712,2.315-2.647,3.972-5.445,3.972c-3.332,0-6.033-2.701-6.033-6.032s2.701-6.032,6.033-6.032c1.498,0,2.866,0.549,3.921,1.453l2.814-2.814C17.503,2.988,15.139,2,12.545,2C7.021,2,2.543,6.477,2.543,12s4.478,10,10.002,10c8.396,0,10.249-7.85,9.426-11.761H12.545z" />
            </svg>
            <span>+ Tambahkan Akun Google</span>
          </button>
        </div>
      </div>
      <Image
        src="/dashboard-clone/67925a58.webp"
        alt=""
        width={200}
        height={200}
        className="settings-hero__mascot"
        priority
      />
    </header>
  );
}
