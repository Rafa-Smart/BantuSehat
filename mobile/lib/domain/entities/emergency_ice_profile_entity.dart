/// Profil ICE (kartu medis darurat). Nilai default dan kunci JSON mengikuti
/// `web/src/domain/entities/emergency-ice.ts` agar isi kartu sama di kedua klien.
class EmergencyIceProfile {
  static const defaultFullName = 'Pasien BantuSehat';
  static const defaultBloodType = 'Belum dicatat';
  static const defaultAllergies = 'Tidak ada alergi obat tercatat';
  static const defaultChronicConditions =
      'Tidak ada riwayat penyakit kronis tercatat';
  static const defaultContactName = 'Belum dicatat';
  static const defaultContactRelation = 'Keluarga Terdekat';
  static const defaultNotes =
      'Gunakan protokol pertolongan pertama standar jika pasien tidak sadar.';

  /// Pilihan golongan darah & rhesus, sama dengan dropdown web.
  static const bloodTypeOptions = <String>[
    'Belum dicatat',
    'A (Rhesus +)',
    'A (Rhesus -)',
    'B (Rhesus +)',
    'B (Rhesus -)',
    'AB (Rhesus +)',
    'AB (Rhesus -)',
    'O (Rhesus +)',
    'O (Rhesus -)',
  ];

  final String fullName;
  final String bloodType;
  final String allergies;
  final String chronicConditions;
  final String emergencyContactName;
  final String emergencyContactRelation;
  final String emergencyContactPhone;
  final String notes;

  const EmergencyIceProfile({
    this.fullName = defaultFullName,
    this.bloodType = defaultBloodType,
    this.allergies = defaultAllergies,
    this.chronicConditions = defaultChronicConditions,
    this.emergencyContactName = defaultContactName,
    this.emergencyContactRelation = defaultContactRelation,
    this.emergencyContactPhone = '',
    this.notes = defaultNotes,
  });

  EmergencyIceProfile copyWith({
    String? fullName,
    String? bloodType,
    String? allergies,
    String? chronicConditions,
    String? emergencyContactName,
    String? emergencyContactRelation,
    String? emergencyContactPhone,
    String? notes,
  }) {
    return EmergencyIceProfile(
      fullName: fullName ?? this.fullName,
      bloodType: bloodType ?? this.bloodType,
      allergies: allergies ?? this.allergies,
      chronicConditions: chronicConditions ?? this.chronicConditions,
      emergencyContactName: emergencyContactName ?? this.emergencyContactName,
      emergencyContactRelation:
          emergencyContactRelation ?? this.emergencyContactRelation,
      emergencyContactPhone:
          emergencyContactPhone ?? this.emergencyContactPhone,
      notes: notes ?? this.notes,
    );
  }

  Map<String, dynamic> toJson() => {
    'full_name': fullName,
    'blood_type': bloodType,
    'allergies': allergies,
    'chronic_conditions': chronicConditions,
    'emergency_contact_name': emergencyContactName,
    'emergency_contact_relation': emergencyContactRelation,
    'emergency_contact_phone': emergencyContactPhone,
    'notes': notes,
  };

  /// Data lama (sebelum field nama & hubungan ada) tetap terbaca; field yang
  /// hilang memakai default web.
  factory EmergencyIceProfile.fromJson(Map<String, dynamic> json) {
    String text(String key, String fallback) {
      final value = json[key];
      return value is String ? value : fallback;
    }

    return EmergencyIceProfile(
      fullName: text('full_name', defaultFullName),
      bloodType: text('blood_type', defaultBloodType),
      allergies: text('allergies', defaultAllergies),
      chronicConditions: text('chronic_conditions', defaultChronicConditions),
      emergencyContactName: text('emergency_contact_name', defaultContactName),
      emergencyContactRelation: text(
        'emergency_contact_relation',
        defaultContactRelation,
      ),
      emergencyContactPhone: text('emergency_contact_phone', ''),
      notes: text('notes', defaultNotes),
    );
  }
}
