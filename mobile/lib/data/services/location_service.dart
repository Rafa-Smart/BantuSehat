import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';

import '../../domain/entities/user_location.dart';
import '../../domain/repositories/i_location_service.dart';

export '../../domain/entities/user_location.dart';

/// Akurasi di atas ini dianggap perkiraan (sama dengan web).
const approximateAccuracyMeters = 500.0;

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
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: LocationSettings(
          accuracy: preferPrecise
              ? LocationAccuracy.high
              : LocationAccuracy.medium,
          timeLimit: Duration(seconds: preferPrecise ? 12 : 10),
        ),
      );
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
}
