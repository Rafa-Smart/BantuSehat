import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/services/community_query.dart';

typedef DmPageFetcher = Future<List<DmMessageEntity>> Function(String? before);

/// Pesan satu utas DM: polling digabung (bukan diganti), "Muat pesan lama"
/// memakai created_at pesan tertua — port chats-screen web.
class DmMessagesController extends ChangeNotifier {
  DmMessagesController({required this.fetch});

  static const olderFallbackMessage = 'Pesan lama gagal dimuat.';

  final DmPageFetcher fetch;

  List<DmMessageEntity> _messages = const [];
  bool _hasMore = false;
  bool _initialLoaded = false;
  bool _loadingOlder = false;
  String? _error;

  List<DmMessageEntity> get messages => _messages;
  bool get hasMore => _hasMore;
  bool get loadingOlder => _loadingOlder;
  String? get error => _error;

  Future<void> refresh() async {
    final rows = await fetch(null);
    _messages = mergeRefreshedDmMessages(
      _messages,
      rows,
      id: (m) => m.id,
      createdAt: (m) => m.createdAt,
    );
    if (!_initialLoaded) {
      _hasMore = hasMoreDmMessages(rows.length);
      _initialLoaded = true;
    }
    notifyListeners();
  }

  /// Kursor long-poll: waktu pesan terbaru yang sudah dimiliki.
  String? get newestAt => _messages.isEmpty ? null : _messages.last.createdAt;

  /// Jumlah pesan kita (bukan dari [peerId]) yang belum dibaca lawan, dalam 50 pesan terakhir.
  int ownUnread(String peerId) => _messages
      .skip(_messages.length > 50 ? _messages.length - 50 : 0)
      .where((m) => m.senderId != peerId && m.readAt == null)
      .length;

  /// Menggabungkan pesan yang datang dari long-poll tanpa mengambil ulang seluruh halaman.
  void applyIncoming(List<DmMessageEntity> rows) {
    _messages = mergeRefreshedDmMessages(
      _messages,
      rows,
      id: (m) => m.id,
      createdAt: (m) => m.createdAt,
    );
    notifyListeners();
  }

  Future<void> loadOlder() async {
    if (_messages.isEmpty || _loadingOlder) return;
    _loadingOlder = true;
    _error = null;
    notifyListeners();
    try {
      final older = await fetch(_messages.first.createdAt);
      _messages = mergeOlderDmMessages(older, _messages, (m) => m.id);
      _hasMore = hasMoreDmMessages(older.length);
    } catch (error) {
      _error = error is ApiException && error.message.trim().isNotEmpty
          ? error.message
          : olderFallbackMessage;
    } finally {
      _loadingOlder = false;
      notifyListeners();
    }
  }
}
