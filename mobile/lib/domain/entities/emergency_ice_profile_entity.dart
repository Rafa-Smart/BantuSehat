class EmergencyIceProfile {
  final String bloodType; // e.g. "O+", "A+", "B+", "AB-", "-"
  final String allergies; // e.g. "Penisilin, Seafood" or "Belum dicatat"
  final String chronicConditions; // e.g. "Asma, Diabetes" or "Belum dicatat"
  final String emergencyContactName; // e.g. "Budi (Suami/Istri)"
  final String emergencyContactPhone; // e.g. "081234567890"
  final String notes; // e.g. "Membawa obat inhaler di saku"

  const EmergencyIceProfile({
    this.bloodType = '-',
    this.allergies = 'Belum dicatat',
    this.chronicConditions = 'Belum dicatat',
    this.emergencyContactName = 'Belum dicatat',
    this.emergencyContactPhone = '',
    this.notes = '',
  });

  EmergencyIceProfile copyWith({
    String? bloodType,
    String? allergies,
    String? chronicConditions,
    String? emergencyContactName,
    String? emergencyContactPhone,
    String? notes,
  }) {
    return EmergencyIceProfile(
      bloodType: bloodType ?? this.bloodType,
      allergies: allergies ?? this.allergies,
      chronicConditions: chronicConditions ?? this.chronicConditions,
      emergencyContactName: emergencyContactName ?? this.emergencyContactName,
      emergencyContactPhone:
          emergencyContactPhone ?? this.emergencyContactPhone,
      notes: notes ?? this.notes,
    );
  }

  Map<String, dynamic> toJson() => {
    'blood_type': bloodType,
    'allergies': allergies,
    'chronic_conditions': chronicConditions,
    'emergency_contact_name': emergencyContactName,
    'emergency_contact_phone': emergencyContactPhone,
    'notes': notes,
  };

  factory EmergencyIceProfile.fromJson(Map<String, dynamic> json) {
    return EmergencyIceProfile(
      bloodType: json['blood_type'] as String? ?? '-',
      allergies: json['allergies'] as String? ?? 'Belum dicatat',
      chronicConditions:
          json['chronic_conditions'] as String? ?? 'Belum dicatat',
      emergencyContactName:
          json['emergency_contact_name'] as String? ?? 'Belum dicatat',
      emergencyContactPhone: json['emergency_contact_phone'] as String? ?? '',
      notes: json['notes'] as String? ?? '',
    );
  }
}
