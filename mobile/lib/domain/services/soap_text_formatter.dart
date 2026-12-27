import '../entities/soap_entity.dart';
import 'js_number_format.dart';
import 'soap_exam_text.dart';

const _months = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

typedef ZoneConverter = DateTime Function(DateTime value);

DateTime _toLocal(DateTime value) => value.toLocal();

/// Port `formatSoapDateIndonesian` web (zona waktu perangkat; dapat diganti untuk tes).
String formatSoapDateIndonesian(
  String value, {
  ZoneConverter toZone = _toLocal,
}) {
  final parsed = value.isEmpty ? null : DateTime.tryParse(value);
  if (parsed == null) return 'Waktu pembuatan belum dapat ditampilkan.';
  final date = toZone(parsed);
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(date.day)} ${_months[date.month - 1]} ${date.year} • ${two(date.hour)}:${two(date.minute)}';
}

final _sha256 = RegExp(r'^[a-fA-F0-9]{64}$');

bool isSha256Valid(String hash) => _sha256.hasMatch(hash.trim());

/// Port 1:1 `formatSoapFullText` web; baris kosong dibuang seperti `filter(Boolean)`.
String formatSoapFullText(
  SoapRecordEntity r, {
  ZoneConverter toZone = _toLocal,
}) {
  String date(String v) => formatSoapDateIndonesian(v, toZone: toZone);
  final p = r.patient;
  final s = r.subjective;
  final o = r.objective;
  final a = r.assessment;
  final plan = r.plan;
  final parts = <String>[
    'REKAM MEDIS ELEKTRONIK (RME) — FORMAT S-O-A-P',
    'Nomor RME: ${r.recordNumber}',
    'Waktu Penerbitan: ${date(r.createdAt)}',
    'Standar: Permenkes No. 24/2022 & UU PDP No. 27/2022',
    '----------------------------------------',
    'IDENTITAS PASIEN:',
    '- Nama: ${p.fullName}',
    '- NIK: ${p.maskedNik}',
    '- Jenis Kelamin: ${p.gender}',
    '- Usia: ${p.ageYears != null ? '${p.ageYears} tahun' : 'Belum tercatat'}',
    '[S] SUBJECTIVE (Keluhan Pasien):',
    '- Keluhan Utama: ${s.chiefComplaint}',
    '- Durasi: ${s.durationDays != null ? '${s.durationDays} hari' : 'Belum tercatat'}',
    '- Skala Nyeri: ${s.painScale != null ? '${s.painScale}/10' : 'Belum tercatat'}',
    if (s.consultationSummary?.isNotEmpty ?? false)
      '- Ringkasan Anamnesis: ${s.consultationSummary}',
    '[O] OBJECTIVE (Hasil Pemeriksaan & Skrining):',
    if (o.labFindings.isNotEmpty) '- LabScan: ${o.labFindings.join('; ')}',
    if (o.skinFindings.isNotEmpty) '- DermaScan: ${o.skinFindings.join('; ')}',
    if (o.woundFindings.isNotEmpty)
      '- WoundScan: ${o.woundFindings.join('; ')}',
    if (o.summary.isNotEmpty) '- Pemeriksaan Fisik: ${o.summary}',
    ...formatSoapExamLines(o.structured),
    '[A] ASSESSMENT (Penilaian Klinis):',
    '- Dugaan Klinis: ${a.primaryDiagnoses.isEmpty ? 'Belum ada dugaan primer' : a.primaryDiagnoses.join(', ')}',
    if (a.icd10Codes.isNotEmpty) '- Kode ICD-10: ${a.icd10Codes.join(', ')}',
    if (a.clinicalImpression.isNotEmpty)
      '- Impresi Klinis: ${a.clinicalImpression}',
    '[P] PLAN (Rencana & Tindak Lanjut):',
    '- Rujukan: ${plan.referralRecommendation}',
    if (plan.nearestReferralFacility?.isNotEmpty ?? false)
      '- Fasilitas Rujukan: ${plan.nearestReferralFacility}',
    if (plan.suggestedMedications.isNotEmpty)
      '- Saran Terapi Simtomatik: ${plan.suggestedMedications.join(', ')}',
    if (plan.firstAidAction.isNotEmpty)
      '- Tindakan Pertama / Perawatan: ${plan.firstAidAction}',
    if (r.regularMedications.isNotEmpty)
      '- Obat Rutin Profil: ${r.regularMedications.join(', ')}',
    if (r.unifiedSummary.isNotEmpty)
      '\nRINGKASAN TERPADU (v${formatJsNumber(r.version)}):\n${r.unifiedSummary}',
    if (r.entries.isNotEmpty) ...[
      '\nLINIMASA ENTRI KLINIS (${r.entries.length} entri):',
      for (final (i, e) in r.entries.indexed)
        '--- Entri #${i + 1} (${date(e.createdAt)}, status: ${e.aiStatus}) ---\n'
            'S: ${e.subjectiveNarrative}\nO: ${e.objectiveNarrative}\n'
            'A: ${e.assessmentNarrative}\nP: ${e.planNarrative}',
    ],
    '----------------------------------------',
    'INTEGRITAS DATA:',
    '- Hash SHA-256: ${r.digitalSignatureSha256}',
    '- Verifikasi Daring: ${r.verificationQrUrl.isEmpty ? 'Belum tersedia' : r.verificationQrUrl}',
    '- Catatan Hukum: ${r.permenkesStandard}',
  ];
  return parts.where((line) => line.isNotEmpty).join('\n');
}
