import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/di/service_locator.dart';
import '../../core/network/phone_uri.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/emergency_ice_profile_entity.dart';
import '../../domain/repositories/i_emergency_sos_repository.dart';
import '../state/healty_app_state.dart';
import '../widgets/telegram_sos_section.dart';

class EmergencySosScreen extends StatefulWidget {
  final HealtyAppState appState;
  final IEmergencySosRepository? emergencyRepository;

  const EmergencySosScreen({
    super.key,
    required this.appState,
    this.emergencyRepository,
  });

  @override
  State<EmergencySosScreen> createState() => _EmergencySosScreenState();
}

class _EmergencySosScreenState extends State<EmergencySosScreen> {
  late final IEmergencySosRepository _emergencyRepo =
      widget.emergencyRepository ?? ServiceLocator.emergencySosRepository(
        patientId: widget.appState.activeAccount?.userId,
      );

  EmergencyIceProfile _profile = const EmergencyIceProfile();
  bool _isLoading = true;
  String? _iceError;

  @override
  void initState() {
    super.initState();
    _loadIceProfile();
  }

  Future<void> _loadIceProfile() async {
    try {
      final profile = await _emergencyRepo.getProfile();
      if (mounted) {
        setState(() {
          _profile = profile;
          _iceError = null;
          _isLoading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _iceError = 'Data ICE belum dapat dimuat. Coba lagi.';
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _callAmbulance119() async {
    HapticFeedback.selectionClick();
    try {
      if (await _emergencyRepo.dialEmergency119()) return;
    } catch (_) {
      // Fall back to the platform phone handler below.
    }
    final uri = safePhoneUri('119');
    try {
      if (uri != null && await launchUrl(uri)) return;
    } catch (_) {
      // Show a clear fallback if the device cannot start a call.
    }
    _showCallFeedback(
      'Panggilan 119 tidak dapat dibuka. Gunakan aplikasi Telepon untuk menghubungi 119.',
    );
  }

  Future<void> _callEmergencyContact() async {
    HapticFeedback.selectionClick();
    if (_profile.emergencyContactPhone.trim().isEmpty) {
      _showEditProfileDialog();
      return;
    }
    final uri = safePhoneUri(_profile.emergencyContactPhone);
    if (uri == null) {
      _showCallFeedback('Nomor kontak darurat tidak valid. Perbarui data ICE.');
      return;
    }
    try {
      if (await launchUrl(uri)) return;
    } catch (_) {
      // Report a recoverable error below.
    }
    _showCallFeedback(
      'Panggilan ke kontak darurat tidak dapat dibuka. Periksa nomor dan aplikasi Telepon.',
    );
  }

  String _profileValueForEditing(String value) =>
      const {
        'belum dicatat',
        'belum diketahui',
        '-',
      }.contains(value.trim().toLowerCase())
      ? ''
      : value;

  String _profileValueForDisplay(
    String value, {
    String fallback = 'Belum dicatat',
  }) {
    final recordedValue = _profileValueForEditing(value).trim();
    return recordedValue.isEmpty ? fallback : recordedValue;
  }

  void _showCallFeedback(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(message), behavior: SnackBarBehavior.floating),
      );
  }

  Future<void> _showEditProfileDialog() async {
    HapticFeedback.selectionClick();
    final bloodController = TextEditingController(
      text: _profileValueForEditing(_profile.bloodType),
    );
    final allergiesController = TextEditingController(
      text: _profileValueForEditing(_profile.allergies),
    );
    final chronicController = TextEditingController(
      text: _profileValueForEditing(_profile.chronicConditions),
    );
    final contactNameController = TextEditingController(
      text: _profileValueForEditing(_profile.emergencyContactName),
    );
    final contactPhoneController = TextEditingController(
      text: _profile.emergencyContactPhone,
    );
    final notesController = TextEditingController(text: _profile.notes);
    var isSaving = false;
    String? saveError;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          final highContrast = MediaQuery.highContrastOf(ctx);
          final compactWidth = MediaQuery.sizeOf(ctx).width < 380;
          return PopScope(
            canPop: !isSaving,
            child: SafeArea(
              child: Padding(
                padding: EdgeInsets.only(
                  bottom: MediaQuery.of(ctx).viewInsets.bottom,
                  left: 16,
                  right: 16,
                  top: 16,
                ),
                child: Container(
                  padding: EdgeInsets.all(compactWidth ? 18 : 24),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(28),
                    border: highContrast
                        ? Border.all(color: AppColors.textMain, width: 1.5)
                        : null,
                    boxShadow: highContrast
                        ? const []
                        : const [
                            BoxShadow(
                              color: Color(0x18155365),
                              blurRadius: 32,
                              offset: Offset(0, 8),
                            ),
                          ],
                  ),
                  child: SingleChildScrollView(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                'Data Medis Darurat (ICE)',
                                style: AppTypography.titleMedium.copyWith(
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.navy800,
                                  fontSize: 18,
                                ),
                              ),
                            ),
                            IconButton(
                              tooltip: 'Tutup dialog data medis',
                              icon: const Icon(Icons.close_rounded),
                              onPressed: isSaving
                                  ? null
                                  : () => Navigator.of(ctx).pop(),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: highContrast
                                ? Colors.white
                                : AppColors.sky100,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.sky200,
                              width: highContrast ? 1.5 : 1,
                            ),
                          ),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Icon(
                                Icons.lock_outline_rounded,
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.navy700,
                                size: 19,
                              ),
                              const SizedBox(width: 9),
                              Expanded(
                                child: Text(
                                  'Data disimpan terenkripsi di perangkat ini. Isi yang sudah diketahui; biarkan kosong jika belum yakin.',
                                  style: AppTypography.bodySmall.copyWith(
                                    color: highContrast
                                        ? AppColors.textMain
                                        : AppColors.textBody,
                                    fontSize: 13,
                                    height: 1.4,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                        TextField(
                          controller: bloodController,
                          enabled: !isSaving,
                          textInputAction: TextInputAction.next,
                          onSubmitted: (_) => FocusScope.of(ctx).nextFocus(),
                          decoration: InputDecoration(
                            labelText: 'Golongan Darah (cth: O+, A+, B+, AB-)',
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: allergiesController,
                          enabled: !isSaving,
                          minLines: 1,
                          maxLines: 3,
                          textCapitalization: TextCapitalization.sentences,
                          textInputAction: TextInputAction.next,
                          onSubmitted: (_) => FocusScope.of(ctx).nextFocus(),
                          decoration: InputDecoration(
                            labelText:
                                'Riwayat Alergi (cth: Penisilin, Seafood)',
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: chronicController,
                          enabled: !isSaving,
                          minLines: 1,
                          maxLines: 3,
                          textCapitalization: TextCapitalization.sentences,
                          textInputAction: TextInputAction.next,
                          onSubmitted: (_) => FocusScope.of(ctx).nextFocus(),
                          decoration: InputDecoration(
                            labelText:
                                'Penyakit Kronis (cth: Asma, Hipertensi)',
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: contactNameController,
                          enabled: !isSaving,
                          textCapitalization: TextCapitalization.words,
                          textInputAction: TextInputAction.next,
                          onSubmitted: (_) => FocusScope.of(ctx).nextFocus(),
                          decoration: InputDecoration(
                            labelText:
                                'Nama Kontak Darurat (cth: Budi - Suami)',
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: contactPhoneController,
                          enabled: !isSaving,
                          keyboardType: TextInputType.phone,
                          textInputAction: TextInputAction.next,
                          onChanged: (_) {
                            if (saveError != null) {
                              setSheetState(() => saveError = null);
                            }
                          },
                          onSubmitted: (_) => FocusScope.of(ctx).nextFocus(),
                          decoration: InputDecoration(
                            labelText: 'Nomor HP Kontak Darurat',
                            hintText:
                                'Contoh: 0812 3456 7890 atau +62 812 3456 7890',
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: notesController,
                          enabled: !isSaving,
                          minLines: 1,
                          maxLines: 3,
                          textCapitalization: TextCapitalization.sentences,
                          textInputAction: TextInputAction.done,
                          onSubmitted: (_) => FocusScope.of(ctx).unfocus(),
                          decoration: InputDecoration(
                            labelText:
                                'Catatan Khusus (cth: Bawa inhaler di saku)',
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                        ),
                        if (saveError != null) ...[
                          const SizedBox(height: 10),
                          Semantics(
                            liveRegion: true,
                            child: Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: highContrast
                                    ? Colors.white
                                    : AppColors.rose500.withValues(alpha: 0.08),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.rose500,
                                  width: highContrast ? 1.5 : 1,
                                ),
                              ),
                              child: Text(
                                saveError!,
                                style: TextStyle(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.rose500,
                                ),
                              ),
                            ),
                          ),
                        ],
                        const SizedBox(height: 20),
                        SizedBox(
                          width: double.infinity,
                          child: ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.navy800,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                            ),
                            onPressed: isSaving
                                ? null
                                : () async {
                                    final contactPhone = contactPhoneController
                                        .text
                                        .trim();
                                    final phoneDigits = contactPhone.replaceAll(
                                      RegExp(r'\D'),
                                      '',
                                    );
                                    if (contactPhone.isNotEmpty &&
                                        (safePhoneUri(contactPhone) == null ||
                                            phoneDigits.length < 7 ||
                                            phoneDigits.length > 15)) {
                                      setSheetState(
                                        () => saveError = 'Masukkan nomor kontak darurat yang valid (7–15 digit), atau kosongkan jika belum tersedia.',
                                      );
                                      return;
                                    }
                                    setSheetState(() {
                                      isSaving = true;
                                      saveError = null;
                                    });
                                    final updated = _profile.copyWith(
                                      bloodType: bloodController.text.trim(),
                                      allergies: allergiesController.text
                                          .trim(),
                                      chronicConditions: chronicController.text
                                          .trim(),
                                      emergencyContactName:
                                          contactNameController.text.trim(),
                                      emergencyContactPhone: contactPhone,
                                      notes: notesController.text.trim(),
                                    );
                                    try {
                                      await _emergencyRepo.saveProfile(
                                        updated,
                                      );
                                      if (mounted) {
                                        setState(() => _profile = updated);
                                      }
                                      if (ctx.mounted) {
                                        Navigator.of(ctx).pop();
                                      }
                                    } catch (_) {
                                      setSheetState(() {
                                        isSaving = false;
                                        saveError =
                                            'Data belum tersimpan. Coba lagi.';
                                      });
                                    }
                                  },
                            child: isSaving
                                ? Semantics(
                                    liveRegion: true,
                                    label: 'Menyimpan data medis ICE.',
                                    child: ExcludeSemantics(
                                      child: Row(
                                        mainAxisAlignment:
                                            MainAxisAlignment.center,
                                        children: [
                                          SizedBox(
                                            width: 18,
                                            height: 18,
                                            child: CircularProgressIndicator(
                                              strokeWidth: 2,
                                              color: Colors.white,
                                            ),
                                          ),
                                          SizedBox(width: 10),
                                          Text('Menyimpan…'),
                                        ],
                                      ),
                                    ),
                                  )
                                : const Text(
                                    'Simpan Data Medis ICE',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
    bloodController.dispose();
    allergiesController.dispose();
    chronicController.dispose();
    contactNameController.dispose();
    contactPhoneController.dispose();
    notesController.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    final bloodType = _profileValueForDisplay(
      _profile.bloodType,
      fallback: 'Belum diketahui',
    );
    final bloodTypeUnknown = bloodType == 'Belum diketahui';
    final allergies = _profileValueForDisplay(_profile.allergies);
    final chronicConditions = _profileValueForDisplay(
      _profile.chronicConditions,
    );
    final contactName = _profileValueForDisplay(_profile.emergencyContactName);

    return Scaffold(
      backgroundColor: highContrast ? Colors.white : const Color(0xFFFFF8F7),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          tooltip: 'Kembali',
          icon: const Icon(
            Icons.arrow_back_ios_new_rounded,
            color: Color(0xFF991B1B),
          ),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: Semantics(
          header: true,
          child: Text(
            'Bantuan darurat',
            style: AppTypography.headlineMedium.copyWith(
              color: const Color(0xFF991B1B),
              fontWeight: FontWeight.w800,
              fontSize: 21,
            ),
          ),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: EdgeInsets.fromLTRB(
            compactWidth ? 16 : 20,
            8,
            compactWidth ? 16 : 20,
            40,
          ),
          children: [
            // Ambulance 119 Primary Card
            Container(
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(
                color: highContrast ? const Color(0xFF991B1B) : null,
                gradient: highContrast
                    ? null
                    : const LinearGradient(
                        colors: [Color(0xFFDC2626), Color(0xFF991B1B)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                borderRadius: BorderRadius.circular(24),
                border: highContrast
                    ? Border.all(color: Colors.white, width: 2)
                    : null,
                boxShadow: highContrast
                    ? const []
                    : const [
                        BoxShadow(
                          color: Color(0x3DDC2626),
                          blurRadius: 24,
                          offset: Offset(0, 8),
                        ),
                      ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.2),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.emergency_rounded,
                          color: Colors.white,
                          size: 28,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Semantics(
                              header: true,
                              child: const Text(
                                'PANGGILAN GAWAT DARURAT',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.35,
                                ),
                              ),
                            ),
                            Text(
                              'Ambulans Nasional 119',
                              style: AppTypography.titleMedium.copyWith(
                                color: Colors.white,
                                fontWeight: FontWeight.w800,
                                fontSize: 17,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Membuka aplikasi Telepon dengan nomor 119. Tekan tombol panggil untuk tersambung ke PSC 119 Kemenkes RI saat terjadi kegawatdaruratan medis, henti napas, atau kecelakaan berat.',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 14,
                      height: 1.5,
                    ),
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF991B1B),
                        minimumSize: const Size.fromHeight(56),
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        elevation: 0,
                      ),
                      icon: const Icon(
                        Icons.call_rounded,
                        size: 24,
                        color: Color(0xFF991B1B),
                      ),
                      label: Text(
                        textScale > 1.6
                            ? 'Buka Telepon\n119'
                            : 'Buka Telepon • 119',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      onPressed: _callAmbulance119,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            TelegramSosSection(appState: widget.appState),
            const SizedBox(height: 16),

            // Secondary Action: Radar Faskes Terdekat
            FrostedGlassCard(
              fillColor: Colors.white,
              child: InkWell(
                onTap: () {
                  HapticFeedback.selectionClick();
                  Navigator.of(context).pop();
                  widget.appState.setTabIndex(3); // Radar tab
                },
                borderRadius: BorderRadius.circular(20),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    vertical: 6,
                    horizontal: 4,
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: highContrast
                              ? Colors.white
                              : const Color(0xFFEFF6FF),
                          borderRadius: BorderRadius.circular(14),
                          border: highContrast
                              ? Border.all(color: AppColors.navy800, width: 1.5)
                              : null,
                        ),
                        child: Icon(
                          Icons.local_hospital_rounded,
                          color: highContrast
                              ? AppColors.navy800
                              : const Color(0xFF2563EB),
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Lihat fasilitas kesehatan terdekat',
                              style: AppTypography.titleMedium.copyWith(
                                fontWeight: FontWeight.w700,
                                color: AppColors.navy800,
                              ),
                            ),
                            Text(
                              'Buka Radar untuk melihat fasilitas di sekitar Anda',
                              style: AppTypography.caption.copyWith(
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.textMuted,
                                height: 1.4,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Icon(
                        Icons.arrow_forward_ios_rounded,
                        size: 16,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),

            // ICE (In Case of Emergency) Profile Card
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(
                  color: highContrast
                      ? AppColors.rose500
                      : const Color(0xFFFECACA),
                  width: highContrast ? 2 : 1,
                ),
                boxShadow: highContrast
                    ? const []
                    : const [
                        BoxShadow(
                          color: Color(0x0C991B1B),
                          blurRadius: 16,
                          offset: Offset(0, 4),
                        ),
                      ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.badge_outlined,
                        color: Color(0xFF991B1B),
                        size: 22,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Semantics(
                          header: true,
                          child: Text(
                            'Kartu Medis Darurat (ICE)',
                            style: AppTypography.titleMedium.copyWith(
                              fontWeight: FontWeight.w800,
                              color: AppColors.navy800,
                            ),
                          ),
                        ),
                      ),
                      IconButton(
                        icon: Icon(
                          Icons.edit_note_rounded,
                          color: _isLoading || _iceError != null
                              ? AppColors.textMuted
                              : highContrast
                              ? AppColors.textMain
                              : const Color(0xFF991B1B),
                        ),
                        tooltip: _isLoading
                            ? 'Tunggu hingga data ICE selesai dimuat'
                            : _iceError != null
                            ? 'Muat ulang data ICE sebelum mengedit'
                            : 'Edit Data ICE',
                        onPressed: _isLoading || _iceError != null
                            ? null
                            : _showEditProfileDialog,
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  if (_isLoading)
                    Semantics(
                      liveRegion: true,
                      label: 'Memuat kartu medis darurat.',
                      child: ExcludeSemantics(
                        child: Center(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 16),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                CircularProgressIndicator(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.sky500,
                                ),
                                const SizedBox(height: 12),
                                Text(
                                  'Memuat data kartu darurat…',
                                  textAlign: TextAlign.center,
                                  style: AppTypography.bodySmall.copyWith(
                                    color: highContrast
                                        ? AppColors.textMain
                                        : AppColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    )
                  else if (_iceError != null) ...[
                    Semantics(
                      liveRegion: true,
                      child: Text(
                        _iceError!,
                        style: TextStyle(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.triageRed,
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: () {
                        setState(() => _isLoading = true);
                        _loadIceProfile();
                      },
                      style: TextButton.styleFrom(
                        minimumSize: const Size.fromHeight(48),
                      ),
                      child: const Text('Coba lagi'),
                    ),
                  ] else ...[
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final textScale =
                            MediaQuery.textScalerOf(context).scale(14) / 14;
                        final stackSummary =
                            constraints.maxWidth < 350 || textScale > 1.2;
                        final bloodTypeSummary = Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: highContrast
                                ? Colors.white
                                : const Color(0xFFFEE2E2),
                            borderRadius: BorderRadius.circular(12),
                            border: highContrast
                                ? Border.all(
                                    color: AppColors.textMain,
                                    width: 1.5,
                                  )
                                : null,
                          ),
                          child: Column(
                            children: [
                              Text(
                                'Gol. Darah',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: highContrast
                                      ? AppColors.textMain
                                      : const Color(0xFF991B1B),
                                ),
                              ),
                              Text(
                                bloodTypeUnknown
                                    ? 'Belum\ndiketahui'
                                    : bloodType,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: bloodTypeUnknown ? 13 : 22,
                                  fontWeight: FontWeight.w900,
                                  color: highContrast
                                      ? AppColors.textMain
                                      : const Color(0xFF991B1B),
                                ),
                              ),
                            ],
                          ),
                        );
                        final medicalSummary = Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Alergi: $allergies',
                              style: AppTypography.bodySmall.copyWith(
                                fontWeight: FontWeight.w600,
                                color: AppColors.navy800,
                                fontSize: 13,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              'Penyakit kronis: $chronicConditions',
                              style: AppTypography.caption.copyWith(
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.textBody,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        );

                        if (stackSummary) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Align(
                                alignment: Alignment.centerLeft,
                                child: bloodTypeSummary,
                              ),
                              const SizedBox(height: 12),
                              medicalSummary,
                            ],
                          );
                        }
                        return Row(
                          children: [
                            bloodTypeSummary,
                            const SizedBox(width: 14),
                            Expanded(child: medicalSummary),
                          ],
                        );
                      },
                    ),
                    const Divider(height: 24),
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final contactPhone = _profile.emergencyContactPhone
                            .trim();
                        final hasSavedContactPhone = contactPhone.isNotEmpty;
                        final hasContact = safePhoneUri(contactPhone) != null;
                        final contactInformation = Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Kontak Darurat Keluarga',
                              style: AppTypography.caption.copyWith(
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.textMuted,
                                fontSize: 12,
                              ),
                            ),
                            Text(
                              contactName,
                              style: AppTypography.bodyMedium.copyWith(
                                fontWeight: FontWeight.w700,
                                color: AppColors.navy800,
                              ),
                            ),
                            if (hasContact)
                              Text(
                                _profile.emergencyContactPhone,
                                style: AppTypography.caption.copyWith(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : const Color(0xFF0369A1),
                                  fontWeight: FontWeight.w600,
                                  fontSize: 13,
                                ),
                              )
                            else
                              Text(
                                hasSavedContactPhone
                                    ? 'Nomor tersimpan tidak valid. Perbarui data ICE agar dapat dihubungi saat darurat.'
                                    : 'Tambahkan nomor agar mudah dihubungi saat darurat.',
                                style: AppTypography.caption.copyWith(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.textMuted,
                                ),
                              ),
                          ],
                        );
                        final contactButton = ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            minimumSize: const Size(0, 48),
                            backgroundColor: hasContact
                                ? highContrast
                                      ? AppColors.navy800
                                      : const Color(0xFF047857)
                                : AppColors.navy800,
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                            elevation: 0,
                          ),
                          icon: Icon(
                            hasContact
                                ? Icons.phone_rounded
                                : Icons.person_add_alt_1_rounded,
                            size: 18,
                          ),
                          label: Text(
                            hasContact
                                ? 'Telepon kontak'
                                : hasSavedContactPhone
                                ? 'Perbarui nomor'
                                : 'Tambah kontak',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          onPressed: hasContact
                              ? _callEmergencyContact
                              : _showEditProfileDialog,
                        );
                        final useVerticalLayout =
                            constraints.maxWidth < 350 ||
                            MediaQuery.textScalerOf(context).scale(14) > 16;

                        if (useVerticalLayout) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              contactInformation,
                              const SizedBox(height: 12),
                              contactButton,
                            ],
                          );
                        }

                        return Row(
                          children: [
                            Expanded(child: contactInformation),
                            const SizedBox(width: 12),
                            contactButton,
                          ],
                        );
                      },
                    ),
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: highContrast ? Colors.white : AppColors.sky100,
                        borderRadius: BorderRadius.circular(12),
                        border: highContrast
                            ? Border.all(color: AppColors.textMain, width: 1.5)
                            : null,
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(
                            Icons.info_outline_rounded,
                            size: 17,
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.navy700,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Informasi ini diisi sendiri dan belum diverifikasi tenaga medis. Konfirmasikan kepada petugas saat menerima pertolongan.',
                              style: AppTypography.caption.copyWith(
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.textBody,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Protokol BHD Kemenkes
            Semantics(
              header: true,
              child: Text(
                'Panduan pertolongan pertama',
                style: AppTypography.titleMedium.copyWith(
                  fontWeight: FontWeight.w700,
                  color: AppColors.navy800,
                  fontSize: 18,
                ),
              ),
            ),
            const SizedBox(height: 10),
            _ProtocolStepTile(
              number: '1',
              title: 'Amankan Diri & Korban',
              description: 'Pastikan lingkungan sekitar bebas dari bahaya listrik, api, atau lalu lintas sebelum mendekat.',
            ),
            _ProtocolStepTile(
              number: '2',
              title: 'Periksa Kesadaran',
              description: 'Tepuk bahu korban dan panggil dengan lantang. Periksa apakah dada bergerak saat korban bernapas.',
            ),
            _ProtocolStepTile(
              number: '3',
              title: 'Hubungi 119 Segera',
              description: 'Sebutkan lokasi kejadian secara jelas, kondisi korban, dan apakah butuh ambulans darurat.',
            ),
            _ProtocolStepTile(
              number: '4',
              title: 'Bantuan Hidup Dasar (BHD / CPR)',
              description: 'Jika korban tidak merespons dan tidak bernapas, lakukan kompresi dada 30 kali sedalam 5–6 cm dengan kecepatan 100–120 kali per menit.',
            ),
          ],
        ),
      ),
    );
  }
}

class _ProtocolStepTile extends StatelessWidget {
  final String number;
  final String title;
  final String description;

  const _ProtocolStepTile({
    required this.number,
    required this.title,
    required this.description,
  });

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: highContrast ? AppColors.textMain : const Color(0xFFF3F4F6),
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: BoxDecoration(
              color: highContrast ? Colors.white : const Color(0xFFFEE2E2),
              shape: BoxShape.circle,
              border: highContrast
                  ? Border.all(color: AppColors.textMain, width: 1.5)
                  : null,
            ),
            child: Center(
              child: Text(
                number,
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : const Color(0xFF991B1B),
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTypography.bodyMedium.copyWith(
                    fontWeight: FontWeight.w700,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  description,
                  style: AppTypography.caption.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textBody,
                    fontSize: 13,
                    height: 1.45,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
