import '../entities/community_entities.dart';

/// Aturan daftar & ruang DM; port 1:1 `web/src/domain/community/dm-threads.ts`
/// (kontrak `dm_threads`).
final _uuid = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
  caseSensitive: false,
);

bool isMemberUuid(String value) => _uuid.hasMatch(value);

bool _isIncomingRequest(DmThreadEntity t) =>
    t.status == 'pending' && !t.requestedByMe;

/// Tab "Permintaan" hanya permintaan masuk; tab "Semua" seluruh percakapan.
/// Pencarian nama tidak peka huruf besar/kecil.
List<DmThreadEntity> filterDmThreads(
  List<DmThreadEntity> threads, {
  required bool showRequests,
  required String search,
}) {
  final query = search.toLowerCase();
  return threads
      .where(
        (t) =>
            (!showRequests || _isIncomingRequest(t)) &&
            t.peer.displayName.toLowerCase().contains(query),
      )
      .toList(growable: false);
}

int countDmRequests(List<DmThreadEntity> threads) =>
    threads.where(_isIncomingRequest).length;

/// Bisa mengirim bila menulis ke rekan baru, atau percakapan aktif tanpa blokir.
bool canSendToThread({required bool hasDraftPeer, DmThreadEntity? active}) =>
    hasDraftPeer ||
    (active != null &&
        active.status == 'active' &&
        !active.blockedByMe &&
        !active.blockedByPeer);
