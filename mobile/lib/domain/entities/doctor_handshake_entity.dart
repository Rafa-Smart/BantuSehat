class PrescribedMedicationEntity {
  final String medicineName;
  final String dosage;
  final String frequency;
  final List<String> scheduledTimes;
  final int durationDays;
  final String? notes;

  const PrescribedMedicationEntity({
    required this.medicineName,
    required this.dosage,
    required this.frequency,
    this.scheduledTimes = const [],
    this.durationDays = 3,
    this.notes,
  });

  /// Automatically resolves standard scheduled times based on clinical frequency.
  List<String> get resolvedScheduledTimes {
    if (scheduledTimes.isNotEmpty) {
      return List.unmodifiable(scheduledTimes);
    }
    final freq = frequency.toLowerCase().replaceAll(' ', '');
    if (freq.contains('4x') || freq.contains('4kali')) {
      return const ['07:00', '11:00', '15:00', '19:00'];
    }
    if (freq.contains('3x') || freq.contains('3kali')) {
      return const ['07:00', '13:00', '19:00'];
    }
    if (freq.contains('2x') || freq.contains('2kali')) {
      return const ['07:00', '19:00'];
    }
    return const ['07:00'];
  }
}

class DoctorHandshakeSessionEntity {
  final String handshakeId;
  final String pin;
  final String qrPayload;
  final String webReviewUrl;
  final DateTime expiresAt;
  final String status;

  const DoctorHandshakeSessionEntity({
    required this.handshakeId,
    required this.pin,
    required this.qrPayload,
    required this.webReviewUrl,
    required this.expiresAt,
    required this.status,
  });

  bool get isExpired => DateTime.now().isAfter(expiresAt);

  int get remainingSeconds {
    final diff = expiresAt.difference(DateTime.now()).inSeconds;
    return diff > 0 ? diff : 0;
  }
}

class DoctorHandshakeStatusEntity {
  final String handshakeId;
  final String status;
  final bool isExpired;
  final List<PrescribedMedicationEntity> prescribedMedications;
  final String? doctorNotes;

  const DoctorHandshakeStatusEntity({
    required this.handshakeId,
    required this.status,
    required this.isExpired,
    this.prescribedMedications = const [],
    this.doctorNotes,
  });

  bool get isCompleted => status.toLowerCase() == 'completed';
  bool get isClaimed => status.toLowerCase() == 'claimed';
}
