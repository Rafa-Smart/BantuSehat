import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/repositories/chat_repository_impl.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';

Map<String, dynamic> chatResponse({
  String urgency = 'green',
  bool isEmergency = false,
  String? emergencyInstruction,
  String? consultationId,
  bool conversationPersisted = false,
}) => {
  'reply': 'Silakan pantau keluhan dan hubungi tenaga kesehatan bila memburuk.',
  'urgency': urgency,
  'is_emergency': isEmergency,
  'emergency_instruction': emergencyInstruction,
  'consultation_id': consultationId,
  'conversation_persisted': conversationPersisted,
  'citations': <dynamic>[],
};

void main() {
  test('restores emergency triage context with the consultation history', () {
    final history = ChatRepositoryImpl.parseClinicalChatHistoryResponse({
      'consultation_id': 'consultation-1',
      'urgency': 'red',
      'is_emergency': true,
      'emergency_instruction': 'Hubungi 119 sekarang.',
      'messages': <dynamic>[
        {
          'id': 'message-1',
          'sender': 'ai',
          'message_text': 'Segera cari pertolongan darurat.',
          'created_at': '2026-11-12T10:00:00Z',
          'citations': <dynamic>[],
        },
      ],
    });

    expect(history, isNotNull);
    expect(history!.urgency, TriageUrgencyLevel.red);
    expect(history.isEmergency, isTrue);
    expect(history.emergencyInstruction, 'Hubungi 119 sekarang.');
    expect(history.messages, hasLength(1));
  });

  test('rejects incomplete emergency status in restored history', () {
    expect(
      () => ChatRepositoryImpl.parseClinicalChatHistoryResponse({
        'consultation_id': 'consultation-1',
        'urgency': 'red',
        'is_emergency': true,
        'messages': <dynamic>[],
      }),
      throwsFormatException,
    );
  });

  test('preserves green triage urgency from the backend', () {
    final message = ChatRepositoryImpl.parseClinicalChatResponse(
      chatResponse(),
      receivedAt: DateTime.utc(2026, 11, 11),
    );

    expect(message.urgency, TriageUrgencyLevel.green);
    expect(message.isEmergency, isFalse);
  });

  test('rejects unknown urgency rather than downgrading it to unknown', () {
    expect(
      () => ChatRepositoryImpl.parseClinicalChatResponse(
        chatResponse(urgency: 'unexpected'),
      ),
      throwsFormatException,
    );
  });

  test('requires complete emergency guidance for an emergency response', () {
    expect(
      () => ChatRepositoryImpl.parseClinicalChatResponse(
        chatResponse(urgency: 'red', isEmergency: false),
      ),
      throwsFormatException,
    );
    expect(
      () => ChatRepositoryImpl.parseClinicalChatResponse(
        chatResponse(urgency: 'red', isEmergency: true),
      ),
      throwsFormatException,
    );
    final message = ChatRepositoryImpl.parseClinicalChatResponse(
      chatResponse(
        urgency: 'red',
        isEmergency: true,
        emergencyInstruction: 'Hubungi layanan darurat sekarang.',
      ),
    );
    expect(message.urgency, TriageUrgencyLevel.red);
    expect(message.emergencyInstruction, contains('darurat'));
  });

  test('requires consultation identity when backend claims persistence', () {
    expect(
      () => ChatRepositoryImpl.parseClinicalChatResponse(
        chatResponse(conversationPersisted: true),
      ),
      throwsFormatException,
    );
  });
}
