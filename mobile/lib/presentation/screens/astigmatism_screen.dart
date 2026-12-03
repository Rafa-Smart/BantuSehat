// Interactive Astigmatic Clock Dial Screening with Orthogonal 90-Degree Consistency Check.
// Fixes UUID v4 measurement persistence and adds clinical flow shell + methodology sheet.

import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';
import '../widgets/screening_flow_shell.dart';

const _astigmatismMethodology = MethodologyReference(
  title: 'Tugas Persepsi Garis Radial (Eksploratif)',
  protocolSummary:
      'Setiap mata mengamati 12 garis radial (posisi jam 1–12) pada jarak 40–50 cm. '
      'Jika ada garis tampak lebih gelap/tegas, pengguna dapat mengetuk langsung garis pada dial '
      'dan memverifikasi kontrasnya terhadap aksis tegak lurus (+90°).',
  metricNotes: 'Mencatat garis yang dirasa lebih tegas. Hasil tidak menghitung sumbu atau kekuatan silinder.',
  validationStatus: 'Dial buatan BantuSehat belum divalidasi terhadap refraksi subjektif/objektif. Sensitivitas dan spesifisitasnya belum diketahui.',
  citations: [
    'Benjamin WJ. Borish’s Clinical Refraction (2nd Ed.) — Astigmatic Dial / Fan-and-Block Screening.',
    'AAO Preferred Practice Pattern: Refractive Errors & Refractive Surgery.',
  ],
  limitations:
      'Bukan alat refraksi klinis, tidak mengukur kekuatan silinder (diopter), dan tidak menentukan '
      'sumbu resep kacamata.',
);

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
  bool _rightOrthoConfirmed = true;
  bool _leftOrthoConfirmed = true;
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
  bool get _currentOrtho =>
      _eye == 0 ? _rightOrthoConfirmed : _leftOrthoConfirmed;

  ScreeningStage get _stage {
    if (!_started) return ScreeningStage.prepare;
    if (_eye < 2) return ScreeningStage.active;
    return ScreeningStage.result;
  }

  void _startTest() {
    HapticFeedback.selectionClick();
    setState(() {
      _started = true;
      _eye = 0;
      _rightUniform = true;
      _leftUniform = true;
      _rightAxes.clear();
      _leftAxes.clear();
      _rightOrthoConfirmed = true;
      _leftOrthoConfirmed = true;
      _measurementId = null;
      _saveError = null;
    });
  }

  void _toggleAxis(int hour) {
    HapticFeedback.selectionClick();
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

  void _handleDialTap(Offset localPos, double size) {
    final dx = localPos.dx - size / 2;
    final dy = localPos.dy - size / 2;
    if (sqrt(dx * dx + dy * dy) < 16) return;
    // atan2 angle from top (12 o'clock = 0 rad, clockwise)
    var angle = atan2(dy, dx) + pi / 2;
    if (angle < 0) angle += 2 * pi;
    var hour = ((angle / (2 * pi)) * 12).round() % 12;
    if (hour == 0) hour = 12;
    _toggleAxis(hour);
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
    final id = _measurementId ??= generateUuidV4();
    setState(() {
      _saving = true;
      _saveError = null;
    });
    final rightSorted = _rightAxes.toList()..sort();
    final leftSorted = _leftAxes.toList()..sort();
    final consistent =
        (_rightUniform || _rightOrthoConfirmed) &&
        (_leftUniform || _leftOrthoConfirmed);

    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'astigmatism',
          sourceType: 'astigmatic_dial_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: consistent ? 'indicative' : 'fair',
          protocolVersion: 'astigmatism-dial-2.0',
          algorithmVersion: 'astigmatism-ortho-2.0',
          result: {
            'right_uniform': _rightUniform,
            'right_darker_axes': _rightUniform ? <int>[] : rightSorted,
            'left_uniform': _leftUniform,
            'left_darker_axes': _leftUniform ? <int>[] : leftSorted,
            'right_ortho_confirmed': _rightUniform
                ? true
                : _rightOrthoConfirmed,
            'left_ortho_confirmed': _leftUniform ? true : _leftOrthoConfirmed,
            'uses_corrective_lens': _usesCorrectiveLens,
          },
          metadata: {
            'platform': 'android',
            'viewing_distance_cm': 45,
            'reliability_grade': consistent ? 'medium' : 'low',
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: 'astigmatism',
        label:
            'Tugas garis radial: kanan ${_rightUniform ? "tanpa garis dominan" : "jam ${rightSorted.join(",")}"} · kiri ${_leftUniform ? "tanpa garis dominan" : "jam ${leftSorted.join(",")}"}',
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
    final rightSorted = _rightAxes.toList()..sort();
    final leftSorted = _leftAxes.toList()..sort();
    final primaryHour = _currentAxes.isNotEmpty ? _currentAxes.first : null;
    final orthoHour = primaryHour != null ? ((primaryHour + 2) % 12) + 1 : null;

    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: AppBar(
        title: Text(
          'Tugas Persepsi Garis Radial',
          style: AppTypography.titleLarge.copyWith(color: AppColors.navy800),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: Container(
        decoration: const BoxDecoration(gradient: AppColors.canvasGradient),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
          children: [
            ScreeningStageStepper(
              current: _stage,
              methodology: _astigmatismMethodology,
              includePractice: false,
            ),
            const SizedBox(height: 14),
            if (!_started) ...[
              FrostedGlassCard(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'ASTIGMATIC DIAL · CROSS-CHECK 90°',
                      style: AppTypography.eyebrow,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Astigmatic Clock Dial',
                      style: AppTypography.titleLarge,
                    ),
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
                      onChanged: (v) => setState(() => _usesCorrectiveLens = v),
                      title: const Text('Menggunakan kacamata / lensa kontak'),
                      subtitle: const Text(
                        'Jaga jarak pandang nyaman ±40–50 cm dengan pencahayaan layar cukup.',
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton.icon(
                        onPressed: _startTest,
                        icon: const Icon(Icons.visibility_rounded),
                        label: const Text('Mulai Tes Mata Kanan'),
                      ),
                    ),
                  ],
                ),
              ),
            ] else if (_eye < 2) ...[
              FrostedGlassCard(
                padding: const EdgeInsets.all(18),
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
                      'Fokus pada titik tengah. Ketuk langsung garis yang tampak lebih gelap/tegas atau pilih tombol jam di bawah.',
                      style: AppTypography.caption,
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 16),
                    GestureDetector(
                      onTapDown: (d) => _handleDialTap(d.localPosition, 248),
                      child: Container(
                        width: 248,
                        height: 248,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: AppColors.sky200,
                            width: 1.5,
                          ),
                        ),
                        child: CustomPaint(
                          painter: _AstigmaticDialPainter(
                            selectedHours: _currentAxes,
                          ),
                        ),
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
                      if (primaryHour != null && orthoHour != null) ...[
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: AppColors.sky100.withValues(alpha: 0.7),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Material(
                            type: MaterialType.transparency,
                            child: SwitchListTile.adaptive(
                              contentPadding: EdgeInsets.zero,
                              dense: true,
                              value: _currentOrtho,
                              onChanged: (v) => setState(() {
                                if (_eye == 0) {
                                  _rightOrthoConfirmed = v;
                                } else {
                                  _leftOrthoConfirmed = v;
                                }
                              }),
                              title: Text(
                                'Konfirmasi 90°: Garis jam $primaryHour lebih pekat dibanding jam $orthoHour?',
                                style: AppTypography.bodySmall.copyWith(
                                  color: AppColors.navy800,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ],
                    if (_saveError != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        _saveError!,
                        style: AppTypography.caption.copyWith(
                          color: AppColors.triageRed,
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: _confirmEyeStep,
                        child: Text(
                          _eye == 0
                              ? 'Lanjut ke Mata Kiri'
                              : 'Lihat Hasil Indikatif',
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ] else ...[
              Builder(
                builder: (context) {
                  final allUniform = _rightUniform && _leftUniform;
                  final rightOrtho = _rightUniform || _rightOrthoConfirmed;
                  final leftOrtho = _leftUniform || _leftOrthoConfirmed;
                  final hasDiff = !_rightUniform || !_leftUniform;
                  final status = allUniform
                      ? IndicativeStatus.normal
                      : (hasDiff &&
                              ((!_rightUniform && _rightOrthoConfirmed) ||
                                  (!_leftUniform && _leftOrthoConfirmed)))
                          ? IndicativeStatus.consult
                          : IndicativeStatus.monitor;
                  final orthoConsistent = rightOrtho && leftOrtho;
                  final orthoValue = allUniform
                      ? 'Tidak diperlukan'
                      : orthoConsistent
                          ? 'Konsisten'
                          : 'Belum konsisten';
                  final rightDesc = _rightUniform
                      ? 'tidak ada garis dominan yang ditandai'
                      : 'garis jam ${rightSorted.join(", ")} ditandai lebih tegas';
                  final leftDesc = _leftUniform
                      ? 'tidak ada garis dominan yang ditandai'
                      : 'garis jam ${leftSorted.join(", ")} ditandai lebih tegas';
                  final interp =
                      'Mata kanan: $rightDesc.\n'
                      'Mata kiri: $leftDesc.\n'
                      'Konfirmasi orientasi 90°: $orthoValue (${_usesCorrectiveLens ? "memakai kacamata/lensa koreksi" : "tanpa kacamata/lensa koreksi"}).\n\n'
                      '${allUniform ? "Tidak tampak perbedaan ketegasan garis dominan pada tugas dial radial ini. Tetap periksa mata secara berkala bila ada keluhan." : "Perbedaan ketegasan sumbu pada dial layar dapat menjadi petunjuk awal variasi fokus kornea/lensa (astigmatisme), namun bukan diagnosis medis. Pemeriksaan refraksi oleh dokter mata atau optometris diperlukan untuk memastikan."}';
                  final rightSummary = _rightUniform
                      ? 'Seragam'
                      : 'Jam ${rightSorted.join(",")}';
                  final leftSummary = _leftUniform
                      ? 'Seragam'
                      : 'Jam ${leftSorted.join(",")}';
                  return ScreeningResultCard(
                    title: 'Hasil Tugas Persepsi Garis Radial',
                    status: status,
                    reliability: orthoConsistent
                        ? ReliabilityGrade.medium
                        : ReliabilityGrade.low,
                    reliabilityNote:
                        'Respons konsisten pada tugas, bukan validitas klinis',
                    metrics: [
                      ScreeningMetricTile(
                        label: 'Mata Kanan',
                        value: rightSummary,
                        sublabel: 'Respons yang dipilih pada pola layar',
                        accentColor: _rightUniform
                            ? AppColors.kemenkesGreen
                            : AppColors.amber600,
                      ),
                      ScreeningMetricTile(
                        label: 'Mata Kiri',
                        value: leftSummary,
                        sublabel: 'Respons yang dipilih pada pola layar',
                        accentColor: _leftUniform
                            ? AppColors.kemenkesGreen
                            : AppColors.amber600,
                      ),
                      ScreeningMetricTile(
                        label: 'Konfirmasi 90°',
                        value: orthoValue,
                        sublabel: 'Konsistensi sumbu tegak lurus 90°',
                        accentColor: (allUniform || orthoConsistent)
                            ? AppColors.kemenkesGreen
                            : AppColors.amber600,
                      ),
                    ],
                    interpretation: interp,
                    whenToSeeDoctor:
                        'Konsultasikan ke dokter mata/optometris jika sering pusing saat membaca, silau di malam hari, atau huruf tampak berbayang.',
                    shareableSummary:
                        'Tugas garis radial BantuSehat (eksploratif): kanan $rightSummary; kiri $leftSummary; konfirmasi 90° $orthoValue. Bukan pemeriksaan refraksi.',
                    saving: _saving,
                    saveError: _saveError,
                    onRetrySave: _saveResult,
                    onRetake: _startTest,
                    onConsultAi: () {
                      widget.appState.attachScanToJourney(
                        tab: 'astigmatism',
                        label:
                            'Tugas garis radial: Ka $rightSummary · Ki $leftSummary ($orthoValue)',
                      );
                      widget.appState.prepareChatDraft(
                        'Saya baru menyelesaikan Tugas Persepsi Garis Radial (deteksi awal astigmatisme). Mata Kanan: $rightDesc; Mata Kiri: $leftDesc; Konfirmasi 90°: $orthoValue. Mohon bantu jelaskan arti hasil ini dan kapan saya perlu periksa ke dokter mata.',
                      );
                      widget.appState.setTabIndex(1);
                      Navigator.of(context).popUntil((r) => r.isFirst);
                    },
                  );
                },
              ),
            ],
            const SizedBox(height: 16),
            FrostedGlassCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Riwayat Tugas Garis Radial',
                    style: AppTypography.titleMedium,
                  ),
                  const SizedBox(height: 8),
                  if (_history.isEmpty)
                    Text(
                      'Belum ada riwayat tes astigmatisme.',
                      style: AppTypography.caption,
                    )
                  else
                    for (final item in _history.take(5))
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          'Kanan: ${item.result['right_uniform'] == true ? "Seragam" : "Jam ${(item.result['right_darker_axes'] as List?)?.join(",") ?? "-"}"} · '
                          'Kiri: ${item.result['left_uniform'] == true ? "Seragam" : "Jam ${(item.result['left_darker_axes'] as List?)?.join(",") ?? "-"}"}',
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.textMain,
                          ),
                        ),
                        subtitle: Text(
                          item.measuredAt.toLocal().toString().substring(0, 16),
                          style: AppTypography.caption,
                        ),
                        trailing: IconButton(
                          tooltip: 'Hapus riwayat',
                          icon: const Icon(Icons.delete_outline_rounded),
                          onPressed: () async {
                            await widget.appState.deleteHealthMeasurement(
                              item.id,
                            );
                            await _loadHistory();
                          },
                        ),
                      ),
                ],
              ),
            ),
          ],
        ),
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
    final outer = size.shortestSide * 0.41;
    final inner = size.shortestSide * 0.08;
    final labelRadius = size.shortestSide * 0.46;

    for (var h = 1; h <= 12; h++) {
      final angle = (h * 30 - 90) * pi / 180;
      final selected = selectedHours.contains(h);
      final paint = Paint()
        ..color = selected ? AppColors.rose600 : AppColors.navy950
        ..strokeWidth = selected ? 3.2 : 2.0
        ..strokeCap = StrokeCap.round;

      final p1 = Offset(
        center.dx + cos(angle) * inner,
        center.dy + sin(angle) * inner,
      );
      final p2 = Offset(
        center.dx + cos(angle) * outer,
        center.dy + sin(angle) * outer,
      );
      canvas.drawLine(p1, p2, paint);

      final tp = TextPainter(
        text: TextSpan(
          text: '$h',
          style: TextStyle(
            fontSize: 11,
            fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
            color: selected ? AppColors.rose600 : AppColors.textMuted,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      final lp = Offset(
        center.dx + cos(angle) * labelRadius - tp.width / 2,
        center.dy + sin(angle) * labelRadius - tp.height / 2,
      );
      tp.paint(canvas, lp);
    }

    canvas.drawCircle(center, 4, Paint()..color = AppColors.navy800);
  }

  @override
  bool shouldRepaint(covariant _AstigmaticDialPainter oldDelegate) => true;
}
