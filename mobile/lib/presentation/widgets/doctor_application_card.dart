import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/widgets/loading/app_skeleton.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/services/doctor_application_status.dart';
import '../controllers/doctor_application_controller.dart';

/// Kartu status pengajuan dokter (port `doctor-dashboard.tsx` web).
/// Semua keputusan tampilan ada di [DoctorApplicationController]; kartu hanya menampilkan state-nya.
class DoctorApplicationCard extends StatefulWidget {
  const DoctorApplicationCard({
    super.key,
    required this.controller,
    required this.member,
    this.onLeaveDoctorMode,
  });

  final DoctorApplicationController controller;
  final CommunityMemberEntity member;

  /// Aksi "Saya bukan dokter" untuk akun yang memilih dokter saat masuk tetapi belum mengajukan.
  final VoidCallback? onLeaveDoctorMode;

  @override
  State<DoctorApplicationCard> createState() => _DoctorApplicationCardState();
}

class _DoctorApplicationCardState extends State<DoctorApplicationCard> {
  final _specialty = TextEditingController();
  final _license = TextEditingController();
  File? _proof;

  @override
  void dispose() {
    _specialty.dispose();
    _license.dispose();
    super.dispose();
  }

  Future<File?> _pickProof() async {
    final picked = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      maxWidth: 2000,
      imageQuality: 85,
    );
    if (picked == null) return null;
    return File(picked.path);
  }

  Future<void> _submitApplication() async {
    await widget.controller.apply(
      specialty: _specialty.text,
      license: _license.text,
      proof: _proof,
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) {
        final c = widget.controller;
        final message = c.message;
        final card = switch (c.state.view) {
          DoctorApplicationView.pending => _pending(c),
          DoctorApplicationView.rejected => _rejected(c),
          DoctorApplicationView.suspended => _suspended(c),
          DoctorApplicationView.form => _form(c),
          DoctorApplicationView.none => const SizedBox.shrink(),
        };
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            card,
            if (message != null && message.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(message, style: AppTypography.bodySmall),
            ],
          ],
        );
      },
    );
  }

  Widget _pending(DoctorApplicationController c) {
    final m = widget.member;
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Menunggu Pemeriksaan Admin', style: AppTypography.caption),
          const SizedBox(height: 4),
          Text(
            'Pengajuan dokter sedang ditinjau',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 4),
          Text(
            'Bidang: ${m.specialty?.isNotEmpty == true ? m.specialty : '-'} · '
            'Status bukti: ${m.hasProof ? 'Sudah diunggah' : 'Belum ada foto bukti'}',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 10),
          if (c.reapplying)
            _form(c)
          else
            OutlinedButton(
              onPressed: c.busy ? null : c.startReapply,
              child: const Text('Perbarui Pengajuan'),
            ),
          if (!m.hasProof && !c.reapplying) ...[
            const SizedBox(height: 10),
            _followUpProof(c),
          ],
        ],
      ),
    );
  }

  Widget _followUpProof(DoctorApplicationController c) {
    return FilledButton(
      onPressed: c.busy
          ? null
          : () async {
              final file = await _pickProof();
              if (file == null) return;
              await c.uploadFollowUpProof(file);
            },
      child: const Text('Unggah Bukti Susulan'),
    );
  }

  Widget _rejected(DoctorApplicationController c) {
    final state = c.state;
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Pengajuan Perlu Perbaikan', style: AppTypography.caption),
          const SizedBox(height: 4),
          Text('Pengajuan dokter ditolak', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          Text(
            'Catatan admin: ${state.note ?? ''}',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 10),
          if (c.reapplying)
            _form(c)
          else
            FilledButton(
              onPressed: c.startReapply,
              child: const Text('Ajukan Ulang Verifikasi'),
            ),
        ],
      ),
    );
  }

  Widget _suspended(DoctorApplicationController c) {
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Akun Ditangguhkan', style: AppTypography.caption),
          const SizedBox(height: 4),
          Text(
            'Akses konsultasi dokter sedang ditangguhkan',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 8),
          Text(c.state.note ?? '', style: AppTypography.bodySmall),
        ],
      ),
    );
  }

  Widget _form(DoctorApplicationController c) {
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Lengkapi bidang praktik, nomor STR/SIP, dan foto bukti kewenangan. '
            'Lencana dan jadwal baru aktif setelah diverifikasi admin.',
            style: AppTypography.bodySmall,
          ),
          if (widget.member.role == 'patient' &&
              widget.onLeaveDoctorMode != null)
            TextButton(
              onPressed: widget.onLeaveDoctorMode,
              child: const Text('Saya bukan dokter, kembali ke beranda pasien'),
            ),
          const SizedBox(height: 12),
          TextField(
            controller: _specialty,
            maxLength: 100,
            decoration: const InputDecoration(
              labelText: 'Bidang praktik',
              hintText: 'Contoh: Dokter Umum / Penyakit Dalam',
            ),
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _license,
            maxLength: 160,
            decoration: const InputDecoration(
              labelText: 'Nomor referensi izin profesi (STR/SIP)',
              hintText: 'Contoh: STR-3111100...',
            ),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            onPressed: c.busy
                ? null
                : () async {
                    final file = await _pickProof();
                    if (file != null) setState(() => _proof = file);
                  },
            icon: const Icon(Icons.upload_file_rounded, size: 16),
            label: Text(
              _proof == null
                  ? 'Foto bukti kewenangan (JPEG/PNG/WebP, maks 5 MB)'
                  : 'Foto bukti: ${_proof!.path.split(Platform.pathSeparator).last}',
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              FilledButton(
                onPressed: c.busy ? null : _submitApplication,
                child: SkeletonLabel('Kirim untuk diverifikasi', busy: c.busy),
              ),
              if (c.reapplying) ...[
                const SizedBox(width: 8),
                TextButton(
                  onPressed: c.busy ? null : c.cancelReapply,
                  child: const Text('Batal'),
                ),
              ],
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Nomor referensi dan foto bukti hanya ditampilkan kepada admin, bukan di profil publik.',
            style: AppTypography.caption.copyWith(color: AppColors.sky600),
          ),
        ],
      ),
    );
  }
}
