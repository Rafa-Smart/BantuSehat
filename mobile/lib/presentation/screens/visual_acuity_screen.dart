import 'dart:math';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';

class VisualAcuityScreen extends StatefulWidget {
  final HealtyAppState appState;

  const VisualAcuityScreen({super.key, required this.appState});

  @override
  State<VisualAcuityScreen> createState() => _VisualAcuityScreenState();
}

class _VisualAcuityScreenState extends State<VisualAcuityScreen> {
  static const double _referenceCardWidthMm = 85.6;
  static const double _testDistanceMm = 2000;
  static const List<double> _logMarLevels = [1.0, 0.8, 0.6, 0.4, 0.2, 0.0];
  static const List<String> _directions = ['up', 'right', 'down', 'left'];

  double _calibrationFraction = 0.42;
  double? _logicalPixelsPerMm;
  String _optotype = 'tumbling_e'; // tumbling_e | landolt_c
  int _eye = 0; // 0 right, 1 left, 2 complete
  bool _eyeStarted = false;
  int _level = 0;
  int _trial = 0;
  int _levelCorrect = 0;
  int _rightCorrect = 0;
  int _leftCorrect = 0;
  int _rightTrials = 0;
  int _leftTrials = 0;
  double? _rightBestLogMar;
  double? _leftBestLogMar;
  String _currentDirection = 'up';
  bool _saving = false;
  String? _saveError;
  String? _measurementId;

  bool get _testing => _logicalPixelsPerMm != null && _eye < 2;

  double _optotypeHeightDp(double logMar) {
    // A 5 arc-minute optotype at 2 m, scaled by the requested logMAR level.
    final heightMm = _testDistanceMm * 0.001454441 * pow(10, logMar);
    return heightMm * (_logicalPixelsPerMm ?? 0);
  }

  void _calibrate(double availableWidth) {
    final referenceLengthDp = availableWidth * _calibrationFraction;
    if (referenceLengthDp < 80) return;
    setState(() {
      _logicalPixelsPerMm = referenceLengthDp / _referenceCardWidthMm;
      _eye = 0;
      _eyeStarted = false;
      _level = 0;
      _trial = 0;
      _levelCorrect = 0;
      _rightCorrect = 0;
      _leftCorrect = 0;
      _rightTrials = 0;
      _leftTrials = 0;
      _rightBestLogMar = null;
      _leftBestLogMar = null;
      _measurementId = null;
      _saveError = null;
    });
  }

  void _beginEye(int eye) {
    setState(() {
      _eye = eye;
      _eyeStarted = true;
      _level = 0;
      _trial = 0;
      _levelCorrect = 0;
      _currentDirection =
          _directions[Random.secure().nextInt(_directions.length)];
    });
  }

  void _answer(String answer) {
    if (!_testing) return;
    final isCorrect = answer == _currentDirection;
    if (_eye == 0) {
      _rightTrials++;
      if (isCorrect) _rightCorrect++;
    } else {
      _leftTrials++;
      if (isCorrect) _leftCorrect++;
    }
    _levelCorrect += isCorrect ? 1 : 0;

    final nextTrial = _trial + 1;
    if (nextTrial < 5) {
      setState(() {
        _trial = nextTrial;
        _currentDirection =
            _directions[Random.secure().nextInt(_directions.length)];
      });
      return;
    }

    final passed = _levelCorrect >= 4;
    if (passed && _eye == 0) _rightBestLogMar = _logMarLevels[_level];
    if (passed && _eye == 1) _leftBestLogMar = _logMarLevels[_level];
    final nextLevel = _level + 1;
    if (passed && nextLevel < _logMarLevels.length) {
      setState(() {
        _level = nextLevel;
        _trial = 0;
        _levelCorrect = 0;
        _currentDirection =
            _directions[Random.secure().nextInt(_directions.length)];
      });
      return;
    }

    if (_eye == 0) {
      setState(() {
        _eye = 1;
        _eyeStarted = false;
      });
    } else {
      setState(() {
        _eye = 2;
        _eyeStarted = false;
      });
      _saveResult();
    }
  }

  Future<void> _saveResult() async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    final id = _measurementId ??= _createId();
    final pixelsPerMm = _logicalPixelsPerMm ?? 0;
    widget.appState.attachScanToJourney(
      tab: 'visual_acuity',
      label:
          'Tumbling E: kanan $_rightCorrect/$_rightTrials, kiri $_leftCorrect/$_leftTrials',
    );
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'visual_acuity',
          sourceType: 'tumbling_e_response',
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          result: {
            'right_correct': _rightCorrect,
            'right_trials': _rightTrials,
            'left_correct': _leftCorrect,
            'left_trials': _leftTrials,
            if (_rightBestLogMar != null)
              'right_logmar_estimate': _rightBestLogMar,
            if (_leftBestLogMar != null)
              'left_logmar_estimate': _leftBestLogMar,
            'test_distance_mm': _testDistanceMm,
          },
          metadata: {
            'platform': 'android',
            'optotype': _optotype,
            'display_calibration_mm': _referenceCardWidthMm,
            'protocol_note':
                'Kartu fisik diukur manual; hasil indikatif non-diagnostik.',
            'pixels_per_mm': pixelsPerMm,
          },
        ),
      );
    } catch (_) {
      if (mounted) {
        setState(
          () => _saveError = 'Hasil tampil, tetapi belum tersimpan. Periksa koneksi, lalu coba simpan lagi.',
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  String _createId() {
    final bytes = List<int>.generate(16, (_) => Random.secure().nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes.map((v) => v.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  void _showHistory() {
    final history = widget.appState.getHealthMeasurementHistory(
      instrumentId: 'visual_acuity',
      limit: 30,
    );
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(sheetContext).height * 0.7,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                child: Text(
                  'Riwayat tes penglihatan',
                  style: AppTypography.titleLarge.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              Expanded(
                child: FutureBuilder<List<HealthMeasurementEntity>>(
                  future: history,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Center(child: CircularProgressIndicator());
                    }
                    if (snapshot.hasError) {
                      return const Center(
                        child: Text(
                          'Riwayat belum dapat dimuat. Periksa koneksi dan masuk ke akun Anda.',
                        ),
                      );
                    }
                    final records =
                        snapshot.data ?? const <HealthMeasurementEntity>[];
                    if (records.isEmpty) {
                      return const Center(
                        child: Text('Belum ada hasil yang tersimpan.'),
                      );
                    }
                    return ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      itemCount: records.length,
                      separatorBuilder: (_, _) => const Divider(height: 1),
                      itemBuilder: (context, index) {
                        final record = records[index];
                        final rightCorrect =
                            record.result['right_correct'] ?? 0;
                        final rightTrials = record.result['right_trials'] ?? 0;
                        final leftCorrect = record.result['left_correct'] ?? 0;
                        final leftTrials = record.result['left_trials'] ?? 0;
                        final time = record.measuredAt;
                        return ListTile(
                          leading: const CircleAvatar(
                            child: Icon(Icons.visibility_outlined),
                          ),
                          title: Text(
                            'Kanan $rightCorrect/$rightTrials · Kiri $leftCorrect/$leftTrials',
                          ),
                          subtitle: Text(
                            '${time.day.toString().padLeft(2, '0')}/${time.month.toString().padLeft(2, '0')}/${time.year} ${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')} · hasil indikatif',
                          ),
                          trailing: IconButton(
                            tooltip: 'Hapus catatan',
                            icon: const Icon(Icons.delete_outline_rounded),
                            onPressed: () async {
                              final deleted = await widget.appState
                                  .deleteHealthMeasurement(record.id);
                              if (!sheetContext.mounted) return;
                              Navigator.pop(sheetContext);
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    deleted
                                        ? 'Catatan dihapus.'
                                        : 'Catatan belum dapat dihapus.',
                                  ),
                                ),
                              );
                            },
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String get _eyeLabel => _eye == 0 ? 'Mata kanan' : 'Mata kiri';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.surfaceSoft,
      appBar: AppBar(
        title: Text(
          'Tes ketajaman penglihatan',
          style: AppTypography.titleLarge.copyWith(
            color: AppColors.navy800,
            fontWeight: FontWeight.bold,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            return ListView(
              padding: const EdgeInsets.fromLTRB(18, 8, 18, 28),
              children: [
                FrostedGlassCard(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Tumbling E · pemeriksaan indikatif',
                        style: TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 18,
                          color: AppColors.navy800,
                        ),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'Gunakan hanya sebagai pemeriksaan awal. Tes ini belum divalidasi sebagai pengganti pemeriksaan mata profesional dan tidak menentukan penyebab gangguan penglihatan.',
                      ),
                      const SizedBox(height: 14),
                      const _InstructionLine(
                        icon: Icons.straighten_rounded,
                        text: 'Ukur jarak 2 meter dari layar ke mata.',
                      ),
                      const _InstructionLine(
                        icon: Icons.credit_card_rounded,
                        text: 'Kalibrasi layar menggunakan kartu bank standar (lebar 85,6 mm).',
                      ),
                      const _InstructionLine(
                        icon: Icons.visibility_off_outlined,
                        text: 'Uji satu mata bergantian; tutup mata lain tanpa menekannya.',
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        children: [
                          ChoiceChip(
                            label: const Text('Tumbling E'),
                            selected: _optotype == 'tumbling_e',
                            onSelected: _testing
                                ? null
                                : (_) => setState(() => _optotype = 'tumbling_e'),
                          ),
                          ChoiceChip(
                            label: const Text('Landolt C'),
                            selected: _optotype == 'landolt_c',
                            onSelected: _testing
                                ? null
                                : (_) => setState(() => _optotype = 'landolt_c'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                if (_logicalPixelsPerMm == null) ...[
                  FrostedGlassCard(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Kalibrasi ukuran layar',
                          style: AppTypography.titleMedium.copyWith(
                            color: AppColors.navy800,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'Tempelkan kartu fisik pada layar. Geser kontrol sampai panjang garis biru sama dengan lebar kartu.',
                        ),
                        const SizedBox(height: 20),
                        Center(
                          child: Container(
                            width: constraints.maxWidth * _calibrationFraction,
                            height: 4,
                            decoration: BoxDecoration(
                              color: AppColors.sky600,
                              borderRadius: BorderRadius.circular(4),
                            ),
                          ),
                        ),
                        Slider(
                          value: _calibrationFraction,
                          min: 0.25,
                          max: 0.82,
                          onChanged: (value) =>
                              setState(() => _calibrationFraction = value),
                        ),
                        ElevatedButton.icon(
                          onPressed: () => _calibrate(constraints.maxWidth),
                          icon: const Icon(Icons.check_circle_outline_rounded),
                          label: const Text('Simpan kalibrasi'),
                        ),
                      ],
                    ),
                  ),
                ] else if (_eye < 2) ...[
                  FrostedGlassCard(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (!_eyeStarted) ...[
                          Text(
                            'Siapkan $_eyeLabel',
                            style: AppTypography.titleLarge.copyWith(
                              color: AppColors.navy800,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Tetap pada jarak 2 meter. Tutup mata ${_eye == 0 ? 'kiri' : 'kanan'} tanpa menekan, lalu tandai arah bukaan E.',
                          ),
                          const SizedBox(height: 16),
                          ElevatedButton(
                            onPressed: () => _beginEye(_eye),
                            child: const Text('Mulai pemeriksaan mata ini'),
                          ),
                        ] else ...[
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                _eyeLabel,
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.navy800,
                                ),
                              ),
                              Text(
                                'Tahap ${_level + 1}/${_logMarLevels.length} · ${_trial + 1}/5',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textMuted,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 20),
                          Center(
                            child: CustomPaint(
                              size: Size.square(
                                _optotypeHeightDp(_logMarLevels[_level])
                                    .clamp(1.0, constraints.maxWidth * 0.58)
                                    .toDouble(),
                              ),
                              painter: _optotype == 'landolt_c'
                                  ? _LandoltCPainter(
                                      direction: _currentDirection,
                                      color: AppColors.navy800,
                                    )
                                  : _TumblingEPainter(
                                      direction: _currentDirection,
                                      color: AppColors.navy800,
                                    ),
                            ),
                          ),
                          const SizedBox(height: 18),
                          const Text(
                            'Pilih arah bukaan pada simbol:',
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 12),
                          Wrap(
                            alignment: WrapAlignment.center,
                            spacing: 10,
                            runSpacing: 10,
                            children: [
                              _directionButton(
                                'up',
                                Icons.keyboard_arrow_up_rounded,
                                'Atas',
                              ),
                              _directionButton(
                                'right',
                                Icons.keyboard_arrow_right_rounded,
                                'Kanan',
                              ),
                              _directionButton(
                                'down',
                                Icons.keyboard_arrow_down_rounded,
                                'Bawah',
                              ),
                              _directionButton(
                                'left',
                                Icons.keyboard_arrow_left_rounded,
                                'Kiri',
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Jawaban benar pada tahap ini: $_levelCorrect dari 5',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.textMuted,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ] else ...[
                  FrostedGlassCard(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(
                          Icons.fact_check_outlined,
                          color: AppColors.sky600,
                          size: 34,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          'Respons tercatat',
                          style: AppTypography.titleLarge.copyWith(
                            color: AppColors.navy800,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          'Mata kanan: $_rightCorrect dari $_rightTrials arah benar${_rightBestLogMar == null ? '' : ' · tahap terkecil konsisten ${_rightBestLogMar!.toStringAsFixed(1)} logMAR (estimasi)'}',
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Mata kiri: $_leftCorrect dari $_leftTrials arah benar${_leftBestLogMar == null ? '' : ' · tahap terkecil konsisten ${_leftBestLogMar!.toStringAsFixed(1)} logMAR (estimasi)'}',
                        ),
                        const SizedBox(height: 12),
                        const Text(
                          'Estimasi ukuran optotype ini bukan nilai pemeriksaan resmi atau diagnosis. Perbedaan layar, pencahayaan, jarak, koreksi lensa, dan kondisi mata dapat mengubah hasil.',
                        ),
                        if (_saving)
                          const Padding(
                            padding: EdgeInsets.only(top: 12),
                            child: LinearProgressIndicator(),
                          ),
                        if (_saveError != null)
                          Padding(
                            padding: const EdgeInsets.only(top: 12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _saveError!,
                                  style: const TextStyle(
                                    color: AppColors.rose600,
                                  ),
                                ),
                                TextButton.icon(
                                  onPressed: _saving ? null : _saveResult,
                                  icon: const Icon(Icons.cloud_upload_outlined),
                                  label: const Text('Coba simpan lagi'),
                                ),
                              ],
                            ),
                          ),
                        const SizedBox(height: 14),
                        OutlinedButton.icon(
                          onPressed: () {
                            setState(() {
                              _logicalPixelsPerMm = null;
                              _eyeStarted = false;
                            });
                          },
                          icon: const Icon(Icons.replay_rounded),
                          label: const Text('Ulangi tes'),
                        ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                const Text(
                  'Hentikan tes jika terasa tidak nyaman. Jika penglihatan mendadak berubah atau disertai nyeri, cari pemeriksaan medis segera.',
                  style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: _showHistory,
                  icon: const Icon(Icons.history_rounded),
                  label: const Text('Riwayat tes penglihatan'),
                ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _directionButton(String direction, IconData icon, String label) =>
      OutlinedButton.icon(
        onPressed: () => _answer(direction),
        icon: Icon(icon),
        label: Text(label),
      );
}

class _InstructionLine extends StatelessWidget {
  final IconData icon;
  final String text;

  const _InstructionLine({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 6),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 18, color: AppColors.sky600),
        const SizedBox(width: 8),
        Expanded(child: Text(text, style: const TextStyle(fontSize: 13))),
      ],
    ),
  );
}

class _TumblingEPainter extends CustomPainter {
  final String direction;
  final Color color;

  const _TumblingEPainter({required this.direction, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final cell = size.shortestSide / 5;
    final paint = Paint()..color = color;
    final base = Rect.fromLTWH(0, 0, cell, size.height);
    final bars = [0, 2, 4];
    canvas.save();
    final angle = switch (direction) {
      'up' => 3 * pi / 2,
      'right' => 0.0,
      'down' => pi / 2,
      'left' => pi,
      _ => 0.0,
    };
    canvas.translate(size.width / 2, size.height / 2);
    canvas.rotate(angle);
    canvas.translate(-size.width / 2, -size.height / 2);
    // Repaint in the rotated coordinate system to keep the optotype square.
    canvas.drawRect(base, paint);
    for (final row in bars) {
      canvas.drawRect(Rect.fromLTWH(0, row * cell, size.width, cell), paint);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _TumblingEPainter oldDelegate) =>
      oldDelegate.direction != direction || oldDelegate.color != color;
}

class _LandoltCPainter extends CustomPainter {
  final String direction;
  final Color color;

  const _LandoltCPainter({required this.direction, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = size.shortestSide / 5;
    final radius = (size.shortestSide - stroke) / 2;
    if (radius <= 0) return;

    final gapAngle = 2 * asin((stroke / 2) / radius).clamp(0.0, 1.0);
    final centerAngle = switch (direction) {
      'right' => 0.0,
      'down' => pi / 2,
      'left' => pi,
      'up' => 3 * pi / 2,
      _ => 0.0,
    };

    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.butt;

    canvas.drawArc(
      Rect.fromCircle(center: Offset(size.width / 2, size.height / 2), radius: radius),
      centerAngle + gapAngle,
      2 * pi - 2 * gapAngle,
      false,
      paint,
    );
  }

  @override
  bool shouldRepaint(covariant _LandoltCPainter oldDelegate) =>
      oldDelegate.direction != direction || oldDelegate.color != color;
}
