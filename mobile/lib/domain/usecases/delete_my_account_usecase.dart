import '../repositories/i_account_repository.dart';

class DeleteMyAccountUseCase {
  final IAccountRepository _repository;

  const DeleteMyAccountUseCase(this._repository);

  Future<void> execute() => _repository.deleteMyAccount();
}
