import 'package:flutter/material.dart';

import '../../core/security/cooldown_guard.dart';
import '../../core/security/passcode_hasher.dart';
import 'app_lock_controller.dart';

/// Dialog kata sandi untuk Pengaturan: buat baru, ubah, dan matikan.
/// Mengembalikan true bila perubahan berhasil disimpan.
Future<bool> showCreatePasscodeDialog(
  BuildContext context,
  AppLockController c,
) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (_) => _PasscodeDialog(
      title: 'Buat kata sandi aplikasi',
      confirmLabel: 'Aktifkan',
      askNew: true,
      onSubmit: (_, next) async => c.enable(next!),
    ),
  );
  return result == true;
}

Future<bool> showChangePasscodeDialog(
  BuildContext context,
  AppLockController c,
) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (_) => _PasscodeDialog(
      title: 'Ubah kata sandi aplikasi',
      confirmLabel: 'Simpan',
      askCurrent: true,
      askNew: true,
      onSubmit: (current, next) => _guarded(c.changePasscode(current!, next!)),
    ),
  );
  return result == true;
}

Future<bool> showDisablePasscodeDialog(
  BuildContext context,
  AppLockController c,
) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (_) => _PasscodeDialog(
      title: 'Matikan kunci aplikasi',
      confirmLabel: 'Matikan',
      askCurrent: true,
      onSubmit: (current, _) => _guarded(c.disable(current!)),
    ),
  );
  return result == true;
}

/// Hasil verifikasi → pesan galat (null = sukses).
Future<String?> _guarded(Future<UnlockResult> pending) async {
  final r = await pending;
  switch (r.outcome) {
    case UnlockOutcome.success:
      return null;
    case UnlockOutcome.wrongPasscode:
      return 'Kata sandi aplikasi saat ini salah.';
    case UnlockOutcome.coolingDown:
      return 'Terlalu banyak percobaan. Coba lagi dalam ${formatWaitLabel(r.wait)}.';
    case UnlockOutcome.notConfigured:
      return 'Kunci aplikasi belum aktif.';
  }
}

String formatWaitLabel(Duration d) => '${d.inSeconds.clamp(1, 1 << 30)} detik';

class _PasscodeDialog extends StatefulWidget {
  const _PasscodeDialog({
    required this.title,
    required this.confirmLabel,
    required this.onSubmit,
    this.askCurrent = false,
    this.askNew = false,
  });

  final String title;
  final String confirmLabel;
  final bool askCurrent;
  final bool askNew;
  final Future<String?> Function(String? current, String? next) onSubmit;

  @override
  State<_PasscodeDialog> createState() => _PasscodeDialogState();
}

class _PasscodeDialogState extends State<_PasscodeDialog> {
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  String? _error;
  bool _busy = false;
  final CooldownGuard _attempts = CooldownGuard('app-lock-dialog');

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_busy) return;
    if (widget.askNew) {
      final problem = validateAppPasscode(_next.text);
      if (problem != null) {
        setState(() => _error = problem);
        return;
      }
      if (_next.text != _confirm.text) {
        setState(() => _error = 'Konfirmasi kata sandi tidak sama.');
        return;
      }
    }
    if (!await _attempts.guard(context) || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final error = await widget.onSubmit(
      widget.askCurrent ? _current.text : null,
      widget.askNew ? _next.text : null,
    );
    if (!mounted) return;
    if (error == null) {
      Navigator.of(context).pop(true);
    } else {
      setState(() {
        _busy = false;
        _error = error;
      });
    }
  }

  Widget _field(TextEditingController c, String label, Key key) => Padding(
    padding: const EdgeInsets.only(top: 10),
    child: TextField(
      key: key,
      controller: c,
      obscureText: true,
      autocorrect: false,
      enableSuggestions: false,
      decoration: InputDecoration(
        labelText: label,
        border: const OutlineInputBorder(),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (widget.askNew)
              Text(
                'Minimal $kAppLockMinLength karakter. Jangan sama dengan kata sandi akun.',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            if (widget.askCurrent)
              _field(
                _current,
                'Kata sandi aplikasi saat ini',
                const Key('lock-current'),
              ),
            if (widget.askNew) ...[
              _field(_next, 'Kata sandi aplikasi baru', const Key('lock-new')),
              _field(
                _confirm,
                'Ulangi kata sandi baru',
                const Key('lock-confirm'),
              ),
            ],
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text(
                  _error!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.of(context).pop(false),
          child: const Text('Batal'),
        ),
        FilledButton(
          key: const Key('lock-dialog-submit'),
          onPressed: _busy ? null : _save,
          child: Text(widget.confirmLabel),
        ),
      ],
    );
  }
}
