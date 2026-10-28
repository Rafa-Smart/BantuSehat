import '../../domain/entities/chat_entity.dart';
import '../../domain/repositories/i_chat_repository.dart';
import '../datasources/medical_remote_datasource.dart';

class ChatRepositoryImpl implements IChatRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  ChatRepositoryImpl(this._remoteDataSource);

  @override
  Future<ChatMessageEntity> sendClinicalMessage({
    required String message,
    String? consultationId,
    String userId = 'guest-patient-01',
    int durationDays = 1,
    int painScale = 0,
  }) async {
    final res = await _remoteDataSource.postChatMessage(
      message: message,
      consultationId: consultationId,
      userId: userId,
      durationDays: durationDays,
      painScale: painScale,
    );

    final rawCitations = res['citations'] as List<dynamic>? ?? [];
    final citations = rawCitations.map((c) {
      if (c is Map) {
        return ClinicalCitationEntity(
          sourceTitle: c['source_title'] ?? '',
          sourceChapter: c['source_chapter'] ?? '',
          pageNumber: (c['page_number'] as num?)?.toInt() ?? 1,
          sourceUrl: c['source_url'] ?? '',
        );
      }
      return ClinicalCitationEntity(
        sourceTitle: c.toString(),
        sourceChapter: 'KMK 1186/2022',
        pageNumber: 1,
        sourceUrl: 'https://jdih.kemkes.go.id',
      );
    }).toList();

    return ChatMessageEntity(
      id: res['consultation_id'] ?? DateTime.now().millisecondsSinceEpoch.toString(),
      sender: 'ai',
      text: res['reply'] ?? '',
      timestamp: DateTime.now(),
      urgency: TriageUrgencyLevel.fromString(res['urgency'] ?? 'green'),
      isEmergency: res['is_emergency'] ?? false,
      emergencyInstruction: res['emergency_instruction'],
      citations: citations,
    );
  }
}
