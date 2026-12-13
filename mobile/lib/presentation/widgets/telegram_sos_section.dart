import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/repositories/i_sos_config_repository.dart';
import '../state/healty_app_state.dart';

class TelegramSosSection extends StatefulWidget {
  final HealtyAppState appState;

  const TelegramSosSection({super.key, required this.appState});

  @override
  State<TelegramSosSection> createState() => _TelegramSosSectionState();
}

class _TelegramSosSectionState extends State<TelegramSosSection> {
  late final ISosConfigRepository _repo = ServiceLocator.sosConfigRepository();

  bool _loading = true;
  bool _saving = false;
  String? _error;
  SosConfigData? _config;

  @override
  void initState() {
    super.initState();
    if (widget.appState.activeAccount != null) {
      _load();
    } else {
      _loading = false;
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await _repo.getConfig();
      if (!mounted) return;
      setState(() {
        _config = data;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString().replaceFirst('ApiException: ', '');
        _loading = false;
      });
    }
  }

  Future<void> _triggerWithCountdown() async {
    final cfg = _config;
    if (cfg == null) return;
    final activeLinked = cfg.contacts
        .where((c) => c.isActive && c.telegramLinked)
        .toList();
    if (activeLinked.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Tambahkan & hubungkan minimal 1 kontak darurat Telegram terlebih dahulu.',
          ),
        ),
      );
      return;
    }

    int remaining = cfg.countdownSeconds.clamp(5, 10);
    bool cancelled = false;
    Timer? timer;

    final confirmed = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          timer ??= Timer.periodic(const Duration(seconds: 1), (t) {
            if (cancelled) {
              t.cancel();
              return;
            }
            if (remaining <= 1) {
              t.cancel();
              if (Navigator.of(ctx).canPop()) {
                Navigator.of(ctx).pop(true);
              }
            } else {
              setDialogState(() => remaining -= 1);
            }
          });
          return AlertDialog(
            title: const Text('Mengirim SOS ke Telegram...'),
            content: Text(
              'Pesan darurat & lokasi GPS akan dikirim ke ${activeLinked.length} kontak dalam $remaining detik.',
            ),
            actions: [
              TextButton(
                onPressed: () {
                  cancelled = true;
                  timer?.cancel();
                  Navigator.of(ctx).pop(false);
                },
                child: const Text('Batalkan'),
              ),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFDC2626),
                ),
                onPressed: () {
                  timer?.cancel();
                  Navigator.of(ctx).pop(true);
                },
                child: const Text('Kirim Sekarang'),
              ),
            ],
          );
        },
      ),
    );
    timer?.cancel();
    if (confirmed != true || !mounted) return;

    double? lat;
    double? lng;
    try {
      final loc = await ServiceLocator.locationService().getCurrent();
      lat = loc.latitude;
      lng = loc.longitude;
    } catch (_) {}

    try {
      final res = await _repo.triggerSos(
        latitude: lat,
        longitude: lng,
      );
      if (!mounted) return;
      final sent = res['sent_count'] ?? 0;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('SOS Telegram terkirim ke $sent kontak darurat.'),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Gagal mengirim SOS: $e')),
      );
    }
  }

  Future<void> _openAddContactDialog() async {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final relationCtrl = TextEditingController();
    Timer? debounce;
    bool checking = false;
    SosPhoneValidationResult? checkResult;
    String? checkError;

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          void scheduleCheck(String raw) {
            debounce?.cancel();
            final clean = raw.trim();
            if (clean.length < 8) {
              setDialogState(() {
                checking = false;
                checkResult = null;
                checkError = null;
              });
              return;
            }
            debounce = Timer(const Duration(milliseconds: 600), () async {
              setDialogState(() {
                checking = true;
                checkError = null;
              });
              try {
                final res = await _repo.validatePhone(clean);
                if (!ctx.mounted) return;
                setDialogState(() {
                  checking = false;
                  checkResult = res;
                });
              } catch (e) {
                if (!ctx.mounted) return;
                setDialogState(() {
                  checking = false;
                  checkError = e.toString().replaceFirst('ApiException: ', '');
                });
              }
            });
          }

          return AlertDialog(
            title: const Text('Tambah Kontak Darurat Telegram'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextField(
                    controller: nameCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Nama Kontak',
                      hintText: 'Contoh: Ibu / Suami',
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: phoneCtrl,
                    keyboardType: TextInputType.phone,
                    onChanged: scheduleCheck,
                    decoration: const InputDecoration(
                      labelText: 'Nomor Telepon',
                      hintText: '081234567890',
                    ),
                  ),
                  const SizedBox(height: 6),
                  if (checking)
                    const Text(
                      'Memeriksa status Telegram otomatis...',
                      style: TextStyle(fontSize: 12, color: Colors.blueGrey),
                    )
                  else if (checkError != null)
                    Text(
                      checkError!,
                      style: const TextStyle(fontSize: 12, color: Colors.red),
                    )
                  else if (checkResult != null) ...[
                    Text(
                      checkResult!.found && checkResult!.telegramLoggedIn
                          ? 'Terhubung ke Telegram (@${checkResult!.telegramUsername ?? checkResult!.fullName ?? 'aktif'})'
                          : checkResult!.hasAccount
                          ? 'Akun ada di BantuSehat, tetapi belum login Telegram.'
                          : 'Belum terdaftar. Bagikan link undangan setelah disimpan.',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: checkResult!.found
                            ? Colors.teal.shade700
                            : Colors.amber.shade800,
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  TextField(
                    controller: relationCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Hubungan (Opsional)',
                      hintText: 'Keluarga / Pasangan',
                    ),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () {
                  debounce?.cancel();
                  Navigator.of(ctx).pop(false);
                },
                child: const Text('Batal'),
              ),
              FilledButton(
                onPressed: () async {
                  if (nameCtrl.text.trim().isEmpty ||
                      phoneCtrl.text.trim().length < 6) {
                    return;
                  }
                  debounce?.cancel();
                  final current = _config;
                  final updated = [
                    ...(current?.contacts ?? const <SosEmergencyContactItem>[]),
                    SosEmergencyContactItem(
                      name: nameCtrl.text.trim(),
                      phone: phoneCtrl.text.trim(),
                      relation: relationCtrl.text.trim(),
                      inviteToken: checkResult?.inviteToken,
                    ),
                  ];
                  setState(() => _saving = true);
                  try {
                    final savedCfg = await _repo.upsertConfig(
                      contacts: updated,
                      messageTemplate:
                          current?.messageTemplate ??
                          'Saya sedang dalam kondisi darurat dan membutuhkan bantuan segera.',
                      includeLocation: current?.includeLocation ?? true,
                      countdownSeconds: current?.countdownSeconds ?? 7,
                    );
                    if (!mounted) return;
                    setState(() {
                      _config = savedCfg;
                      _saving = false;
                    });
                    if (ctx.mounted) Navigator.of(ctx).pop(true);
                  } catch (e) {
                    if (!mounted) return;
                    setState(() => _saving = false);
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Gagal menyimpan kontak: $e')),
                    );
                  }
                },
                child: const Text('Simpan'),
              ),
            ],
          );
        },
      ),
    );
    debounce?.cancel();
    nameCtrl.dispose();
    phoneCtrl.dispose();
    relationCtrl.dispose();
    if (saved == true && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Kontak darurat Telegram disimpan.')),
      );
    }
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
                const Icon(Icons.send_rounded, color: Color(0xFFD97706)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'SOS Telegram Kontak Darurat',
                    style: AppTypography.titleMedium.copyWith(
                      fontWeight: FontWeight.w800,
                      color: AppColors.navy800,
                    ),
                  ),
                ),
                TextButton.icon(
                  onPressed: _saving ? null : _openAddContactDialog,
                  icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
                  label: const Text('Tambah'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFD97706),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                ),
                onPressed: (_loading || _saving) ? null : _triggerWithCountdown,
                icon: const Icon(Icons.warning_amber_rounded),
                label: const Text(
                  'KIRIM SOS KE TELEGRAM',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ),
            const SizedBox(height: 10),
            if (_loading)
              const LinearProgressIndicator()
            else if (_error != null)
              Row(
                children: [
                  Expanded(
                    child: Text(
                      _error!,
                      style: AppTypography.caption.copyWith(color: Colors.red),
                    ),
                  ),
                  TextButton(onPressed: _load, child: const Text('Muat ulang')),
                ],
              )
            else if (_config == null || _config!.contacts.isEmpty)
              Text(
                'Belum ada kontak darurat Telegram. Ketuk "Tambah" untuk mendaftarkan nomor keluarga.',
                style: AppTypography.caption.copyWith(color: AppColors.textMuted),
              )
            else
              ..._config!.contacts.map(
                (c) => ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(
                    c.telegramLinked
                        ? Icons.verified_rounded
                        : Icons.link_off_rounded,
                    color: c.telegramLinked ? Colors.teal : Colors.amber.shade700,
                  ),
                  title: Text(
                    '${c.name}${c.relation != null ? ' (${c.relation})' : ''}',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    c.telegramLinked
                        ? '${c.phone} • Telegram terhubung'
                        : '${c.phone} • Belum terhubung ke bot',
                  ),
                  trailing: !c.telegramLinked && c.inviteLink != null
                      ? IconButton(
                          tooltip: 'Salin Link Undangan Bot',
                          icon: const Icon(Icons.copy_rounded, size: 18),
                          onPressed: () {
                            Clipboard.setData(ClipboardData(text: c.inviteLink!));
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Link undangan Telegram disalin.'),
                              ),
                            );
                          },
                        )
                      : null,
                ),
              ),
          ],
        ),
      ),
    );
  }
}
