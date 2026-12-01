import '../entities/multi_account_session.dart';

abstract interface class IAccountLabelRepository {
  Future<String> getAccountLabel();
  Future<String> updateCurrentAccountLabel(String label);
  Future<StoredAccountSession> updateStoredAccountLabel(
    StoredAccountSession account,
    String label,
  );
}
