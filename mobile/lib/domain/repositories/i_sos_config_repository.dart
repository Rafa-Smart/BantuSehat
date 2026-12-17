class SosEmergencyContactItem {
  final String? id;
  final String name;
  final String phone;
  final String? relation;
  final bool isActive;
  final bool telegramLinked;
  final String? telegramUsername;
  final String? inviteToken;
  final String? inviteLink;

  const SosEmergencyContactItem({
    this.id,
    required this.name,
    required this.phone,
    this.relation,
    this.isActive = true,
    this.telegramLinked = false,
    this.telegramUsername,
    this.inviteToken,
    this.inviteLink,
  });

  factory SosEmergencyContactItem.fromJson(Map<String, dynamic> json) {
    return SosEmergencyContactItem(
      id: json['id']?.toString(),
      name: json['name']?.toString() ?? '',
      phone: json['phone']?.toString() ?? '',
      relation: json['relation']?.toString(),
      isActive: json['is_active'] != false,
      telegramLinked: json['telegram_linked'] == true,
      telegramUsername: json['telegram_username']?.toString(),
      inviteToken: json['invite_token']?.toString(),
      inviteLink: json['invite_link']?.toString(),
    );
  }

  SosEmergencyContactItem copyWith({
    String? name,
    String? phone,
    String? relation,
    bool? isActive,
  }) {
    return SosEmergencyContactItem(
      id: id,
      name: name ?? this.name,
      phone: phone ?? this.phone,
      relation: relation ?? this.relation,
      isActive: isActive ?? this.isActive,
      telegramLinked: telegramLinked,
      telegramUsername: telegramUsername,
      inviteToken: inviteToken,
      inviteLink: inviteLink,
    );
  }

  Map<String, dynamic> toPayload() => {
        if (id != null && id!.isNotEmpty) 'id': id,
        'name': name.trim(),
        'phone': phone.trim(),
        if (relation != null && relation!.trim().isNotEmpty)
          'relation': relation!.trim(),
        'is_active': isActive,
        if (inviteToken != null && inviteToken!.isNotEmpty)
          'invite_token': inviteToken,
      };
}

class SosPhoneValidationResult {
  final bool found;
  final bool hasAccount;
  final bool telegramLoggedIn;
  final String? telegramUsername;
  final String? fullName;
  final String? inviteToken;
  final String? inviteLink;

  const SosPhoneValidationResult({
    required this.found,
    required this.hasAccount,
    required this.telegramLoggedIn,
    this.telegramUsername,
    this.fullName,
    this.inviteToken,
    this.inviteLink,
  });

  factory SosPhoneValidationResult.fromJson(Map<String, dynamic> json) {
    return SosPhoneValidationResult(
      found: json['found'] == true,
      hasAccount: json['has_account'] == true,
      telegramLoggedIn: json['telegram_logged_in'] == true,
      telegramUsername: json['telegram_username']?.toString(),
      fullName: json['full_name']?.toString(),
      inviteToken: json['invite_token']?.toString(),
      inviteLink: json['invite_link']?.toString(),
    );
  }
}

class SosConfigData {
  final bool botConfigured;
  final String? botUsername;
  final String patientName;
  final List<SosEmergencyContactItem> contacts;
  final String messageTemplate;
  final bool includeLocation;
  final int countdownSeconds;

  const SosConfigData({
    required this.botConfigured,
    this.botUsername,
    required this.patientName,
    required this.contacts,
    required this.messageTemplate,
    required this.includeLocation,
    required this.countdownSeconds,
  });

  factory SosConfigData.fromJson(Map<String, dynamic> json) {
    final rawContacts = json['emergency_contacts'];
    final settings = json['sos_settings'] is Map<String, dynamic>
        ? json['sos_settings'] as Map<String, dynamic>
        : const <String, dynamic>{};
    return SosConfigData(
      botConfigured: json['bot_configured'] == true,
      botUsername: json['bot_username']?.toString(),
      patientName: json['patient_name']?.toString() ?? 'Pengguna BantuSehat',
      contacts: rawContacts is List
          ? rawContacts
              .whereType<Map<String, dynamic>>()
              .map(SosEmergencyContactItem.fromJson)
              .toList(growable: false)
          : const [],
      messageTemplate:
          settings['message_template']?.toString() ??
          'Saya sedang dalam kondisi darurat dan membutuhkan bantuan segera.',
      includeLocation: settings['include_location'] != false,
      countdownSeconds: (settings['countdown_seconds'] as num?)?.toInt() ?? 7,
    );
  }
}

abstract interface class ISosConfigRepository {
  Future<SosConfigData> getConfig();

  Future<SosConfigData> upsertConfig({
    required List<SosEmergencyContactItem> contacts,
    required String messageTemplate,
    required bool includeLocation,
    required int countdownSeconds,
  });

  Future<SosPhoneValidationResult> validatePhone(String phone);

  Future<Map<String, dynamic>> triggerSos({
    double? latitude,
    double? longitude,
    double? accuracyMeters,
    String triggerSource = 'manual_sos',
    String? customMessage,
  });
}
