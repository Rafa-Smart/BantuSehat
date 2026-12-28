import 'dart:convert';

import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../../domain/repositories/i_shared_soap_repository.dart';
import '../../domain/services/soap_section_extras_mapper.dart';
import '../../core/theme/app_colors.dart';
import '../widgets/soap/soap_patient_card.dart';
import '../widgets/soap/soap_readonly_sections.dart';
import '../widgets/soap/soap_source_blocks.dart';
import 'login_screen.dart';
import '../widgets/healty_app_bar.dart';

/// Viewer SOAP yang dibagikan pasien, setara dengan `/soap/share` di web.
///
/// Dokumen bisa dilihat tanpa login. Menyimpan ke riwayat dokter memerlukan login.
class SharedSoapScreen extends StatefulWidget {
  const SharedSoapScreen({
    super.key,
    required this.token,
    this.auth,
    this.repository,
  });

  final String token;
  final IAuthRepository? auth;
  final ISharedSoapRepository? repository;

  @override
  State<SharedSoapScreen> createState() => _SharedSoapScreenState();
}

class _SharedSoapScreenState extends State<SharedSoapScreen> {
  late final ISharedSoapRepository _repository =
      widget.repository ??
      ServiceLocator.sharedSoapRepository(auth: widget.auth);

  Map<String, dynamic>? _raw;
  String? _error;
  String? _message;
  bool _loading = true;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final raw = await _repository.fetchShared(widget.token);
      if (!mounted) return;
      setState(() => _raw = raw);
    } catch (_) {
      if (!mounted) return;
      setState(
        () => _error =
            'SOAP tidak tersedia. Minta pasien membagikan tautan kembali.',
      );
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// Setara web `register()`: buka pendaftaran dokter. Setelah berhasil,
  /// kembali ke viewer ini supaya pengguna bisa langsung menyimpan SOAP.
  void _openDoctorRegistration() {
    final auth = widget.auth;
    if (auth == null) return;
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => LoginScreen(
          auth: auth,
          startAsDoctorRegistration: true,
          onSignedIn: () => Navigator.of(context).pop(),
          onEmergency: () {},
        ),
      ),
    );
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _error = null;
      _message = null;
    });
    try {
      await _repository.saveToHistory(widget.token);
      if (!mounted) return;
      setState(
        () => _message = 'Salinan SOAP dan profil medis terbaru tersimpan di riwayat dokter.',
      );
    } catch (_) {
      if (!mounted) return;
      setState(
        () => _error =
            'Gagal menyimpan SOAP. Masuk sebagai dokter lalu coba lagi.',
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  String? _text(dynamic value) {
    if (value is String && value.trim().isNotEmpty) return value.trim();
    return null;
  }

  List<String> _list(dynamic value) {
    if (value is List) {
      return value
          .map((item) => item is Map ? (item['name'] ?? item.toString()) : item)
          .map((item) => item.toString().trim())
          .where((item) => item.isNotEmpty)
          .toList();
    }
    return const [];
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(title: 'SOAP Bersama'),
      body: _loading
          ? const Center(
              child: ContentSkeleton(layout: SkeletonLayout.document, count: 2),
            )
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                _header(context),
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  _banner(context, _error!, isError: true),
                ],
                if (_message != null) ...[
                  const SizedBox(height: 12),
                  _banner(context, _message!, isError: false),
                ],
                if (_raw != null) ..._content(context, _raw!),
              ],
            ),
    );
  }

  Widget _header(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.navy900, AppColors.navy700],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(999),
            ),
            child: const Text(
              '✦ Dokumen yang dibagikan pasien',
              style: TextStyle(
                color: Colors.white,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            'SOAP & Profil Medis Pasien',
            style: TextStyle(
              color: Colors.white,
              fontSize: 24,
              fontWeight: FontWeight.w800,
              height: 1.2,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Tautan ini dapat dilihat siapa pun yang memilikinya sampai pasien mencabut akses.',
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.82),
              fontSize: 15,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _banner(BuildContext context, String text, {required bool isError}) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isError ? scheme.errorContainer : scheme.primaryContainer,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: isError ? scheme.onErrorContainer : scheme.onPrimaryContainer,
        ),
      ),
    );
  }

  List<Widget> _content(BuildContext context, Map<String, dynamic> raw) {
    final theme = Theme.of(context);
    final latest = raw['latest_medical_profile'];
    final opts = raw['share_options'] is Map
        ? Map<String, dynamic>.from(raw['share_options'] as Map)
        : const <String, dynamic>{};
    final subjective = raw['subjective'] is Map
        ? Map<String, dynamic>.from(raw['subjective'] as Map)
        : const <String, dynamic>{};
    final plan = raw['plan'] is Map
        ? Map<String, dynamic>.from(raw['plan'] as Map)
        : const <String, dynamic>{};

    final rows = <Widget>[];
    final record = ServiceLocator.mapSharedSoapRecord(raw);

    if (record != null) {
      final avatar = latest is Map ? _text(latest['avatar_url']) : null;
      rows.addAll([
        const SizedBox(height: 16),
        SoapPatientCard(patient: record.patient, avatarUrl: avatar),
      ]);
    }

    if (latest is Map) {
      final p = Map<String, dynamic>.from(latest);
      rows.addAll([
        const SizedBox(height: 16),
        Text('Profil medis terbaru', style: theme.textTheme.titleLarge),
        _line('Nama', _text(p['full_name'])),
        _line('Usia', p['age_years']?.toString()),
        _line('Jenis kelamin', _text(p['gender'])),
        _line('Alergi', _list(p['allergies']).join(', ')),
        _line('Kondisi kronis', _list(p['chronic_conditions']).join(', ')),
        _line('Obat rutin', _list(p['regular_medications']).join(', ')),
        if (opts['include_address'] == true)
          _line('Alamat', _text(p['address'])),
        if (opts['include_phone'] == true)
          _line('Nomor telepon', _text(p['phone'])),
        if (opts['include_emergency_contact'] == true)
          _line('Kontak darurat', _text(p['emergency_contact'])),
        if (opts['include_nik'] == true) _line('NIK penuh', _text(p['nik'])),
      ]);
    }

    final objective = raw['objective'] is Map
        ? Map<String, dynamic>.from(raw['objective'] as Map)
        : const <String, dynamic>{};
    final exams = mapSoapExams(objective['structured']);
    if (record != null) {
      rows.addAll([
        const SizedBox(height: 16),
        SoapReadOnlySections(record: record),
      ]);
    } else if (exams.isNotEmpty) {
      rows.addAll([
        const SizedBox(height: 16),
        Text('Hasil pemeriksaan (O)', style: theme.textTheme.titleMedium),
        const SizedBox(height: 8),
        SoapExamCards(exams: exams, expandSheets: true),
      ]);
    }

    rows.addAll([
      const SizedBox(height: 16),
      Text('Ringkasan SOAP', style: theme.textTheme.titleMedium),
      _line('Keluhan utama', _text(subjective['chief_complaint'])),
      _line('Fasilitas rujukan', _text(plan['nearest_referral_facility'])),
      _line('Terapi', _list(plan['suggested_medications']).join(', ')),
      _line('Perawatan', _text(plan['first_aid_action'])),
    ]);

    final legal = _text(raw['legal_disclaimer']);
    if (legal != null) {
      rows.addAll([
        const SizedBox(height: 12),
        Text(legal, style: theme.textTheme.bodySmall),
      ]);
    }

    rows.addAll([
      const SizedBox(height: 12),
      ExpansionTile(
        title: const Text('Lihat seluruh data SOAP dan hasil analisis'),
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: SelectableText(
              const JsonEncoder.withIndent('  ').convert({
                'subjective': raw['subjective'],
                'objective': raw['objective'],
                'assessment': raw['assessment'],
                'plan': raw['plan'],
              }),
              style: theme.textTheme.bodySmall,
            ),
          ),
        ],
      ),
      const SizedBox(height: 16),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Simpan ke riwayat dokter',
                style: theme.textTheme.titleMedium,
              ),
              const SizedBox(height: 6),
              Text(
                'Salinan saat disimpan tetap ada setelah pasien mencabut tautan, namun akan terhapus otomatis jika pasien menghapus akunnya di BantuSehat.',
                style: theme.textTheme.bodySmall,
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: SkeletonLabel('Simpan ke riwayat', busy: _saving),
              ),
              if (widget.auth != null) ...[
                const SizedBox(height: 8),
                OutlinedButton(
                  onPressed: _openDoctorRegistration,
                  child: const Text('Daftar sebagai dokter'),
                ),
              ],
            ],
          ),
        ),
      ),
    ]);

    return rows;
  }

  Widget _line(String label, String? value) {
    if (value == null || value.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Text('$label: $value', style: const TextStyle(fontSize: 16, height: 1.5)),
    );
  }
}
