import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/color_plate_generator.dart';
import '../state/healty_app_state.dart';

/// Skrining persepsi warna merah-hijau (plat buatan sendiri, BUKAN Ishihara).
/// Indikatif; tidak mengklasifikasikan jenis defisiensi warna.
class ColorVisionScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ColorVisionScreen({super.key, required this.appState});

  @override
  State<ColorVisionScreen> createState() => _ColorVisionScreenState();
}

class _ColorVisionScreenState extends State<ColorVisionScreen> {
  List<ColorPlate> _plates = const [];
  final List<int?> _answers = [];
  int _seed = 0;
  bool _started = false;
  ColorScreeningScore? _score;
  bool _saving = false;
  String? _saveError;
  List<HealthMeasurementEntity> _history = const [];

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(instrumentId: 'color_vision');
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  void _start() {
    _seed = DateTime.now().millisecondsSinceEpoch % 1000000;
    setState(() {
      _plates = buildColorSession(_seed);
      _answers.clear();
      _score = null;
      _saveError = null;
      _started = true;
    });
  }

  Future<void> _answer(int? digit) async {
    _answers.add(digit);
    if (_answers.length < _plates.length) {
      setState(() {});
      return;
    }
    final score = scoreColorSession(_plates, _answers);
    setState(() => _score = score);
    if (score.controlPassed) await _save(score);
  }

  Future<void> _save(ColorScreeningScore score) async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: 'color-${DateTime.now().microsecondsSinceEpoch}',
          instrumentId: 'color_vision',
          sourceType: 'color_plate_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'color-plates-0.1',
          algorithmVersion: 'color-screen-0.1',
          result: {
            'plates_total': score.platesTotal,
            'plates_correct': score.platesCorrect,
            'control_passed': score.controlPassed,
            'test_total': score.testTotal,
            'test_correct': score.testCorrect,
            'screen_outcome': score.outcome,
          },
          metadata: {'platform': 'android', 'seed': _seed, 'plate_type': 'procedural_red_green'},
        ),
      );
      await _loadHistory();
    } catch (e) {
      if (mounted) setState(() => _saveError = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  String _outcomeText(ColorScreeningScore s) {
    switch (s.outcome) {
      case 'no_indication':
        return 'Tidak ada indikasi gangguan persepsi warna merah-hijau pada skrining ini (${s.testCorrect}/${s.testTotal} plat uji benar). Hasil ini bukan jaminan.';
      case 'possible_indication':
        return 'Ada kemungkinan gangguan persepsi warna merah-hijau (${s.testCorrect}/${s.testTotal} plat uji benar). Ini bukan diagnosis; konsultasikan dengan dokter mata untuk pemeriksaan baku.';
      default:
        return 'Plat kontrol tidak terjawab benar, sehingga hasil tidak valid dan tidak disimpan. Naikkan kecerahan layar, matikan filter warna/mode malam/mode gelap, lalu ulangi.';
    }
  }

  @override
  Widget build(BuildContext context) {
    final answered = _answers.length;
    final done = _score != null;
    return Scaffold(
      appBar: AppBar(title: const Text('Skrining Warna (Indikatif)')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Skrining Persepsi Warna', style: AppTypography.titleMedium),
                const SizedBox(height: 6),
                Text(
                  'Plat titik berwarna buatan BantuSehat (bukan plat Ishihara) untuk melihat apakah angka tersembunyi terbaca. '
                  'Bukan alat diagnosis dan tidak menentukan jenis atau derajat buta warna. Tampilan layar dapat memengaruhi hasil.',
                  style: AppTypography.bodyMedium,
                ),
                const SizedBox(height: 8),
                Text(
                  'Siapkan: kecerahan layar maksimal, matikan filter cahaya biru/mode malam/mode gelap, ruangan terang, kedua mata terbuka (pakai kacamata bila biasa dipakai).',
                  style: AppTypography.caption,
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (!_started)
            FilledButton.icon(
              onPressed: _start,
              icon: const Icon(Icons.palette_rounded),
              label: const Text('Mulai Skrining Warna'),
            )
          else if (!done)
            FrostedGlassCard(
              child: Column(
                children: [
                  Text('Plat ${answered + 1} dari ${_plates.length}', style: AppTypography.titleMedium),
                  const SizedBox(height: 4),
                  Text('Angka berapa yang terlihat?', style: AppTypography.caption),
                  const SizedBox(height: 12),
                  Semantics(
                    label: 'Plat warna ${answered + 1}',
                    child: SizedBox(
                      width: 260,
                      height: 260,
                      child: CustomPaint(painter: _PlatePainter(_plates[answered])),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    alignment: WrapAlignment.center,
                    children: [
                      for (var d = 0; d <= 9; d++)
                        OutlinedButton(onPressed: () => _answer(d), child: Text('$d')),
                      TextButton(onPressed: () => _answer(null), child: const Text('Tidak terlihat')),
                    ],
                  ),
                ],
              ),
            )
          else
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Hasil Indikatif Skrining Warna', style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  Text(_outcomeText(_score!), style: AppTypography.bodyMedium),
                  const SizedBox(height: 10),
                  Text(
                    !_score!.controlPassed
                        ? 'Tidak disimpan.'
                        : (_saving ? 'Menyimpan hasil...' : (_saveError ?? 'Tersimpan ke riwayat pengukuran akun.')),
                    style: AppTypography.caption.copyWith(
                      color: _saveError != null ? AppColors.triageRed : AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton(onPressed: _start, child: const Text('Ulangi Skrining')),
                ],
              ),
            ),
          const SizedBox(height: 20),
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Riwayat Skrining Warna', style: AppTypography.titleMedium),
                const SizedBox(height: 8),
                if (_history.isEmpty)
                  Text('Belum ada riwayat skrining warna.', style: AppTypography.caption)
                else
                  for (final item in _history.take(5))
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        item.result['screen_outcome'] == 'possible_indication'
                            ? 'Kemungkinan gangguan persepsi warna (indikatif)'
                            : 'Tidak ada indikasi pada skrining (indikatif)',
                        style: AppTypography.bodyMedium,
                      ),
                      subtitle: Text(
                        item.measuredAt.toLocal().toString().substring(0, 16),
                        style: AppTypography.caption,
                      ),
                      trailing: IconButton(
                        tooltip: 'Hapus riwayat',
                        icon: const Icon(Icons.delete_outline_rounded),
                        onPressed: () async {
                          await widget.appState.deleteHealthMeasurement(item.id);
                          await _loadHistory();
                        },
                      ),
                    ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PlatePainter extends CustomPainter {
  final ColorPlate plate;

  const _PlatePainter(this.plate);

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final radius = size.shortestSide / 2;
    final paint = Paint()..style = PaintingStyle.fill;
    for (final d in plate.dots) {
      paint.color = Color(0xFF000000 | d.rgb);
      canvas.drawCircle(Offset(c.dx + d.x * radius, c.dy + d.y * radius), d.r * radius, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _PlatePainter old) => old.plate != plate;
}
