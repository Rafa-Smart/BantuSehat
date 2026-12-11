import '../../domain/entities/chat_entity.dart';
import 'js_coercion.dart';

/// Port 1:1 `parseChatConversationListResponse` web: item rusak dilewati,
/// bukan membatalkan seluruh daftar.
List<ChatConversationSummaryEntity> mapChatConversationList(Object? response) {
  if (response is! Map || response['conversations'] is! List) {
    throw const FormatException('Format riwayat percakapan tidak valid.');
  }
  return List.unmodifiable(
    (response['conversations'] as List)
        .whereType<Map>()
        .map(
          (item) => ChatConversationSummaryEntity(
            consultationId: jsString(item['consultation_id'], ''),
            createdAt: jsString(item['created_at'], ''),
            title: jsString(item['title'], 'Konsultasi Klinis'),
            urgency: jsString(item['urgency'], 'unknown'),
            isEmergency: jsTruthy(item['is_emergency']),
          ),
        )
        .where((item) => item.consultationId.isNotEmpty),
  );
}
