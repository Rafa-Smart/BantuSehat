import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../domain/repositories/i_medical_profile_repository.dart';
import '../../domain/services/medical_profile_onboarding.dart';

class WizardStepMeta {
  const WizardStepMeta(this.title, this.subtitle);
  final String title;
  final String subtitle;
}

/// Logika wizard profil medis 7 langkah (port `MedicalProfileOnboardingWizard` web).
class MedicalProfileWizardController extends ChangeNotifier {
  MedicalProfileWizardController({required this.repository});

  static const totalSteps = 7;
  static const saveFallbackMessage = 'Gagal menyimpan profil medis.';
  static const stepMeta = <WizardStepMeta>[
    WizardStepMeta(
      'Siapa nama lengkap Anda?',
      'Nama untuk ringkasan medis dan rujukan dokter.',
    ),
    WizardStepMeta(
      'Tanggal lahir & jenis kelamin',
      'Membantu menyesuaikan informasi kesehatan Anda.',
    ),
    WizardStepMeta('Nomor HP Pasien', 'Cukup isi nomor HP Anda.'),
    WizardStepMeta(
      'Kontak darurat & alamat',
      'Berguna saat darurat atau saat berbagi ringkasan medis.',
    ),
    WizardStepMeta(
      'Apakah Anda memiliki alergi?',
      'Catat alergi obat, makanan, atau pemicu lainnya.',
    ),
    WizardStepMeta(
      'Penyakit atau kondisi kronis?',
      'Catat kondisi yang sedang atau pernah Anda alami.',
    ),
    WizardStepMeta(
      'Obat yang rutin dikonsumsi?',
      'Catat obat yang Anda minum secara rutin.',
    ),
  ];

  final IMedicalProfileRepository repository;

  int _step = 0;
  bool _busy = false;
  bool _loading = true;
  String? _error;
  String? _nik;
  MedicalProfileDraft _draft = const MedicalProfileDraft();

  int get step => _step;
  bool get busy => _busy;
  bool get loading => _loading;
  String? get error => _error;
  MedicalProfileDraft get draft => _draft;
  bool get isLastStep => _step == totalSteps - 1;
  double get progress => (_step + 1) / totalSteps;

  /// true bila wizard perlu ditampilkan (`needs_onboarding`).
  Future<bool> load() async {
    _loading = true;
    notifyListeners();
    try {
      final profile = await repository.get().timeout(
        const Duration(seconds: 15),
      );
      if (!profile.needsOnboarding) return false;
      _nik = profile.nik;
      _draft = MedicalProfileDraft.fromProfile(profile);
      return true;
    } catch (_) {
      // Web tetap menampilkan wizard kosong bila profil gagal dimuat.
      return true;
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  /// Mode edit di Pengaturan: selalu memuat profil tersimpan, mulai dari langkah 1.
  Future<void> loadForEdit() async {
    _step = 0;
    _error = null;
    _loading = true;
    notifyListeners();
    try {
      final profile = await repository.get().timeout(
        const Duration(seconds: 15),
      );
      _nik = profile.nik;
      _draft = MedicalProfileDraft.fromProfile(profile);
    } catch (_) {
      // Tetap tampilkan wizard kosong bila profil gagal dimuat.
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  /// Kembali ke langkah pertama setelah data tersimpan.
  void restart() {
    _step = 0;
    notifyListeners();
  }

  void updateDraft(MedicalProfileDraft Function(MedicalProfileDraft) change) {
    _draft = change(_draft);
    notifyListeners();
  }

  void next() {
    if (_step >= totalSteps - 1) return;
    // Simpan nama lebih awal (bukan menunggu langkah terakhir): kontak darurat di langkah 4
    // langsung tersimpan ke server, jadi tautan undangan Telegram sudah bisa diklik sebelum
    // wizard selesai — nama pengirim harus sudah ada di server saat itu terjadi.
    if (_step == 0 && _draft.fullName.trim().isNotEmpty) {
      unawaited(_saveNameEarly());
    }
    _step += 1;
    notifyListeners();
  }

  Future<void> _saveNameEarly() async {
    try {
      await repository.update(buildMedicalProfileUpdatePayload(_draft, nik: _nik));
    } catch (_) {
      // Percobaan ini hanya mempercepat; penyimpanan penuh di `finish()` tetap jadi sumber kebenaran.
    }
  }

  void back() {
    if (_step <= 0) return;
    _step -= 1;
    notifyListeners();
  }

  /// Simpan (atau lewati bila kosong). true = selesai, wizard boleh ditutup.
  Future<bool> finish() async {
    if (_busy) return false;
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      if (hasAnyMedicalProfileField(_draft)) {
        await repository.update(
          buildMedicalProfileUpdatePayload(_draft, nik: _nik),
        );
      } else {
        await repository.skip();
      }
      return true;
    } catch (error) {
      _error = error is ApiException && error.message.trim().isNotEmpty
          ? error.message
          : saveFallbackMessage;
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  /// "Lewati semua": wizard ditutup meskipun skip gagal (seperti web).
  Future<void> skipAll() async {
    if (_busy) return;
    _busy = true;
    notifyListeners();
    try {
      await repository.skip();
    } catch (_) {
      // Abaikan, sama dengan web.
    } finally {
      _busy = false;
      notifyListeners();
    }
  }
}
