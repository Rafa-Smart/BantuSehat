import '../../domain/repositories/i_auth_repository.dart';
import '../network/api_client.dart';
import '../network/api_endpoints.dart';

class TelegramNotificationStatus {
  final String? phoneNumber;
  final bool hasPhoneNumber;
  final String timezone;
  final String botUsername;
  final bool isLinked;
  final String? telegramUsername;
  final String? telegramFirstName;
  final bool notificationsEnabled;

  const TelegramNotificationStatus({
    this.phoneNumber,
    this.hasPhoneNumber = false,
    this.timezone = 'Asia/Jakarta',
    this.botUsername = 'BantuSehatBot',
    this.isLinked = false,
    this.telegramUsername,
    this.telegramFirstName,
    this.notificationsEnabled = false,
  });

  factory TelegramNotificationStatus.fromJson(Map<String, dynamic> json) {
    final phone = json['phone_number'] as String?;
    return TelegramNotificationStatus(
      phoneNumber: phone,
      hasPhoneNumber: (json['has_phone_number'] as bool?) ??
          (phone != null && phone.trim().isNotEmpty),
      timezone: (json['timezone'] as String?) ?? 'Asia/Jakarta',
      botUsername: (json['bot_username'] as String?) ?? 'BantuSehatBot',
      isLinked: (json['is_linked'] as bool?) ?? false,
      telegramUsername: json['telegram_username'] as String?,
      telegramFirstName: json['telegram_first_name'] as String?,
      notificationsEnabled:
          (json['telegram_notifications_enabled'] as bool?) ?? false,
    );
  }
}

/// Tautan sekali pakai dari backend: buka `appLink` (aplikasi Telegram), atau `deepLink` (https).
class TelegramLinkToken {
  final String appLink;
  final String deepLink;
  final int expiresIn;

  const TelegramLinkToken({
    required this.appLink,
    required this.deepLink,
    required this.expiresIn,
  });

  factory TelegramLinkToken.fromJson(Map<String, dynamic> json) {
    final app = json['app_link'];
    final web = json['deep_link'];
    if (app is! String || web is! String) {
      throw const FormatException('Tautan Telegram dari server tidak valid.');
    }
    final ttl = json['expires_in'];
    return TelegramLinkToken(
      appLink: app,
      deepLink: web,
      expiresIn: ttl is int ? ttl : 600,
    );
  }
}

class TelegramNotificationService {
  final ApiClient _apiClient;

  TelegramNotificationService({ApiClient? apiClient, IAuthRepository? auth})
      : _apiClient = apiClient ?? ApiClient(auth: auth);

  Future<TelegramNotificationStatus> fetchStatus() async {
    final res = await _apiClient.get(
      ApiEndpoints.telegramStatus,
      authenticated: true,
    );
    return TelegramNotificationStatus.fromJson(
      Map<String, dynamic>.from(res as Map),
    );
  }

  Future<TelegramNotificationStatus> savePhone(
    String phoneNumber, {
    String timezone = 'Asia/Jakarta',
  }) async {
    final res = await _apiClient.put(
      ApiEndpoints.telegramPhone,
      authenticated: true,
      body: {'phone_number': phoneNumber.trim(), 'timezone': timezone},
    );
    return TelegramNotificationStatus.fromJson(
      Map<String, dynamic>.from(res as Map),
    );
  }

  Future<TelegramNotificationStatus> setEnabled(bool enabled) async {
    final res = await _apiClient.put(
      ApiEndpoints.telegramPreferences,
      authenticated: true,
      body: {'enabled': enabled},
    );
    return TelegramNotificationStatus.fromJson(
      Map<String, dynamic>.from(res as Map),
    );
  }

  Future<TelegramLinkToken> createLinkToken() async {
    final res = await _apiClient.post(
      ApiEndpoints.telegramLinkToken,
      authenticated: true,
    );
    return TelegramLinkToken.fromJson(Map<String, dynamic>.from(res as Map));
  }

  Future<void> sendTestNotification() async {
    await _apiClient.post(
      ApiEndpoints.telegramTest,
      authenticated: true,
    );
  }

  Future<TelegramNotificationStatus> unlink() async {
    final res = await _apiClient.delete(
      ApiEndpoints.telegramLink,
      authenticated: true,
    );
    return TelegramNotificationStatus.fromJson(
      Map<String, dynamic>.from(res as Map),
    );
  }
}
