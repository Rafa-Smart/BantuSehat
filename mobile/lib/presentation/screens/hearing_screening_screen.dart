import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/hearing_screening_service.dart';
import '../state/healty_app_state.dart';

/// Skrining pendengaran pure-tone indikatif (tanpa kalibrasi dB HL, tanpa rekam mikrofon).
class HearingScreeningScreen extends StatefulWidget {
  final HealtyAppState appState;

  const HearingScreeningScreen({super.key, required this.appState});

  @override
  State<HearingScreeningScreen> createState() => _HearingScreeningScreenState();
}

class _HearingScreeningScreenState extends State<HearingScreeningScreen> {
  static const _audioChannel = MethodChannel('id.healty.mobile/audio_tone');

  bool _headphoneConfirmed = false;
  bool _quietRoomConfirmed = false;
  bool _started = false;
  int _earIndex = 0; // 0 right, 1 left, 2 done
  int _freqIndex = 0;
  int _levelIndex = 0; // starts at lowest safe level (0.06)
  bool _playing = false;

  final List<int> _rightHeardHz = [];
  final List<int> _leftHeardHz = [];
  bool _saving = false;
  String? _saveError;
  List<HealthMeasurementEntity> _history = const [];

  // Tinnitus screening state
  bool _hasTinnitus = false;
  int _tinnitusPitchHz = 4000;
  String _tinnitusEar = 'both';
  int _thiScore = 0;
  bool _tinnitusSaving = false;
  String? _tinnitusStatus;

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  @override
  void dispose() {
    _stopTone();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'hearing_screening',
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  Future<void> _playCurrentTone() async {
    final hz = hearingFrequenciesHz[_freqIndex];
    final ear = _earIndex == 0 ? 'right' : 'left';
    final amp = hearingRelativeLevels[_levelIndex];
    setState(() => _playing = true);
    try {
      await _audioChannel.invokeMethod('playTone', {
        'frequencyHz': hz,
        'ear': ear,
        'amplitude': amp,
        'durationMs': 800,
      });
    } catch (_) {
      // Safe fallback in unit tests or unsupported environments.
    } finally {
      if (mounted) {
        Future.delayed(const Duration(milliseconds: 850), () {
          if (mounted) setState(() => _playing = false);
        });
      }
    }
  }

  Future<void> _stopTone() async {
    try {
      await _audioChannel.invokeMethod('stopTone');
    } catch (_) {}
  }

  void _startTest() {
    setState(() {
      _started = true;
      _earIndex = 0;
      _freqIndex = 0;
      _levelIndex = 0;
      _rightHeardHz.clear();
      _leftHeardHz.clear();
      _saveError = null;
    });
  }

  Future<void> _recordResponse({required bool heard}) async {
    await _stopTone();
    final hz = hearingFrequenciesHz[_freqIndex];
    if (heard) {
      if (_earIndex == 0 && !_rightHeardHz.contains(hz)) {
        _rightHeardHz.add(hz);
      } else if (_earIndex == 1 && !_leftHeardHz.contains(hz)) {
        _leftHeardHz.add(hz);
      }
      await _advanceFrequency();
    } else if (_levelIndex + 1 < hearingRelativeLevels.length) {
      setState(() => _levelIndex += 1);
    } else {
      await _advanceFrequency();
    }
  }

  Future<void> _advanceFrequency() async {
    if (_freqIndex + 1 < hearingFrequenciesHz.length) {
      setState(() {
        _freqIndex += 1;
        _levelIndex = 0;
      });
      return;
    }
    if (_earIndex == 0) {
      setState(() {
        _earIndex = 1;
        _freqIndex = 0;
        _levelIndex = 0;
      });
      return;
    }
    setState(() => _earIndex = 2);
    await _saveResult();
  }

  Future<void> _saveResult() async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: 'hear-${DateTime.now().microsecondsSinceEpoch}',
          instrumentId: 'hearing_screening',
          sourceType: 'pure_tone_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'pure-tone-uncalibrated-0.1',
          algorithmVersion: 'hearing-screen-0.1',
          result: {
            'right_heard_hz': List<int>.from(_rightHeardHz),
            'left_heard_hz': List<int>.from(_leftHeardHz),
            'calibrated': false,
          },
          metadata: {
            'platform': 'android',
            'quiet_room_confirmed': _quietRoomConfirmed,
            'headphone_confirmed': _headphoneConfirmed,
          },
        ),
      );
      await _loadHistory();
    } catch (e) {
      if (mounted) {
        setState(() => _saveError = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _playTinnitusMatch() async {
    try {
      await _audioChannel.invokeMethod('playTone', {
        'frequencyHz': _tinnitusPitchHz,
        'ear': _tinnitusEar == 'left' ? 'left' : 'right',
        'amplitude': 0.14,
        'durationMs': 900,
      });
    } catch (_) {}
  }

  Future<void> _saveTinnitus() async {
    setState(() {
      _tinnitusSaving = true;
      _tinnitusStatus = null;
    });
    widget.appState.attachScanToJourney(
      tab: 'tinnitus_screening',
      label: _hasTinnitus
          ? 'Tinnitus: $_tinnitusPitchHz Hz ($_tinnitusEar, THI $_thiScore)'
          : 'Tinnitus: tidak ada keluhan',
    );
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: 'tin_${DateTime.now().microsecondsSinceEpoch}',
          instrumentId: 'tinnitus_screening',
          sourceType: 'tinnitus_matching',
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          result: {
            'has_tinnitus': _hasTinnitus,
            if (_hasTinnitus) 'matched_hz': _tinnitusPitchHz,
            if (_hasTinnitus) 'ear_side': _tinnitusEar,
            if (_hasTinnitus) 'thi_score': _thiScore,
          },
          metadata: const {
            'platform': 'android',
            'calibrated': false,
          },
        ),
      );
      if (mounted) {
        setState(() => _tinnitusStatus = 'Hasil skrining tinnitus tersimpan.');
      }
    } catch (e) {
      if (mounted) {
        setState(() => _tinnitusStatus = 'Gagal menyimpan: $e');
      }
    } finally {
      if (mounted) setState(() => _tinnitusSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final currentHz = _earIndex < 2 ? hearingFrequenciesHz[_freqIndex] : 0;
    final levelLabel = ['Pelan', 'Sedang', 'Jelas'][_levelIndex];

    return Scaffold(
      appBar: AppBar(title: const Text('Skrining Pendengaran (Indikatif)')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Skrining Nada Murni (Pure-Tone)', style: AppTypography.titleMedium),
                const SizedBox(height: 6),
                Text(
                  'Menggunakan earphone/headphone untuk memeriksa apakah nada 500–4000 Hz terdengar pada level relatif aman. '
                  'Tidak terkalibrasi (bukan dB HL), bukan audiometri klinis, dan bukan alat diagnosis.',
                  style: AppTypography.bodyMedium,
                ),
                const SizedBox(height: 8),
                Text(
                  'Keamanan volume: atur volume perangkat sekitar 40–50% sebelum mulai. Lepas earphone bila terasa tidak nyaman.',
                  style: AppTypography.caption.copyWith(color: AppColors.navy800),
                ),
                const SizedBox(height: 10),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _headphoneConfirmed,
                  onChanged: _started ? null : (v) => setState(() => _headphoneConfirmed = v ?? false),
                  title: const Text('Saya memakai earphone/headphone kiri & kanan dengan benar'),
                ),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _quietRoomConfirmed,
                  onChanged: _started ? null : (v) => setState(() => _quietRoomConfirmed = v ?? false),
                  title: const Text('Saya berada di ruangan yang relatif tenang'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (!_started)
            FilledButton.icon(
              onPressed: (_headphoneConfirmed && _quietRoomConfirmed) ? _startTest : null,
              icon: const Icon(Icons.hearing_rounded),
              label: const Text('Mulai Skrining Telinga Kanan'),
            )
          else if (_earIndex < 2)
            FrostedGlassCard(
              child: Column(
                children: [
                  Text(
                    _earIndex == 0
                        ? 'Langkah 1/2 · Telinga Kanan'
                        : 'Langkah 2/2 · Telinga Kiri',
                    style: AppTypography.titleMedium,
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Frekuensi $currentHz Hz · Level relatif: $levelLabel (${_levelIndex + 1}/3)',
                    style: AppTypography.bodyMedium,
                  ),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    onPressed: _playing ? null : _playCurrentTone,
                    icon: Icon(_playing ? Icons.volume_up_rounded : Icons.play_arrow_rounded),
                    label: Text(_playing ? 'Memutar Nada...' : 'Putar Nada $currentHz Hz'),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () => _recordResponse(heard: false),
                          child: const Text('Tidak Terdengar'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: FilledButton(
                          onPressed: () => _recordResponse(heard: true),
                          child: const Text('Terdengar'),
                        ),
                      ),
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
                  Text('Hasil Indikatif Skrining Pendengaran', style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  Text(
                    summarizeHearingOutcome(
                      rightHeardHz: _rightHeardHz,
                      leftHeardHz: _leftHeardHz,
                    ),
                    style: AppTypography.bodyMedium,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Telinga kanan terdengar: ${_rightHeardHz.isEmpty ? "tidak ada" : "${_rightHeardHz.join(", ")} Hz"}',
                    style: AppTypography.caption,
                  ),
                  Text(
                    'Telinga kiri terdengar: ${_leftHeardHz.isEmpty ? "tidak ada" : "${_leftHeardHz.join(", ")} Hz"}',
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
                  OutlinedButton(onPressed: _startTest, child: const Text('Ulangi Skrining')),
                ],
              ),
            ),
          const SizedBox(height: 20),
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Skrining Tinnitus & THI Singkat', style: AppTypography.titleMedium),
                const SizedBox(height: 6),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Mengalami telinga berdenging (tinnitus)'),
                  value: _hasTinnitus,
                  onChanged: (v) => setState(() => _hasTinnitus = v),
                ),
                if (_hasTinnitus) ...[
                  Text('Frekuensi nada mirip dengingan: $_tinnitusPitchHz Hz',
                      style: AppTypography.caption),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final hz in tinnitusPitchPresetsHz)
                        ChoiceChip(
                          label: Text('$hz Hz'),
                          selected: _tinnitusPitchHz == hz,
                          onSelected: (_) => setState(() => _tinnitusPitchHz = hz),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: [
                      for (final side in ['right', 'left', 'both'])
                        ChoiceChip(
                          label: Text(side == 'right'
                              ? 'Kanan'
                              : (side == 'left' ? 'Kiri' : 'Keduanya')),
                          selected: _tinnitusEar == side,
                          onSelected: (_) => setState(() => _tinnitusEar = side),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: _playTinnitusMatch,
                    icon: const Icon(Icons.volume_up_rounded),
                    label: const Text('Putar Nada Pembanding'),
                  ),
                  const SizedBox(height: 8),
                  Text('Skor gangguan harian (THI singkat, 0–24): $_thiScore',
                      style: AppTypography.caption),
                  Slider(
                    value: _thiScore.toDouble(),
                    min: 0,
                    max: 24,
                    divisions: 12,
                    label: '$_thiScore',
                    onChanged: (v) => setState(() => _thiScore = v.round()),
                  ),
                ],
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: _tinnitusSaving ? null : _saveTinnitus,
                  child: const Text('Simpan Skrining Tinnitus'),
                ),
                if (_tinnitusStatus != null) ...[
                  const SizedBox(height: 6),
                  Text(_tinnitusStatus!, style: AppTypography.caption),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Riwayat Skrining Pendengaran', style: AppTypography.titleMedium),
                const SizedBox(height: 8),
                if (_history.isEmpty)
                  Text('Belum ada riwayat skrining pendengaran.', style: AppTypography.caption)
                else
                  for (final item in _history.take(5))
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        'Kanan: ${(item.result['right_heard_hz'] as List?)?.length ?? 0}/4 · '
                        'Kiri: ${(item.result['left_heard_hz'] as List?)?.length ?? 0}/4 frekuensi',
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
