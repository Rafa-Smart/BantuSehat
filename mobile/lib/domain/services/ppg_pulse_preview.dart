import '../entities/heart_rate_entity.dart';
import 'ppg_signal_processor.dart';

/// Taksiran BPM langsung untuk tampilan: memakai penaksir spektral yang sama
/// dengan hasil akhir pada jendela 10 dtk terakhir, diperbarui tiap ~1 dtk.
class PpgPulsePreview {
  static const int _windowMs = 10000;
  static const int _everyMs = 1000;

  final List<HeartRateSample> _window = [];
  int? _estimate;
  int? _lastAnalysisMs;

  void reset() {
    _window.clear();
    _estimate = null;
    _lastAnalysisMs = null;
  }

  int? add(HeartRateSample sample) {
    _window.add(sample);
    final cutoff = sample.timestampMs - _windowMs;
    while (_window.isNotEmpty && _window.first.timestampMs < cutoff) {
      _window.removeAt(0);
    }
    if (sample.timestampMs - (_lastAnalysisMs ?? sample.timestampMs) <
            _everyMs &&
        _lastAnalysisMs != null) {
      return null;
    }
    _lastAnalysisMs ??= sample.timestampMs;
    if (sample.timestampMs - _window.first.timestampMs < 6000) return null;
    _lastAnalysisMs = sample.timestampMs;
    final current = PpgSignalProcessor.estimateLiveBpm(_window);
    if (current == null) return null;
    return _estimate = ((_estimate ?? current) * 0.5 + current * 0.5).round();
  }
}
