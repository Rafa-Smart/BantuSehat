import 'dart:math' as math;

import '../entities/heart_rate_entity.dart';

/// Primitif DSP murni untuk PPG jari (tanpa Flutter) agar 100% bisa diuji unit.
class PpgDsp {
  PpgDsp._();

  static const double fs = 30.0;

  /// Resample ke grid waktu seragam [fs] Hz (interpolasi linear) sehingga jitter
  /// frame kamera tidak merusak filter maupun estimasi frekuensi.
  static List<double> resampleUniform(List<HeartRateSample> samples) {
    final t0 = samples.first.timestampMs.toDouble();
    final total = (samples.last.timestampMs - t0) / 1000.0;
    final n = (total * fs).floor();
    final out = List<double>.filled(n, 0);
    var j = 0;
    for (var i = 0; i < n; i++) {
      final target = t0 + i * 1000.0 / fs;
      while (j < samples.length - 2 && samples[j + 1].timestampMs <= target) {
        j++;
      }
      final a = samples[j];
      final b = samples[j + 1];
      final span = (b.timestampMs - a.timestampMs).toDouble();
      final w = span <= 0
          ? 0.0
          : ((target - a.timestampMs) / span).clamp(0.0, 1.0);
      out[i] = a.redIntensity + (b.redIntensity - a.redIntensity) * w;
    }
    return out;
  }

  /// Bandpass Butterworth orde-2 HP + LP, dijalankan maju-mundur (zero-phase).
  static List<double> bandpass(
    List<double> x, {
    double lowHz = 0.45,
    double highHz = 3.6,
  }) {
    final mean = x.reduce((a, b) => a + b) / x.length;
    var y = [for (final v in x) v - mean];
    y = _filtfilt(y, _biquad(lowHz, highPass: true));
    y = _filtfilt(y, _biquad(highHz, highPass: false));
    return _clipOutliers(y);
  }

  /// Buang artefak sesaat (auto-exposure, jari bergeser): bagian yang energinya
  /// > 2x median dipotong ke nol, sisanya dibatasi pada ±3,2 sigma robust (MAD).
  static List<double> _clipOutliers(List<double> y) {
    final n = y.length;
    final win = fs.round();
    final env = List<double>.filled(n, 0);
    var acc = 0.0;
    for (var i = 0; i < n; i++) {
      acc += y[i] * y[i];
      if (i >= win) acc -= y[i - win] * y[i - win];
      env[i] = math.sqrt(math.max(0, acc) / math.min(i + 1, win));
    }
    // Amplop dihitung kausal; geser setengah jendela agar sejajar dengan sampel.
    final aligned = [
      for (var i = 0; i < n; i++) env[math.min(n - 1, i + win ~/ 2)],
    ];
    final sorted = [...aligned]..sort();
    final med = sorted[n ~/ 2];
    final gated = [
      for (var i = 0; i < n; i++)
        (med > 0 && aligned[i] > med * 2.0) ? 0.0 : y[i],
    ];
    final abs = [for (final v in gated) v.abs()]..sort();
    final sigma = abs[n ~/ 2] * 1.4826;
    if (sigma <= 0) return gated;
    final limit = sigma * 3.2;
    return [for (final v in gated) v.clamp(-limit, limit)];
  }

  static List<double> _biquad(double f, {required bool highPass}) {
    final w0 = 2 * math.pi * f / fs;
    final alpha = math.sin(w0) / (2 * math.sqrt1_2);
    final c = math.cos(w0);
    final a0 = 1 + alpha;
    final b0 = highPass ? (1 + c) / 2 : (1 - c) / 2;
    final b1 = highPass ? -(1 + c) : (1 - c);
    return [b0 / a0, b1 / a0, b0 / a0, -2 * c / a0, (1 - alpha) / a0];
  }

  static List<double> _filtfilt(List<double> x, List<double> k) {
    final forward = _apply(x, k);
    final reversed = _apply(forward.reversed.toList(growable: false), k);
    return reversed.reversed.toList(growable: false);
  }

  static List<double> _apply(List<double> x, List<double> k) {
    final out = List<double>.filled(x.length, 0);
    var x1 = x.isEmpty ? 0.0 : x[0], x2 = x1, y1 = 0.0, y2 = 0.0;
    for (var i = 0; i < x.length; i++) {
      final y = k[0] * x[i] + k[1] * x1 + k[2] * x2 - k[3] * y1 - k[4] * y2;
      x2 = x1;
      x1 = x[i];
      y2 = y1;
      y1 = y;
      out[i] = y;
    }
    return out;
  }

  /// Daya spektrum (jendela Hann) pada [bpmFrom]..[bpmTo] dengan langkah 0,5 bpm.
  static List<double> spectrum(
    List<double> x, {
    double bpmFrom = 40,
    double bpmTo = 215,
  }) {
    final n = x.length;
    final win = [
      for (var i = 0; i < n; i++)
        0.5 - 0.5 * math.cos(2 * math.pi * i / (n - 1)),
    ];
    final steps = ((bpmTo - bpmFrom) * 2).round() + 1;
    final out = List<double>.filled(steps, 0);
    for (var s = 0; s < steps; s++) {
      final w = 2 * math.pi * ((bpmFrom + s * 0.5) / 60.0) / fs;
      var re = 0.0, im = 0.0;
      for (var i = 0; i < n; i++) {
        final v = x[i] * win[i];
        re += v * math.cos(w * i);
        im -= v * math.sin(w * i);
      }
      out[s] = re * re + im * im;
    }
    return out;
  }

  static double bpmAt(int index, {double bpmFrom = 40}) =>
      bpmFrom + index * 0.5;

  /// Puncak spektrum dominan; menurunkan oktaf bila itu harmonik ke-2 (takik
  /// dikrotik) dan frekuensi dasarnya ikut kuat.
  static double dominantBpm(List<double> power) {
    var best = 0;
    for (var i = 1; i < power.length; i++) {
      if (power[i] > power[best]) best = i;
    }
    final half = ((bpmAt(best) / 2) - 40) * 2;
    if (bpmAt(best) / 2 >= 48) {
      final hi = half.round();
      var local = 0.0;
      for (
        var i = math.max(0, hi - 3);
        i <= math.min(power.length - 1, hi + 3);
        i++
      ) {
        local = math.max(local, power[i]);
      }
      if (local >= 0.40 * power[best]) {
        var sub = math.max(0, hi - 3);
        for (var i = sub; i <= math.min(power.length - 1, hi + 3); i++) {
          if (power[i] > power[sub]) sub = i;
        }
        best = sub;
      }
    }
    return bpmAt(best);
  }

  /// Rasio daya di sekitar [bpm] dan harmoniknya terhadap total daya pita jantung.
  static double concentration(List<double> power, double bpm) {
    var total = 0.0;
    for (final p in power) {
      total += p;
    }
    if (total <= 0) return 0;
    var near = 0.0;
    for (final h in [1, 2]) {
      final c = ((bpm * h) - 40) * 2;
      for (var i = c.round() - 5; i <= c.round() + 5; i++) {
        if (i >= 0 && i < power.length) near += power[i];
      }
    }
    return (near / total).clamp(0.0, 1.0);
  }

  /// Indeks puncak lokal dengan jarak minimum [minGap] sampel; yang lebih tinggi menang.
  static List<int> peaks(List<double> x, int minGap, double minHeight) {
    final out = <int>[];
    for (var i = 1; i < x.length - 1; i++) {
      if (x[i] < minHeight || x[i] < x[i - 1] || x[i] <= x[i + 1]) continue;
      if (out.isNotEmpty && i - out.last < minGap) {
        if (x[i] > x[out.last]) out[out.length - 1] = i;
        continue;
      }
      out.add(i);
    }
    return out;
  }

  static double stdDev(List<double> v) {
    if (v.isEmpty) return 0;
    final m = v.reduce((a, b) => a + b) / v.length;
    return math.sqrt(
      v.map((e) => (e - m) * (e - m)).reduce((a, b) => a + b) / v.length,
    );
  }

  static double autocorr(List<double> x, int lag) {
    if (lag <= 0 || lag >= x.length - 1) return 0;
    var num = 0.0, a = 0.0, b = 0.0;
    for (var i = 0; i < x.length - lag; i++) {
      num += x[i] * x[i + lag];
      a += x[i] * x[i];
      b += x[i + lag] * x[i + lag];
    }
    final den = math.sqrt(a * b);
    return den > 0 ? num / den : 0;
  }
}
