import 'dart:async';

import '../../domain/entities/chat_entity.dart';

/// Menahan kedatangan langkah proses dari server agar setiap langkah sempat terlihat:
/// berjalan (loading) dulu, lalu tercentang, baru lanjut. Langkah dari server tetap
/// sumber kebenaran; hanya waktu tampilnya yang dijaga.
class ChatStepPacer {
  ChatStepPacer(
    this._onChange, {
    this.activeFor = const Duration(milliseconds: 550),
    this.doneFor = const Duration(milliseconds: 220),
  });

  /// Antrean menumpuk melebihi ini: langkah dipercepat agar jawaban tidak tertahan.
  static const int _backlogLimit = 4;

  final void Function(List<ChatThinkingStepEntity> steps) _onChange;
  final Duration activeFor;
  final Duration doneFor;

  final List<ChatThinkingStepEntity> _queue = [];
  final List<Completer<void>> _waiters = [];
  List<ChatThinkingStepEntity> _displayed = const [];
  Timer? _timer;
  bool _waiting = false;
  bool _cancelled = false;

  bool get _instant => activeFor == Duration.zero && doneFor == Duration.zero;

  /// True bila masih ada langkah yang menunggu giliran tampil.
  bool get isBusy => !_cancelled && (_waiting || _queue.isNotEmpty);

  void push(ChatThinkingStepEntity step) {
    if (_cancelled) return;
    if (_instant) {
      _displayed = _upsert(step);
      _onChange(_displayed);
      return;
    }
    _queue.add(step);
    if (!_waiting) _advance();
  }

  /// Selesai setelah semua langkah yang masuk sempat tampil.
  Future<void> drain() {
    if (!isBusy) return Future<void>.value();
    final completer = Completer<void>();
    _waiters.add(completer);
    return completer.future;
  }

  /// Hentikan tanpa menampilkan sisa antrean (galat atau percakapan diganti).
  void cancel() {
    _cancelled = true;
    _timer?.cancel();
    _queue.clear();
    _releaseWaiters();
  }

  void _advance() {
    if (_queue.isEmpty) {
      _waiting = false;
      _releaseWaiters();
      return;
    }
    final next = _queue.removeAt(0);
    _displayed = _upsert(next);
    _onChange(_displayed);
    _waiting = true;
    final base = next.status == 'active' ? activeFor : doneFor;
    final delay = _queue.length > _backlogLimit ? base ~/ 3 : base;
    _timer = Timer(delay, () {
      if (!_cancelled) _advance();
    });
  }

  List<ChatThinkingStepEntity> _upsert(ChatThinkingStepEntity step) {
    final next = List<ChatThinkingStepEntity>.from(_displayed);
    final index = next.indexWhere((s) => s.id == step.id);
    if (index == -1) {
      next.add(step);
    } else {
      next[index] = step;
    }
    return next;
  }

  void _releaseWaiters() {
    for (final waiter in _waiters) {
      if (!waiter.isCompleted) waiter.complete();
    }
    _waiters.clear();
  }
}
