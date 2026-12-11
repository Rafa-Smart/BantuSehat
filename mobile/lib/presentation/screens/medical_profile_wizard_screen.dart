import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/services/medical_profile_onboarding.dart';
import '../controllers/medical_profile_wizard_controller.dart';

/// Wizard profil medis 7 langkah (setara /onboarding/profile web).
class MedicalProfileWizardScreen extends StatefulWidget {
  const MedicalProfileWizardScreen({
    super.key,
    required this.controller,
    required this.onDone,
  });

  final MedicalProfileWizardController controller;
  final VoidCallback onDone;

  @override
  State<MedicalProfileWizardScreen> createState() => _MedicalProfileWizardScreenState();
}

class _MedicalProfileWizardScreenState extends State<MedicalProfileWizardScreen> {
  MedicalProfileWizardController get _c => widget.controller;

  late final _name = TextEditingController(text: _c.draft.fullName);
  late final _phone = TextEditingController(text: _c.draft.phone);
  late final _emergency = TextEditingController(text: _c.draft.emergencyContact);
  late final _address = TextEditingController(text: _c.draft.address);

  @override
  void dispose() {
    for (final c in [_name, _phone, _emergency, _address]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _next() async {
    if (!_c.isLastStep) {
      _c.next();
      return;
    }
    if (await _c.finish()) widget.onDone();
  }

  Future<void> _skipAll() async {
    await _c.skipAll();
    widget.onDone();
  }

  void _update(MedicalProfileDraft Function(MedicalProfileDraft) change) =>
      _c.updateDraft(change);

  Future<void> _pickBirthDate() async {
    final current = DateTime.tryParse(_c.draft.birthDate);
    final picked = await showDatePicker(
      context: context,
      initialDate: current ?? DateTime(1990),
      firstDate: DateTime(1900),
      lastDate: DateTime.now(),
    );
    if (picked == null) return;
    final iso =
        '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    _update((d) => d.copyWith(birthDate: iso));
  }

  Widget _field(
    TextEditingController controller,
    String label,
    String hint,
    void Function(String) onChanged, {
    TextInputType? keyboard,
    int maxLines = 1,
    Key? key,
  }) => TextField(
    key: key,
    controller: controller,
    keyboardType: keyboard,
    maxLines: maxLines,
    onChanged: onChanged,
    decoration: InputDecoration(
      labelText: label,
      hintText: hint,
      border: const OutlineInputBorder(),
    ),
  );

  Widget _stepBody(int step) {
    final d = _c.draft;
    switch (step) {
      case 0:
        return _field(
          _name,
          'Nama lengkap',
          'Contoh: Budi Santoso',
          (v) => _update((d) => d.copyWith(fullName: v)),
          key: const Key('onb-fullname'),
        );
      case 1:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            OutlinedButton.icon(
              onPressed: _pickBirthDate,
              icon: const Icon(Icons.cake_outlined),
              label: Text(d.birthDate.isEmpty ? 'Tanggal lahir' : d.birthDate),
            ),
            const SizedBox(height: 16),
            Text('Jenis kelamin', style: AppTypography.caption),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                for (final (value, label) in const [('male', 'Laki-laki'), ('female', 'Perempuan')])
                  ChoiceChip(
                    label: Text(label),
                    selected: d.gender == value,
                    onSelected: (_) => _update((d) => d.copyWith(gender: value)),
                  ),
              ],
            ),
          ],
        );
      case 2:
        return _field(
          _phone,
          'Nomor HP (terdaftar di Telegram)',
          '081234567890 atau +6281234567890',
          (v) => _update((d) => d.copyWith(phone: v)),
          keyboard: TextInputType.phone,
        );
      case 3:
        return Column(
          children: [
            _field(
              _emergency,
              'Ringkasan kontak darurat utama (opsional)',
              'Nama (nomor HP)',
              (v) => _update((d) => d.copyWith(emergencyContact: v)),
            ),
            const SizedBox(height: 12),
            _field(
              _address,
              'Alamat tempat tinggal',
              'Contoh: Jl. Merdeka No. 12, Jakarta Selatan',
              (v) => _update((d) => d.copyWith(address: v)),
              maxLines: 2,
            ),
          ],
        );
      case 4:
        return _MedicalTagSelector(
          kind: 'allergy',
          label: 'Alergi obat, makanan, atau pemicu lain',
          hint: 'Ketik nama alergi (mis. Penisilin, Udang) lalu + Tambah',
          values: d.allergies,
          controller: _c,
          onChanged: (v) => _update((d) => d.copyWith(allergies: v)),
        );
      case 5:
        return _MedicalTagSelector(
          kind: 'condition',
          label: 'Penyakit / kondisi kronis',
          hint: 'Ketik kondisi (mis. Hipertensi, Asma) lalu + Tambah',
          values: d.chronicConditions,
          controller: _c,
          onChanged: (v) => _update((d) => d.copyWith(chronicConditions: v)),
        );
      default:
        return _MedicalTagSelector(
          kind: 'medication',
          label: 'Obat rutin yang sedang dikonsumsi',
          hint: 'Ketik nama obat (mis. Metformin) lalu + Tambah',
          values: d.regularMedications,
          controller: _c,
          onChanged: (v) => _update((d) => d.copyWith(regularMedications: v)),
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      child: Scaffold(
        backgroundColor: AppColors.canvasBg,
        body: SafeArea(
          child: ListenableBuilder(
            listenable: _c,
            builder: (context, _) {
              if (_c.loading) {
                return const Center(child: Text('Menyiapkan profil medis Anda...'));
              }
              final meta = MedicalProfileWizardController.stepMeta[_c.step];
              final last = _c.isLastStep;
              return ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  Row(
                    children: [
                      Chip(
                        label: Text(
                          'Langkah ${_c.step + 1} dari ${MedicalProfileWizardController.totalSteps}',
                        ),
                      ),
                      const Spacer(),
                      TextButton(
                        onPressed: _c.busy ? null : () => unawaited(_skipAll()),
                        child: const Text('Lewati semua'),
                      ),
                    ],
                  ),
                  LinearProgressIndicator(value: _c.progress),
                  const SizedBox(height: 20),
                  Text(meta.title, style: AppTypography.titleLarge),
                  const SizedBox(height: 6),
                  Text(meta.subtitle, style: AppTypography.bodyMedium),
                  const SizedBox(height: 20),
                  _stepBody(_c.step),
                  if (_c.error != null) ...[
                    const SizedBox(height: 12),
                    Text(
                      _c.error!,
                      style: AppTypography.caption.copyWith(color: AppColors.rose600),
                    ),
                  ],
                  const SizedBox(height: 24),
                  Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      if (_c.step > 0)
                        OutlinedButton(
                          onPressed: _c.busy ? null : _c.back,
                          child: const Text('← Kembali'),
                        ),
                      TextButton(
                        onPressed: _c.busy ? null : () => unawaited(_next()),
                        child: Text(last ? 'Lewati & selesai' : 'Lewati langkah ini'),
                      ),
                      FilledButton(
                        key: const Key('onb-next'),
                        onPressed: _c.busy ? null : () => unawaited(_next()),
                        child: Text(
                          _c.busy
                              ? 'Menyimpan...'
                              : last
                              ? 'Simpan & Masuk'
                              : 'Lanjut →',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Seluruh data dienkripsi AES-256-GCM dan dapat diubah kapan saja melalui menu Pengaturan.',
                    textAlign: TextAlign.center,
                    style: AppTypography.caption,
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

class _MedicalTagSelector extends StatefulWidget {
  const _MedicalTagSelector({
    required this.kind,
    required this.label,
    required this.hint,
    required this.values,
    required this.controller,
    required this.onChanged,
  });

  final String kind;
  final String label;
  final String hint;
  final List<String> values;
  final MedicalProfileWizardController controller;
  final ValueChanged<List<String>> onChanged;

  @override
  State<_MedicalTagSelector> createState() => _MedicalTagSelectorState();
}

class _MedicalTagSelectorState extends State<_MedicalTagSelector> {
  final _input = TextEditingController();
  List<String> _suggestions = const [];
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _loadSuggestions('');
  }

  @override
  void didUpdateWidget(covariant _MedicalTagSelector old) {
    super.didUpdateWidget(old);
    if (old.kind != widget.kind) {
      _input.clear();
      _loadSuggestions('');
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _input.dispose();
    super.dispose();
  }

  Future<void> _loadSuggestions(String query) async {
    final items = await widget.controller.repository.suggest(widget.kind, query: query);
    if (mounted) setState(() => _suggestions = items);
  }

  void _add(String raw) {
    final value = raw.trim();
    if (value.isEmpty) return;
    final exists = widget.values.any((v) => v.toLowerCase() == value.toLowerCase());
    if (!exists) widget.onChanged([...widget.values, value]);
    _input.clear();
  }

  @override
  Widget build(BuildContext context) {
    final remaining = _suggestions
        .where((s) => !widget.values.any((v) => v.toLowerCase() == s.toLowerCase()))
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(widget.label, style: AppTypography.caption.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _input,
                decoration: InputDecoration(hintText: widget.hint, border: const OutlineInputBorder()),
                onSubmitted: _add,
                onChanged: (q) {
                  _debounce?.cancel();
                  _debounce = Timer(const Duration(milliseconds: 300), () => _loadSuggestions(q));
                },
              ),
            ),
            const SizedBox(width: 8),
            FilledButton(onPressed: () => _add(_input.text), child: const Text('+ Tambah')),
          ],
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            for (final v in widget.values)
              InputChip(
                label: Text(v),
                onDeleted: () => widget.onChanged(widget.values.where((x) => x != v).toList()),
              ),
          ],
        ),
        if (remaining.isNotEmpty) ...[
          const SizedBox(height: 10),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final s in remaining) ActionChip(label: Text(s), onPressed: () => _add(s)),
            ],
          ),
        ],
      ],
    );
  }
}
