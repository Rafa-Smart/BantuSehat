import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';

import '../../domain/entities/user_location.dart';
import '../../domain/repositories/i_location_service.dart';

export '../../domain/entities/user_location.dart';

class LocationService implements ILocationService {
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
