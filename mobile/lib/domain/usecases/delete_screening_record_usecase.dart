import '../repositories/i_screening_repository.dart';

class DeleteScreeningRecordUseCase {
  final IScreeningRepository repository;

  DeleteScreeningRecordUseCase({required this.repository});

  Future<bool> execute(String recordId) {
    return repository.deleteScreeningRecord(recordId);
  }
}
