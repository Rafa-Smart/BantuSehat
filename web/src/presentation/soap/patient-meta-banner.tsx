import { UiGlyph } from '../components/ui-glyph';
import type { PatientProfile } from '@/domain/entities/soap';
import { formatSoapDateIndonesian } from '@/domain/entities/soap';
import { CommunityAvatar } from '../community/community-avatar';

export interface PatientMetaBannerProps {
  patient: PatientProfile;
  recordNumber: string;
  createdAt: string;
  /** Foto profil komunitas pemilik catatan; bila kosong tampil inisial nama. */
  avatarUrl?: string | null;
}

const GENDER_LABEL: Record<string, string> = { male: 'Laki-laki', female: 'Perempuan' };

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? '?';
  const second = parts[1];
  return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase();
}

function Fact({ label, value, mono = false, note }: { label: string; value: string; mono?: boolean; note?: string }) {
  return (
    <div className="soap-ident__fact">
      <dt>{label}</dt>
      <dd className={mono ? 'soap-ident__mono' : undefined}>{value}</dd>
      {note ? <span className="soap-ident__note"><UiGlyph name="lock" size={12} />{note}</span> : null}
    </div>
  );
}

export function PatientMetaBanner({ patient, recordNumber, createdAt, avatarUrl }: PatientMetaBannerProps) {
  const ageDisplay = patient.ageYears != null ? `${patient.ageYears} tahun` : 'Belum tercatat';
  const hasNik = patient.maskedNik.trim() !== '' && patient.maskedNik !== 'Belum tersedia';
  const gender = GENDER_LABEL[patient.gender.toLowerCase()] ?? patient.gender;

  return (
    <section aria-label="Identitas Pasien dan Status Rekam Medis" className="soap-ident">
      <header className="soap-ident__top">
        <span className="soap-ident__badge"><span aria-hidden="true">✦</span>Pratinjau Catatan</span>
        <span className="soap-ident__number">{recordNumber}</span>
        <span className="soap-ident__date">
          <span aria-hidden="true">⏱</span>Dibuat:{' '}
          <time dateTime={createdAt}>{formatSoapDateIndonesian(createdAt)}</time>
        </span>
      </header>

      <div className="soap-ident__body">
        <div className="soap-ident__who">
          {avatarUrl ? (
            <CommunityAvatar name={patient.fullName} avatarUrl={avatarUrl} className="soap-ident__avatar soap-ident__avatar--photo" />
          ) : (
            <span className="soap-ident__avatar" aria-hidden="true">{initialsOf(patient.fullName)}</span>
          )}
          <div>
            <div className="soap-ident__label">Identitas Pasien</div>
            <h2 className="soap-ident__name">{patient.fullName}</h2>
          </div>
        </div>

        <dl className="soap-ident__facts">
          {hasNik ? <Fact label="Nomor Induk (NIK)" value={patient.maskedNik} mono note="NIK ditampilkan tersamarkan" /> : null}
          <Fact label="Usia Pasien" value={ageDisplay} />
          <Fact label="Jenis Kelamin" value={gender} />
        </dl>
      </div>
    </section>
  );
}
