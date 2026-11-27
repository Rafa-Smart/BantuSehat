// Shared physical display calibration store (85.6 mm standard credit-card reference).
// Persists logical pixelsPerMm locally across vision tests using path_provider without extra packages.

import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';

class DisplayCalibrationData {
  final double pixelsPerMm;
  final DateTime calibratedAt;

  const DisplayCalibrationData({
    required this.pixelsPerMm,
    required this.calibratedAt,
  });

  Map<String, dynamic> toJson() => {
    'pixels_per_mm': pixelsPerMm,
    'calibrated_at': calibratedAt.toUtc().toIso8601String(),
  };

  static DisplayCalibrationData? fromJson(Map<String, dynamic> map) {
    final ppm = map['pixels_per_mm'];
    final ts = map['calibrated_at'];
    if (ppm is! num || !ppm.isFinite || ppm < 1.5 || ppm > 30.0) return null;
    final parsedDate = ts is String ? DateTime.tryParse(ts) : null;
    return DisplayCalibrationData(
      pixelsPerMm: ppm.toDouble(),
      calibratedAt: parsedDate ?? DateTime.now().toUtc(),
    );
  }
}

class DisplayCalibrationStore {
  static const double referenceCardWidthMm = 85.6;
  static DisplayCalibrationData? _cached;

  static DisplayCalibrationData? get cached => _cached;

  static Future<File?> _resolveFile() async {
    try {
      final dir = await getApplicationDocumentsDirectory();
      return File('${dir.path}/healty_display_calibration_v1.json');
    } catch (_) {
      return null;
    }
  }

  static Future<DisplayCalibrationData?> load() async {
    if (_cached != null) return _cached;
    try {
      final file = await _resolveFile();
      if (file == null || !await file.exists()) return null;
      final raw = await file.readAsString();
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) {
        _cached = DisplayCalibrationData.fromJson(decoded);
        return _cached;
      }
    } catch (_) {
      // Safe fallback in headless tests or restricted storage environments.
    }
    return _cached;
  }

  static Future<DisplayCalibrationData> save(double pixelsPerMm) async {
    final safePpm = pixelsPerMm.clamp(1.5, 30.0).toDouble();
    final data = DisplayCalibrationData(
      pixelsPerMm: safePpm,
      calibratedAt: DateTime.now().toUtc(),
    );
    _cached = data;
    try {
      final file = await _resolveFile();
      if (file != null) {
        await file.writeAsString(jsonEncode(data.toJson()));
      }
    } catch (_) {
      // In-memory cache remains active even if disk write fails.
    }
    return data;
  }

  static Future<void> clear() async {
    _cached = null;
    try {
      final file = await _resolveFile();
      if (file != null && await file.exists()) {
        await file.delete();
      }
    } catch (_) {}
  }
}
