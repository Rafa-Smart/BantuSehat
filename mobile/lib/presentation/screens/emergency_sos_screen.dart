import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/network/phone_uri.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../data/datasources/local_emergency_datasource.dart';
import '../../data/services/android_emergency_service.dart';
import '../../domain/entities/emergency_ice_profile_entity.dart';
import '../state/healty_app_state.dart';

class EmergencySosScreen extends StatefulWidget {
  final HealtyAppState appState;

  const EmergencySosScreen({super.key, required this.appState});

  @override
  State<EmergencySosScreen> createState() => _EmergencySosScreenState();
}

class _EmergencySosScreenState extends State<EmergencySosScreen> {
  final _emergencyDataSource = const LocalEmergencyDataSource();
  final _emergencyService = const AndroidEmergencyService();

  EmergencyIceProfile _profile = const EmergencyIceProfile();
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadIceProfile();
  }

  Future<void> _loadIceProfile() async {
    final profile = await _emergencyDataSource.getProfile();
    if (mounted) {
      setState(() {
        _profile = profile;
        _isLoading = false;
      });
    }
  }

  Future<void> _callAmbulance119() async {
    final nativeHandled = await _emergencyService.dialEmergency119();
    if (!nativeHandled) {
      final uri = safePhoneUri('119');
      if (uri != null) {
        await launchUrl(uri);
      }
    }
  }

  Future<void> _callEmergencyContact() async {
    if (_profile.emergencyContactPhone.trim().isEmpty) {
      _showEditProfileDialog();
      return;
    }
    final uri = safePhoneUri(_profile.emergencyContactPhone);
    if (uri != null) {
      await launchUrl(uri);
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Nomor kontak darurat tidak valid.'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  void _showEditProfileDialog() {
    final bloodController = TextEditingController(text: _profile.bloodType);
    final allergiesController = TextEditingController(text: _profile.allergies);
    final chronicController = TextEditingController(text: _profile.chronicConditions);
    final contactNameController = TextEditingController(text: _profile.emergencyContactName);
    final contactPhoneController = TextEditingController(text: _profile.emergencyContactPhone);
    final notesController = TextEditingController(text: _profile.notes);

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(ctx).viewInsets.bottom,
            left: 16,
            right: 16,
            top: 16,
          ),
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(28),
              boxShadow: const [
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
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Data Medis Darurat (ICE)',
                        style: AppTypography.titleMedium.copyWith(
                          fontWeight: FontWeight.w700,
                          color: AppColors.navy800,
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        onPressed: () => Navigator.of(ctx).pop(),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: bloodController,
                    decoration: InputDecoration(
                      labelText: 'Golongan Darah (cth: O+, A+, B+, AB-)',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: allergiesController,
                    decoration: InputDecoration(
                      labelText: 'Riwayat Alergi (cth: Penisilin, Seafood)',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: chronicController,
                    decoration: InputDecoration(
                      labelText: 'Penyakit Kronis (cth: Asma, Hipertensi)',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: contactNameController,
                    decoration: InputDecoration(
                      labelText: 'Nama Kontak Darurat (cth: Budi - Suami)',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: contactPhoneController,
                    keyboardType: TextInputType.phone,
                    decoration: InputDecoration(
                      labelText: 'Nomor HP Kontak Darurat',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: notesController,
                    decoration: InputDecoration(
                      labelText: 'Catatan Khusus (cth: Bawa inhaler di saku)',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.navy800,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      onPressed: () async {
                        final updated = _profile.copyWith(
                          bloodType: bloodController.text.trim(),
                          allergies: allergiesController.text.trim(),
                          chronicConditions: chronicController.text.trim(),
                          emergencyContactName: contactNameController.text.trim(),
                          emergencyContactPhone: contactPhoneController.text.trim(),
                          notes: notesController.text.trim(),
                        );
                        await _emergencyDataSource.saveProfile(updated);
                        setState(() => _profile = updated);
                        if (ctx.mounted) Navigator.of(ctx).pop();
                      },
                      child: const Text('Simpan Data Medis ICE', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFFF5F5),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, color: Color(0xFF991B1B)),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: Text(
          'Layanan Medis Darurat (SOS)',
          style: AppTypography.headlineMedium.copyWith(
            color: const Color(0xFF991B1B),
            fontWeight: FontWeight.w800,
          ),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 10, 20, 40),
          children: [
            // Ambulance 119 Primary Card
            Container(
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFFDC2626), Color(0xFF991B1B)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(24),
                boxShadow: const [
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
                        child: const Icon(Icons.emergency_rounded, color: Colors.white, size: 28),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'PANGGILAN GAWAT DARURAT',
                              style: TextStyle(
                                color: Color(0xFFFECACA),
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.5,
                              ),
                            ),
                            Text(
                              'Ambulans Nasional 119',
                              style: AppTypography.titleMedium.copyWith(
                                color: Colors.white,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Panggilan langsung ke PSC 119 Kemenkes RI untuk kondisi kegawatdaruratan medis, henti nafas, atau kecelakaan berat.',
                    style: TextStyle(color: Colors.white, fontSize: 13, height: 1.4),
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF991B1B),
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        elevation: 0,
                      ),
                      icon: const Icon(Icons.call_rounded, size: 24, color: Color(0xFF991B1B)),
                      label: const Text(
                        'HUBUNGI AMBULANS 119',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 0.5,
                        ),
                      ),
                      onPressed: _callAmbulance119,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Secondary Action: Radar Faskes Terdekat
            FrostedGlassCard(
              fillColor: Colors.white,
              child: InkWell(
                onTap: () {
                  Navigator.of(context).pop();
                  widget.appState.setTabIndex(2); // Radar tab
                },
                borderRadius: BorderRadius.circular(20),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                  child: Row(
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: const Color(0xFFEFF6FF),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: const Icon(Icons.local_hospital_rounded, color: Color(0xFF2563EB)),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Cari IGD & RS Terdekat',
                              style: AppTypography.titleMedium.copyWith(
                                fontWeight: FontWeight.w700,
                                color: AppColors.navy800,
                              ),
                            ),
                            Text(
                              'Buka Radar Faskes untuk navigasi ke faskes 24 jam',
                              style: AppTypography.caption.copyWith(color: AppColors.textMuted),
                            ),
                          ],
                        ),
                      ),
                      const Icon(Icons.arrow_forward_ios_rounded, size: 16, color: AppColors.textMuted),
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
                border: Border.all(color: const Color(0xFFFECACA)),
                boxShadow: const [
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
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.badge_outlined, color: Color(0xFF991B1B), size: 22),
                          const SizedBox(width: 8),
                          Text(
                            'Kartu Medis Darurat (ICE)',
                            style: AppTypography.titleMedium.copyWith(
                              fontWeight: FontWeight.w800,
                              color: AppColors.navy800,
                            ),
                          ),
                        ],
                      ),
                      IconButton(
                        icon: const Icon(Icons.edit_note_rounded, color: Color(0xFF991B1B)),
                        tooltip: 'Edit Data ICE',
                        onPressed: _showEditProfileDialog,
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  if (_isLoading)
                    const Center(child: CircularProgressIndicator())
                  else ...[
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEE2E2),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Column(
                            children: [
                              const Text('Gol. Darah', style: TextStyle(fontSize: 10, color: Color(0xFF991B1B))),
                              Text(
                                _profile.bloodType,
                                style: const TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.w900,
                                  color: Color(0xFF991B1B),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Alergi: ${_profile.allergies}',
                                style: AppTypography.bodySmall.copyWith(
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.navy800,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                'Penyakit: ${_profile.chronicConditions}',
                                style: AppTypography.caption.copyWith(color: AppColors.textBody),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const Divider(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Kontak Darurat Keluarga:',
                                style: AppTypography.caption.copyWith(color: AppColors.textMuted),
                              ),
                              Text(
                                _profile.emergencyContactName,
                                style: AppTypography.bodyMedium.copyWith(
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.navy800,
                                ),
                              ),
                              if (_profile.emergencyContactPhone.isNotEmpty)
                                Text(
                                  _profile.emergencyContactPhone,
                                  style: AppTypography.caption.copyWith(
                                    color: const Color(0xFF0369A1),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                            ],
                          ),
                        ),
                        ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF047857),
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            elevation: 0,
                          ),
                          icon: const Icon(Icons.phone, size: 16),
                          label: const Text('Telepon', style: TextStyle(fontWeight: FontWeight.w700)),
                          onPressed: _callEmergencyContact,
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Protokol BHD Kemenkes
            Text(
              'Panduan Pertolongan Pertama (Kemenkes):',
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.w700,
                color: AppColors.navy800,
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
              description: 'Tepuk bahu korban dan panggil dengan lantang. Periksa apakah dada bergerak untuk bernafas.',
            ),
            _ProtocolStepTile(
              number: '3',
              title: 'Hubungi 119 Segera',
              description: 'Sebutkan lokasi kejadian secara jelas, kondisi korban, dan apakah butuh ambulans darurat.',
            ),
            _ProtocolStepTile(
              number: '4',
              title: 'Bantuan Hidup Dasar (BHD / CPR)',
              description: 'Jika korban tidak merespons dan tidak bernafas, lakukan kompresi dada 30 kali sedalam 5-6 cm dengan kecepatan 100-120x per menit.',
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
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF3F4F6)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: const BoxDecoration(
              color: Color(0xFFFEE2E2),
              shape: BoxShape.circle,
            ),
            child: Center(
              child: Text(
                number,
                style: const TextStyle(
                  color: Color(0xFF991B1B),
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
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.w700,
                    color: AppColors.navy800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  description,
                  style: AppTypography.caption.copyWith(
                    color: AppColors.textBody,
                    height: 1.35,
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
