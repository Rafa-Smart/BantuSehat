import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import 'doctor_credential_fields.dart';

/// Hasil dialog pengajuan dokter yang sudah lolos validasi dasar.
class DoctorApplyInput {
  const DoctorApplyInput({
    required this.legalName,
    required this.specialty,
    required this.license,
    required this.professionType,
    required this.proof,
  });

  final String legalName;
  final String specialty;
  final String license;
  final String professionType;
  final File proof;
}

/// Dialog "Verifikasi Akun Dokter" dari layar komunitas; null bila dibatalkan atau isian belum lengkap.
Future<DoctorApplyInput?> showDoctorApplyDialog(BuildContext context) async {
  final draft = DoctorCredentialDraft();
  File? proof;
  String? error;
  final submitted = await showDialog<bool>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setModalState) => AlertDialog(
        title: const Text('Verifikasi Akun Dokter'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DoctorCredentialFields(draft: draft),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () async {
                  final picked = await ImagePicker().pickImage(
                    source: ImageSource.gallery,
                    imageQuality: 85,
                  );
                  if (picked != null) {
                    setModalState(() => proof = File(picked.path));
                  }
                },
                icon: const Icon(Icons.upload_file_rounded, size: 18),
                label: Text(
                  proof != null
                      ? 'Foto STR/SIP dipilih'
                      : 'Unggah Foto STR/SIP (Wajib)',
                ),
              ),
              if (error != null) ...[
                const SizedBox(height: 8),
                Text(
                  error!,
                  style: TextStyle(color: Theme.of(ctx).colorScheme.error),
                ),
              ],
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () {
              final complete =
                  draft.legalName.text.trim().length >= 3 &&
                  draft.specialty.text.trim().length >= 2 &&
                  draft.license.text.trim().length >= 5 &&
                  proof != null;
              if (!complete) {
                setModalState(
                  () => error = 'Lengkapi nama lengkap, profesi, nomor STR/SIP, dan foto bukti.',
                );
                return;
              }
              Navigator.pop(ctx, true);
            },
            child: const Text('Ajukan'),
          ),
        ],
      ),
    ),
  );
  final result = submitted == true && proof != null
      ? DoctorApplyInput(
          legalName: draft.legalName.text.trim(),
          specialty: draft.specialty.text.trim(),
          license: draft.license.text.trim(),
          professionType: draft.professionType,
          proof: proof!,
        )
      : null;
  draft.dispose();
  return result;
}
