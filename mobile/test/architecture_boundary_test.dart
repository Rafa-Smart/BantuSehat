import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/di/service_locator.dart';
import 'package:healty_mobile/data/datasources/local_emergency_datasource.dart';
import 'package:healty_mobile/data/repositories/emergency_sos_repository_impl.dart';
import 'package:healty_mobile/data/repositories/server_health_repository_impl.dart';
import 'package:healty_mobile/domain/entities/emergency_ice_profile_entity.dart';
import 'package:healty_mobile/domain/repositories/i_emergency_sos_repository.dart';
import 'package:healty_mobile/domain/repositories/i_server_health_repository.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

Directory _resolveLibDir() {
  final direct = Directory('lib');
  if (direct.existsSync()) return direct;
  final nested = Directory('mobile/lib');
  if (nested.existsSync()) return nested;
  throw StateError('Unable to locate mobile/lib directory from ${Directory.current.path}');
}

List<File> _dartFilesIn(Directory dir) {
  if (!dir.existsSync()) return const [];
  return dir
      .listSync(recursive: true)
      .whereType<File>()
      .where((f) => f.path.endsWith('.dart'))
      .toList();
}

void main() {
  group('Mobile Clean Architecture & Ponytail Boundaries', () {
    test('domain layer stays 100% pure Dart without Flutter, HTTP, data, or presentation imports', () {
      final libDir = _resolveLibDir();
      final domainDir = Directory('${libDir.path}/domain');
      final violations = <String>[];
      final forbidden = RegExp(
        r'''import\s+['"](?:package:(?:flutter|http)|(?:\.\./)+(?:\.\./)*(?:data|presentation|core)/)''',
      );

      for (final file in _dartFilesIn(domainDir)) {
        final content = file.readAsStringSync();
        for (final match in forbidden.allMatches(content)) {
          violations.add('${file.path}: ${match.group(0)}');
        }
      }

      expect(violations, isEmpty, reason: 'Domain layer violations: $violations');
    });

    test('presentation layer never imports concrete data/ or package:http directly', () {
      final libDir = _resolveLibDir();
      final presentationDir = Directory('${libDir.path}/presentation');
      final violations = <String>[];
      final forbidden = RegExp(
        r'''import\s+['"](?:package:http|[^'"]*data/)''',
      );

      for (final file in _dartFilesIn(presentationDir)) {
        final content = file.readAsStringSync();
        for (final match in forbidden.allMatches(content)) {
          violations.add('${file.path}: ${match.group(0)}');
        }
      }

      expect(
        violations,
        isEmpty,
        reason: 'Presentation must use domain contracts or ServiceLocator: $violations',
      );
    });

    test('ServiceLocator resolves domain contracts cleanly', () {
      expect(ServiceLocator.emergencySosRepository(), isA<IEmergencySosRepository>());
      expect(ServiceLocator.serverHealthRepository(), isA<IServerHealthRepository>());
      expect(ServiceLocator.locationService(), isNotNull);
      expect(ServiceLocator.multiAccountVault(), isNotNull);
      expect(ServiceLocator.reminderNotificationService(), isNotNull);
    });

    test('ServerHealthRepositoryImpl falls back to root /health when /api/v1/health fails', () async {
      final requestedUrls = <String>[];
      final mockClient = MockClient((req) async {
        requestedUrls.add(req.url.toString());
        if (req.url.path.endsWith('/api/v1/health')) {
          return http.Response('not found', 404);
        }
        return http.Response('{"status":"healthy"}', 200);
      });

      final repo = ServerHealthRepositoryImpl(mockClient);
      final status = await repo.checkHealth('https://example.test/api/v1');

      expect(status, 200);
      expect(requestedUrls, [
        'https://example.test/api/v1/health',
        'https://example.test/health',
      ]);
    });

    test('EmergencySosRepositoryImpl reads initial ICE profile cleanly', () async {
      const expected = EmergencyIceProfile(bloodType: 'O+');
      final repo = EmergencySosRepositoryImpl(
        dataSource: LocalEmergencyDataSource(initialProfile: expected),
      );
      final profile = await repo.getProfile();
      expect(profile.bloodType, 'O+');
    });
  });
}
