import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/entities/patient_consent_entity.dart';

class PrivacyNoticeContent extends StatelessWidget {
  const PrivacyNoticeContent({
    super.key,
    required this.status,
    required this.noticeRead,
    required this.healthDataAccepted,
    required this.aiProcessingAcknowledged,
    required this.busy,
    required this.onNoticeReadChanged,
    required this.onHealthDataChanged,
    required this.onAiProcessingChanged,
  });

  final PatientConsentEntity status;
  final bool noticeRead;
  final bool healthDataAccepted;
  final bool aiProcessingAcknowledged;
  final bool busy;
  final ValueChanged<bool> onNoticeReadChanged;
  final ValueChanged<bool> onHealthDataChanged;
  final ValueChanged<bool> onAiProcessingChanged;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Ketentuan privasi',
          style: Theme.of(context).textTheme.titleMedium
              ?.copyWith(color: AppColors.navy800, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (
                var index = 0;
                index < status.noticeSections.length;
                index++
              ) ...[
                if (index > 0) ...[
                  const SizedBox(height: 16),
                  const Divider(height: 1, color: AppColors.sky200),
                  const SizedBox(height: 16),
                ],
                Text(
                  status.noticeSections[index].heading,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  status.noticeSections[index].body,
                  style: Theme.of(context).textTheme.bodyMedium
                      ?.copyWith(color: AppColors.textBody, height: 1.5),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 24),
        Text(
          'Persetujuan Anda',
          style: Theme.of(context).textTheme.titleMedium
              ?.copyWith(color: AppColors.navy800, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 10),
        _ConsentCheck(
          value: noticeRead,
          busy: busy,
          label: 'Saya telah membaca dan memahami seluruh pemberitahuan privasi di atas.',
          onChanged: onNoticeReadChanged,
        ),
        _ConsentCheck(
          value: healthDataAccepted,
          busy: busy,
          label: 'Saya menyetujui pemrosesan data kesehatan (keluhan, hasil lab, foto medis) semata-mata untuk layanan klinis BantuSehat.',
          onChanged: onHealthDataChanged,
        ),
        _ConsentCheck(
          value: aiProcessingAcknowledged,
          busy: busy,
          label: 'Saya memahami bahwa AI berfungsi sebagai Clinical Decision Support System (CDSS) dan bukan pengganti diagnosis dokter.',
          onChanged: onAiProcessingChanged,
        ),
      ],
    );
  }
}

class _ConsentCheck extends StatelessWidget {
  const _ConsentCheck({
    required this.value,
    required this.busy,
    required this.label,
    required this.onChanged,
  });

  final bool value;
  final bool busy;
  final String label;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 9),
      decoration: BoxDecoration(
        color: value ? AppColors.sky100 : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : value
              ? AppColors.sky600
              : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Material(
        color: Colors.transparent,
        child: CheckboxListTile(
          value: value,
          onChanged: busy ? null : (next) => onChanged(next ?? false),
          controlAffinity: ListTileControlAffinity.leading,
          activeColor: AppColors.navy800,
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 9,
            vertical: 3,
          ),
          checkboxShape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(5),
          ),
          title: Text(
            label,
            style: Theme.of(context).textTheme.bodyMedium
                ?.copyWith(color: AppColors.textMain, height: 1.4),
          ),
        ),
      ),
    );
  }
}
