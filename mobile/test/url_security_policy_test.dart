import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/url_security_policy.dart';

void main() {
  test(
    'release URL policy requires HTTPS and rejects embedded credentials',
    () {
      expect(
        UrlSecurityPolicy.normalizeBaseUrl(
          'https://api.example.test/v1/',
          allowLocalHttp: false,
        ),
        'https://api.example.test/v1',
      );
      expect(
        UrlSecurityPolicy.normalizeBaseUrl(
          'http://api.example.test/v1',
          allowLocalHttp: false,
        ),
        isNull,
      );
      expect(
        UrlSecurityPolicy.normalizeBaseUrl(
          'https://user:password@api.example.test',
          allowLocalHttp: false,
        ),
        isNull,
      );
    },
  );

  test('development permits only explicit local HTTP endpoints', () {
    expect(
      UrlSecurityPolicy.normalizeBaseUrl(
        'http://10.0.2.2:8000/api/v1/',
        allowLocalHttp: true,
      ),
      'http://10.0.2.2:8000/api/v1',
    );
    expect(
      UrlSecurityPolicy.normalizeBaseUrl(
        'http://192.168.1.20:8000/api/v1',
        allowLocalHttp: true,
      ),
      isNull,
    );
  });
}
