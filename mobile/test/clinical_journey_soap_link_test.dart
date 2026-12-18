import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/clinical_journey.dart';

void main() {
  final updatedAt = DateTime.utc(2026, 12, 18, 8);

  test('soapRecordId survives a JSON round trip', () {
    final journey = ClinicalJourney(
      id: 'journey-1',
      updatedAt: updatedAt,
      soapRecordId: 'rec-1',
    );

    final restored = ClinicalJourney.fromJson(journey.toJson());

    expect(restored.soapRecordId, 'rec-1');
  });

  test('copyWith sets and keeps the SOAP link', () {
    final base = ClinicalJourney(id: 'journey-1', updatedAt: updatedAt);

    final linked = base.copyWith(soapRecordId: 'rec-2');
    final kept = linked.copyWith(chatConsultationId: 'chat-1');

    expect(linked.soapRecordId, 'rec-2');
    expect(kept.soapRecordId, 'rec-2');
    expect(kept.chatConsultationId, 'chat-1');
  });

  test('a journey without a saved SOAP has no link', () {
    final journey = ClinicalJourney.fromJson({
      'id': 'journey-1',
      'updated_at': updatedAt.toIso8601String(),
    });

    expect(journey.soapRecordId, isNull);
  });
}
