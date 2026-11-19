import '../entities/google_identity_tokens.dart';

abstract class IGoogleIdentityProvider {
  /// Returns null when the user dismisses Google's account picker.
  Future<GoogleIdentityTokens?> authenticate();
  Future<void> signOut();
}
