import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../core/di/service_locator.dart';
import '../../domain/repositories/i_auth_repository.dart';

class SoapShareCard extends StatefulWidget {
  final String recordId;
  final IAuthRepository auth;
  const SoapShareCard({super.key, required this.recordId, required this.auth});

  @override
  State<SoapShareCard> createState() => _SoapShareCardState();
}

class _SoapShareCardState extends State<SoapShareCard> {
  late final _repository = ServiceLocator.soapSharingRepository(
    auth: widget.auth,
  );
  bool _active = false;
  bool _busy = false;
  bool _includeAddress = false;
  bool _includePhone = false;
  bool _includeEmergencyContact = false;
  bool _includeNik = false;
  String? _url;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final value = await _repository.isActive(widget.recordId);
      if (mounted) setState(() => _active = value);
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    }
  }

  Future<void> _share() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final url = await _repository.share(
        widget.recordId,
        shareOptions: {
          'include_address': _includeAddress,
          'include_phone': _includePhone,
          'include_emergency_contact': _includeEmergencyContact,
          'include_nik': _includeNik,
        },
      );
      if (mounted) {
        setState(() {
          _active = true;
          _url = url;
        });
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _revoke() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await _repository.revoke(widget.recordId);
      if (mounted) {
        setState(() {
          _active = false;
          _url = null;
        });
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Bagikan SOAP ini',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 8),
          const Text(
            'Tautan QR dapat dibuka siapa saja yang memilikinya sampai Anda mencabut akses. Secara bawaan, QR menampilkan SOAP serta identitas dasar dan profil medis terbaru. Salinan di riwayat dokter tetap tersimpan jika QR dicabut.',
          ),
          if (_url == null) ...[
            const SizedBox(height: 8),
            CheckboxListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: const Text('Sertakan alamat'),
              value: _includeAddress,
              onChanged: (v) => setState(() => _includeAddress = v ?? false),
            ),
            CheckboxListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: const Text('Sertakan nomor telepon'),
              value: _includePhone,
              onChanged: (v) => setState(() => _includePhone = v ?? false),
            ),
            CheckboxListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: const Text('Sertakan kontak darurat'),
              value: _includeEmergencyContact,
              onChanged: (v) =>
                  setState(() => _includeEmergencyContact = v ?? false),
            ),
            CheckboxListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: const Text('Sertakan NIK penuh'),
              value: _includeNik,
              onChanged: (v) => setState(() => _includeNik = v ?? false),
            ),
          ],
          if (_active && _url == null)
            const Padding(
              padding: EdgeInsets.only(top: 8),
              child: Text(
                'QR masih aktif. Buat QR baru untuk menampilkannya; QR lama akan berhenti berlaku.',
              ),
            ),
          if (_url != null) ...[
            const SizedBox(height: 12),
            Center(
              child: QrImageView(
                data: _url!,
                size: 220,
                backgroundColor: Colors.white,
              ),
            ),
            SelectableText(_url!),
            TextButton.icon(
              onPressed: () => Clipboard.setData(ClipboardData(text: _url!)),
              icon: const Icon(Icons.copy),
              label: const Text('Salin tautan'),
            ),
          ],
          if (_error != null)
            Text(_error!, style: const TextStyle(color: Colors.red)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              FilledButton(
                onPressed: _busy ? null : _share,
                child: Text(
                  _busy
                      ? 'Menyiapkan…'
                      : _active
                      ? 'Buat QR baru'
                      : 'Bagikan',
                ),
              ),
              if (_active)
                OutlinedButton(
                  onPressed: _busy ? null : _revoke,
                  child: const Text('Cabut akses'),
                ),
            ],
          ),
        ],
      ),
    ),
  );
}
