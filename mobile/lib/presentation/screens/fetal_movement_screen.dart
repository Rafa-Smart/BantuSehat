import 'dart:math' show max;

import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/fetal_movement.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';

class FetalMovementScreen extends StatefulWidget {
  final HealtyAppState appState;

  const FetalMovementScreen({super.key, required this.appState});

  @override
  State<FetalMovementScreen> createState() => _FetalMovementScreenState();
}

class _FetalMovementScreenState extends State<FetalMovementScreen> {
  int _kicks = 0;
  DateTime? _startedAt;
  DateTime? _stoppedAt;
  Timer? _ticker;
  int _elapsedSeconds = 0;
  bool _saving = false;
  String? _saveError;
  bool _saved = false;
  List<HealthMeasurementEntity> _history = const [];

  FetalSessionEvaluation get _evaluation => evaluateFetalSession(
    kickCount: _kicks,
    elapsedSeconds: _elapsedSeconds,
    stoppedByUser: _stoppedAt != null,
  );

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'fetal_movement',
        limit: 20,
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {
      // History is optional; the counter still works offline.
    }
  }

  void _startTicker() {
    _startedAt = DateTime.now();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || _startedAt == null) return;
      setState(
        () =>
            _elapsedSeconds = DateTime.now().difference(_startedAt!).inSeconds,
      );
      _finishIfDone();
    });
  }

  void _recordKick() {
    if (_evaluation.finished) return;
    if (_startedAt == null) _startTicker();
    setState(() {
      _kicks += 1;
      _elapsedSeconds = DateTime.now().difference(_startedAt!).inSeconds;
    });
    _finishIfDone();
  }

  void _stopSession() {
    setState(() {
      _stoppedAt = DateTime.now();
      _elapsedSeconds = DateTime.now().difference(_startedAt!).inSeconds;
    });
    _finishIfDone();
  }

  /// Stops the clock and saves exactly once when the session reaches a final status.
  void _finishIfDone() {
    if (!_evaluation.finished || _saved) return;
    _saved = true;
    _ticker?.cancel();
    _save();
  }

  void _reset() {
    _ticker?.cancel();
    setState(() {
      _kicks = 0;
      _startedAt = null;
      _stoppedAt = null;
      _elapsedSeconds = 0;
      _saved = false;
      _saveError = null;
    });
  }

  Future<void> _save() async {
    final evaluation = _evaluation;
    setState(() {
      _saving = true;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: generateUuidV4(),
          instrumentId: 'fetal_movement',
          sourceType: 'manual',
          measuredAt: DateTime.now(),
          qualityStatus: 'manual',
          protocolVersion: 'count-to-10-1.0',
          algorithmVersion: 'acog-count-to-10',
          result: {
            'kick_count': _kicks,
            'duration_seconds': _elapsedSeconds > fetalWindowSeconds
                ? fetalWindowSeconds
                : _elapsedSeconds,
            'status': evaluation.status.key,
          },
        ),
      );
      await _loadHistory();
    } catch (_) {
      if (mounted) {
        setState(
          () => _saveError =
              'Hasil belum tersimpan ke akun. Hasil di layar tetap berlaku.',
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final evaluation = _evaluation;
    final running = _startedAt != null && !evaluation.finished;
    final remaining = fetalWindowSeconds - _elapsedSeconds;
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: HealtyAppBar(
        actions: const [ScreeningEvidenceButton(EvidenceTopic.fetalMovement)],
        title: Text(
          'Penghitung Gerakan Janin',
          style: AppTypography.titleLarge,
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FrostedGlassCard(
            padding: const EdgeInsets.all(20),
            child: Column(
              children: [
                Text(
                  'Metode Count-to-10 (Trimester 3)',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Ketuk setiap kali janin bergerak. Bila gerakan berkurang, berhenti, atau polanya berubah, segera hubungi bidan atau layanan kebidanan tanpa menunggu sesi selesai.',
                  textAlign: TextAlign.center,
                  style: AppTypography.bodySmall,
                ),
                const SizedBox(height: 18),
                Text(
                  '$_kicks / $fetalTargetKicks',
                  style: const TextStyle(
                    fontSize: 40,
                    fontWeight: FontWeight.w900,
                    color: Color(0xFF0F766E),
                  ),
                ),
                Text(
                  _startedAt == null
                      ? 'Penghitung waktu 2 jam mulai pada gerakan pertama.'
                      : 'Waktu ${formatClock(_elapsedSeconds)}${evaluation.finished ? '' : ' · sisa ${formatClock(remaining)} dari 2 jam'}',
                  style: AppTypography.caption,
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: evaluation.finished ? null : _recordKick,
                    icon: const Icon(Icons.touch_app_rounded),
                    label: const Text('Catat 1 Gerakan Janin'),
                  ),
                ),
                if (running) ...[
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton(
                      onPressed: _stopSession,
                      child: const Text('Selesaikan Sesi'),
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (evaluation.finished) ...[
            const SizedBox(height: 16),
            ScreeningResultCard(
              title: evaluation.title,
              status: evaluation.severity,
              reliability: ReliabilityGrade.high,
              metrics: [
                ScreeningMetricTile(label: 'Jumlah Gerakan', value: '$_kicks×'),
                ScreeningMetricTile(
                  label: 'Durasi',
                  value: '${_elapsedMinutes()} mnt',
                ),
              ],
              interpretation: evaluation.interpretation,
              whenToSeeDoctor: 'Segera ke bidan, Puskesmas, atau IGD bila gerakan janin <10 kali dalam 2 jam, terasa jauh berkurang dari biasanya, atau tidak terasa bergerak sama sekali.',
              shareableSummary:
                  'Hitung Gerakan Janin: $_kicks gerakan dalam ${_elapsedMinutes()} menit.',
              saving: _saving,
              saveError: _saveError,
              onRetrySave: _save,
              onRetake: _reset,
            ),
          ],
          const SizedBox(height: 16),
          Text('Riwayat Gerakan Janin', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (_history.isEmpty)
            Text(
              'Belum ada sesi gerakan janin.',
              style: AppTypography.bodySmall,
            )
          else
            ..._history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const Icon(
                    Icons.child_care_rounded,
                    color: Color(0xFFDB2777),
                  ),
                  title: Text('${r.result['kick_count'] ?? 0} gerakan'),
                  subtitle: Text(
                    '${_statusLabel(r.result['status'])} • ${r.measuredAt.toString().substring(0, 16)}',
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  /// Menit dibulatkan seperti `Math.round` di web.
  int _elapsedMinutes() => max(1, (_elapsedSeconds / 60 + 0.5).floor());

  String _statusLabel(Object? status) => switch (status) {
    'reached' => 'Target 10 tercapai',
    'window_elapsed' => 'Kurang dari 10 dalam 2 jam',
    'stopped_early' => 'Dihentikan sebelum target',
    _ => '-',
  };
}
