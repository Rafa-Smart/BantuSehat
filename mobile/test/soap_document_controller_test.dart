import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/repositories/i_file_share_service.dart';
import 'package:healty_mobile/domain/repositories/i_soap_repository.dart';
import 'package:healty_mobile/domain/usecases/export_soap_record_usecase.dart';
import 'package:healty_mobile/presentation/controllers/soap_document_controller.dart';

class _Repo implements ISoapRepository {
  _Repo({this.fail = false});
  final bool fail;
  final ids = <String>[];

  @override
  Future<Map<String, dynamic>> exportSoap({required String recordId, String format = 'html'}) async {
    ids.add(recordId);
    if (fail) throw StateError('x');
    return {
      'record_id': recordId,
      'filename': 'RME-001.html',
      'mime_type': 'text/html; charset=utf-8',
      'content': '<!doctype html><p>SOAP</p>',
    };
  }

  @override
  Future<SoapRecordEntity> getSoapPreview({
    String? consultationId,
    double? latitude,
    double? longitude,
    String? manualNote,
  }) => throw UnimplementedError();
}

class _Share implements IFileShareService {
  final calls = <Map<String, String?>>[];

  @override
  Future<void> shareTextFile({
    required String filename,
    required String content,
    required String mimeType,
    String? subject,
  }) async {
    calls.add({'filename': filename, 'content': content, 'mime': mimeType, 'subject': subject});
  }

  @override
  Future<void> shareText({required String text, String? subject}) async {
    calls.add({'text': text, 'subject': subject});
  }
}

void main() {
  test('shareExport membagikan berkas dari hasil ekspor', () async {
    final share = _Share();
    final c = SoapDocumentController(
      exportUseCase: ExportSoapRecordUseCase(_Repo()),
      share: share,
    );
    await c.shareExport('r-1');
    expect(share.calls.single['filename'], 'RME-001.html');
    expect(share.calls.single['content'], '<!doctype html><p>SOAP</p>');
    expect(share.calls.single['mime'], 'text/html');
    expect(c.busy, isFalse);
    expect(c.error, isNull);
  });

  test('ekspor gagal → pesan error, tidak berbagi', () async {
    final share = _Share();
    final c = SoapDocumentController(
      exportUseCase: ExportSoapRecordUseCase(_Repo(fail: true)),
      share: share,
    );
    await c.shareExport('r-1');
    expect(share.calls, isEmpty);
    expect(c.error, 'Gagal mengekspor dokumen rekam medis.');
  });
}
