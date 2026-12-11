import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../domain/services/clinical_bundle_parser.dart';
import '../../domain/services/simpus_soap_formatter.dart';

/// Tombol "Salin ringkasan untuk SIMPUS" setara `clinical-quick-sheet.tsx` web.
class SimpusCopyButton extends StatefulWidget {
  const SimpusCopyButton({super.key, required this.bundle});

  final Map<String, dynamic> bundle;

  @override
  State<SimpusCopyButton> createState() => _SimpusCopyButtonState();
}

class _SimpusCopyButtonState extends State<SimpusCopyButton> {
  bool _copied = false;
  Timer? _resetTimer;

  @override
  void dispose() {
    _resetTimer?.cancel();
    super.dispose();
  }

  Future<void> _copy() async {
    final text = formatSimpusSoapSummary(parseClinicalBundle(widget.bundle));
    await Clipboard.setData(ClipboardData(text: text));
    if (!mounted) return;
    setState(() => _copied = true);
    _resetTimer?.cancel();
    _resetTimer = Timer(const Duration(seconds: 3), () {
      if (mounted) setState(() => _copied = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: _copy,
      icon: Icon(_copied ? Icons.check_rounded : Icons.copy_rounded, size: 16),
      label: Text(
        _copied ? 'Ringkasan tersalin' : 'Salin ringkasan untuk SIMPUS',
      ),
    );
  }
}
