import '../datasources/medical_remote_datasource.dart';
import '../auth/auth_session_store.dart';
import '../auth/supabase_auth_repository.dart';
import '../../core/network/api_client.dart';
import '../../domain/entities/multi_account_session.dart';
import '../../domain/errors/account_label_update_failure.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../../domain/repositories/i_account_label_repository.dart';

class AccountLabelRepositoryImpl implements IAccountLabelRepository {
  final MedicalRemoteDataSource _remote;

  AccountLabelRepositoryImpl(this._remote);

  @override
  Future<String> getAccountLabel() async {
    final response = await _remote.getAccountLabel();
    final label = response['account_label'];
    if (label is! String) {
      throw const FormatException('Label akun tidak valid.');
    }
    return label;
  }

  @override
  Future<String> updateCurrentAccountLabel(String label) async {
    final response = await _remote.updateAccountLabel(label);
    final saved = response['account_label'];
    if (saved is! String) {
      throw const FormatException('Server tidak mengonfirmasi label akun.');
    }
    return saved;
  }

  @override
  Future<StoredAccountSession> updateStoredAccountLabel(
    StoredAccountSession account,
    String label,
  ) async {
    final isolatedAuth = SupabaseAuthRepository(
      sessionStore: MemoryAuthSessionStore(),
    );
    final isolatedApi = ApiClient(auth: isolatedAuth);
    try {
      await isolatedAuth.activateStoredSession(
        refreshToken: account.refreshToken,
      );
      final sessionAuth = isolatedAuth as ISessionVaultAuth;
      final authenticated = sessionAuth.currentAccountSession;
      if (authenticated == null || authenticated.userId != account.userId) {
        throw StateError('Sesi yang dibuka tidak cocok dengan akun terpilih.');
      }
      final remote = MedicalRemoteDataSource(apiClient: isolatedApi);
      late final Map<String, dynamic> response;
      try {
        response = await remote.updateAccountLabel(label);
      } catch (error) {
        final refreshed = sessionAuth.currentAccountSession ?? authenticated;
        throw AccountLabelUpdateFailure(
          refreshedSession: refreshed.copyWith(nickname: account.nickname),
          cause: error,
        );
      }
      final saved = response['account_label'];
      if (saved is! String) {
        throw const FormatException('Server tidak mengonfirmasi label akun.');
      }
      final refreshed = sessionAuth.currentAccountSession;
      if (refreshed == null || refreshed.userId != account.userId) {
        throw StateError('Identitas sesi berubah saat menyimpan label akun.');
      }
      return refreshed.copyWith(nickname: saved);
    } finally {
      isolatedApi.close();
      isolatedAuth.close();
    }
  }
}
