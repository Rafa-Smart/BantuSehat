import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../state/healty_app_state.dart';

import 'package:flutter/services.dart';

import '../../domain/services/handshake_claim_validation.dart';
import '../widgets/simpus_copy_button.dart';
import '../widgets/healty_app_bar.dart';

class DoctorHandshakeReviewScreen extends StatefulWidget {
  final HealtyAppState appState;

  const DoctorHandshakeReviewScreen({super.key, required this.appState});

  @override
  State<DoctorHandshakeReviewScreen> createState() =>
      _DoctorHandshakeReviewScreenState();
}

class _DoctorHandshakeReviewScreenState
    extends State<DoctorHandshakeReviewScreen> {
  final _idCtrl = TextEditingController();
  final _pinCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  String? _sessionToken;
  Map<String, dynamic>? _soapBundle;
  final List<_PrescriptionDraft> _meds = [];
  bool _claiming = false;
  bool _completing = false;
  bool _completed = false;
  String? _error;

  @override
  void dispose() {
    _idCtrl.dispose();
    _pinCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _claim() async {
    final HandshakeClaimInput claim;
    try {
      claim = validateHandshakeClaim(_idCtrl.text, _pinCtrl.text);
    } on HandshakeValidationException catch (e) {
      setState(() => _error = e.message);
      return;
    }
    setState(() {
      _claiming = true;
      _error = null;
    });
    try {
      final res = await widget.appState.claimHandshakeSession(
        handshakeId: claim.handshakeId,
        pin: claim.pin,
      );
      if (!mounted) return;
      setState(() {
        _sessionToken = res['session_token']?.toString();
        final rawBundle = res['soap_bundle'];
        _soapBundle = rawBundle is Map
            ? Map<String, dynamic>.from(rawBundle)
            : const <String, dynamic>{};
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _claiming = false);
    }
  }

  Future<void> _addMedicationDialog() async {
    final nameCtrl = TextEditingController();
    final dosageCtrl = TextEditingController(text: '500 mg');
    final freqCtrl = TextEditingController(text: '3x sehari setelah makan');
    final timeCtrl = TextEditingController(text: '07:00, 13:00, 19:00');
    final daysCtrl = TextEditingController(text: '3');

    final draft = await showDialog<_PrescriptionDraft>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Tambah Resep Elektronik'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(labelText: 'Nama Obat'),
              ),
              TextField(
                controller: dosageCtrl,
                decoration: const InputDecoration(labelText: 'Dosis'),
              ),
              TextField(
                controller: freqCtrl,
                decoration: const InputDecoration(labelText: 'Aturan Pakai'),
              ),
              TextField(
                controller: timeCtrl,
                decoration: const InputDecoration(
                  labelText: 'Jadwal (HH:MM, pisahkan koma)',
                ),
              ),
              TextField(
                controller: daysCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Durasi (hari)'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () {
              final name = nameCtrl.text.trim();
              if (name.isEmpty) return;
              final times = timeCtrl.text
                  .split(',')
                  .map((s) => s.trim())
                  .where(
                    (s) => RegExp(r'^(?:[01]\d|2[0-3]):[0-5]\d$').hasMatch(s),
                  )
                  .toList();
              Navigator.pop(
                ctx,
                _PrescriptionDraft(
                  medicineName: name,
                  dosage: dosageCtrl.text.trim(),
                  frequency: freqCtrl.text.trim(),
                  scheduledTimes: times.isEmpty ? ['08:00'] : times,
                  durationDays: int.tryParse(daysCtrl.text.trim()) ?? 3,
                ),
              );
            },
            child: const Text('Tambahkan'),
          ),
        ],
      ),
    );
    nameCtrl.dispose();
    dosageCtrl.dispose();
    freqCtrl.dispose();
    timeCtrl.dispose();
    daysCtrl.dispose();
    if (draft != null) setState(() => _meds.add(draft));
  }

  Future<void> _complete() async {
    final token = _sessionToken;
    if (token == null) return;
    setState(() {
      _completing = true;
      _error = null;
    });
    try {
      await widget.appState.completeHandshakeSession(
        handshakeId: _idCtrl.text.trim(),
        sessionToken: token,
        doctorNotes: _notesCtrl.text.trim(),
        prescribedMedications: _meds.map((m) => m.toJson()).toList(),
      );
      if (!mounted) return;
      setState(() => _completed = true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _completing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bundle = _soapBundle;
    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: HealtyAppBar(
          showSos: false,
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: Text(
            'Portal Periksa Dokter (/periksa)',
            style: AppTypography.titleLarge,
          ),
        ),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
          children: [
            if (_completed)
              FrostedGlassCard(
                padding: const EdgeInsets.all(20),
                child: Column(
                  children: [
                    const Icon(
                      Icons.verified_rounded,
                      color: AppColors.triageGreen,
                      size: 48,
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'Sesi Pemeriksaan Selesai & Tersinkron',
                      style: AppTypography.titleLarge,
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Resep dan catatan dokter telah dikirim ke perangkat pasien.',
                      style: AppTypography.bodyMedium,
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              )
            else if (bundle == null)
              FrostedGlassCard(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('VERIFIKASI PIN PASIEN', style: AppTypography.eyebrow),
                    const SizedBox(height: 6),
                    Text(
                      'Masukkan ID sesi dan 4 digit PIN yang ditunjukkan pasien untuk membaca ringkasan RME sementara.',
                      style: AppTypography.bodySmall,
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _idCtrl,
                      decoration: const InputDecoration(
                        labelText: 'ID Sesi Handshake',
                      ),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: _pinCtrl,
                      keyboardType: TextInputType.number,
                      maxLength: 4,
                      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                      decoration: const InputDecoration(
                        labelText: 'PIN 4 Digit',
                      ),
                    ),
                    if (_error != null) ...[
                      Text(
                        _error!,
                        style: AppTypography.caption.copyWith(
                          color: AppColors.triageRed,
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],
                    ButtonInButton(
                      label: _claiming
                          ? 'Memverifikasi...'
                          : 'Buka Ringkasan Pasien',
                      isLoading: _claiming,
                      onPressed: _claiming ? null : _claim,
                    ),
                  ],
                ),
              )
            else ...[
              SimpusCopyButton(bundle: bundle),
              const SizedBox(height: 14),
              FrostedGlassCard(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'RINGKASAN KLINIS PASIEN (RME)',
                      style: AppTypography.eyebrow,
                    ),
                    const SizedBox(height: 8),
                    for (final entry in bundle.entries.take(8))
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Text(
                          '${entry.key}: ${entry.value}',
                          style: AppTypography.bodySmall,
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              FrostedGlassCard(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Resep Obat (${_meds.length})',
                            style: AppTypography.titleMedium,
                          ),
                        ),
                        OutlinedButton.icon(
                          onPressed: _addMedicationDialog,
                          icon: const Icon(Icons.add, size: 16),
                          label: const Text('Tambah Obat'),
                        ),
                      ],
                    ),
                    for (var i = 0; i < _meds.length; i++)
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          '${_meds[i].medicineName} (${_meds[i].dosage})',
                        ),
                        subtitle: Text(
                          '${_meds[i].frequency} · ${_meds[i].scheduledTimes.join(", ")} (${_meds[i].durationDays} hari)',
                        ),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline_rounded),
                          onPressed: () => setState(() => _meds.removeAt(i)),
                        ),
                      ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: _notesCtrl,
                      maxLines: 3,
                      decoration: const InputDecoration(
                        labelText: 'Catatan & Instruksi Dokter',
                      ),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        _error!,
                        style: AppTypography.caption.copyWith(
                          color: AppColors.triageRed,
                        ),
                      ),
                    ],
                    const SizedBox(height: 14),
                    ButtonInButton(
                      label: _completing
                          ? 'Mengesahkan...'
                          : 'Sahkan Resep & Selesaikan Sesi',
                      isLoading: _completing,
                      onPressed: _completing ? null : _complete,
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _PrescriptionDraft {
  final String medicineName;
  final String dosage;
  final String frequency;
  final List<String> scheduledTimes;
  final int durationDays;

  const _PrescriptionDraft({
    required this.medicineName,
    required this.dosage,
    required this.frequency,
    required this.scheduledTimes,
    required this.durationDays,
  });

  Map<String, dynamic> toJson() => {
    'medicine_name': medicineName,
    'dosage': dosage,
    'frequency': frequency,
    'scheduled_times': scheduledTimes,
    'duration_days': durationDays,
  };
}
