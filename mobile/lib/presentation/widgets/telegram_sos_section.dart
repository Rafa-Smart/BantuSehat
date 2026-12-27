import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/repositories/i_file_share_service.dart';
import '../../domain/repositories/i_sos_config_repository.dart';
import '../state/healty_app_state.dart';

const _defaultMessageTemplate =
    'Saya sedang dalam kondisi darurat dan membutuhkan bantuan segera.';

/// Manajer kontak darurat Telegram (paritas `EmergencyContactsManager` web):
/// tambah/edit/hapus, aktif-nonaktif (Kirim SOS), cek status Telegram per nomor,
/// bagikan undangan, dan pengaturan template, lokasi, serta countdown.
/// Pemicu SOS ada di layar SOS dan memakai sheet countdown bersama.
class TelegramSosSection extends StatefulWidget {
  final HealtyAppState appState;

  const TelegramSosSection({super.key, required this.appState});

  @override
  State<TelegramSosSection> createState() => _TelegramSosSectionState();
}

class _TelegramSosSectionState extends State<TelegramSosSection> {
  late final ISosConfigRepository _repo = ServiceLocator.sosConfigRepository();
  late final IFileShareService _shareService =
      ServiceLocator.fileShareService();
  late final TextEditingController _templateCtrl = TextEditingController(
    text: _defaultMessageTemplate,
  );

  bool _loading = true;
  bool _saving = false;
  String? _error;
  String? _notice;
  String? _copiedKey;
  Timer? _copiedTimer;
  Timer? _pendingPoll;
  List<SosEmergencyContactItem> _contacts = const [];
  bool _includeLocation = true;
  int _countdownSeconds = 7;

  @override
  void initState() {
    super.initState();
    if (widget.appState.activeAccount != null) {
      _load();
    } else {
      _loading = false;
    }
  }

  @override
  void dispose() {
    _copiedTimer?.cancel();
    _pendingPoll?.cancel();
    _templateCtrl.dispose();
    super.dispose();
  }

  /// Selama ada kontak yang belum menekan Start, cek status tiap beberapa detik
  /// agar penanda Terhubung muncul sendiri (hanya kontak yang diperbarui, template tidak).
  void _syncPendingPoll() {
    final pending = _contacts.any((c) => !c.telegramLinked);
    if (!pending) {
      _pendingPoll?.cancel();
      _pendingPoll = null;
      return;
    }
    _pendingPoll ??= Timer.periodic(const Duration(seconds: 4), (_) async {
      if (!mounted || _saving) return;
      try {
        final data = await _repo.getConfig();
        if (!mounted) return;
        setState(() => _contacts = data.contacts);
        _syncPendingPoll();
      } catch (_) {
        // Percobaan berikutnya menyusul.
      }
    });
  }

  String _errorText(Object error) =>
      error.toString().replaceFirst('ApiException: ', '');

  void _applyConfig(SosConfigData data) {
    _contacts = data.contacts;
    _syncPendingPoll();
    _templateCtrl.text = data.messageTemplate;
    _includeLocation = data.includeLocation;
    // Pilihan countdown di UI hanya 5..10 detik, sama dengan web.
    _countdownSeconds = data.countdownSeconds.clamp(5, 10);
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
      _notice = null;
    });
    try {
      final data = await _repo.getConfig();
      if (!mounted) return;
      setState(() {
        _applyConfig(data);
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = _errorText(e);
        _loading = false;
      });
    }
  }

  /// Menyimpan seluruh konfigurasi (kontak + template + pengaturan), seperti `persistAll` web.
  Future<bool> _persist(
    List<SosEmergencyContactItem> contacts,
    String successMessage,
  ) async {
    setState(() {
      _saving = true;
      _error = null;
      _notice = null;
    });
    try {
      final template = _templateCtrl.text.trim();
      final saved = await _repo.upsertConfig(
        contacts: contacts,
        messageTemplate: template.isEmpty ? _defaultMessageTemplate : template,
        includeLocation: _includeLocation,
        countdownSeconds: _countdownSeconds,
      );
      if (!mounted) return true;
      setState(() {
        _applyConfig(saved);
        _notice = successMessage;
      });
      return true;
    } catch (e) {
      if (mounted) setState(() => _error = _errorText(e));
      return false;
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _toggleActive(int index) {
    final next = [
      for (var i = 0; i < _contacts.length; i++)
        i == index
            ? _contacts[i].copyWith(isActive: !_contacts[i].isActive)
            : _contacts[i],
    ];
    return _persist(next, 'Status penerima SOS diperbarui.').then((_) {});
  }

  Future<void> _delete(int index) {
    final next = [
      for (var i = 0; i < _contacts.length; i++)
        if (i != index) _contacts[i],
    ];
    return _persist(next, 'Kontak darurat dihapus.').then((_) {});
  }

  Future<void> _copyInvite(String key, String link) async {
    await Clipboard.setData(ClipboardData(text: link));
    if (!mounted) return;
    setState(() => _copiedKey = key);
    _copiedTimer?.cancel();
    _copiedTimer = Timer(const Duration(milliseconds: 2500), () {
      if (mounted && _copiedKey == key) setState(() => _copiedKey = null);
    });
  }

  Future<void> _shareInvite(String key, String name, String link) async {
    final text =
        'Halo $name, klik tautan ini lalu tekan Start di Telegram agar saya bisa mengirim sinyal darurat SOS ke Anda via BantuSehat:\n$link';
    try {
      await _shareService.shareText(
        text: text,
        subject: 'Undangan Kontak Darurat BantuSehat',
      );
    } catch (_) {
      // Sistem berbagi tidak tersedia: salin tautan sebagai cadangan (sama dengan web).
      await _copyInvite(key, link);
    }
  }

  Future<void> _openContactForm({int? index}) async {
    final existing = index == null ? null : _contacts[index];
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final phoneCtrl = TextEditingController(text: existing?.phone ?? '');
    final relationCtrl = TextEditingController(text: existing?.relation ?? '');
    String? formError;
    var submitting = false;

    // Hasil simpan tampil di banner `_notice` lewat `_persist`.
    await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) {
          Future<void> submit() async {
            final name = nameCtrl.text.trim();
            final phone = phoneCtrl.text.trim();
            if (name.isEmpty || phone.length < 8) {
              setDialog(
                () => formError =
                    'Nama dan nomor telepon minimal 8 digit wajib diisi.',
              );
              return;
            }
            setDialog(() {
              submitting = true;
              formError = null;
            });
            try {
              final relation = relationCtrl.text.trim();
              final item = SosEmergencyContactItem(
                id: existing?.id,
                name: name,
                phone: phone,
                relation: relation.isEmpty ? null : relation,
                isActive: existing?.isActive ?? true,
                // Tersambung hanya setelah penerima menekan Start di tautan undangan.
                telegramLinked: false,
                telegramUsername: null,
                // Token undangan dibuat server saat kontak disimpan; link tampil di daftar setelah itu.
                inviteToken: existing?.inviteToken,
                inviteLink: existing?.inviteLink,
              );
              final next = index == null
                  ? [..._contacts, item]
                  : [
                      for (var i = 0; i < _contacts.length; i++)
                        i == index ? item : _contacts[i],
                    ];
              final ok = await _persist(
                next,
                'Kontak $name tersimpan. Bagikan link undangan Telegram agar penerima konfirmasi dan aktif menerima SOS.',
              );
              if (!ctx.mounted) return;
              if (ok) {
                Navigator.of(ctx).pop(true);
              } else {
                setDialog(() {
                  submitting = false;
                  formError = _error ?? 'Gagal menyimpan kontak.';
                });
              }
            } catch (e) {
              if (!ctx.mounted) return;
              setDialog(() {
                submitting = false;
                formError = _errorText(e);
              });
            }
          }

          return AlertDialog(
            title: Text(
              index == null
                  ? 'Tambah Kontak Darurat Telegram'
                  : 'Edit Kontak Darurat',
            ),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextField(
                    controller: nameCtrl,
                    enabled: !submitting,
                    decoration: const InputDecoration(
                      labelText: 'Nama Kontak',
                      hintText: 'Contoh: Ibu / Suami',
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: phoneCtrl,
                    enabled: !submitting,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(
                      labelText: 'Nomor Telepon',
                      hintText: '081234567890',
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: relationCtrl,
                    enabled: !submitting,
                    decoration: const InputDecoration(
                      labelText: 'Hubungan (Opsional)',
                      hintText: 'Keluarga / Pasangan',
                    ),
                  ),
                  if (formError != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      formError!,
                      style: const TextStyle(fontSize: 14, color: Colors.red),
                    ),
                  ],
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: submitting
                    ? null
                    : () => Navigator.of(ctx).pop(false),
                child: const Text('Batal'),
              ),
              FilledButton(
                onPressed: submitting ? null : submit,
                child: SkeletonLabel(
                  index == null ? 'Tambah Kontak' : 'Simpan Perubahan Kontak',
                  busy: submitting,
                ),
              ),
            ],
          );
        },
      ),
    );
    nameCtrl.dispose();
    phoneCtrl.dispose();
    relationCtrl.dispose();
  }

  Widget _contactTile(int index, SosEmergencyContactItem contact) {
    final linked = contact.telegramLinked;
    final key = 'invite-$index';
    return Container(
      key: ValueKey('sos-contact-$index'),
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                contact.name,
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
              ),
              if (contact.relation != null && contact.relation!.isNotEmpty)
                Chip(
                  label: Text(contact.relation!),
                  visualDensity: VisualDensity.compact,
                ),
              if (linked)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: linked
                        ? const Color(0xFFECFDF5)
                        : const Color(0xFFFFFBEB),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    'Terhubung${contact.telegramUsername != null ? ' (@${contact.telegramUsername})' : ''}',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: linked
                          ? const Color(0xFF047857)
                          : const Color(0xFF92400E),
                    ),
                  ),
                ),
            ],
          ),
          Text(
            contact.phone,
            style: AppTypography.caption.copyWith(fontSize: 14),
          ),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Switch(
                value: contact.isActive,
                onChanged: _saving ? null : (_) => _toggleActive(index),
              ),
              const Text('Kirim SOS', style: TextStyle(fontSize: 14)),
              TextButton(
                onPressed: _saving
                    ? null
                    : () => _openContactForm(index: index),
                child: const Text('Edit', style: TextStyle(fontSize: 14)),
              ),
              TextButton(
                style: TextButton.styleFrom(
                  foregroundColor: Colors.red.shade700,
                ),
                onPressed: _saving ? null : () => _delete(index),
                child: const Text('Hapus', style: TextStyle(fontSize: 14)),
              ),
            ],
          ),
          if (!linked && contact.inviteLink != null) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFFFFBEB),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Kirim link undangan ini ke ${contact.name} agar terhubung:',
                    style: const TextStyle(
                      fontSize: 14,
                      color: Color(0xFF78350F),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      OutlinedButton(
                        onPressed: () => _copyInvite(key, contact.inviteLink!),
                        child: Text(
                          _copiedKey == key ? 'Tersalin!' : 'Salin Link',
                        ),
                      ),
                      FilledButton(
                        onPressed: () => _shareInvite(
                          key,
                          contact.name,
                          contact.inviteLink!,
                        ),
                        child: const Text('Bagikan'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (widget.appState.activeAccount == null) {
      return FrostedGlassCard(
        fillColor: Colors.white,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Text(
            'Masuk ke akun BantuSehat untuk mengaktifkan SOS Telegram ke kontak darurat keluarga.',
            style: AppTypography.bodySmall.copyWith(color: AppColors.textMuted),
          ),
        ),
      );
    }

    return FrostedGlassCard(
      fillColor: Colors.white,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Kontak Darurat Telegram (Gratis & Otomatis)',
                        style: AppTypography.titleMedium.copyWith(
                          fontWeight: FontWeight.w800,
                          color: AppColors.navy800,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Simpan kontak dulu, lalu bagikan link undangan agar kontak menekan Start 1x di Telegram.',
                        style: AppTypography.caption.copyWith(
                          color: AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                TextButton(
                  onPressed: _loading || _saving ? null : _load,
                  child: const Text('Refresh Status'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            if (_error != null) ...[
              Text(_error!, style: const TextStyle(color: Colors.red)),
              const SizedBox(height: 8),
            ],
            if (_notice != null) ...[
              Text(_notice!, style: const TextStyle(color: Color(0xFF047857))),
              const SizedBox(height: 8),
            ],
            if (_loading)
              const ContentSkeleton(layout: SkeletonLayout.form, count: 1)
            else ...[
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton.icon(
                  onPressed: _saving ? null : () => _openContactForm(),
                  icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
                  label: const Text('Tambah Kontak'),
                ),
              ),
              const SizedBox(height: 10),
              if (_contacts.isEmpty)
                Text(
                  'Belum ada kontak darurat. Tambahkan minimal 1 kontak keluarga atau teman.',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.textMuted,
                  ),
                )
              else
                for (var i = 0; i < _contacts.length; i++)
                  _contactTile(i, _contacts[i]),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.sky200),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Template Pesan & Pengaturan Pengiriman',
                      style: AppTypography.bodySmall.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _templateCtrl,
                      enabled: !_saving,
                      minLines: 2,
                      maxLines: 4,
                      decoration: const InputDecoration(
                        hintText: 'Tulis template pesan darurat Anda...',
                      ),
                    ),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text(
                        'Sertakan Pin Lokasi GPS & Google Maps otomatis',
                        style: TextStyle(fontSize: 14),
                      ),
                      value: _includeLocation,
                      onChanged: _saving
                          ? null
                          : (value) => setState(() => _includeLocation = value),
                    ),
                    Row(
                      children: [
                        const Text('Countdown:'),
                        const SizedBox(width: 8),
                        DropdownButton<int>(
                          value: _countdownSeconds,
                          items: [
                            for (var sec = 5; sec <= 10; sec++)
                              DropdownMenuItem(
                                value: sec,
                                child: Text('$sec detik'),
                              ),
                          ],
                          onChanged: _saving
                              ? null
                              : (value) => setState(
                                  () => _countdownSeconds =
                                      value ?? _countdownSeconds,
                                ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: _saving
                            ? null
                            : () => _persist(
                                _contacts,
                                'Template & pengaturan SOS disimpan.',
                              ),
                        child: SkeletonLabel(
                          'Simpan Template & Pengaturan SOS',
                          busy: _saving,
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
    );
  }
}
