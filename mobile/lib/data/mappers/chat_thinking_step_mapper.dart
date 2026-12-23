import '../../domain/entities/chat_entity.dart';

/// Setara `mapThinkingStep` web: status tak dikenal menjadi `done`.
ChatThinkingStepEntity? mapThinkingStep(Object? raw) {
  if (raw is! Map) return null;
  final id = raw['id'];
  final label = raw['label'];
  if (id is! String ||
      id.trim().isEmpty ||
      label is! String ||
      label.trim().isEmpty) {
    return null;
  }
  final status = raw['status'];
  final detail = raw['detail'];
  return ChatThinkingStepEntity(
    id: id.trim(),
    label: label.trim(),
    status: status == 'pending' || status == 'active' || status == 'done'
        ? status as String
        : 'done',
    detail: detail is String && detail.trim().isNotEmpty ? detail.trim() : null,
  );
}

List<ChatThinkingStepEntity> mapThinkingSteps(Object? raw) => raw is List
    ? List.unmodifiable(
        raw.map(mapThinkingStep).whereType<ChatThinkingStepEntity>(),
      )
    : const [];
