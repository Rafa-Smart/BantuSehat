import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';

class FetalMovementScreen extends StatefulWidget {
  final HealtyAppState appState;

  const FetalMovementScreen({super.key, required this.appState});

  @override
  State<FetalMovementScreen> createState() => _FetalMovementScreenState();
}

class _FetalMovementScreenState extends State<FetalMovementScreen> {
  final _repo = ServiceLocator.healthMeasurementRepository();
  int _kicks = 0;
  DateTime? _startedAt;
  Timer? _ticker;
  int _elapsedSeconds = 0;
  bool _saving = false;
  List<HealthMeasurementEntity> _history = const [];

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
      final rows = await _repo.getHistory(instrumentId: 'fetal_movement', limit: 20);
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  void _recordKick() {
    if (_startedAt == null) {
      _startedAt = DateTime.now();
      _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted && _startedAt != null) {
          setState(() {
            _elapsedSeconds = DateTime.now().difference(_startedAt!).inSeconds;
          });
        }
      });
    }
    setState(() => _kicks += 1);
  }

  void _reset() {
    _ticker?.cancel();
    setState(() {
      _kicks = 0;
      _startedAt = null;
      _elapsedSeconds = 0;
    });
  }

  Future<void> _save() async {
    if (_kicks == 0) return;
    setState(() => _saving = true);
    try {
      final minutes = (_elapsedSeconds / 60.0).toStringAsFixed(1);
      final status = _kicks >= 10
          ? 'Target 10 gerakan tercapai ($minutes mnt)'
          : 'Tercatat $_kicks gerakan ($minutes mnt)';
      await _repo.save(
        HealthMeasurementEntity(
          id: generateUuidV4(),
          instrumentId: 'fetal_movement',
          sourceType: 'manual_entry',
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          protocolVersion: 'count-to-10-1.0',
          algorithmVersion: 'acog-count-to-10',
          result: {
            'kick_count': _kicks,
            'duration_seconds': _elapsedSeconds,
            'status': status,
          },
        ),
      );
      _reset();
      await _loadHistory();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Tersimpan: $status')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Gagal menyimpan: $e')));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final mins = (_elapsedSeconds ~/ 60).toString().padLeft(2, '0');
    final secs = (_elapsedSeconds % 60).toString().padLeft(2, '0');
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: AppBar(
        title: Text('Penghitung Gerakan Janin', style: AppTypography.titleLarge),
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
                Text('Metode Count-to-10 (Trimester 3)', style: AppTypography.titleMedium),
                const SizedBox(height: 6),
                Text(
                  'Ketuk tombol setiap kali merasakan gerakan janin hingga mencapai 10 gerakan.',
                  textAlign: TextAlign.center,
                  style: AppTypography.bodySmall,
                ),
                const SizedBox(height: 18),
                Text(
                  '$_kicks / 10',
                  style: const TextStyle(fontSize: 40, fontWeight: FontWeight.w900, color: Color(0xFF0F766E)),
                ),
                Text('Durasi: $mins:$secs', style: AppTypography.caption),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: _recordKick,
                    icon: const Icon(Icons.touch_app_rounded),
                    label: const Text('Catat 1 Gerakan Janin'),
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _reset,
                        child: const Text('Reset'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: FilledButton(
                        onPressed: (_kicks == 0 || _saving) ? null : _save,
                        child: Text(_saving ? 'Menyimpan...' : 'Simpan Sesi'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text('Riwayat Gerakan Janin', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (_history.isEmpty)
            Text('Belum ada sesi gerakan janin.', style: AppTypography.bodySmall)
          else
            ..._history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const Icon(Icons.child_care_rounded, color: Color(0xFFDB2777)),
                  title: Text('${r.result['kick_count'] ?? 0} gerakan'),
                  subtitle: Text('${r.result['status'] ?? ''} • ${r.measuredAt.toString().substring(0, 16)}'),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
