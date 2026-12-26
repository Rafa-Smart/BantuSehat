import 'package:flutter/material.dart';

import '../../screens/medical_disclaimer_screen.dart';
import '../../screens/privacy_policy_screen.dart';

/// Tautan di bawah kartu masuk/daftar. Kebijakan Privasi dan Disclaimer Medis selalu ada
/// (membuka halamannya sendiri); "Tentang aplikasi" dan "Panduan" hanya bila callback diberikan.
class AuthFooterLinks extends StatelessWidget {
  final bool loading;
  final VoidCallback? onOpenIntro;
  final VoidCallback? onOpenGuide;

  const AuthFooterLinks({
    super.key,
    required this.loading,
    this.onOpenIntro,
    this.onOpenGuide,
  });

  void _open(BuildContext context, Widget page) =>
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => page));

  @override
  Widget build(BuildContext context) {
    return Wrap(
      alignment: WrapAlignment.center,
      spacing: 4,
      children: [
        if (onOpenIntro != null)
          _link('Tentang aplikasi', loading ? null : onOpenIntro),
        if (onOpenGuide != null) _link('Panduan', loading ? null : onOpenGuide),
        _link(
          'Kebijakan Privasi',
          loading ? null : () => _open(context, const PrivacyPolicyScreen()),
        ),
        _link(
          'Disclaimer Medis',
          loading
              ? null
              : () => _open(context, const MedicalDisclaimerScreen()),
        ),
      ],
    );
  }

  Widget _link(String label, VoidCallback? onPressed) =>
      TextButton(onPressed: onPressed, child: Text(label));
}
