import 'dart:convert';

import 'package:flutter/material.dart';

import '../../core/widgets/loading/app_skeleton.dart';

import '../../core/di/service_locator.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../../domain/services/soap_section_extras_mapper.dart';
import '../widgets/healty_app_bar.dart';
import '../widgets/soap/soap_source_blocks.dart';
import '../widgets/soap/qr_scanner_panel.dart';

class DoctorSoapScreen extends StatefulWidget {
  final IAuthRepository auth;
  const DoctorSoapScreen({super.key, required this.auth});

  @override
  State<DoctorSoapScreen> createState() => _DoctorSoapScreenState();
}

class _DoctorSoapScreenState extends State<DoctorSoapScreen> {
  late final _repository = ServiceLocator.soapSharingRepository(
    auth: widget.auth,
  );
  final _input = TextEditingController();
  List<Map<String, dynamic>> _history = [];
  Map<String, dynamic>? _record;
  String? _token;
  String? _message;
  bool _scanning = false;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _input.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final rows = await _repository.doctorHistory();
      if (mounted) setState(() => _history = rows);
    } catch (error) {
      if (mounted) setState(() => _message = error.toString());
    }
  }

  String? _extract(String raw) {
    final uri = Uri.tryParse(raw.trim());
    // Token hanya dikirim ke API BantuSehat sendiri, jadi http (mis. localhost saat uji) aman diterima.
    if (uri == null ||
        (uri.scheme != 'https' && uri.scheme != 'http') ||
        uri.path != '/soap/share') {
      return null;
    }
    final token = Uri.splitQueryString(uri.fragment)['token'];
    return token?.isNotEmpty == true ? token : null;
  }

  Future<void> _open(String value) async {
    final token = _extract(value);
    if (token == null) {
      setState(() => _message = 'Tautan QR SOAP tidak valid.');
      return;
    }
    setState(() {
      _busy = true;
      _message = null;
      _scanning = false;
    });
    try {
      final record = await _repository.read(token);
      if (mounted) {
        setState(() {
          _record = record;
          _token = token;
        });
      }
    } catch (error) {
      if (mounted) setState(() => _message = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _save() async {
    if (_token == null) return;
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await _repository.save(_token!);
      await _load();
      if (mounted) {
        setState(() => _message = 'SOAP tersimpan di riwayat dokter.');
      }
    } catch (error) {
      if (mounted) setState(() => _message = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _document(Map<String, dynamic> soap) {
    final fields = <String, dynamic>{
      'Nama pasien': soap['patient_name'],
      'NIK tercatat': soap['patient_nik_masked'],
      'Usia': soap['patient_age'],
      'Jenis kelamin': soap['patient_gender'],
      'Nomor SOAP': soap['record_number'],
      'Dibuat': soap['created_at'],
      'S · Subjektif': soap['subjective'],
      'A · Asesmen': soap['assessment'],
      'P · Rencana': soap['plan'],
      'Catatan': soap['legal_disclaimer'],
    };
    final objective = soap['objective'] is Map
        ? Map<String, dynamic>.from(soap['objective'] as Map)
        : const <String, dynamic>{};
    final exams = mapSoapExams(objective['structured']);
    final objectiveRest = <String, dynamic>{
      for (final e in objective.entries)
        if (e.key != 'structured') e.key: e.value,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ..._documentFields(fields),
        const SizedBox(height: 8),
        Text('O · Objektif', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 8),
        SoapExamCards(exams: exams, expandSheets: true),
        if (objectiveRest.isNotEmpty)
          Text(const JsonEncoder.withIndent('  ').convert(objectiveRest)),
      ],
    );
  }

  List<Widget> _documentFields(Map<String, dynamic> fields) {
    return fields.entries
        .map(
          (entry) => Padding(
            padding: const EdgeInsets.symmetric(vertical: 5),
            child: Text(
              '${entry.key}: ${entry.value is Map || entry.value is List ? const JsonEncoder.withIndent('  ').convert(entry.value) : entry.value ?? 'Belum tercatat'}',
            ),
          ),
        )
        .toList();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: HealtyAppBar(title: 'SOAP pasien', showSos: false),
    body: ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Pindai QR pasien. Siapa pun dapat melihat tautannya; salinan pribadi tersimpan setelah Anda menekan Simpan.',
        ),
        const SizedBox(height: 12),
        FilledButton.icon(
          onPressed: () => setState(() => _scanning = !_scanning),
          icon: const Icon(Icons.qr_code_scanner),
          label: Text(_scanning ? 'Tutup kamera' : 'Pindai QR'),
        ),
        if (_scanning)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: QrScannerPanel(
              onValue: (value) {
                if (_scanning && !_busy) _open(value);
              },
            ),
          ),
        TextField(
          controller: _input,
          decoration: const InputDecoration(labelText: 'Atau tempel tautan QR'),
        ),
        OutlinedButton(
          onPressed: _busy ? null : () => _open(_input.text),
          child: const Text('Buka SOAP'),
        ),
        if (_busy && _record == null)
          const ContentSkeleton(layout: SkeletonLayout.document, count: 2),
        if (_message != null) Text(_message!),
        if (_record != null) ...[
          const Divider(),
          _document(_record!),
          FilledButton(
            onPressed: _busy ? null : _save,
            child: const Text('Simpan ke riwayat'),
          ),
        ],
        const Divider(),
        Text(
          'Riwayat tersimpan',
          style: Theme.of(context).textTheme.titleLarge,
        ),
        if (_history.isEmpty) const Text('Belum ada SOAP yang disimpan.'),
        for (final copy in _history)
          ListTile(
            title: Text(
              copy['snapshot']?['patient_name']?.toString() ?? 'Pasien',
            ),
            subtitle: Text(copy['saved_at']?.toString() ?? ''),
            onTap: () => setState(() {
              _record = Map<String, dynamic>.from(copy['snapshot'] as Map);
              _token = null;
            }),
          ),
      ],
    ),
  );
}
