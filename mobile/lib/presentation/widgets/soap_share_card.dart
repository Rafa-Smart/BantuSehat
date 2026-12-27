import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../core/di/service_locator.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../widgets/soap/soap_bundle_share_picker.dart';

class SoapShareCard extends StatefulWidget {
  final String recordId;
  final List<SoapHistoryItemEntity> history;
  final IAuthRepository auth;
  const SoapShareCard({
    super.key,
    required this.recordId,
    required this.history,
    required this.auth,
  });

  @override
  State<SoapShareCard> createState() => _SoapShareCardState();
}

class _SoapShareCardState extends State<SoapShareCard> {
  late final _repository = ServiceLocator.soapSharingRepository(
    auth: widget.auth,
  );
  bool _active = false;
  bool _busy = false;
  bool _picking = false;
  bool _includeAddress = false;
  bool _includePhone = false;
  bool _includeEmergencyContact = false;
  bool _includeNik = false;
  int _photoHours = -1;
  String? _url;
  String? _bundleId;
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

  void _onShared(({String bundleId, String url}) shared) {
    setState(() {
      _active = true;
      _url = shared.url;
      _bundleId = shared.bundleId;
      _picking = false;
    });
  }

  Future<void> _revokeBundle() async {
    final bundleId = _bundleId;
    if (bundleId == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await _repository.revokeBundle(bundleId);
      if (mounted) {
        setState(() {
          _url = null;
          _bundleId = null;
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
            'Bagikan catatan',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 8),
          const Text(
            'Pilih catatan yang ingin dibagikan, lalu QR dibuat. Siapa pun yang memiliki QR ini bisa melihat catatan yang dipilih sampai Anda mencabut akses. Secara bawaan, QR menampilkan catatan serta identitas dasar dan profil medis terbaru.',
          ),
          if (_url == null && !_picking) ...[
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
            const SizedBox(height: 6),
            const Text('Foto hasil scan (kulit/luka), bila ada:'),
            DropdownButton<int>(
              key: const Key('soap-photo-hours'),
              isExpanded: true,
              value: _photoHours,
              items: const [
                DropdownMenuItem(
                  value: -1,
                  child: Text('Tanpa batas (selama QR aktif)'),
                ),
                DropdownMenuItem(value: 1, child: Text('Hilang setelah 1 jam')),
                DropdownMenuItem(
                  value: 24,
                  child: Text('Hilang setelah 24 jam'),
                ),
                DropdownMenuItem(
                  value: 168,
                  child: Text('Hilang setelah 7 hari'),
                ),
                DropdownMenuItem(value: 0, child: Text('Jangan sertakan foto')),
              ],
              onChanged: (v) => setState(() => _photoHours = v ?? -1),
            ),
          ],
          if (_active && _url == null && !_picking)
            const Padding(
              padding: EdgeInsets.only(top: 8),
              child: Text(
                'QR masih aktif. Buat QR baru untuk menampilkannya; QR lama akan berhenti berlaku.',
              ),
            ),
          if (_picking)
            SoapBundleSharePicker(
              items: widget.history,
              initialRecordId: widget.recordId,
              repository: _repository,
              shareOptions: {
                'include_address': _includeAddress,
                'include_phone': _includePhone,
                'include_emergency_contact': _includeEmergencyContact,
                'include_nik': _includeNik,
                'photo_hours': _photoHours,
              },
              onShared: _onShared,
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
              if (_url == null)
                FilledButton(
                  onPressed: _busy
                      ? null
                      : () => setState(() => _picking = !_picking),
                  child: Text(
                    _picking
                        ? 'Batal'
                        : _active
                        ? 'Buat QR baru'
                        : 'Pilih catatan lalu buat QR',
                  ),
                )
              else
                FilledButton(
                  onPressed: () => setState(() {
                    _url = null;
                    _picking = true;
                  }),
                  child: const Text('Ubah pilihan'),
                ),
              if (_url != null)
                OutlinedButton(
                  onPressed: _busy ? null : _revokeBundle,
                  child: const Text('Cabut QR ini'),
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
