import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';

/// Riwayat satu tes: tiap hasil yang selesai masuk otomatis, mengulang tes menambah baris baru.
/// Ganti [refreshKey] setiap ada hasil baru tersimpan agar daftar dimuat ulang.
class MeasurementHistoryCard extends StatefulWidget {
  const MeasurementHistoryCard({
    super.key,
    required this.appState,
    required this.instrumentId,
    required this.title,
    this.refreshKey,
    this.limit = 10,
  });

  final HealtyAppState appState;
  final String instrumentId;
  final String title;
  final Object? refreshKey;
  final int limit;

  @override
  State<MeasurementHistoryCard> createState() => _MeasurementHistoryCardState();
}

class _MeasurementHistoryCardState extends State<MeasurementHistoryCard> {
  List<HealthMeasurementEntity>? _rows;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant MeasurementHistoryCard old) {
    super.didUpdateWidget(old);
    if (old.instrumentId != widget.instrumentId ||
        old.refreshKey != widget.refreshKey) {
      _load();
    }
  }

  Future<void> _load() async {
    setState(() {
      _rows = null;
      _error = null;
    });
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: widget.instrumentId,
        limit: widget.limit,
      );
      if (mounted) setState(() => _rows = rows);
    } catch (_) {
      if (mounted) setState(() => _error = 'Gagal memuat riwayat.');
    }
  }

  Future<void> _remove(String id) async {
    final ok = await widget.appState.deleteHealthMeasurement(id);
    if (!mounted) return;
    setState(() {
      if (ok) {
        _rows = _rows?.where((r) => r.id != id).toList();
      } else {
        _error = 'Gagal menghapus riwayat.';
      }
    });
  }

  static const _instrumentLabels = {
    'contrast_sensitivity': 'Tes Kontras Huruf',
    'amsler_grid': 'Tes Garis Kisi (Amsler)',
    'near_vision_jaeger': 'Tes Baca Dekat (Jaeger)',
    'duochrome_balance': 'Tes Merah–Hijau (Duokrom)',
    'visual_field_screening': 'Tes Luas Pandangan',
    'visual_acuity': 'Tes Ketajaman Penglihatan',
    'clock_drawing': 'Tes Menggambar Jam (lama)',
  };

  String _describe(HealthMeasurementEntity item) {
    final result = item.interpretation?['result'] ?? '';
    // Teks umum dari backend ("sudah dikerjakan") kurang berguna; pakai nama tes.
    if (result.isNotEmpty &&
        !result.toLowerCase().contains('sudah dikerjakan')) {
      return result;
    }
    final name = _instrumentLabels[item.instrumentId] ?? 'Tes';
    return '$name selesai dikerjakan';
  }

  String _when(DateTime d) {
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(d.day)}/${two(d.month)}/${d.year}, ${two(d.hour)}.${two(d.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    final rows = _rows;
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  widget.title,
                  style: AppTypography.titleMedium.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              TextButton(onPressed: _load, child: const Text('Muat ulang')),
            ],
          ),
          if (_error != null)
            Text(_error!, style: TextStyle(color: AppColors.triageRed)),
          if (rows == null && _error == null)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: LinearProgressIndicator(),
            )
          else if (rows != null && rows.isEmpty)
            Text(
              'Belum ada riwayat. Hasil tes yang selesai akan masuk di sini otomatis.',
              style: AppTypography.bodyMedium,
            )
          else if (rows != null)
            for (final item in rows)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  _describe(item),
                  style: AppTypography.bodyLarge.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                subtitle: Text(_when(item.measuredAt)),
                trailing: TextButton(
                  onPressed: () => _remove(item.id),
                  child: Text(
                    'Hapus',
                    style: TextStyle(color: AppColors.triageRed),
                  ),
                ),
              ),
        ],
      ),
    );
  }
}
