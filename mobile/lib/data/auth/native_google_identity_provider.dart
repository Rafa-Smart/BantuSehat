import 'package:google_sign_in/google_sign_in.dart';

import '../../domain/entities/google_identity_tokens.dart';
import '../../domain/repositories/i_google_identity_provider.dart';

/// Native platform adapter. Client IDs are public OAuth identifiers; client
/// secrets must only be stored in Supabase's provider configuration.
class NativeGoogleIdentityProvider implements IGoogleIdentityProvider {
  NativeGoogleIdentityProvider({GoogleSignIn? googleSignIn})
    : _webClientId = const String.fromEnvironment('GOOGLE_WEB_CLIENT_ID'),
      _googleSignIn = googleSignIn ?? _createGoogleSignIn();

  final GoogleSignIn _googleSignIn;
  final String _webClientId;

  static GoogleSignIn _createGoogleSignIn() {
    const webClientId = String.fromEnvironment('GOOGLE_WEB_CLIENT_ID');
    const iosClientId = String.fromEnvironment('GOOGLE_IOS_CLIENT_ID');
    return GoogleSignIn(
      clientId: iosClientId.isEmpty ? null : iosClientId,
      serverClientId: webClientId.isEmpty ? null : webClientId,
      scopes: const ['email', 'profile', 'openid'],
    );
  }

  @override
  Future<GoogleIdentityTokens?> authenticate() async {
    if (_webClientId.isEmpty) {
      throw StateError('OAuth Web Client ID belum diatur.');
    }
    final user = await _googleSignIn.signIn();
    if (user == null) return null;
    final auth = await user.authentication;
    final idToken = auth.idToken;
    final accessToken = auth.accessToken;
    if (idToken == null ||
        idToken.isEmpty ||
        accessToken == null ||
        accessToken.isEmpty) {
      throw StateError(
        'Google tidak mengembalikan token login yang diperlukan. Periksa konfigurasi OAuth Android/iOS.',
      );
    }
    return GoogleIdentityTokens(idToken: idToken, accessToken: accessToken);
  }

  @override
  Future<void> signOut() async {
    await _googleSignIn.signOut();
  }
}
