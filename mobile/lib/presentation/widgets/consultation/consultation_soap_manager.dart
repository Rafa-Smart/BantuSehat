import 'package:flutter/material.dart';

import '../../../core/di/service_locator.dart';
import '../../../core/theme/app_typography.dart';
import '../../state/healty_app_state.dart';
import 'consultation_soap_list.dart';

/// Pasien mengirim, mengganti, atau menarik SOAP di satu konsultasi; dokter membacanya otomatis.
class ConsultationSoapManager extends StatefulWidget {
  const ConsultationSoapManager({
    super.key,
    required this.appState,
    required this.appointmentId,
  });

  final HealtyAppState appState;
  final String appointmentId;

  @override
  State<ConsultationSoapManager> createState() =>
      _ConsultationSoapManagerState();
}

class _ConsultationSoapManagerState extends State<ConsultationSoapManager> {
  late final _repository = ServiceLocator.soapSharingRepository(
    auth: widget.appState.authRepository!,
  );
  String? _selected;
  int _refreshKey = 0;
  bool _busy = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    widget.appState.loadSoapHistory().then((_) {
      if (mounted) setState(() {});
    });
  }

  Future<void> _run(Future<void> Function() action, String done) async {
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await action();
      if (!mounted) return;
      setState(() {
        _message = done;
        _refreshKey++;
      });
    } catch (error) {
      if (mounted) {
        setState(
          () => _message = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final history = widget.appState.soapHistoryItems;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        DropdownButtonFormField<String>(
          key: const Key('soap-send-picker'),
          initialValue: _selected,
          isExpanded: true,
          hint: const Text('Pilih SOAP dari riwayat'),
          items: [
            for (final item in history)
              DropdownMenuItem(
                value: item.recordId,
                child: Text(
                  '${item.recordNumber} · ${item.chiefComplaint}',
                  overflow: TextOverflow.ellipsis,
                ),
              ),
          ],
          onChanged: _busy
              ? null
              : (value) => setState(() => _selected = value),
        ),
        const SizedBox(height: 8),
        FilledButton(
          key: const Key('soap-send-button'),
          onPressed: _busy || _selected == null
              ? null
              : () => _run(
                  () => _repository.sendToSession(
                    widget.appointmentId,
                    _selected!,
                  ),
                  'SOAP terkirim ke dokter.',
                ),
          child: const Text('Kirim SOAP'),
        ),
        if (_message != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(_message!, style: AppTypography.bodySmall),
          ),
        const SizedBox(height: 16),
        ConsultationSoapList(
          loader: _repository.consultationHistory,
          appointmentId: widget.appointmentId,
          refreshKey: _refreshKey,
          emptyText: 'Anda belum mengirim SOAP di konsultasi ini. Pilih SOAP di atas lalu tekan Kirim SOAP; dokter langsung bisa membacanya.',
          onRemove: (recordId) => _run(
            () => _repository.removeFromSession(widget.appointmentId, recordId),
            'SOAP ditarik dari konsultasi ini.',
          ),
        ),
      ],
    );
  }
}

/// Sheet penuh untuk mengirim, mengganti, atau menarik SOAP di satu konsultasi.
Future<void> showConsultationSoapManagerSheet(
  BuildContext context, {
  required HealtyAppState appState,
  required String appointmentId,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(sheetContext).height * 0.9,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            Text('SOAP untuk dokter', style: AppTypography.titleMedium),
            const SizedBox(height: 12),
            ConsultationSoapManager(
              appState: appState,
              appointmentId: appointmentId,
            ),
          ],
        ),
      ),
    ),
  );
}
