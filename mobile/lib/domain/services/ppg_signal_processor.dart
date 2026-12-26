import 'dart:typed_data';

import '../entities/heart_rate_entity.dart';
import 'ppg_dsp.dart';

class PpgAnalysisOutput {
  final bool isValid;
  final int? bpm;
  final PpgSignalQuality quality;
  final double confidenceScore;
  final List<double> filteredWaveform;
  final String? rejectionReason;

  const PpgAnalysisOutput({
    required this.isValid,
    this.bpm,
    required this.quality,
    required this.confidenceScore,
    this.filteredWaveform = const [],
    this.rejectionReason,
  });
}

/// Pure-Dart DSP pipeline for fingertip Contact PPG heart rate estimation.
/// No Flutter UI or camera plugin dependencies so it is 100% unit-testable.
class PpgSignalProcessor {
  static const int minBpm = 42;
  static const int maxBpm = 210;
  static const int minRrIntervalMs = 285; // ~210 BPM
  static const int maxRrIntervalMs = 1450; // ~41 BPM
  static const double minAcceptableSqi = 0.50;

  /// Evaluates whether a fingertip covers the rear camera + flash LED.
  /// Under torch illumination through skin/capillaries, red channel is bright
  /// and dominates green/blue channels.
  static HeartRateFrameStats evaluateRgbStats({
    required double redAvg,
    required double greenAvg,
    required double blueAvg,
  }) {
    final detected =
        redAvg >= 110.0 && redAvg > greenAvg * 1.25 && redAvg > blueAvg * 1.35;
    return HeartRateFrameStats(
      redAverage: redAvg,
      greenAverage: greenAvg,
      blueAverage: blueAvg,
      fingerDetected: detected,
    );
  }

  /// Extracts center-ROI average R/G/B from Android YUV420 planes using ITU-R BT.601.
  static HeartRateFrameStats extractStatsFromYuv420({
    required int width,
    required int height,
    required Uint8List yBytes,
    required Uint8List uBytes,
    required Uint8List vBytes,
    required int yRowStride,
    required int uvRowStride,
    required int uvPixelStride,
  }) {
    if (width <= 0 || height <= 0 || yBytes.isEmpty) {
      return const HeartRateFrameStats(
        redAverage: 0,
        greenAverage: 0,
        blueAverage: 0,
        fingerDetected: false,
      );
    }

    final startX = (width * 0.25).floor();
    final endX = (width * 0.75).ceil().clamp(1, width);
    final startY = (height * 0.25).floor();
    final endY = (height * 0.75).ceil().clamp(1, height);
    const step = 4;

    var rSum = 0.0;
    var gSum = 0.0;
    var bSum = 0.0;
    var count = 0;

    for (var y = startY; y < endY; y += step) {
      for (var x = startX; x < endX; x += step) {
        final yIndex = y * yRowStride + x;
        final uvIndex = (y >> 1) * uvRowStride + (x >> 1) * uvPixelStride;
        if (yIndex >= yBytes.length ||
            uvIndex >= uBytes.length ||
            uvIndex >= vBytes.length) {
          continue;
        }
        final yp = yBytes[yIndex].toDouble();
        final up = uBytes[uvIndex].toDouble() - 128.0;
        final vp = vBytes[uvIndex].toDouble() - 128.0;

        final r = (yp + 1.402 * vp).clamp(0.0, 255.0);
        final g = (yp - 0.344136 * up - 0.714136 * vp).clamp(0.0, 255.0);
        final b = (yp + 1.772 * up).clamp(0.0, 255.0);

        rSum += r;
        gSum += g;
        bSum += b;
        count++;
      }
    }

    if (count == 0) {
      return const HeartRateFrameStats(
        redAverage: 0,
        greenAverage: 0,
        blueAverage: 0,
        fingerDetected: false,
      );
    }

    return evaluateRgbStats(
      redAvg: rSum / count,
      greenAvg: gSum / count,
      blueAvg: bSum / count,
    );
  }

  /// Extracts center-ROI average R/G/B from BGRA8888 (iOS/macOS).
  static HeartRateFrameStats extractStatsFromBgra8888({
    required int width,
    required int height,
    required Uint8List bytes,
    required int bytesPerRow,
  }) {
    if (width <= 0 || height <= 0 || bytes.isEmpty) {
      return const HeartRateFrameStats(
        redAverage: 0,
        greenAverage: 0,
        blueAverage: 0,
        fingerDetected: false,
      );
    }

    final startX = (width * 0.25).floor();
    final endX = (width * 0.75).ceil().clamp(1, width);
    final startY = (height * 0.25).floor();
    final endY = (height * 0.75).ceil().clamp(1, height);
    const step = 4;

    var rSum = 0.0;
    var gSum = 0.0;
    var bSum = 0.0;
    var count = 0;

    for (var y = startY; y < endY; y += step) {
      for (var x = startX; x < endX; x += step) {
        final idx = y * bytesPerRow + x * 4;
        if (idx + 2 >= bytes.length) continue;
        bSum += bytes[idx];
        gSum += bytes[idx + 1];
        rSum += bytes[idx + 2];
        count++;
      }
    }

    if (count == 0) {
      return const HeartRateFrameStats(
        redAverage: 0,
        greenAverage: 0,
        blueAverage: 0,
        fingerDetected: false,
      );
    }

    return evaluateRgbStats(
      redAvg: rSum / count,
      greenAvg: gSum / count,
      blueAvg: bSum / count,
    );
  }

  /// Menyaring sampel merah mentah lalu menaksir BPM + indeks kualitas sinyal (SQI).
  ///
  /// Jalur: resample seragam → bandpass zero-phase 0,55–3,6 Hz → taksiran spektral
  /// (tahan takik dikrotik) → pengukuran interval puncak sebagai penyempurna.
  static PpgAnalysisOutput analyzeSamples(List<HeartRateSample> samples) {
    if (samples.length < 120) {
      return _reject(
        'Sampel terlalu sedikit. Tahan jari selama minimal 15 detik.',
        0.0,
      );
    }
    final durationMs = samples.last.timestampMs - samples.first.timestampMs;
    if (durationMs < 8000) {
      return _reject('Durasi perekaman terlalu singkat.', 0.0);
    }

    final band = PpgDsp.bandpass(PpgDsp.resampleUniform(samples));
    final trim = PpgDsp.fs.round(); // buang 1 dtk tepi: transien filter
    if (band.length <= trim * 2 + 150) {
      return _reject('Durasi perekaman terlalu singkat.', 0.0);
    }
    final filtered = band.sublist(trim, band.length - trim);
    final sd = PpgDsp.stdDev(filtered);
    if (sd < 0.05) {
      return _reject(
        'Denyut tidak terbaca. Pastikan jari menutupi kamera & flash tanpa menekan terlalu keras.',
        0.1,
        filtered,
      );
    }

    final power = PpgDsp.spectrum(filtered);
    var spectralBpm = PpgDsp.dominantBpm(power);
    var concentration = PpgDsp.concentration(power, spectralBpm);
    // Artefak sesaat (auto-exposure, jari bergeser) jangan menghukum seluruh
    // rekaman: pakai jendela 8 dtk terbersih bila jauh lebih bersih.
    final windows = _windowStats(filtered);
    if (windows.concentration > concentration + 0.08) {
      concentration = windows.concentration;
      spectralBpm = windows.bpm;
    }

    final period = PpgDsp.fs * 60 / spectralBpm;
    final peaks = PpgDsp.peaks(filtered, (period * 0.6).round(), sd * 0.15);
    final rr = <double>[
      for (var i = 1; i < peaks.length; i++)
        (peaks[i] - peaks[i - 1]) * 1000 / PpgDsp.fs,
    ];
    final expected = 60000 / spectralBpm;
    final clean = rr
        .where((v) => (v - expected).abs() <= expected * 0.25)
        .toList();
    final retention = rr.isEmpty ? 0.0 : clean.length / rr.length;

    var bpm = spectralBpm;
    var cv = 0.25;
    if (clean.length >= 5) {
      final mean = clean.reduce((a, b) => a + b) / clean.length;
      final peakBpm = 60000 / mean;
      cv = PpgDsp.stdDev(clean) / mean;
      if ((peakBpm - spectralBpm).abs() <= spectralBpm * 0.06) bpm = peakBpm;
    }
    final result = bpm.round();
    final acf = PpgDsp.autocorr(filtered, (period).round()).clamp(0.0, 1.0);
    final windowSpread = windows.spread;

    final stability = (1.0 - cv * 2.0).clamp(0.0, 1.0);
    final sqi =
        (concentration * 0.45 +
                retention * stability * 0.25 +
                acf * 0.20 +
                (1.0 - windowSpread / 15.0).clamp(0.0, 1.0) * 0.10)
            .clamp(0.0, 1.0);

    final quality = sqi >= 0.66
        ? PpgSignalQuality.good
        : (sqi >= 0.44 ? PpgSignalQuality.fair : PpgSignalQuality.poor);

    if (result < minBpm || result > maxBpm) {
      return _reject(
        'Hasil $result bpm di luar rentang yang dapat diukur kamera ($minBpm–$maxBpm). Ulangi dengan jari diam; bila angka tetap sama dan Anda merasa tidak sehat, periksa nadi manual atau ke tenaga kesehatan.',
        0.3,
        filtered,
      );
    }
    if (sqi < 0.44 || concentration < 0.30 || windowSpread > 18) {
      return _reject(
        'Kualitas sinyal belum mencukupi (${(sqi * 100).round()}%). Pastikan jari menutup lensa & flash, diam, dan tidak menekan terlalu keras.',
        sqi,
        filtered,
        quality,
      );
    }
    return PpgAnalysisOutput(
      isValid: true,
      bpm: result,
      quality: quality,
      confidenceScore: sqi,
      filteredWaveform: filtered,
    );
  }

  /// Taksiran cepat untuk tampilan langsung: sama dengan analisis penuh, tanpa
  /// syarat durasi 8 dtk (butuh ≥ 6 dtk data).
  static int? estimateLiveBpm(List<HeartRateSample> window) {
    if (window.length < 90) return null;
    final span = window.last.timestampMs - window.first.timestampMs;
    if (span < 6000) return null;
    final band = PpgDsp.bandpass(PpgDsp.resampleUniform(window));
    final trim = PpgDsp.fs.round() ~/ 2;
    if (band.length <= trim * 2 + 60) return null;
    final filtered = band.sublist(trim, band.length - trim);
    if (PpgDsp.stdDev(filtered) < 0.05) return null;
    final power = PpgDsp.spectrum(filtered);
    final bpm = PpgDsp.dominantBpm(power);
    if (PpgDsp.concentration(power, bpm) < 0.30) return null;
    final rounded = bpm.round();
    return rounded < minBpm || rounded > maxBpm ? null : rounded;
  }

  /// Statistik jendela 8 dtk: jendela terbersih, plus sebaran BPM antar-jendela yang
  /// cukup bersih (konsistensi sepanjang rekaman).
  static ({double bpm, double concentration, double spread}) _windowStats(
    List<double> x,
  ) {
    final w = (PpgDsp.fs * 10).round();
    final stride = PpgDsp.fs.round();
    final bpms = <double>[];
    final concs = <double>[];
    for (var start = 0; start + w <= x.length; start += stride) {
      final power = PpgDsp.spectrum(x.sublist(start, start + w));
      final bpm = PpgDsp.dominantBpm(power);
      bpms.add(bpm);
      concs.add(PpgDsp.concentration(power, bpm));
    }
    if (bpms.isEmpty) return (bpm: 0, concentration: 0, spread: 0);
    var best = 0;
    for (var i = 1; i < concs.length; i++) {
      if (concs[i] > concs[best]) best = i;
    }
    final good = <double>[
      for (var i = 0; i < bpms.length; i++)
        if (concs[i] >= concs[best] * 0.8) bpms[i],
    ]..sort();
    return (
      bpm: bpms[best],
      concentration: concs[best],
      spread: good.last - good.first,
    );
  }

  static PpgAnalysisOutput _reject(
    String reason,
    double confidence, [
    List<double> waveform = const [],
    PpgSignalQuality quality = PpgSignalQuality.poor,
  ]) => PpgAnalysisOutput(
    isValid: false,
    quality: quality,
    confidenceScore: confidence,
    filteredWaveform: waveform,
    rejectionReason: reason,
  );
}
