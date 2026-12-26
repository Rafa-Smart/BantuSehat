/// Pembatas klik/percobaan bertingkat (sama dengan versi web): terlalu banyak
/// percobaan → terkunci 30 dtk; masih diklik saat terkunci → 60 dtk, 90 dtk, dst.
/// Murni: waktu diberikan pemanggil sehingga mudah diuji.
class CooldownPolicy {
  const CooldownPolicy({
    this.maxAttempts = 5,
    this.window = const Duration(seconds: 30),
    this.baseLock = const Duration(seconds: 30),
    this.step = const Duration(seconds: 30),
    this.maxLock = const Duration(minutes: 10),
    this.escalateEveryBlocked = 3,
    this.strikeDecay = const Duration(minutes: 10),
  });

  final int maxAttempts;
  final Duration window;
  final Duration baseLock;
  final Duration step;
  final Duration maxLock;
  final int escalateEveryBlocked;
  final Duration strikeDecay;

  /// Aksi sosial (kirim pesan, pesan janji): lebih longgar agar percakapan wajar tidak terganggu.
  static const CooldownPolicy auth = CooldownPolicy();
  static const CooldownPolicy action = CooldownPolicy(maxAttempts: 12);
}

class CooldownState {
  const CooldownState({
    this.attempts = const [],
    this.lockedUntil = 0,
    this.level = 0,
    this.blocked = 0,
    this.lastStrikeAt = 0,
  });

  final List<int> attempts;
  final int lockedUntil;
  final int level;
  final int blocked;
  final int lastStrikeAt;
}

class CooldownResult {
  const CooldownResult(this.allowed, this.remaining, this.state);

  final bool allowed;
  final Duration remaining;
  final CooldownState state;
}

Duration lockDuration(int level, CooldownPolicy policy) {
  final extra = policy.step * (level > 1 ? level - 1 : 0);
  final total = policy.baseLock + extra;
  return total > policy.maxLock ? policy.maxLock : total;
}

CooldownResult registerAttempt(
  CooldownState previous,
  int nowMs, [
  CooldownPolicy policy = CooldownPolicy.auth,
]) {
  var state = previous;
  if (state.level > 0 &&
      nowMs - state.lastStrikeAt > policy.strikeDecay.inMilliseconds &&
      state.lockedUntil <= nowMs) {
    state = const CooldownState();
  }
  if (state.lockedUntil > nowMs) {
    var level = state.level;
    var lockedUntil = state.lockedUntil;
    var lastStrikeAt = state.lastStrikeAt;
    final blocked = state.blocked + 1;
    if (blocked % policy.escalateEveryBlocked == 0) {
      level += 1;
      lockedUntil = nowMs + lockDuration(level, policy).inMilliseconds;
      lastStrikeAt = nowMs;
    }
    final next = CooldownState(
      attempts: state.attempts,
      lockedUntil: lockedUntil,
      level: level,
      blocked: blocked,
      lastStrikeAt: lastStrikeAt,
    );
    return CooldownResult(
      false,
      Duration(milliseconds: lockedUntil - nowMs),
      next,
    );
  }
  final recent = state.attempts
      .where((at) => nowMs - at < policy.window.inMilliseconds)
      .toList();
  if (recent.length >= policy.maxAttempts) {
    final level = state.level + 1;
    final lockedUntil = nowMs + lockDuration(level, policy).inMilliseconds;
    final next = CooldownState(
      lockedUntil: lockedUntil,
      level: level,
      lastStrikeAt: nowMs,
    );
    return CooldownResult(
      false,
      Duration(milliseconds: lockedUntil - nowMs),
      next,
    );
  }
  recent.add(nowMs);
  final next = CooldownState(
    attempts: recent,
    lockedUntil: state.lockedUntil,
    level: state.level,
    blocked: state.blocked,
    lastStrikeAt: state.lastStrikeAt,
  );
  return CooldownResult(true, Duration.zero, next);
}

/// "30 detik", "1 menit 30 detik".
String formatWait(Duration wait) {
  final seconds = (wait.inMilliseconds / 1000).ceil().clamp(1, 1 << 30);
  final minutes = seconds ~/ 60;
  final rest = seconds % 60;
  if (minutes == 0) return '$seconds detik';
  return rest == 0 ? '$minutes menit' : '$minutes menit $rest detik';
}
