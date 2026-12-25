import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/di/service_locator.dart';
import '../../../domain/repositories/i_sos_config_repository.dart';
import '../../../domain/services/phone_verification_status.dart';

/// Memeriksa nomor yang diketik ke database; tidak menyimpan apa pun.
class OnboardingPhoneStatus extends StatefulWidget {
  const OnboardingPhoneStatus({
    super.key,
    required this.phone,
    this.repository,
  });

  final String phone;
  final ISosConfigRepository? repository;

  @override
  State<OnboardingPhoneStatus> createState() => _OnboardingPhoneStatusState();
}

class _OnboardingPhoneStatusState extends State<OnboardingPhoneStatus> {
  static const _debounce = Duration(milliseconds: 600);

  late final ISosConfigRepository _repo =
      widget.repository ?? ServiceLocator.sosConfigRepository();
  Timer? _timer;
  String? _checkedPhone;
  PhoneVerificationState _state = PhoneVerificationState.idle;

  @override
  void initState() {
    super.initState();
    _schedule();
  }

  @override
  void didUpdateWidget(covariant OnboardingPhoneStatus oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.phone != widget.phone) _schedule();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _schedule() {
    _timer?.cancel();
    if (!isPhoneCandidate(widget.phone)) {
      return;
    }
    final phone = widget.phone;
    _timer = Timer(_debounce, () async {
      try {
        final res = await _repo.validatePhone(phone);
        _show(
          phone,
          res.found
              ? PhoneVerificationState.verified
              : PhoneVerificationState.unverified,
        );
      } catch (_) {
        _show(phone, PhoneVerificationState.error);
      }
    });
  }

  void _show(String phone, PhoneVerificationState state) {
    if (!mounted || phone != widget.phone) return;
    setState(() {
      _checkedPhone = phone;
      _state = state;
    });
  }

  @override
  Widget build(BuildContext context) {
    // Hasil lama tidak berlaku untuk nomor yang sudah diubah.
    if (_checkedPhone != widget.phone || !isPhoneCandidate(widget.phone)) {
      return const SizedBox.shrink();
    }
    final verified = _state == PhoneVerificationState.verified;
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Text(
        phoneVerificationCopy(_state),
        style: Theme.of(context).textTheme.bodySmall?.copyWith(
          color: verified ? Colors.teal.shade700 : Colors.amber.shade800,
        ),
      ),
    );
  }
}
