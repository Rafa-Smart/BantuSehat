import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/repositories/i_account_repository.dart';

class AccountRepositoryImpl implements IAccountRepository {
  final ApiClient _apiClient;

  const AccountRepositoryImpl(this._apiClient);

  @override
  Future<void> deleteMyAccount() async {
    await _apiClient.delete(
      ApiEndpoints.deleteMyAccount,
      authenticated: true,
      body: const {'confirmation': 'HAPUS AKUN'},
    );
  }
}
