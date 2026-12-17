import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/presentation/widgets/chat/chat_history_groups.dart';

ChatConversationSummaryEntity _item(String id, DateTime when) =>
    ChatConversationSummaryEntity(
      consultationId: id,
      createdAt: when.toUtc().toIso8601String(),
      title: id,
      urgency: 'green',
    );

void main() {
  final now = DateTime(2026, 12, 17, 15);

  test('percakapan dibagi ke Hari ini, Kemarin, 7 hari, dan Lebih lama', () {
    final groups = groupChatHistory([
      _item('a', DateTime(2026, 12, 17, 9)),
      _item('b', DateTime(2026, 12, 16, 20)),
      _item('c', DateTime(2026, 12, 12, 8)),
      _item('d', DateTime(2026, 11, 1, 8)),
    ], now);

    expect(groups.map((g) => g.label).toList(), [
      'Hari ini',
      'Kemarin',
      '7 hari terakhir',
      'Lebih lama',
    ]);
    expect(groups.first.items.single.consultationId, 'a');
  });

  test('urutan dalam kelompok dari yang terbaru', () {
    final groups = groupChatHistory([
      _item('lama', DateTime(2026, 12, 17, 6)),
      _item('baru', DateTime(2026, 12, 17, 14)),
    ], now);

    expect(groups.single.items.map((i) => i.consultationId).toList(), [
      'baru',
      'lama',
    ]);
  });

  test('tanggal tidak valid masuk Lebih lama, daftar kosong tanpa grup', () {
    expect(groupChatHistory(const [], now), isEmpty);

    final groups = groupChatHistory([
      const ChatConversationSummaryEntity(
        consultationId: 'x',
        createdAt: 'bukan-tanggal',
        title: 'x',
        urgency: 'green',
      ),
    ], now);
    expect(groups.single.bucket, ChatHistoryBucket.older);
  });
}
