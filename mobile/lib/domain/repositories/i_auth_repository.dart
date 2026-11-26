import '../entities/multi_account_session.dart';

abstract class IAuthRepository {
  bool get isSignedIn;
  Future<void> signIn(String email, String password);
  Future<void> signInWithGoogle();

  /// Returns true when Supabase immediately creates an authenticated session.
  /// Returns false when the user must confirm the email before signing in.
  Future<bool> signUp(String email, String password);
  Future<void> recoverPassword(String email);
  Future<void> completePasswordRecovery(String callbackUrl, String newPassword);
  Future<String> getAccessToken();
  Future<bool> restoreSession();
  Future<void> signOut();
}

abstract interface class ISessionVaultAuth {
  StoredAccountSession? get currentAccountSession;
  Future<void> activateStoredSession({required String refreshToken});
}

