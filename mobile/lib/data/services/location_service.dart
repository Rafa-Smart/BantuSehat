import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';

/// Posisi pengguna. [isFallback] true bila GPS/izin tidak tersedia.
class UserLocation {
  final double latitude;
  final double longitude;
  final bool isFallback;
  final bool isApproximate;
  final String? label;

  const UserLocation(
    this.latitude,
    this.longitude, {
    this.isFallback = false,
    this.isApproximate = false,
    this.label,
  });

  /// Sentinel only; callers must not send it as a real location.
  static const fallback = UserLocation(
    0,
    0,
    isFallback: true,
    label: 'Lokasi belum tersedia',
  );
}

class LocationService {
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
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.medium,
          timeLimit: Duration(seconds: 10),
        ),
      );
      return UserLocation(pos.latitude, pos.longitude);
    } catch (_) {
      return UserLocation.fallback;
    }
  }
}
