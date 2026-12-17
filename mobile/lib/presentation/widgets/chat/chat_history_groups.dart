import '../../../domain/entities/chat_entity.dart';

/// Rentang waktu untuk mengelompokkan riwayat chat.
enum ChatHistoryBucket { today, yesterday, previousWeek, older }

/// Satu kelompok riwayat yang sudah diurutkan dari yang terbaru.
class ChatHistoryGroup {
  const ChatHistoryGroup({required this.bucket, required this.items});

  final ChatHistoryBucket bucket;
  final List<ChatConversationSummaryEntity> items;

  String get label => switch (bucket) {
    ChatHistoryBucket.today => 'Hari ini',
    ChatHistoryBucket.yesterday => 'Kemarin',
    ChatHistoryBucket.previousWeek => '7 hari terakhir',
    ChatHistoryBucket.older => 'Lebih lama',
  };
}

/// Mengelompokkan percakapan berdasarkan jarak hari dari [now].
/// Item tanpa tanggal valid dimasukkan ke "Lebih lama".
List<ChatHistoryGroup> groupChatHistory(
  List<ChatConversationSummaryEntity> items,
  DateTime now,
) {
  final today = DateTime(now.year, now.month, now.day);
  final buckets = <ChatHistoryBucket, List<ChatConversationSummaryEntity>>{};

  final sorted = [...items]..sort((a, b) => b.createdAt.compareTo(a.createdAt));

  for (final item in sorted) {
    final created = DateTime.tryParse(item.createdAt)?.toLocal();
    final bucket = created == null
        ? ChatHistoryBucket.older
        : _bucketFor(created, today);
    buckets.putIfAbsent(bucket, () => []).add(item);
  }

  return [
    for (final bucket in ChatHistoryBucket.values)
      if (buckets[bucket] != null)
        ChatHistoryGroup(bucket: bucket, items: buckets[bucket]!),
  ];
}

ChatHistoryBucket _bucketFor(DateTime created, DateTime today) {
  final day = DateTime(created.year, created.month, created.day);
  final daysAgo = today.difference(day).inDays;
  if (daysAgo <= 0) return ChatHistoryBucket.today;
  if (daysAgo == 1) return ChatHistoryBucket.yesterday;
  if (daysAgo <= 7) return ChatHistoryBucket.previousWeek;
  return ChatHistoryBucket.older;
}
