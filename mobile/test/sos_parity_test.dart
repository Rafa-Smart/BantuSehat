import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/emergency_ice_profile_entity.dart';
import 'package:healty_mobile/domain/services/emergency_share_message.dart';
import 'package:healty_mobile/presentation/widgets/sos_location_card.dart';

void main() {
  const profile = EmergencyIceProfile(
    fullName: 'Siti Rahma',
    bloodType: 'O (Rhesus +)',
    allergies: 'Penisilin',
  );

  test(
    'pesan darurat dengan koordinat sama dengan buildEmergencyShareMessage web',
    () {
      final message = buildEmergencyShareMessage(
        profile: profile,
        latitude: -6.2,
        longitude: 106.816666,
        accuracyMeters: 12.4,
      );
      expect(
        message,
        'DARURAT MEDIS BantuSehat: Saya membutuhkan ambulans/bantuan darurat medis di lokasi ini: '
        'https://maps.google.com/?q=-6.200000,106.816666 (Akurasi: ±12m). '
        'Profil ICE Pasien: Siti Rahma, Golongan Darah: O (Rhesus +), Alergi: Penisilin.',
      );
    },
  );

  test('pesan darurat tanpa koordinat sama dengan web', () {
    final message = buildEmergencyShareMessage(profile: profile);
    expect(
      message,
      'DARURAT MEDIS BantuSehat: Saya membutuhkan bantuan medis segera! '
      'Profil ICE Pasien: Siti Rahma, Golongan Darah: O (Rhesus +), Alergi: Penisilin.',
    );
  });

  test('profil ICE lama tanpa field nama dan hubungan memakai default web', () {
    final legacy = EmergencyIceProfile.fromJson({
      'blood_type': 'A (Rhesus -)',
      'emergency_contact_name': 'Budi',
    });
    expect(legacy.fullName, EmergencyIceProfile.defaultFullName);
    expect(
      legacy.emergencyContactRelation,
      EmergencyIceProfile.defaultContactRelation,
    );
    expect(legacy.bloodType, 'A (Rhesus -)');
    expect(legacy.emergencyContactName, 'Budi');
    expect(legacy.notes, EmergencyIceProfile.defaultNotes);
  });

  test('profil ICE round-trip JSON mempertahankan semua field', () {
    final restored = EmergencyIceProfile.fromJson(profile.toJson());
    expect(restored.fullName, 'Siti Rahma');
    expect(restored.bloodType, 'O (Rhesus +)');
    expect(restored.allergies, 'Penisilin');
    expect(restored.toJson(), profile.toJson());
  });

  testWidgets(
    'kartu lokasi tidak menampilkan koordinat cadangan (0,0) dan menyembunyikan tombol bagikan',
    (tester) async {
      // Di lingkungan test, LocationService mengembalikan UserLocation.fallback.
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: SosLocationCard(profile: profile),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('0.000000'), findsNothing);
      expect(find.text('Bagikan ke WhatsApp'), findsNothing);
      expect(find.text('Kirim SMS Darurat'), findsNothing);
      expect(
        find.text(
          'Izin lokasi belum diberikan. Aktifkan GPS untuk akurasi posisi ambulans.',
        ),
        findsOneWidget,
      );
    },
  );
}
