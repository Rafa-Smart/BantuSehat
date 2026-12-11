import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lottie/lottie.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('every onboarding animation is bundled and decodable', () async {
    const names = [
      'health_welcome.json',
      'doctor_patient.json',
      'document_scan.json',
      'emergency_ambulance.json',
      'privacy_security.json',
    ];

    for (final name in names) {
      final asset = 'assets/lottie/introduction/$name';
      final bytes = await rootBundle.load(asset);
      expect(bytes.lengthInBytes, greaterThan(0), reason: asset);
      final composition = await LottieComposition.fromByteData(bytes);
      expect(composition.duration, greaterThan(Duration.zero), reason: asset);
    }
  });
}
