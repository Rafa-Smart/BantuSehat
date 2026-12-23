import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';
import 'package:healty_mobile/data/repositories/medicine_repository_impl.dart';
import 'package:healty_mobile/domain/entities/medicine_entity.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:healty_mobile/domain/repositories/i_medicine_repository.dart';
import 'package:healty_mobile/domain/usecases/get_medicine_detail_usecase.dart';
import 'package:healty_mobile/domain/usecases/search_medicines_usecase.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _AuthStub implements IAuthRepository {
  @override
  bool get isSignedIn => true;

  @override
  Future<String> getAccessToken() async => 'test-access-token';

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeRepository implements IMedicineRepository {
  final List<String> refs = [];
  int searchCalls = 0;

  @override
  Future<MedicineSearchResultEntity> searchMedicines({
    required String query,
    int limit = 10,
    String? drugClass,
  }) async {
    searchCalls++;
    return MedicineSearchResultEntity(
      query: query,
      totalFound: 0,
      items: const [],
    );
  }

  @override
  Future<MedicineEntity?> getMedicineDetail(String ref) async {
    refs.add(ref);
    return null;
  }
}

const _verifiedRow = {
  'generic_name': 'Tramadol',
  'brand_names': ['Tramal'],
  'drug_class': 'Keras',
  'indication': '',
  'standard_dosage': '',
  'warnings': 'Data registrasi saja.',
  'online_search_query': null,
  'is_prescription_required': true,
  'can_purchase_online': false,
  'bpom_registration_number': 'GKL2613329309A1',
  'source_url': 'https://cekbpom.pom.go.id/produk/EREG10019512600019/05/detail',
  'verified_at': '2026-12-21T00:00:00+00:00',
  'registration_expires_at': '2031-01-01',
};

MedicineRepositoryImpl _repositoryFor(http.Client client) {
  final api = ApiClient(auth: _AuthStub(), client: client);
  return MedicineRepositoryImpl(MedicalRemoteDataSource(apiClient: api));
}

void main() {
  group('catalog reference', () {
    test('is derived only from the official Cek BPOM detail link', () {
      expect(
        medicineCatalogRefFromSourceUrl(
          'https://cekbpom.pom.go.id/produk/EREG10019512600019/05/detail',
        ),
        'EREG10019512600019.05',
      );
      expect(
        medicineCatalogRefFromSourceUrl(
          'http://cekbpom.pom.go.id/produk/EREG1/05/detail',
        ),
        isNull,
      );
      expect(
        medicineCatalogRefFromSourceUrl(
          'https://cekbpom.pom.go.id.evil.test/produk/EREG1/05/detail',
        ),
        isNull,
      );
      expect(medicineCatalogRefFromSourceUrl(null), isNull);
    });

    test('accepts only PRODUCT_ID.APPLICATION_ID', () {
      expect(isMedicineCatalogRef('EREG1.05'), isTrue);
      expect(isMedicineCatalogRef('../admin'), isFalse);
      expect(isMedicineCatalogRef('EREG1.05/../x'), isFalse);
    });
  });

  group('use cases', () {
    test('detail rejects a malformed ref before any repository call', () {
      final repo = _FakeRepository();
      expect(
        () => GetMedicineDetailUseCase(repo).execute('bad ref'),
        throwsFormatException,
      );
      expect(repo.refs, isEmpty);
    });

    test(
      'an empty search query browses the live catalog, it is not empty',
      () async {
        final repo = _FakeRepository();
        await SearchMedicinesUseCase(repo).execute(query: '   ');
        expect(repo.searchCalls, 1);
      },
    );
  });

  group('repository', () {
    test(
      'a 404 from the detail endpoint means not found, not an error',
      () async {
        final repo = _repositoryFor(
          MockClient(
            (_) async => http.Response(jsonEncode({'detail': 'x'}), 404),
          ),
        );
        expect(await repo.getMedicineDetail('EREG1.05'), isNull);
      },
    );

    test(
      'a verified detail row maps to an entity and calls the ref path',
      () async {
        http.Request? captured;
        final repo = _repositoryFor(
          MockClient((request) async {
            captured = request;
            return http.Response(jsonEncode(_verifiedRow), 200);
          }),
        );

        final med = await repo.getMedicineDetail('EREG10019512600019.05');

        expect(
          captured?.url.path,
          endsWith('/pharmacy/medicines/EREG10019512600019.05'),
        );
        expect(captured?.headers['authorization'], 'Bearer test-access-token');
        expect(med?.bpomRegistrationNumber, 'GKL2613329309A1');
        expect(med?.drugClass, DrugClassification.keras);
        expect(med?.canPurchaseOnline, isFalse);
        expect(med?.catalogRef, 'EREG10019512600019.05');
      },
    );
  });
}
