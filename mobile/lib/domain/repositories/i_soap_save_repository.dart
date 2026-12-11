import '../entities/soap_entity.dart';
import '../entities/soap_save_entities.dart';

/// Kontrak "Simpan ke SOAP" (pratinjau bukti, simpan new/append, riwayat).
abstract interface class ISoapSaveRepository {
  Future<SoapEvidencePreview> previewEvidence(SoapSources sources);

  Future<SoapSavedRecord> save(Map<String, dynamic> body);

  Future<List<SoapHistoryItemEntity>> listHistory();
}
