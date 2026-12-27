import '../repositories/i_soap_delete_repository.dart';

class DeleteSoapNotesUseCase {
  const DeleteSoapNotesUseCase(this._repository);

  final ISoapDeleteRepository _repository;

  Future<void> deleteRecord(String recordId) {
    if (recordId.trim().isEmpty) throw ArgumentError('Catatan tidak valid.');
    return _repository.deleteRecord(recordId);
  }

  Future<void> deleteGroup(String groupId) {
    if (groupId.trim().isEmpty) throw ArgumentError('Grup tidak valid.');
    return _repository.deleteGroup(groupId);
  }
}
