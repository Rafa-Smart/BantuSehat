import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _Auth implements IAuthRepository {
  _Auth(this.token);
  String token;

  @override
  bool get isSignedIn => true;

  @override
  Future<String> getAccessToken() async => token;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const _url = 'https://api.example.test/api/v1/profile/medical';
const _ttl = Duration(seconds: 30);

void main() {
  late int gets;
  late MockClient http_;

  setUp(() {
    ApiClient.clearReadCache();
    gets = 0;
    http_ = MockClient((request) async {
      if (request.method == 'GET') gets++;
      return http.Response('{"n":$gets}', 200,
          headers: {'content-type': 'application/json'});
    });
  });

  test('GET opt-in dipakai ulang dalam TTL; GET biasa selalu ke jaringan', () async {
    final api = ApiClient(client: http_, auth: _Auth('a'));
    await api.get(_url, authenticated: true, cacheTtl: _ttl);
    final again = await api.get(_url, authenticated: true, cacheTtl: _ttl);
    expect(gets, 1);
    expect(again, {'n': 1});
    await api.get(_url, authenticated: true);
    await api.get(_url, authenticated: true);
    expect(gets, 3);
  });

  test('GET bersamaan dengan kunci sama hanya dikirim sekali', () async {
    final api = ApiClient(client: http_, auth: _Auth('a'));
    await Future.wait([
      api.get(_url, authenticated: true, cacheTtl: _ttl),
      api.get(_url, authenticated: true, cacheTtl: _ttl),
    ]);
    expect(gets, 1);
  });

  test('permintaan tulis mengosongkan cache', () async {
    final api = ApiClient(client: http_, auth: _Auth('a'));
    await api.get(_url, authenticated: true, cacheTtl: _ttl);
    await api.put(_url, authenticated: true, body: {'full_name': 'Budi'});
    await api.get(_url, authenticated: true, cacheTtl: _ttl);
    expect(gets, 2);
  });

  test('akun lain (token berbeda) tidak pernah membaca cache akun pertama', () async {
    final auth = _Auth('akun-a');
    final api = ApiClient(client: http_, auth: auth);
    await api.get(_url, authenticated: true, cacheTtl: _ttl);
    auth.token = 'akun-b';
    final other = await api.get(_url, authenticated: true, cacheTtl: _ttl);
    expect(gets, 2);
    expect(other, {'n': 2});
  });

  test('clearReadCache (keluar) menghapus semua isi', () async {
    final api = ApiClient(client: http_, auth: _Auth('a'));
    await api.get(_url, authenticated: true, cacheTtl: _ttl);
    ApiClient.clearReadCache();
    await api.get(_url, authenticated: true, cacheTtl: _ttl);
    expect(gets, 2);
  });
}
