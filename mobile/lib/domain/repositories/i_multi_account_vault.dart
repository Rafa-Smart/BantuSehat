import '../entities/multi_account_session.dart';

abstract interface class IMultiAccountVault {
  Future<MultiAccountRegistry> loadRegistry();

  Future<void> saveRegistry(MultiAccountRegistry registry);

  Future<StoredAccountSession?> getActiveSession();

  Future<void> addAccount(
    StoredAccountSession session, {
    bool setActive = true,
  });

  Future<void> removeAccount(String userId);

  Future<void> clearAll();
}
