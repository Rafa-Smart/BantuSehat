import 'dart:async';

import 'package:flutter/material.dart';

import 'escalating_cooldown.dart';

/// Penjaga klik bertingkat per nama aksi. `guard(context)` dipanggil di awal aksi:
/// false = ditolak dan popup hitung mundur ditampilkan.
class CooldownGuard {
  CooldownGuard(
    this.name, {
    this.policy = CooldownPolicy.auth,
    int Function()? clock,
  }) : _clock = clock ?? (() => DateTime.now().millisecondsSinceEpoch);

  final String name;
  final CooldownPolicy policy;
  final int Function() _clock;
  CooldownState _state = const CooldownState();
  bool _dialogOpen = false;

  /// Cek tanpa UI; dipakai tes dan layar yang menampilkan sendiri.
  CooldownResult check() {
    final result = registerAttempt(_state, _clock(), policy);
    _state = result.state;
    return result;
  }

  /// Aksi berhasil (mis. login benar): hapus hitungan percobaan.
  void reset() => _state = const CooldownState();

  Future<bool> guard(
    BuildContext context, {
    String title = 'Terlalu banyak percobaan',
  }) async {
    final result = check();
    if (result.allowed) return true;
    if (!_dialogOpen && context.mounted) {
      _dialogOpen = true;
      unawaited(
        showCooldownDialog(
          context,
          until: DateTime.fromMillisecondsSinceEpoch(_state.lockedUntil),
          title: title,
        ).whenComplete(() => _dialogOpen = false),
      );
    }
    return false;
  }
}

/// Popup galat dengan hitung mundur hidup; tertutup otomatis saat kunci habis.
Future<void> showCooldownDialog(
  BuildContext context, {
  required DateTime until,
  String title = 'Terlalu banyak percobaan',
}) {
  return showDialog<void>(
    context: context,
    builder: (_) => CooldownDialog(until: until, title: title),
  );
}

class CooldownDialog extends StatefulWidget {
  const CooldownDialog({super.key, required this.until, required this.title});

  final DateTime until;
  final String title;

  @override
  State<CooldownDialog> createState() => _CooldownDialogState();
}

class _CooldownDialogState extends State<CooldownDialog> {
  Timer? _ticker;
  late Duration _left = _remaining();

  Duration _remaining() {
    final diff = widget.until.difference(DateTime.now());
    return diff.isNegative ? Duration.zero : diff;
  }

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(milliseconds: 250), (_) {
      if (!mounted) return;
      final left = _remaining();
      if (left == Duration.zero) {
        _ticker?.cancel();
        Navigator.of(context).maybePop();
        return;
      }
      setState(() => _left = left);
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      icon: const Icon(Icons.hourglass_top_rounded, size: 36),
      title: Text(widget.title, textAlign: TextAlign.center),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text(
            'Demi keamanan akun, coba lagi dalam',
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 8),
          Semantics(
            liveRegion: true,
            child: Text(
              formatWait(_left),
              key: const Key('cooldown-remaining'),
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.w800,
                color: Colors.red.shade700,
              ),
            ),
          ),
          const SizedBox(height: 10),
          Text(
            'Menekan tombol terus-menerus akan memperpanjang waktu tunggu.',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).maybePop(),
          child: const Text('Mengerti'),
        ),
      ],
    );
  }
}
