import '../entities/clinical_quick_sheet_entity.dart';
import 'js_number_format.dart';

/// Port `formatSimpusSoapSummary` web (`web/src/domain/entities/handshake.ts`).
/// Teks dan urutan baris sama huruf per huruf dengan web.
String formatSimpusSoapSummary(ClinicalQuickSheetBundle bundle) {
  final lines = <String>[];
  lines.add('=== REKAM MEDIS ELEKTRONIK SOAP (PERMENKES NO. 24/2022) ===');
  lines.add(
    'Pasien: ${bundle.patientInitials.isEmpty ? 'Tn./Ny.' : bundle.patientInitials}',
  );
  final hasGender = bundle.gender != null && bundle.gender!.isNotEmpty;
  final hasAge = _truthy(bundle.ageYears);
  if (hasGender || hasAge) {
    final details = [
      if (hasGender) bundle.gender!,
      if (hasAge) '${formatJsNumber(bundle.ageYears!)} thn',
    ].join(', ');
    lines.add('Keterangan: $details');
  }
  lines.add('');

  lines.add('[S - SUBJECTIVE]');
  lines.add(
    'Keluhan Utama: ${_firstNonEmpty([bundle.chiefComplaint, bundle.subjective], 'Tidak ada keluhan tertulis')}',
  );
  if (_truthy(bundle.durationDays)) {
    lines.add('Onset / Durasi: ${formatJsNumber(bundle.durationDays!)} hari');
  }
  if (bundle.allergies.isNotEmpty) {
    lines.add('Riwayat Alergi: ${bundle.allergies.join(', ')}');
  } else {
    lines.add('Riwayat Alergi: Disangkal / Tidak ada');
  }
  lines.add('');

  lines.add('[O - OBJECTIVE]');
  final vitals = bundle.vitals;
  if (vitals != null) {
    final vList = <String>[];
    if (_nonEmpty(vitals.bloodPressure)) {
      vList.add('TD: ${vitals.bloodPressure} mmHg');
    }
    if (_truthy(vitals.heartRate)) {
      vList.add('Nadi: ${formatJsNumber(vitals.heartRate!)} bpm');
    }
    if (_truthy(vitals.temperature)) {
      vList.add('Suhu: ${formatJsNumber(vitals.temperature!)} °C');
    }
    if (_truthy(vitals.oxygenSaturation)) {
      vList.add('SpO2: ${formatJsNumber(vitals.oxygenSaturation!)}%');
    }
    lines.add(
      'Tanda Vital: ${vList.isNotEmpty ? vList.join(' | ') : 'Dalam batas normal'}',
    );
  }
  if (bundle.labResults.isNotEmpty) {
    lines.add('Hasil Laboratorium:');
    for (final lab in bundle.labResults) {
      final flag = lab.isAbnormal ? ' [ABNORMAL]' : '';
      lines.add(
        '  * ${lab.parameter}: ${lab.value} ${lab.unit} (Rujukan: ${lab.referenceRange})$flag',
      );
    }
  }
  if (bundle.skinFindings.isNotEmpty) {
    lines.add('Temuan Kulit: ${bundle.skinFindings.join('; ')}');
  }
  if (bundle.woundFindings.isNotEmpty) {
    lines.add('Temuan Luka: ${bundle.woundFindings.join('; ')}');
  }
  lines.add('');

  lines.add('[A - ASSESSMENT]');
  lines.add(
    'Kesan Klinis: ${_firstNonEmpty([bundle.assessmentImpression], 'Dalam evaluasi nakes')}',
  );
  if (bundle.icd10Suggestions.isNotEmpty) {
    lines.add('Kode ICD-10 Usulan:');
    for (final icd in bundle.icd10Suggestions) {
      lines.add('  - ${icd.code}: ${icd.name}');
    }
  }
  lines.add('');

  lines.add('[P - PLAN]');
  if (bundle.planRecommendations.isNotEmpty) {
    for (final plan in bundle.planRecommendations) {
      lines.add('- $plan');
    }
  } else {
    lines.add('- Evaluasi klinis dokter & edukasi kepatuhan terapi');
  }

  final s = bundle.screeningResult;
  if (s != null) {
    lines.add('');
    lines.add('[SKRINING TERPADU]');
    final scorePart = s.score != null
        ? ', Skor: ${formatJsNumber(s.score!)}'
        : '';
    lines.add(
      'Modul: ${s.moduleTitle} (Risiko: ${s.riskLevel.toUpperCase()}$scorePart)',
    );
    if (_nonEmpty(s.title)) {
      lines.add('Kategori: ${s.title}');
    }
    if (_nonEmpty(s.summary)) {
      lines.add('Ringkasan: ${s.summary}');
    }
    if (s.redFlags.isNotEmpty) {
      lines.add('Tanda Bahaya: ${s.redFlags.join(', ')}');
    }
    if (s.triggeredRules.isNotEmpty) {
      lines.add('Faktor Terpicu:');
      for (final r in s.triggeredRules) {
        final impact = _truthy(r.scoreImpact)
            ? ' (+${formatJsNumber(r.scoreImpact!)})'
            : '';
        lines.add('  * ${r.description}$impact');
      }
    }
  }

  return lines.join('\n');
}

bool _truthy(num? n) => n != null && n != 0 && !n.isNaN;

bool _nonEmpty(String? s) => s != null && s.isNotEmpty;

String _firstNonEmpty(List<String?> candidates, String fallback) {
  for (final c in candidates) {
    if (_nonEmpty(c)) return c!;
  }
  return fallback;
}
