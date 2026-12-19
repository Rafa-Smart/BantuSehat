/// Menolak aksi yang terpicu berulang dalam jendela waktu singkat (misalnya spam-klik
/// tombol Simpan). Aksi pertama diterima; aksi berikutnya ditolak sampai [window] berlalu.
class ActionThrottle {
  ActionThrottle({this.window = const Duration(milliseconds: 1500)});

  final Duration window;
  DateTime? _lastAcceptedAt;

  /// Mengembalikan true bila aksi boleh berjalan, dan mencatat waktunya.
  bool tryAcquire([DateTime? now]) {
    final current = now ?? DateTime.now();
    final last = _lastAcceptedAt;
    if (last != null && current.difference(last) < window) return false;
    _lastAcceptedAt = current;
    return true;
  }
}
