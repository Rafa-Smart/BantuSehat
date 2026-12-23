/// Panel SOS otomatis karena deteksi krisis maksimal sekali per 15 menit (web).
class CrisisSosThrottle {
  CrisisSosThrottle({DateTime Function()? clock})
    : _clock = clock ?? DateTime.now;

  static const window = Duration(minutes: 15);

  final DateTime Function() _clock;
  DateTime? _last;

  bool tryAcquire() {
    final now = _clock();
    final last = _last;
    if (last != null && now.difference(last) < window) return false;
    _last = now;
    return true;
  }
}
