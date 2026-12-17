import '../entities/heart_rate_entity.dart';
import 'ppg_signal_processor.dart';

/// Short-window estimate for live feedback and the existing consistency check.
class PpgPulsePreview {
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
    if (_window.length > 50) _window.removeAt(0);
    if (_window.length < 50 ||
        sample.timestampMs - (_lastAnalysisMs ?? 0) < 180) {
      return null;
    }
    _lastAnalysisMs = sample.timestampMs;
    var total = 0.0;
    var maximum = 0.0;
    for (final point in _window) {
      total += point.redIntensity;
      if (point.redIntensity > maximum) maximum = point.redIntensity;
    }
    final threshold = (maximum + total / _window.length) / 2;
    int? previous;
    var rates = 0.0;
    var intervals = 0;
    for (var i = 1; i < _window.length; i++) {
      if (_window[i - 1].redIntensity >= threshold ||
          _window[i].redIntensity <= threshold) {
        continue;
      }
      final now = _window[i].timestampMs;
      if (previous != null) {
        final interval = now - previous;
        if (interval >= PpgSignalProcessor.minRrIntervalMs &&
            interval <= PpgSignalProcessor.maxRrIntervalMs) {
          rates += 60000 / interval;
          intervals++;
        }
      }
      previous = now;
    }
    if (intervals == 0) return null;
    final current = rates / intervals;
    return _estimate = ((_estimate ?? current) * 0.65 + current * 0.35).round();
  }
}
