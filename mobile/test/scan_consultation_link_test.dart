import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';

class _CapturedUpload {
  final String url;
  final Map<String, String> fields;

  const _CapturedUpload(this.url, this.fields);
}

class _CaptureApiClient extends ApiClient {
  final List<_CapturedUpload> uploads = [];

  @override
  Future<dynamic> postMultipart({
    required String url,
    required File file,
    required String fileField,
    Map<String, String>? fields,
    Duration timeout = ApiClient.aiTimeoutDuration,
  }) async {
    uploads.add(_CapturedUpload(url, Map.unmodifiable(fields ?? const {})));
    return <String, dynamic>{};
  }
}

void main() {
  test('LabScan, DermaScan, and WoundScan attach the active consultation ID', () async {
    const consultationId = '22222222-2222-4222-8222-222222222222';
    final api = _CaptureApiClient();
    final source = MedicalRemoteDataSource(apiClient: api);
    final file = File('/unused/in-captured-upload-test');

    await source.uploadLabDocument(
      file: file,
      gender: 'female',
      consultationId: consultationId,
    );
    await source.uploadSkinLesion(
      file: file,
      consultationId: consultationId,
    );
    await source.uploadWoundImage(
      file: file,
      consultationId: consultationId,
    );

    expect(api.uploads, hasLength(3));
    for (final upload in api.uploads) {
      expect(upload.fields['consultation_id'], consultationId);
    }
    expect(api.uploads[0].fields['gender'], 'female');
  });

  test('unlinked scans omit the consultation field instead of sending a fake ID', () async {
    final api = _CaptureApiClient();
    await MedicalRemoteDataSource(apiClient: api).uploadWoundImage(
      file: File('/unused/in-captured-upload-test'),
    );

    expect(api.uploads.single.fields.containsKey('consultation_id'), isFalse);
    expect(api.uploads.single.fields['include_profile'], 'false');
  });
}
