import '../repositories/i_soap_repository.dart';

class ExportSoapRecordUseCase {
  final ISoapRepository _repository;

  ExportSoapRecordUseCase(this._repository);

  Future<Map<String, dynamic>> execute({
    required String recordId,
    String format = 'html',
  }) async {
    if (recordId.trim().isEmpty) {
      throw ArgumentError('ID rekam medis tidak boleh kosong');
    }

    return await _repository.exportSoap(
      recordId: recordId,
      format: format,
    );
  }
}
