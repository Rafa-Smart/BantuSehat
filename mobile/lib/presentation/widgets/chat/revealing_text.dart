import 'dart:async';

import 'package:flutter/material.dart';

/// Menampilkan teks bertahap per kata (gaya aplikasi chat modern). Bila [animate] false, atau pengguna
/// meminta animasi dikurangi, teks langsung tampil penuh. [onDone] dipanggil sekali.
class RevealingText extends StatefulWidget {
  const RevealingText({
    required this.text,
    required this.animate,
    required this.builder,
    this.onDone,
    this.onProgress,
    super.key,
  });

  final String text;
  final bool animate;
  final Widget Function(BuildContext context, String visibleText) builder;
  final VoidCallback? onDone;
  final VoidCallback? onProgress;

  static const Duration tick = Duration(milliseconds: 40);

  /// Teks panjang dipercepat agar seluruh jawaban selesai tampil dalam batas ini.
  static const Duration maxDuration = Duration(seconds: 6);

  @override
  State<RevealingText> createState() => _RevealingTextState();
}

class _RevealingTextState extends State<RevealingText> {
  Timer? _timer;
  late List<String> _tokens;
  int _shown = 0;
  bool _doneNotified = false;

  bool get _active =>
      widget.animate &&
      !(MediaQuery.maybeOf(context)?.disableAnimations ?? false);

  @override
  void initState() {
    super.initState();
    _tokens = _split(widget.text);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_timer == null && !_doneNotified) _start();
  }

  List<String> _split(String text) =>
      text.split(RegExp(r'(?<=\s)(?=\S)|(?<=\S)(?=\s)'));

  void _start() {
    if (!_active) {
      _shown = _tokens.length;
      _notifyDone();
      return;
    }
    final total = _tokens.length;
    final perTick =
        (total /
                (RevealingText.maxDuration.inMilliseconds /
                    RevealingText.tick.inMilliseconds))
            .ceil()
            .clamp(2, total + 2);
    _timer = Timer.periodic(RevealingText.tick, (timer) {
      if (!mounted) return timer.cancel();
      setState(() => _shown = (_shown + perTick).clamp(0, total));
      widget.onProgress?.call();
      if (_shown >= total) {
        timer.cancel();
        _notifyDone();
      }
    });
  }

  void _notifyDone() {
    if (_doneNotified) return;
    _doneNotified = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.onDone?.call();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final visible = _shown >= _tokens.length
        ? widget.text
        : _tokens.take(_shown).join();
    return widget.builder(context, visible);
  }
}
