import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/medical_profile_onboarding.dart';
import '../../controllers/medical_profile_wizard_controller.dart';
import 'medical_profile_tag_selector.dart';
import 'onboarding_phone_status.dart';

class MedicalProfileStepContent extends StatefulWidget {
  const MedicalProfileStepContent({super.key, required this.controller});

  final MedicalProfileWizardController controller;

  @override
  State<MedicalProfileStepContent> createState() =>
      _MedicalProfileStepContentState();
}

class _MedicalProfileStepContentState extends State<MedicalProfileStepContent> {
  MedicalProfileWizardController get _controller => widget.controller;

  late final _name = TextEditingController(text: _controller.draft.fullName);
  late final _phone = TextEditingController(text: _controller.draft.phone);
  late final _contact = TextEditingController(
    text: _controller.draft.emergencyContact,
  );
  late final _address = TextEditingController(text: _controller.draft.address);

  @override
  void dispose() {
    for (final field in [_name, _phone, _contact, _address]) {
      field.dispose();
    }
    super.dispose();
  }

  void _update(MedicalProfileDraft Function(MedicalProfileDraft) change) {
    _controller.updateDraft(change);
  }

  Future<void> _pickBirthDate() async {
    final selected = await showDatePicker(
      context: context,
      initialDate:
          DateTime.tryParse(_controller.draft.birthDate) ?? DateTime(1990),
      firstDate: DateTime(1900),
      lastDate: DateTime.now(),
    );
    if (selected == null) return;
    final date =
        '${selected.year.toString().padLeft(4, '0')}-'
        '${selected.month.toString().padLeft(2, '0')}-'
        '${selected.day.toString().padLeft(2, '0')}';
    _update((draft) => draft.copyWith(birthDate: date));
  }

  Widget _textField({
    required TextEditingController controller,
    required String label,
    required String hint,
    required ValueChanged<String> onChanged,
    TextInputType? keyboardType,
    int maxLines = 1,
    Key? key,
  }) {
    return TextField(
      key: key,
      controller: controller,
      keyboardType: keyboardType,
      maxLines: maxLines,
      onChanged: onChanged,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        filled: true,
        fillColor: AppColors.surfaceOff,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 16,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.sky200),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.sky200),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.sky600, width: 1.5),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final draft = _controller.draft;
    switch (_controller.step) {
      case 0:
        return _textField(
          key: const Key('onb-fullname'),
          controller: _name,
          label: 'Nama lengkap',
          hint: 'Sesuai identitas Anda',
          onChanged: (value) =>
              _update((current) => current.copyWith(fullName: value)),
        );
      case 1:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Tanggal lahir',
              style: Theme.of(context).textTheme.labelLarge,
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: _pickBirthDate,
              icon: const Icon(Icons.calendar_today_outlined, size: 18),
              label: Text(
                draft.birthDate.isEmpty
                    ? 'Pilih tanggal lahir'
                    : draft.birthDate,
              ),
              style: OutlinedButton.styleFrom(
                alignment: Alignment.centerLeft,
                minimumSize: const Size.fromHeight(54),
              ),
            ),
            const SizedBox(height: 22),
            Text(
              'Jenis kelamin',
              style: Theme.of(context).textTheme.labelLarge,
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                for (final (value, label) in const [
                  ('male', 'Laki-laki'),
                  ('female', 'Perempuan'),
                ])
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.only(right: value == 'male' ? 8 : 0),
                      child: ChoiceChip(
                        label: SizedBox(
                          width: double.infinity,
                          child: Text(label, textAlign: TextAlign.center),
                        ),
                        selected: draft.gender == value,
                        selectedColor: AppColors.sky100,
                        side: BorderSide(
                          color: draft.gender == value
                              ? AppColors.sky600
                              : AppColors.sky200,
                        ),
                        onSelected: (_) => _update(
                          (current) => current.copyWith(gender: value),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ],
        );
      case 2:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _textField(
              controller: _phone,
              label: 'Nomor HP',
              hint: 'Contoh: 081234567890',
              keyboardType: TextInputType.phone,
              onChanged: (value) =>
                  _update((current) => current.copyWith(phone: value)),
            ),
            OnboardingPhoneStatus(phone: _controller.draft.phone),
            const SizedBox(height: 12),
            Text(
              'Gunakan nomor yang terdaftar di Telegram untuk menerima pengingat.',
              style: Theme.of(context).textTheme.bodySmall
                  ?.copyWith(color: AppColors.textMuted),
            ),
          ],
        );
      case 3:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _textField(
              controller: _contact,
              label: 'Kontak darurat',
              hint: 'Nama dan nomor HP',
              onChanged: (value) => _update(
                (current) => current.copyWith(emergencyContact: value),
              ),
            ),
            const SizedBox(height: 16),
            _textField(
              controller: _address,
              label: 'Alamat tempat tinggal',
              hint: 'Alamat lengkap',
              maxLines: 2,
              onChanged: (value) =>
                  _update((current) => current.copyWith(address: value)),
            ),
          ],
        );
      case 4:
        return MedicalProfileTagSelector(
          controller: _controller,
          kind: 'allergy',
          label: 'Alergi',
          hint: 'Mis. Penisilin, udang',
          values: draft.allergies,
          onChanged: (values) =>
              _update((current) => current.copyWith(allergies: values)),
        );
      case 5:
        return MedicalProfileTagSelector(
          controller: _controller,
          kind: 'condition',
          label: 'Kondisi kesehatan',
          hint: 'Mis. Hipertensi, asma',
          values: draft.chronicConditions,
          onChanged: (values) =>
              _update((current) => current.copyWith(chronicConditions: values)),
        );
      default:
        return MedicalProfileTagSelector(
          controller: _controller,
          kind: 'medication',
          label: 'Obat rutin',
          hint: 'Mis. Metformin',
          values: draft.regularMedications,
          onChanged: (values) => _update(
            (current) => current.copyWith(regularMedications: values),
          ),
        );
    }
  }
}
