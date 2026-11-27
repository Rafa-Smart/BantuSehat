import 'dart:math';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';

class AstigmatismScreen extends StatefulWidget {
  final HealtyAppState appState;

  const AstigmatismScreen({super.key, required this.appState});

  @override
  State<AstigmatismScreen> createState() => _AstigmatismScreenState();
}

class _AstigmatismScreenState extends State<AstigmatismScreen> {
  bool _usesCorrectiveLens = false;
  bool _started = false;
  int _eye = 0; // 0 right, 1 left, 2 done
  bool _rightUniform = true;
  bool _leftUniform = true;
  final Set<int> _rightAxes = <int>{};
  final Set<int> _leftAxes = <int>{};
  bool _saving = false;
  String? _saveError;
  String? _measurementId;
  List<HealthMeasurementEntity> _history = const [];

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'astigmatism',
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  Set<int> get _currentAxes => _eye == 0 ? _rightAxes : _leftAxes;
  bool get _currentUniform => _eye == 0 ? _rightUniform : _leftUniform;

  void _startTest() {
    setState(() {
      _started = true;
      _eye = 0;
      _rightUniform = true;
      _leftUniform = true;
      _rightAxes.clear();
      _leftAxes.clear();
      _measurementId = null;
      _saveError = null;
    });
  }

  void _toggleAxis(int hour) {
    setState(() {
      if (_eye == 0) {
        _rightUniform = false;
        if (_rightAxes.contains(hour)) {
          _rightAxes.remove(hour);
        } else {
          _rightAxes.add(hour);
        }
      } else {
        _leftUniform = false;
        if (_leftAxes.contains(hour)) {
          _leftAxes.remove(hour);
        } else {
          _leftAxes.add(hour);
        }
      }
    });
  }

  void _setUniform(bool uniform) {
    setState(() {
      if (_eye == 0) {
        _rightUniform = uniform;
        if (uniform) _rightAxes.clear();
      } else {
        _leftUniform = uniform;
        if (uniform) _leftAxes.clear();
      }
    });
  }

  Future<void> _confirmEyeStep() async {
    if (!_currentUniform && _currentAxes.isEmpty) {
      setState(() {
        _saveError = 'Pilih minimal satu arah jam yang tampak lebih gelap/tegas, atau pilih semua garis seragam.';
      });
      return;
    }
    setState(() => _saveError = null);
    if (_eye == 0) {
      setState(() => _eye = 1);
      return;
    }
    setState(() => _eye = 2);
    await _saveResult();
  }

  Future<void> _saveResult() async {
    final id = _measurementId ?? 'astig-${DateTime.now().microsecondsSinceEpoch}';
    _measurementId = id;
    setState(() {
      _saving = true;
      _saveError = null;
    });
    final rightSorted = _rightAxes.toList()..sort();
    final leftSorted = _leftAxes.toList()..sort();
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'astigmatism',
          sourceType: 'astigmatic_dial_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'astigmatism-dial-0.1',
          algorithmVersion: 'astigmatism-report-0.1',
          result: {
            'right_uniform': _rightUniform,
            'right_darker_axes': _rightUniform ? <int>[] : rightSorted,
            'left_uniform': _leftUniform,
            'left_darker_axes': _leftUniform ? <int>[] : leftSorted,
            'uses_corrective_lens': _usesCorrectiveLens,
          },
          metadata: const {
            'platform': 'android',
            'viewing_distance_cm': 45,
          },
        ),
      );
      await _loadHistory();
    } catch (e) {
      if (!mounted) return;
      setState(() => _saveError = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasDifference = !_rightUniform || !_leftUniform;
    return Scaffold(
      appBar: AppBar(title: const Text('Tes Astigmatisme (Indikatif)')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Astigmatic Clock Dial', style: AppTypography.titleMedium),
                const SizedBox(height: 6),
                Text(
                  'Skrining indikatif untuk melihat apakah sebagian garis radial tampak lebih gelap atau tegas. '
                  'Bukan alat diagnosis, tidak menghitung diopter atau sumbu silinder, dan tidak menggantikan pemeriksaan refraksi.',
                  style: AppTypography.bodyMedium,
                ),
                const SizedBox(height: 12),
                SwitchListTile.adaptive(
                  contentPadding: EdgeInsets.zero,
                  value: _usesCorrectiveLens,
                  onChanged: _started
                      ? null
                      : (v) => setState(() => _usesCorrectiveLens = v),
                  title: const Text('Menggunakan kacamata / lensa kontak'),
                  subtitle: const Text(
                    'Jaga jarak pandang nyaman ±40–50 cm dengan pencahayaan layar cukup.',
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (!_started) ...[
            FilledButton.icon(
              onPressed: _startTest,
              icon: const Icon(Icons.visibility_rounded),
              label: const Text('Mulai Tes Mata Kanan'),
            ),
          ] else if (_eye < 2) ...[
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Text(
                    _eye == 0
                        ? 'Langkah 1/2 · Tutup Mata Kiri (Uji Mata Kanan)'
                        : 'Langkah 2/2 · Tutup Mata Kanan (Uji Mata Kiri)',
                    style: AppTypography.titleMedium,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Fokus pada titik tengah. Apakah semua garis terlihat sama gelap & tegas, atau ada arah jam yang lebih pekat?',
                    style: AppTypography.caption,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: 240,
                    height: 240,
                    child: CustomPaint(
                      painter: _AstigmaticDialPainter(selectedHours: _currentAxes),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    alignment: WrapAlignment.center,
                    children: [
                      ChoiceChip(
                        label: const Text('Semua garis sama tegas'),
                        selected: _currentUniform,
                        onSelected: (_) => _setUniform(true),
                      ),
                      ChoiceChip(
                        label: const Text('Ada garis lebih gelap'),
                        selected: !_currentUniform,
                        onSelected: (_) => _setUniform(false),
                      ),
                    ],
                  ),
                  if (!_currentUniform) ...[
                    const SizedBox(height: 12),
                    Text(
                      'Ketuk posisi jam yang tampak lebih gelap/tegas:',
                      style: AppTypography.caption,
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      alignment: WrapAlignment.center,
                      children: [
                        for (int h = 1; h <= 12; h++)
                          FilterChip(
                            label: Text('$h'),
                            selected: _currentAxes.contains(h),
                            onSelected: (_) => _toggleAxis(h),
                          ),
                      ],
                    ),
                  ],
                  if (_saveError != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      _saveError!,
                      style: AppTypography.caption.copyWith(color: AppColors.triageRed),
                      textAlign: TextAlign.center,
                    ),
                  ],
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: _saving ? null : _confirmEyeStep,
                      child: Text(
                        _eye == 0 ? 'Lanjut ke Mata Kiri' : 'Lihat Hasil Indikatif',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ] else ...[
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Hasil Indikatif Astigmatisme', style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  Text(
                    hasDifference
                        ? 'Persepsi garis berbeda terdeteksi pada salah satu atau kedua mata; pemeriksaan refraksi oleh optometris/dokter mata dianjurkan.'
                        : 'Semua garis dilaporkan tampak seragam pada kedua mata (indikatif). Tetap lakukan pemeriksaan mata berkala.',
                    style: AppTypography.bodyMedium,
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Mata kanan: ${_rightUniform ? "Seragam" : "Lebih gelap di jam ${(_rightAxes.toList()..sort()).join(", ")}"}',
                    style: AppTypography.caption,
                  ),
                  Text(
                    'Mata kiri: ${_leftUniform ? "Seragam" : "Lebih gelap di jam ${(_leftAxes.toList()..sort()).join(", ")}"}',
                    style: AppTypography.caption,
                  ),
                  const SizedBox(height: 10),
                  Text(
                    _saving
                        ? 'Menyimpan hasil...'
                        : (_saveError ?? 'Tersimpan ke riwayat pengukuran akun.'),
                    style: AppTypography.caption.copyWith(
                      color: _saveError != null ? AppColors.triageRed : AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton(
                    onPressed: _startTest,
                    child: const Text('Ulangi Tes'),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 20),
          _AstigmatismHistorySection(
            items: _history,
            onDelete: (id) async {
              await widget.appState.deleteHealthMeasurement(id);
              await _loadHistory();
            },
          ),
        ],
      ),
    );
  }
}

class _AstigmaticDialPainter extends CustomPainter {
  final Set<int> selectedHours;

  const _AstigmaticDialPainter({required this.selectedHours});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = min(size.width, size.height) / 2 - 22;
    final basePaint = Paint()
      ..color = const Color(0xFF102A43)
      ..strokeWidth = 2.0
      ..strokeCap = StrokeCap.round;
    final selectedPaint = Paint()
      ..color = AppColors.sky600
      ..strokeWidth = 3.5
      ..strokeCap = StrokeCap.round;

    for (int hour = 1; hour <= 12; hour++) {
      final angle = (hour * 30 - 90) * pi / 180;
      final start = Offset(
        center.dx + cos(angle) * 18,
        center.dy + sin(angle) * 18,
      );
      final end = Offset(
        center.dx + cos(angle) * radius,
        center.dy + sin(angle) * radius,
      );
      canvas.drawLine(
        start,
        end,
        selectedHours.contains(hour) ? selectedPaint : basePaint,
      );

      final labelOffset = Offset(
        center.dx + cos(angle) * (radius + 14),
        center.dy + sin(angle) * (radius + 14),
      );
      final tp = TextPainter(
        text: TextSpan(
          text: '$hour',
          style: TextStyle(
            fontSize: 11,
            fontWeight:
                selectedHours.contains(hour) ? FontWeight.w700 : FontWeight.w500,
            color: selectedHours.contains(hour)
                ? AppColors.sky600
                : const Color(0xFF334E68),
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(
        canvas,
        Offset(labelOffset.dx - tp.width / 2, labelOffset.dy - tp.height / 2),
      );
    }

    canvas.drawCircle(center, 4, basePaint..style = PaintingStyle.fill);
  }

  @override
  bool shouldRepaint(covariant _AstigmaticDialPainter oldDelegate) =>
      oldDelegate.selectedHours != selectedHours;
}

class _AstigmatismHistorySection extends StatelessWidget {
  final List<HealthMeasurementEntity> items;
  final Future<void> Function(String id) onDelete;

  const _AstigmatismHistorySection({
    required this.items,
    required this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Riwayat Tes Astigmatisme', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (items.isEmpty)
            Text('Belum ada riwayat tes astigmatisme.', style: AppTypography.caption)
          else
            for (final item in items.take(5))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  (item.result['right_uniform'] == true &&
                          item.result['left_uniform'] == true)
                      ? 'Seragam pada kedua mata (indikatif)'
                      : 'Persepsi garis berbeda (indikatif)',
                  style: AppTypography.bodyMedium,
                ),
                subtitle: Text(
                  item.measuredAt.toLocal().toString().substring(0, 16),
                  style: AppTypography.caption,
                ),
                trailing: IconButton(
                  tooltip: 'Hapus riwayat',
                  icon: const Icon(Icons.delete_outline_rounded),
                  onPressed: () => onDelete(item.id),
                ),
              ),
        ],
      ),
    );
  }
}
