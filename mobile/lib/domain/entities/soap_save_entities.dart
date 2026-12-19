import 'soap_group_entity.dart';

/// Sumber data nyata yang dirangkum ke SOAP (setara `SoapSourcesPayload` web).
class SoapSources {
  const SoapSources({
    this.consultationId,
    this.screeningRecordId,
    this.measurementRecordIds = const [],
    this.labRecordIds = const [],
    this.skinRecordIds = const [],
    this.woundRecordIds = const [],
    this.manualNote,
  });

  final String? consultationId;
  final String? screeningRecordId;
  final List<String> measurementRecordIds;
  final List<String> labRecordIds;
  final List<String> skinRecordIds;
  final List<String> woundRecordIds;
  final String? manualNote;

  bool get isEmpty =>
      consultationId == null &&
      screeningRecordId == null &&
      measurementRecordIds.isEmpty &&
      labRecordIds.isEmpty &&
      skinRecordIds.isEmpty &&
      woundRecordIds.isEmpty &&
      (manualNote == null || manualNote!.trim().isEmpty);

  /// Hanya kunci yang terisi, seperti objek web setelah JSON.stringify.
  Map<String, dynamic> toJson() => {
    'consultation_id': ?consultationId,
    'screening_record_id': ?screeningRecordId,
    if (measurementRecordIds.isNotEmpty)
      'measurement_record_ids': measurementRecordIds,
    if (labRecordIds.isNotEmpty) 'lab_record_ids': labRecordIds,
    if (skinRecordIds.isNotEmpty) 'skin_record_ids': skinRecordIds,
    if (woundRecordIds.isNotEmpty) 'wound_record_ids': woundRecordIds,
    'manual_note': ?manualNote,
  };

  SoapSources withManualNote(String? note) => SoapSources(
    consultationId: consultationId,
    screeningRecordId: screeningRecordId,
    measurementRecordIds: measurementRecordIds,
    labRecordIds: labRecordIds,
    skinRecordIds: skinRecordIds,
    woundRecordIds: woundRecordIds,
    manualNote: note,
  );
}

enum SoapSaveMode {
  newRecord('new'),
  append('append');

  const SoapSaveMode(this.wire);
  final String wire;
}

class SoapEvidenceProfile {
  const SoapEvidenceProfile({
    this.age,
    this.gender,
    this.allergies = const [],
    this.chronicConditions = const [],
    this.regularMedications = const [],
  });

  final num? age;
  final String? gender;
  final List<String> allergies;
  final List<String> chronicConditions;
  final List<String> regularMedications;
}

class SoapEvidenceItem {
  const SoapEvidenceItem({
    required this.sourceType,
    required this.sourceId,
    required this.capturedAt,
    required this.title,
    required this.facts,
    required this.quality,
    required this.missing,
  });

  final String sourceType;
  final String sourceId;
  final String capturedAt;
  final String title;
  final Object facts; // objek mentah dari server (Map, atau List seperti web)
  final String quality; // complete | partial
  final List<String> missing;

  bool get isComplete => quality == 'complete';
}

class SoapEvidencePreview {
  const SoapEvidencePreview({
    required this.profile,
    required this.items,
    required this.completeness,
  });

  final SoapEvidenceProfile profile;
  final List<SoapEvidenceItem> items;
  final List<String> completeness;

  Map<String, dynamic> toParityJson() => {
    'profile': {
      'age': profile.age,
      'gender': profile.gender,
      'allergies': profile.allergies,
      'chronic_conditions': profile.chronicConditions,
      'regular_medications': profile.regularMedications,
    },
    'items': [
      for (final i in items)
        {
          'sourceType': i.sourceType,
          'sourceId': i.sourceId,
          'capturedAt': i.capturedAt,
          'title': i.title,
          'facts': i.facts,
          'quality': i.quality,
          'missing': i.missing,
        },
    ],
    'completeness': completeness,
  };
}

/// Ringkasan dokumen SOAP yang baru disimpan (yang ditampilkan dialog web).
class SoapSavedRecord {
  const SoapSavedRecord({
    required this.recordId,
    required this.recordNumber,
    required this.version,
    required this.aiStatus,
  });

  final String recordId;
  final String recordNumber;
  final num version;
  final String aiStatus; // ai | fallback | template

  bool get isFallback => aiStatus == 'fallback';

  Map<String, dynamic> toParityJson() => {
    'recordId': recordId,
    'recordNumber': recordNumber,
    'version': version,
    'aiStatus': aiStatus,
  };
}

/// Port `handleSave` web: catatan dipangkas (kosong → dibuang, menimpa catatan
/// bawaan sumber); `target_record_id` hanya untuk mode append.
Map<String, dynamic> buildSoapSaveBody({
  required SoapSaveMode mode,
  String? targetRecordId,
  required SoapSources sources,
  required String manualNote,
  SoapGroupTarget? groupTarget,
}) {
  final note = manualNote.trim();
  final group = switch (groupTarget) {
    SoapGroupTargetExisting(:final groupId) => {'group_id': groupId},
    SoapGroupTargetNew(:final name) => {'new_group_name': name},
    SoapGroupTargetNone() || null => const <String, dynamic>{},
  };
  return {
    'mode': mode.wire,
    if (mode == SoapSaveMode.append) 'target_record_id': ?targetRecordId,
    'sources': sources.withManualNote(note.isEmpty ? null : note).toJson(),
    ...group,
  };
}
