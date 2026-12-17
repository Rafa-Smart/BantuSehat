import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/repositories/i_shared_soap_repository.dart';
import 'package:healty_mobile/presentation/screens/shared_soap_screen.dart';

class _FakeSharedSoapRepository implements ISharedSoapRepository {
  _FakeSharedSoapRepository({this.failSave = false});

  final bool failSave;
  int saveCalls = 0;

  @override
  Future<Map<String, dynamic>> fetchShared(String token) async => {
    'legal_disclaimer': 'Dokumen ini bukan diagnosis final.',
    'share_options': {'include_phone': false, 'include_address': true},
    'latest_medical_profile': {
      'full_name': 'Pasien Uji',
      'age_years': 34,
      'allergies': ['Penisilin'],
      'address': 'Jl. Contoh No. 1',
      'phone': '081200000000',
    },
    'subjective': {'chief_complaint': 'Demam tiga hari'},
    'plan': {'first_aid_action': 'Istirahat dan minum cukup'},
  };

  @override
  Future<void> saveToHistory(String token) async {
    saveCalls++;
    if (failSave) throw StateError('tidak masuk');
  }
}

void main() {
  testWidgets('menampilkan SOAP bersama sesuai opsi bagikan', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: SharedSoapScreen(
          token: 'token-uji-1234567890',
          repository: _FakeSharedSoapRepository(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Profil medis terbaru'), findsOneWidget);
    expect(find.textContaining('Nama: Pasien Uji'), findsOneWidget);
    expect(find.textContaining('Alamat: Jl. Contoh No. 1'), findsOneWidget);
    // include_phone false: nomor tidak boleh tampil.
    expect(find.textContaining('081200000000'), findsNothing);
    expect(find.text('Keluhan utama: Demam tiga hari'), findsOneWidget);
    expect(find.text('Dokumen ini bukan diagnosis final.'), findsOneWidget);
  });

  testWidgets('simpan ke riwayat memanggil repository dan menampilkan status', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(800, 2000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    final repo = _FakeSharedSoapRepository();
    await tester.pumpWidget(
      MaterialApp(
        home: SharedSoapScreen(token: 'token-uji-1234567890', repository: repo),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Simpan ke riwayat'));
    await tester.pumpAndSettle();

    expect(repo.saveCalls, 1);
    expect(find.textContaining('tersimpan di riwayat dokter'), findsOneWidget);
  });

  testWidgets('gagal simpan menampilkan pesan masuk sebagai dokter', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(800, 2000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(
      MaterialApp(
        home: SharedSoapScreen(
          token: 'token-uji-1234567890',
          repository: _FakeSharedSoapRepository(failSave: true),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Simpan ke riwayat'));
    await tester.pumpAndSettle();

    expect(
      find.text('Gagal menyimpan SOAP. Masuk sebagai dokter lalu coba lagi.'),
      findsOneWidget,
    );
  });
}
