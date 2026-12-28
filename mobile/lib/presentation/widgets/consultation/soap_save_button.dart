import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Tombol "Simpan ke riwayat" dengan status jelas: menyimpan, tersimpan (dengan jam), atau gagal beserta alasannya.
class SoapSaveButton extends StatefulWidget {
  const SoapSaveButton({
    super.key,
    required this.alreadySaved,
    required this.onSave,
  });

  /// SOAP ini sudah ada di riwayat dokter sebelum layar dibuka.
  final bool alreadySaved;
  final Future<void> Function() onSave;

  @override
  State<SoapSaveButton> createState() => _SoapSaveButtonState();
}

class _SoapSaveButtonState extends State<SoapSaveButton> {
  bool _busy = false;
  DateTime? _savedAt;
  String? _error;

  Future<void> _run() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.onSave();
      if (mounted) setState(() => _savedAt = DateTime.now());
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.alreadySaved || _savedAt != null) {
      final at = _savedAt;
      String two(int v) => v.toString().padLeft(2, '0');
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: const Color(0xFFECFDF5),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.check_circle_rounded,
              size: 16,
              color: Color(0xFF065F46),
            ),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                at == null
                    ? 'Sudah ada di riwayat Anda'
                    : 'Tersimpan di riwayat Anda, ${two(at.hour)}.${two(at.minute)}',
                style: AppTypography.caption.copyWith(
                  color: const Color(0xFF065F46),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FilledButton.icon(
          onPressed: _busy ? null : _run,
          icon: const Icon(Icons.bookmark_add_outlined, size: 18),
          label: Text(_busy ? 'Menyimpan…' : 'Simpan ke riwayat saya'),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text(
              _error!,
              style: AppTypography.caption.copyWith(color: AppColors.triageRed),
            ),
          ),
      ],
    );
  }
}
