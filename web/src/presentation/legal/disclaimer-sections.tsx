import { CheckIcon } from '@/presentation/components/icons';
import { LegalCallout, LegalSection } from './legal-section';

const LIABILITY_CAUSES = [
  'Pengambilan keputusan medis mandiri tanpa konsultasi langsung ke dokter atau rumah sakit.',
  'Keterlambatan mencari pertolongan medis darurat karena menunggu hasil analisis AI.',
  'Ketidaktepatan analisis yang diakibatkan oleh foto buram, teks terpotong, atau informasi palsu yang diinputkan pengguna.',
  'Gangguan jaringan seluler atau keterbatasan satelit GPS saat penentuan faskes terdekat.',
] as const;

/** Bagian 1: status CDSS dan bukan pengganti diagnosis dokter. */
export function DisclaimerCdss() {
  return (
    <LegalSection id="cdss" number={1} title="Status Clinical Decision Support System (CDSS)">
      <p>
        BantuSehat adalah sistem pendukung keputusan klinis digital (Clinical Decision Support System / CDSS)
        yang memanfaatkan kecerdasan buatan untuk membantu skrining awal, memilah tingkat kedaruratan, dan
        edukasi kesehatan masyarakat.
      </p>
      <LegalCallout title="Bukan Pengganti Diagnosis Dokter">
        Seluruh jawaban chatbot, hasil baca lab (LabScan), tanda area yang diperhatikan pada foto kulit
        (DermaScan), dan penilaian luka (WoundScan) <strong>BUKAN</strong> diagnosis medis yang pasti,
        prognosis resmi, atau instruksi pengobatan final. Seluruh hasil hanya bersifat edukasi dan
        perkiraan awal untuk membantu tenaga medis di fasilitas kesehatan tingkat pertama.
      </LegalCallout>
    </LegalSection>
  );
}

/** Bagian 2: rujukan regulasi KMK 1186 dan BPOM PIONAS. */
export function DisclaimerRegulation() {
  return (
    <LegalSection id="regulasi" number={2} title="Standar Regulasi KMK 1186 & BPOM">
      <p>Meskipun BantuSehat mengacu secara ketat pada regulasi resmi Kementerian Kesehatan RI:</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <LegalCallout title="KMK No. HK.01.07/MENKES/1186/2022">
          <CheckIcon size={14} className="mr-1 inline text-sky-600" />
          Panduan Praktik Klinis Dokter di Fasilitas Kesehatan Tingkat Pertama digunakan sebagai dasar
          logika pemilahan tingkat kedaruratan.
        </LegalCallout>
        <LegalCallout tone="success" title="BPOM PIONAS">
          <CheckIcon size={14} className="mr-1 inline text-emerald-600" />
          Pusat Informasi Obat Nasional Badan POM RI digunakan sebagai referensi katalog obat bebas resmi dan NIE.
        </LegalCallout>
      </div>
      <p className="text-text-muted">
        Setiap keputusan mengonsumsi atau menghentikan obat keras (lingkaran merah / bertanda K) harus
        melalui resep dan supervisi dokter serta apoteker berizin.
      </p>
    </LegalSection>
  );
}

/** Bagian 3: batasan tanggung jawab hukum + pernyataan persetujuan. */
export function DisclaimerLiability() {
  return (
    <>
      <LegalSection id="tanggung-jawab" number={3} title="Batasan Tanggung Jawab Hukum">
        <p>
          Pengembang platform BantuSehat, dewan juri Traspac Competition 2027, dan pihak terafiliasi tidak
          bertanggung jawab atas segala kerugian materiil, cedera fisik, perburukan penyakit, atau kematian
          yang disebabkan oleh:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          {LIABILITY_CAUSES.map((cause) => <li key={cause}>{cause}</li>)}
        </ul>
      </LegalSection>
      <p className="rounded-2xl bg-slate-100 p-4 text-center text-sm text-text-muted">
        Dengan terus mengakses dan menggunakan layanan BantuSehat, Anda menyatakan telah membaca, memahami,
        dan menyetujui seluruh ketentuan dalam Disclaimer Medis ini.
      </p>
    </>
  );
}
