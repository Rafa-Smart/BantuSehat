import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';

import '../../domain/entities/user_location.dart';
import '../../domain/repositories/i_location_service.dart';

export '../../domain/entities/user_location.dart';

/// Akurasi di atas ini dianggap perkiraan (sama dengan web).
const approximateAccuracyMeters = 500.0;

/// Akurasi yang dianggap cukup tepat untuk berhenti memantau.
const _goodEnoughMeters = 100.0;

/// Bacaan lebih kasar dari ini (Wi-Fi/seluler) tidak dipakai karena bisa meleset puluhan km.
const _maxUsableMeters = 3000.0;

class LocationService implements ILocationService {
  const LocationService({this.preferPrecise = false});

  final bool preferPrecise;

  @override
  Future<UserLocation> getCurrent() async {
    // Di lingkungan unit/widget test, platform channel geolocator tidak terhubung
    if (!kIsWeb && Platform.environment.containsKey('FLUTTER_TEST')) {
      return UserLocation.fallback;
    }
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        return UserLocation.fallback;
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return UserLocation.fallback;
      }
      var pos = await Geolocator.getCurrentPosition(
        locationSettings: LocationSettings(
          accuracy: preferPrecise
              ? LocationAccuracy.high
              : LocationAccuracy.medium,
          timeLimit: Duration(seconds: preferPrecise ? 12 : 10),
        ),
      );
      if (preferPrecise && pos.accuracy > _goodEnoughMeters) {
        pos = await _refine(pos);
      }
      if (pos.accuracy > _maxUsableMeters) {
        return UserLocation.fallback;
      }
      return UserLocation(
        pos.latitude,
        pos.longitude,
        isApproximate: pos.accuracy >= approximateAccuracyMeters,
        accuracyMeters: pos.accuracy,
      );
    } catch (_) {
      return UserLocation.fallback;
    }
  }

  /// Pembacaan pertama sering kasar (Wi-Fi/seluler, bisa meleset ke kota lain): pantau
  /// beberapa detik dan pakai yang paling akurat.
  Future<Position> _refine(Position first) async {
    var best = first;
    try {
      await Geolocator.getPositionStream(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.best,
            ),
          )
          .firstWhere((p) {
            if (p.accuracy < best.accuracy) best = p;
            return best.accuracy <= _goodEnoughMeters;
          })
          .timeout(const Duration(seconds: 12));
    } catch (_) {
      // Waktu habis atau stream gagal: pakai pembacaan terbaik sejauh ini.
    }
    return best;
  }
}
