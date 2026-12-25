import '../../domain/entities/chat_entity.dart';

const _allowedInputTypes = {'single', 'multi', 'scale', 'duration', 'text'};

/// Setara `mapFollowUpQuestion` web: id & pertanyaan wajib, opsi maks. 4.
ChatFollowUpQuestionEntity? mapFollowUpQuestion(Object? raw) {
  if (raw is! Map) return null;
  final id = raw['id'];
  final question = raw['question'];
  if (id is! String ||
      id.trim().isEmpty ||
      question is! String ||
      question.trim().isEmpty) {
    return null;
  }
  final rawOptions = raw['options'];
  final options = rawOptions is List
      ? rawOptions
            .map((o) => o is String || o is num ? o.toString().trim() : '')
            .where((o) => o.isNotEmpty)
            .take(4)
            .toList(growable: false)
      : const <String>[];
  final inputType = raw['input_type'];
  final placeholder = raw['custom_placeholder'];
  return ChatFollowUpQuestionEntity(
    id: id.trim(),
    question: question.trim(),
    options: options,
    allowCustom: raw['allow_custom'] is bool
        ? raw['allow_custom'] as bool
        : true,
    customPlaceholder: placeholder is String && placeholder.trim().isNotEmpty
        ? placeholder.trim()
        : null,
    inputType: inputType is String && _allowedInputTypes.contains(inputType)
        ? inputType
        : 'single',
  );
}

List<ChatFollowUpQuestionEntity> mapFollowUpQuestions(Object? raw) =>
    raw is List
    ? List.unmodifiable(
        raw.map(mapFollowUpQuestion).whereType<ChatFollowUpQuestionEntity>(),
      )
    : const [];
