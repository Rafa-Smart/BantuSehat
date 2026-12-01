import '../entities/multi_account_session.dart';

/// Carries a rotated account session back to the vault when the label write fails.
class AccountLabelUpdateFailure implements Exception {
  final StoredAccountSession refreshedSession;
  final Object cause;

  const AccountLabelUpdateFailure({
    required this.refreshedSession,
    required this.cause,
  });

  @override
  String toString() => 'Label akun belum dapat disimpan: $cause';
}
