import 'dart:convert';
import 'dart:io';

import 'package:healty_mobile/data/auth/auth_session_store.dart';
import 'package:healty_mobile/data/auth/supabase_auth_repository.dart';
import 'package:healty_mobile/domain/entities/google_identity_tokens.dart';
import 'package:healty_mobile/domain/repositories/i_google_identity_provider.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _FakeGoogleIdentityProvider implements IGoogleIdentityProvider {
  bool signedOut = false;

  @override
  Future<GoogleIdentityTokens?> authenticate() async =>
      const GoogleIdentityTokens(
        idToken: 'google-id-token',
        accessToken: 'google-access-token',
      );

  @override
  Future<void> signOut() async => signedOut = true;
}

Future<void> main() async {
  final provider = _FakeGoogleIdentityProvider();
  var tokenExchangeObserved = false;
  final auth = SupabaseAuthRepository(
    url: 'https://project.example',
    publicKey: 'sb_publishable_test',
    sessionStore: MemoryAuthSessionStore(),
    googleIdentityProvider: provider,
    client: MockClient((request) async {
      if (request.url.path.endsWith('/auth/v1/token')) {
        if (request.url.queryParameters['grant_type'] != 'id_token') {
          return http.Response('unexpected grant', 400);
        }
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        if (body['provider'] != 'google' ||
            body['id_token'] != 'google-id-token' ||
            body['access_token'] != 'google-access-token') {
          return http.Response('unexpected token payload', 400);
        }
        tokenExchangeObserved = true;
        return http.Response(
          jsonEncode({
            'access_token': 'supabase-access',
            'refresh_token': 'supabase-refresh',
            'expires_in': 3600,
          }),
          200,
        );
      }
      if (request.url.path.endsWith('/auth/v1/logout')) {
        return http.Response('', 204);
      }
      return http.Response('unexpected endpoint', 404);
    }),
  );

  await auth.signInWithGoogle();
  if (!tokenExchangeObserved ||
      !auth.isSignedIn ||
      await auth.getAccessToken() != 'supabase-access') {
    throw StateError(
      'Google ID-token exchange did not establish a Supabase session.',
    );
  }
  await auth.signOut();
  if (!provider.signedOut || auth.isSignedIn) {
    throw StateError(
      'Logout did not clear both local Supabase and Google sessions.',
    );
  }
  stdout.writeln(
    'PASS: Google token exchange, secure Supabase session, and provider logout.',
  );
}
