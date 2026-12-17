import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/repositories/i_auth_repository.dart';

Future<void> showMedicalProfileSheet(
  BuildContext context, {
  required IAuthRepository auth,
  bool allowSkip = false,
}) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
      child: _MedicalProfileSheetBody(allowSkip: allowSkip, auth: auth),
    ),
  );
}

class _MedicalProfileSheetBody extends StatefulWidget {
  final bool allowSkip;
  final IAuthRepository auth;
  const _MedicalProfileSheetBody({required this.allowSkip, required this.auth});

  @override
  State<_MedicalProfileSheetBody> createState() =>
      _MedicalProfileSheetBodyState();
}

class _MedicalProfileSheetBodyState extends State<_MedicalProfileSheetBody> {
  late final _repo = ServiceLocator.medicalProfileRepository(auth: widget.auth);
  final _nameCtrl = TextEditingController();
  final _dobCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _emergencyCtrl = TextEditingController();
  final _allergiesCtrl = TextEditingController();
  final _chronicCtrl = TextEditingController();
  final _medsCtrl = TextEditingController();
  final _nikCtrl = TextEditingController();

  String? _gender;
  bool _loading = true;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _dobCtrl.dispose();
    _addressCtrl.dispose();
    _phoneCtrl.dispose();
    _emergencyCtrl.dispose();
    _allergiesCtrl.dispose();
    _chronicCtrl.dispose();
    _medsCtrl.dispose();
    _nikCtrl.dispose();
    super.dispose();
  }

  List<String> _splitCsv(String raw) =>
      raw.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).toList();

  Future<void> _load() async {
    try {
      final data = await _repo.getProfile();
      if (!mounted) return;
      _nameCtrl.text = (data['full_name'] ?? '').toString();
      _dobCtrl.text = (data['birth_date'] ?? '').toString();
      final g = data['gender']?.toString();
      _gender = (g == 'male' || g == 'female') ? g : null;
      _addressCtrl.text = (data['address'] ?? '').toString();
      _phoneCtrl.text = (data['phone'] ?? '').toString();
      _emergencyCtrl.text = (data['emergency_contact'] ?? '').toString();
      _allergiesCtrl.text = ((data['allergies'] as List?) ?? []).join(', ');
      _chronicCtrl.text = ((data['chronic_conditions'] as List?) ?? []).join(
        ', ',
      );
      _medsCtrl.text = ((data['regular_medications'] as List?) ?? []).join(
        ', ',
      );
      _nikCtrl.text = (data['nik'] ?? '').toString();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await _repo.updateProfile({
        'full_name': _nameCtrl.text.trim(),
        'birth_date': _dobCtrl.text.trim().isEmpty
            ? null
            : _dobCtrl.text.trim(),
        'gender': _gender,
        'address': _addressCtrl.text.trim().isEmpty
            ? null
            : _addressCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim().isEmpty ? null : _phoneCtrl.text.trim(),
        'emergency_contact': _emergencyCtrl.text.trim().isEmpty
            ? null
            : _emergencyCtrl.text.trim(),
        'allergies': _splitCsv(_allergiesCtrl.text),
        'chronic_conditions': _splitCsv(_chronicCtrl.text),
        'regular_medications': _splitCsv(_medsCtrl.text),
        'nik': _nikCtrl.text.trim().isEmpty ? null : _nikCtrl.text.trim(),
      });
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _skip() async {
    try {
      await _repo.skipOnboarding();
    } catch (_) {}
    if (mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Profil Medis & Identitas Pasien',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 6),
          const Text(
            'Data yang belum diisi tetap berstatus “Belum diisi” dan tidak dikarang.',
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: ContentSkeleton(layout: SkeletonLayout.form, count: 2),
              ),
            )
          else ...[
            TextField(
              controller: _nameCtrl,
              decoration: const InputDecoration(labelText: 'Nama lengkap'),
            ),
            TextField(
              controller: _dobCtrl,
              decoration: const InputDecoration(
                labelText: 'Tanggal lahir (YYYY-MM-DD)',
              ),
            ),
            DropdownButtonFormField<String?>(
              initialValue: _gender,
              decoration: const InputDecoration(labelText: 'Jenis kelamin'),
              items: const [
                DropdownMenuItem(value: null, child: Text('Belum diisi')),
                DropdownMenuItem(value: 'male', child: Text('Laki-laki')),
                DropdownMenuItem(value: 'female', child: Text('Perempuan')),
              ],
              onChanged: (v) => setState(() => _gender = v),
            ),
            TextField(
              controller: _nikCtrl,
              keyboardType: TextInputType.number,
              maxLength: 16,
              decoration: const InputDecoration(
                labelText: 'NIK (16 digit, opsional)',
              ),
            ),
            TextField(
              controller: _phoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Nomor telepon'),
            ),
            TextField(
              controller: _addressCtrl,
              decoration: const InputDecoration(labelText: 'Alamat'),
            ),
            TextField(
              controller: _emergencyCtrl,
              decoration: const InputDecoration(labelText: 'Kontak darurat'),
            ),
            TextField(
              controller: _allergiesCtrl,
              decoration: const InputDecoration(
                labelText: 'Alergi (pisahkan koma)',
              ),
            ),
            TextField(
              controller: _chronicCtrl,
              decoration: const InputDecoration(
                labelText: 'Penyakit/kondisi kronis (pisahkan koma)',
              ),
            ),
            TextField(
              controller: _medsCtrl,
              decoration: const InputDecoration(
                labelText: 'Obat rutin (pisahkan koma)',
              ),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(_error!, style: const TextStyle(color: Colors.red)),
              ),
            const SizedBox(height: 16),
            Row(
              children: [
                FilledButton(
                  onPressed: _saving ? null : _save,
                  child: SkeletonLabel('Simpan', busy: _saving),
                ),
                const SizedBox(width: 12),
                if (widget.allowSkip)
                  OutlinedButton(
                    onPressed: _saving ? null : _skip,
                    child: const Text('Lewati dulu'),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
