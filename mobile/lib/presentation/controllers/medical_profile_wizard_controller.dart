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
      'Nama ini digunakan untuk mempersonalisasi ringkasan SOAP dan rujukan dokter.',
    ),
    WizardStepMeta(
      'Tanggal lahir & jenis kelamin',
      'Membantu AI menghitung usia dan konteks klinis secara akurat.',
    ),
    WizardStepMeta(
      'Nomor HP Pasien (Terdaftar di Telegram)',
      'Nomor ini sekaligus terhubung ke pengingat minum obat dan perawatan luka di Telegram.',
    ),
    WizardStepMeta(
      'Kontak darurat & alamat',
      'Opsional — berguna saat kondisi darurat atau saat Anda membagikan ringkasan medis.',
    ),
    WizardStepMeta(
      'Apakah Anda memiliki alergi?',
      'Pilih dari saran katalog medis, atau ketik sendiri lalu klik + Tambah.',
    ),
    WizardStepMeta(
      'Penyakit atau kondisi kronis?',
      'Pilih kondisi yang sedang atau pernah Anda alami, atau tambahkan sendiri.',
    ),
    WizardStepMeta(
      'Obat yang rutin dikonsumsi?',
      'Cari dari database obat BPOM/RxTerms, pilih cepat, atau tambahkan manual.',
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
      final profile = await repository.get();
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

  void updateDraft(MedicalProfileDraft Function(MedicalProfileDraft) change) {
    _draft = change(_draft);
    notifyListeners();
  }

  void next() {
    if (_step >= totalSteps - 1) return;
    _step += 1;
    notifyListeners();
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
        await repository.update(buildMedicalProfileUpdatePayload(_draft, nik: _nik));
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
