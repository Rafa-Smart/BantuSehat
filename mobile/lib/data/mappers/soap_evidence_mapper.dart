import '../../domain/entities/soap_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import 'js_coercion.dart';

/// Port `stringifyFindings` web.
List<String> stringifyFindings(Object? value) {
  if (value is! List) return const [];
  return List.unmodifiable(
    value
        .map((item) {
          if (item is Map || item is List) {
            final values = item is Map ? item.values : item as List;
            return values
                .where((v) => v != null && jsString(v, '').trim().isNotEmpty)
                .map((v) => jsString(v, ''))
                .join(': ');
          }
          return jsString(item, '');
        })
        .where((s) => s.trim().isNotEmpty),
  );
}

bool _isJsObject(Object? v) => v is Map || v is List;

/// Port `parseSoapEvidencePreviewResponse` web.
SoapEvidencePreview parseSoapEvidencePreview(Object? raw) {
  if (raw is! Map) {
    throw const FormatException('Respons pratinjau data klinis tidak valid.');
  }
  final rawProfile = raw['profile'] is Map ? raw['profile'] as Map : const {};
  final rawItems = raw['items'] is List ? raw['items'] as List : const [];
  return SoapEvidencePreview(
    profile: SoapEvidenceProfile(
      age: rawProfile['age'] is num ? rawProfile['age'] as num : null,
      gender: rawProfile['gender'] is String
          ? rawProfile['gender'] as String
          : null,
      allergies: stringifyFindings(rawProfile['allergies']),
      chronicConditions: stringifyFindings(rawProfile['chronic_conditions']),
      regularMedications: stringifyFindings(rawProfile['regular_medications']),
    ),
    items: List.unmodifiable(
      rawItems.whereType<Map>().map(
        (item) => SoapEvidenceItem(
          sourceType: jsString(item['source_type'], ''),
          sourceId: jsString(item['source_id'], ''),
          capturedAt: jsString(item['captured_at'], ''),
          title: jsString(item['title'], ''),
          facts: _isJsObject(item['facts'])
              ? item['facts'] as Object
              : const <String, dynamic>{},
          quality: item['quality'] == 'partial' ? 'partial' : 'complete',
          missing: stringifyFindings(item['missing']),
        ),
      ),
    ),
    completeness: stringifyFindings(raw['completeness']),
  );
}

final _sha256Hex = RegExp(r'^[a-fA-F0-9]{64}$');

String _trimmed(Object? v) => v is String ? v.trim() : '';

/// Validasi yang sama dengan `parseSoapPreviewResponse` web untuk respons
/// POST /soap/save; hanya ringkasan yang ditampilkan dialog yang dipetakan.
SoapSavedRecord parseSoapSaveResult(Object? raw) {
  if (raw is! Map) {
    throw const FormatException('Format data pratinjau SOAP tidak valid.');
  }
  final recordId = _trimmed(raw['record_id']);
  final recordNumber = _trimmed(raw['record_number']);
  final createdAt = _trimmed(raw['created_at']);
  final hash = raw['integrity_hash_sha256'] is String
      ? _trimmed(raw['integrity_hash_sha256'])
      : _trimmed(raw['digital_signature_sha256']);
  final disclaimer = _trimmed(raw['legal_disclaimer']);
  // `typeof x === 'object'` di web: null dan array lolos, kunci hilang tidak.
  bool section(String key) =>
      raw.containsKey(key) && (raw[key] == null || _isJsObject(raw[key]));
  if (recordId.isEmpty ||
      recordNumber.isEmpty ||
      createdAt.isEmpty ||
      !_sha256Hex.hasMatch(hash) ||
      disclaimer.isEmpty ||
      !section('subjective') ||
      !section('objective') ||
      !section('assessment') ||
      !section('plan')) {
    throw const FormatException(
      'Respons SOAP tidak lengkap atau gagal validasi integritas hash SHA-256.',
    );
  }
  return SoapSavedRecord(
    recordId: recordId,
    recordNumber: recordNumber,
    version: raw['version'] is num ? raw['version'] as num : 1,
    aiStatus: raw['ai_status'] is String
        ? raw['ai_status'] as String
        : 'template',
  );
}

/// Port `loadSoapHistorySummaries` web: longgar, item tanpa record_id dibuang.
List<SoapHistoryItemEntity> mapSoapHistorySummaries(Object? response) {
  if (response is! Map || response['records'] is! List) {
    throw const FormatException('Format riwayat SOAP tidak valid.');
  }
  return List.unmodifiable(
    (response['records'] as List)
        .map((raw) => raw is Map ? raw : const {})
        .map(
          (obj) => SoapHistoryItemEntity(
            recordId: jsString(obj['record_id'], ''),
            recordNumber: jsString(obj['record_number'], ''),
            createdAt: jsString(obj['created_at'], ''),
            chiefComplaint: jsString(obj['chief_complaint'], 'Keluhan pasien'),
            clinicalSummary: jsString(obj['clinical_summary'], ''),
            version: obj['version'] is num ? obj['version'] as num : 1,
            entriesCount: obj['entries_count'] is num
                ? (obj['entries_count'] as num).toInt()
                : 0,
          ),
        )
        .where((item) => item.recordId.isNotEmpty),
  );
}
