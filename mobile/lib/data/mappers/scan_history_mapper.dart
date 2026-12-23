import '../../domain/entities/scanner_history_entity.dart';

const _skinRisks = {'unknown', 'low', 'moderate', 'high', 'urgent'};
const _woundLevels = {'green', 'yellow', 'red'};

String? _nullableString(Object? value, String field) {
  if (value == null) return null;
  if (value is! String || value.trim().isEmpty) {
    throw FormatException('Kolom $field pada riwayat scan tidak valid.');
  }
  return value.trim();
}

/// Port 1:1 `parseSkinScanHistory` web; data rusak ditolak, bukan ditebak.
List<SkinScanHistoryItem> mapSkinScanHistory(Object? value) {
  if (value is! List) {
    throw const FormatException('Respons riwayat DermaScan tidak valid.');
  }
  return value
      .map((row) {
        if (row is! Map) {
          throw const FormatException('Baris riwayat DermaScan tidak valid.');
        }
        final recordId = row['record_id'];
        final predictedClass = row['predicted_class'];
        final confidence = row['confidence'];
        final risk = row['risk_level'];
        if (recordId is! String ||
            recordId.isEmpty ||
            predictedClass is! String ||
            predictedClass.isEmpty ||
            confidence is! num ||
            !confidence.isFinite ||
            confidence < 0 ||
            confidence > 1 ||
            risk is! String ||
            !_skinRisks.contains(risk)) {
          throw const FormatException('Data riwayat DermaScan tidak lengkap.');
        }
        return SkinScanHistoryItem(
          recordId: recordId,
          predictedClass: predictedClass,
          confidence: confidence.toDouble(),
          riskLevel: risk,
          imageUrl: _nullableString(row['image_url'], 'image_url'),
          focusOverlayUrl: _nullableString(
            row['focus_overlay_url'],
            'focus_overlay_url',
          ),
          createdAt: _nullableString(row['created_at'], 'created_at'),
        );
      })
      .toList(growable: false);
}

/// Port 1:1 `parseWoundScanHistory` web.
List<WoundScanHistoryItem> mapWoundScanHistory(Object? value) {
  if (value is! List) {
    throw const FormatException('Respons riwayat WoundScan tidak valid.');
  }
  return value
      .map((row) {
        if (row is! Map) {
          throw const FormatException('Baris riwayat WoundScan tidak valid.');
        }
        final recordId = row['record_id'];
        final woundType = row['wound_type'];
        final infection = row['infection_signs'];
        final tetanus = row['tetanus_risk'];
        final level = row['emergency_level'];
        if (recordId is! String ||
            recordId.isEmpty ||
            woundType is! String ||
            woundType.isEmpty ||
            infection is! bool ||
            (tetanus != null && tetanus is! bool) ||
            (level != null &&
                (level is! String || !_woundLevels.contains(level)))) {
          throw const FormatException('Data riwayat WoundScan tidak lengkap.');
        }
        return WoundScanHistoryItem(
          recordId: recordId,
          woundType: woundType,
          infectionSigns: infection,
          tetanusRisk: tetanus as bool?,
          emergencyLevel: level as String?,
          clinicalSummary: _nullableString(
            row['clinical_summary'],
            'clinical_summary',
          ),
          imageUrl: _nullableString(row['image_url'], 'image_url'),
          createdAt: _nullableString(row['created_at'], 'created_at'),
        );
      })
      .toList(growable: false);
}
