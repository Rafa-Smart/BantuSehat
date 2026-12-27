import 'dart:io';

import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../domain/services/doctor_application_status.dart';

/// Status & pengajuan ulang verifikasi dokter (port doctor-dashboard web).
class DoctorApplicationController extends ChangeNotifier {
  DoctorApplicationController({
    required this.applyProfile,
    this.applyCredentials,
    required this.uploadProof,
    required this.reload,
  });

  /// Pengganti validasi bawaan browser (required + minLength) di form web.
  static const incompleteMessage =
      'Lengkapi bidang praktik (min. 2 karakter), nomor STR/SIP (min. 5 karakter), dan foto bukti kewenangan.';

  static const legalNameMessage =
      'Isi nama lengkap sesuai STR/SIP (min. 3 karakter).';

  final Future<void> Function(String specialty, String license) applyProfile;

  /// Bila diisi, pengajuan juga mengirim jenis profesi dan nama lengkap (dan nama wajib diisi).
  /// Tanpanya (pemanggil lama) hanya [applyProfile] yang dipakai.
  final Future<void> Function(
    String specialty,
    String license,
    String professionType,
    String legalName,
  )?
  applyCredentials;
  final Future<void> Function(File proof) uploadProof;
  final Future<void> Function() reload;

  String _role = 'patient';
  String? _doctorStatus;
  String? _note;
  bool _reapplying = false;
  bool _busy = false;
  String? _message;

  bool get reapplying => _reapplying;
  bool get busy => _busy;
  String? get message => _message;
  DoctorApplicationState get state => resolveDoctorApplicationView(
    role: _role,
    doctorStatus: _doctorStatus,
    reapplying: _reapplying,
    note: _note,
  );

  void update({required String role, String? doctorStatus, String? note}) {
    _role = role;
    _doctorStatus = doctorStatus;
    _note = note;
    notifyListeners();
  }

  void startReapply() {
    _reapplying = true;
    notifyListeners();
  }

  void cancelReapply() {
    _reapplying = false;
    notifyListeners();
  }

  String _errorText(Object error, String fallback) =>
      error is ApiException && error.message.trim().isNotEmpty
      ? error.message
      : fallback;

  Future<bool> apply({
    required String specialty,
    required String license,
    String professionType = 'tenaga_medis',
    String legalName = '',
    File? proof,
  }) async {
    if (_busy) return false;
    final s = specialty.trim();
    final l = license.trim();
    final n = legalName.trim();
    if (s.length < 2 ||
        s.length > 100 ||
        l.length < 5 ||
        l.length > 160 ||
        proof == null) {
      _message = incompleteMessage;
      notifyListeners();
      return false;
    }
    if (applyCredentials != null && (n.length < 3 || n.length > 120)) {
      _message = legalNameMessage;
      notifyListeners();
      return false;
    }
    _busy = true;
    _message = null;
    notifyListeners();
    try {
      final detailed = applyCredentials;
      if (detailed != null) {
        await detailed(s, l, professionType, n);
      } else {
        await applyProfile(s, l);
      }
      try {
        await uploadProof(proof);
      } catch (uploadError) {
        _reapplying = false;
        await reload();
        _message =
            'Pengajuan profil tersimpan, tetapi foto bukti gagal diunggah: ${_errorText(uploadError, 'coba unggah ulang di bawah.')}';
        return false;
      }
      _reapplying = false;
      _message = 'Pengajuan dan bukti terkirim. Admin akan memeriksanya.';
      await reload();
      return true;
    } catch (error) {
      _message = _errorText(error, 'Pengajuan gagal.');
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<void> uploadFollowUpProof(File proof) async {
    if (_busy) return;
    _busy = true;
    _message = null;
    notifyListeners();
    try {
      await uploadProof(proof);
      _message = 'Foto bukti berhasil diunggah. Menunggu tinjauan admin.';
      await reload();
    } catch (error) {
      _message = _errorText(error, 'Unggah bukti gagal.');
    } finally {
      _busy = false;
      notifyListeners();
    }
  }
}
