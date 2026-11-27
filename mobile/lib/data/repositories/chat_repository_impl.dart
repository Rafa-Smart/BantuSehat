import '../../domain/entities/chat_entity.dart';
import '../../domain/repositories/i_chat_repository.dart';
import '../../domain/repositories/i_chat_repository.dart' as chat_contract;
import '../mappers/clinical_citation_mapper.dart';
import '../datasources/medical_remote_datasource.dart';

class ChatRepositoryImpl implements IChatRepository, chat_contract.IChatHistoryRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  ChatRepositoryImpl(this._remoteDataSource);

  @override
  Future<ChatConversationHistoryEntity?> loadLatestHistory() async {
    final response = await _remoteDataSource.getLatestChatHistory();
    return parseClinicalChatHistoryResponse(response);
  }

  @override
  Future<List<ChatConversationSummaryEntity>> loadConversationList() async {
    final response = await _remoteDataSource.getChatHistoryList();
    final raw = response['conversations'];
    if (raw is! List) throw const FormatException('Daftar riwayat chat tidak valid.');
    return raw.map((item) {
      if (item is! Map) throw const FormatException('Ringkasan percakapan tidak valid.');
      final id = item['consultation_id'];
      final createdAt = item['created_at'];
      final title = item['title'];
      final urgency = item['urgency'];
      if (id is! String || id.isEmpty || createdAt is! String ||
          DateTime.tryParse(createdAt) == null || title is! String || urgency is! String) {
        throw const FormatException('Ringkasan percakapan tidak lengkap.');
      }
      return ChatConversationSummaryEntity(
        consultationId: id,
        createdAt: createdAt,
        title: title,
        urgency: urgency,
      );
    }).toList(growable: false);
  }

  @override
  Future<ChatConversationHistoryEntity?> loadConversation(String consultationId) async {
    final response = await _remoteDataSource.getChatHistory(consultationId);
    return parseClinicalChatHistoryResponse(response);
  }

  static ChatConversationHistoryEntity? parseClinicalChatHistoryResponse(
    Map<String, dynamic> response,
  ) {
    final consultationId = response['consultation_id'];
    final rawMessages = response['messages'];
    if (consultationId == null && rawMessages is List && rawMessages.isEmpty) {
      return null;
    }
    if (consultationId is! String ||
        consultationId.trim().isEmpty ||
        rawMessages is! List) {
      throw const FormatException('Respons riwayat chat tidak valid.');
    }
    final rawUrgency = response['urgency'];
    final isEmergency = response['is_emergency'];
    final emergencyInstruction = response['emergency_instruction'];
    if (rawUrgency is! String ||
        isEmergency is! bool ||
        (emergencyInstruction != null && emergencyInstruction is! String)) {
      throw const FormatException('Status triase pada riwayat tidak valid.');
    }
    final urgency = TriageUrgencyLevel.fromString(rawUrgency);
    if ((urgency == TriageUrgencyLevel.red) != isEmergency ||
        (isEmergency &&
            (emergencyInstruction is! String ||
                emergencyInstruction.trim().isEmpty))) {
      throw const FormatException(
        'Status darurat pada riwayat tidak konsisten.',
      );
    }
    final messages = <ChatMessageEntity>[];
    for (final raw in rawMessages) {
      if (raw is! Map) {
        throw const FormatException('Pesan pada riwayat chat tidak valid.');
      }
      final id = raw['id'];
      final sender = raw['sender'];
      final text = raw['message_text'];
      final timestamp = raw['created_at'];
      final rawCitations = raw['citations'];
      final parsedTimestamp = timestamp is String
          ? DateTime.tryParse(timestamp)
          : null;
      if (id is! String ||
          id.trim().isEmpty ||
          (sender != 'user' && sender != 'ai') ||
          text is! String ||
          text.trim().isEmpty ||
          parsedTimestamp == null ||
          rawCitations is! List) {
        throw const FormatException('Isi riwayat chat tidak lengkap.');
      }
      final citations = rawCitations
          .map(mapClinicalCitation)
          .toList(growable: false);
      messages.add(
        ChatMessageEntity(
          id: id,
          consultationId: consultationId,
          conversationPersisted: true,
          sender: sender,
          text: text,
          timestamp: parsedTimestamp,
          citations: citations,
        ),
      );
    }
    return ChatConversationHistoryEntity(
      consultationId: consultationId,
      messages: messages,
      urgency: urgency,
      isEmergency: isEmergency,
      emergencyInstruction: emergencyInstruction as String?,
    );
  }

  @override
  Future<ChatMessageEntity> sendClinicalMessage({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
    Map<String, dynamic>? screeningContext,
  }) async {
    final res = await _remoteDataSource.postChatMessage(
      message: message,
      consultationId: consultationId,
      durationDays: durationDays,
      painScale: painScale,
      screeningContext: screeningContext,
    );

    return parseClinicalChatResponse(res);
  }

  static ChatMessageEntity parseClinicalChatResponse(
    Map<String, dynamic> res, {
    DateTime? receivedAt,
  }) {
    final rawCitations = res['citations'];
    final citations =
        (rawCitations is List
                ? rawCitations
                : throw const FormatException(
                    'Daftar sitasi chatbot tidak valid.',
                  ))
            .map(mapClinicalCitation)
            .toList(growable: false);

    final reply = res['reply'];
    final rawUrgency = res['urgency'];
    final isEmergency = res['is_emergency'];
    final consultationId = res['consultation_id'];
    final conversationPersisted = res['conversation_persisted'];
    final emergencyInstruction = res['emergency_instruction'];
    if (reply is! String ||
        reply.trim().isEmpty ||
        rawUrgency is! String ||
        isEmergency is! bool ||
        (consultationId != null &&
            (consultationId is! String || consultationId.trim().isEmpty)) ||
        conversationPersisted is! bool ||
        (emergencyInstruction != null && emergencyInstruction is! String)) {
      throw const FormatException(
        'Respons chatbot tidak lengkap atau tidak valid.',
      );
    }
    final urgency = TriageUrgencyLevel.fromString(rawUrgency);
    if ((urgency == TriageUrgencyLevel.red) != isEmergency ||
        (isEmergency &&
            (emergencyInstruction is! String ||
                emergencyInstruction.trim().isEmpty)) ||
        (conversationPersisted && consultationId is! String)) {
      throw const FormatException('Status triase chatbot tidak konsisten.');
    }

    final rawActions = res['suggested_actions'];
    final suggestedActions = <SuggestedActionEntity>[];
    if (rawActions is List) {
      for (var i = 0; i < rawActions.length; i++) {
        final item = rawActions[i];
        if (item is Map) {
          final label = (item['label'] ?? '').toString().trim();
          final href = (item['href'] ?? '').toString().trim().toLowerCase();
          var target = (item['target'] ?? '').toString().trim().toLowerCase();
          if (target.isEmpty) {
            if (href.contains('/radar')) {
              target = 'radar';
            } else if (href.contains('/scan')) {
              target = 'scanner';
            } else if (href.contains('/catatan') || href.contains('/soap')) {
              target = 'soap';
            } else if (href.contains('/sos')) {
              target = 'sos';
            } else if ((item['kind'] ?? '').toString() == 'quick_reply') {
              target = 'reply';
            }
          }
          if (label.isNotEmpty && target.isNotEmpty) {
            suggestedActions.add(
              SuggestedActionEntity(
                id: (item['id'] ?? 'action-$i').toString(),
                label: label,
                target: target,
                tab: item['tab']?.toString() ?? Uri.tryParse(href)?.queryParameters['tab'],
                prompt: item['prompt']?.toString() ?? item['reply_text']?.toString(),
                description: item['description']?.toString(),
              ),
            );
          }
        }
      }
    }

    return ChatMessageEntity(
      id: (receivedAt ?? DateTime.now()).millisecondsSinceEpoch.toString(),
      consultationId: consultationId as String?,
      conversationPersisted: conversationPersisted,
      sender: 'ai',
      text: reply,
      timestamp: receivedAt ?? DateTime.now(),
      urgency: urgency,
      isEmergency: isEmergency,
      emergencyInstruction: emergencyInstruction as String?,
      citations: citations,
      suggestedActions: List.unmodifiable(suggestedActions),
    );
  }
}
