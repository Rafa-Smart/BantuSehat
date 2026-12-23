import 'package:flutter/foundation.dart';

import '../../domain/entities/scan_chat_handoff.dart';

/// Menyimpan satu rujukan scan→chat di memori: berlaku 15 menit dan
/// hanya bisa diambil sekali (setara sessionStorage web).
class ScanChatHandoffController extends ChangeNotifier {
  ScanChatHandoffController({DateTime Function()? clock})
    : _clock = clock ?? DateTime.now;

  static const Duration maxAge = Duration(minutes: 15);

  final DateTime Function() _clock;
  ScanChatHandoff? _pending;
  DateTime? _createdAt;
  String? _activeReferralSource;

  bool get hasPending => _pending != null;

  /// Label rujukan yang sedang ditampilkan di composer chat.
  String? get activeReferralSource => _activeReferralSource;

  void clearActiveReferral() {
    if (_activeReferralSource == null) return;
    _activeReferralSource = null;
    notifyListeners();
  }

  /// Tampilkan label rujukan untuk draf prefill (setara `inferClinicalReferralSource` web).
  void showReferral(String? source) {
    if (_activeReferralSource == source) return;
    _activeReferralSource = source;
    notifyListeners();
  }

  void write(ScanChatHandoff handoff) {
    _pending = handoff;
    _createdAt = _clock();
    notifyListeners();
  }

  ScanChatHandoff? consume() {
    final handoff = _pending;
    final createdAt = _createdAt;
    _pending = null;
    _createdAt = null;
    if (handoff == null || createdAt == null) return null;
    notifyListeners();
    if (handoff.prompt.trim().isEmpty ||
        handoff.referralSource.trim().isEmpty ||
        _clock().difference(createdAt) > maxAge) {
      return null;
    }
    _activeReferralSource = handoff.referralSource;
    return handoff;
  }
}
