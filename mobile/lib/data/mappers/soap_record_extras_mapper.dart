import '../../domain/entities/soap_entity.dart';
import 'js_coercion.dart';

/// Field tambahan dokumen SOAP (setara bagian akhir `parseSoapPreviewResponse` web).
class SoapRecordExtras {
  const SoapRecordExtras({
    required this.recordNumber,
    required this.regularMedications,
    required this.unifiedSummary,
    required this.version,
    required this.aiStatus,
    required this.entries,
  });

  final String recordNumber;
  final List<String> regularMedications;
  final String unifiedSummary;
  final num version;
  final String aiStatus;
  final List<SoapEntryEntity> entries;
}

SoapRecordExtras mapSoapRecordExtras(
  Map<String, dynamic> data, {
  required List<String> Function(Object?) stringify,
}) {
  final rawEntries = data['entries'] is List
      ? data['entries'] as List
      : const [];
  return SoapRecordExtras(
    recordNumber: data['record_number'] is String
        ? (data['record_number'] as String).trim()
        : '',
    regularMedications: stringify(data['regular_medications']),
    unifiedSummary: data['unified_summary'] is String
        ? (data['unified_summary'] as String).trim()
        : '',
    version: data['version'] is num ? data['version'] as num : 1,
    aiStatus: data['ai_status'] is String
        ? data['ai_status'] as String
        : 'template',
    entries: List.unmodifiable(
      rawEntries.whereType<Map>().map(
        (entry) => SoapEntryEntity(
          entryId: jsString(entry['entry_id'], ''),
          createdAt: jsString(entry['created_at'], ''),
          subjectiveNarrative: jsString(entry['subjective_narrative'], ''),
          objectiveNarrative: jsString(entry['objective_narrative'], ''),
          assessmentNarrative: jsString(entry['assessment_narrative'], ''),
          planNarrative: jsString(entry['plan_narrative'], ''),
          aiStatus: jsString(entry['ai_status'], 'ai'),
          plainSummary: jsString(entry['plain_summary'], '').trim(),
          basis: _mapBasis(entry['basis']),
          sourceTypes: _sourceTypes(entry['sources']),
        ),
      ),
    ),
  );
}

List<String> _sourceTypes(Object? raw) => raw is List
    ? List.unmodifiable(
        raw.whereType<Map>().map((s) => s['source_type']).whereType<String>(),
      )
    : const <String>[];

List<String> _stringList(Object? raw) => raw is List
    ? List.unmodifiable(
        raw.whereType<String>().map((e) => e.trim()).where((e) => e.isNotEmpty),
      )
    : const <String>[];

/// Baris dasar yang rusak (bukan objek / tanpa label) dibuang, tidak dikarang.
List<SoapEntryBasisEntity> _mapBasis(Object? raw) {
  if (raw is! List) return const [];
  return List.unmodifiable(
    raw
        .whereType<Map>()
        .map(
          (row) => SoapEntryBasisEntity(
            label: jsString(row['label'], '').trim(),
            title: jsString(row['title'], '').trim(),
            reason: jsString(row['reason'], '').trim(),
            taken: _stringList(row['taken']),
            affects: _stringList(row['affects']),
            limits: _stringList(row['limits']),
          ),
        )
        .where((b) => b.label.isNotEmpty),
  );
}
