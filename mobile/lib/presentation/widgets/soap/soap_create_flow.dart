import 'package:flutter/material.dart';

import '../../../core/di/service_locator.dart';
import '../../../domain/entities/soap_group_entity.dart';
import '../../state/healty_app_state.dart';
import 'soap_create_group_dialog.dart';

/// Alur buat catatan SOAP: pilih grup dulu, buat catatan, lalu pindahkan ke grup bila dipilih.
/// Membatalkan di dialog berarti tidak ada catatan yang dibuat. Mengembalikan true bila catatan dibuat.
Future<bool> runSoapCreateWithGroup(
  BuildContext context, {
  required HealtyAppState appState,
  required String title,
  required String description,
  required String confirmLabel,
  required Future<bool> Function() create,
}) async {
  final auth = appState.authRepository;
  final groups = auth == null
      ? null
      : ServiceLocator.soapGroupsController(auth: auth);
  try {
    var options = const <SoapGroupEntity>[];
    if (groups != null) {
      await groups.load();
      options = groups.groups;
    }
    if (!context.mounted) return false;

    final target = await showSoapCreateGroupDialog(
      context,
      title: title,
      description: description,
      confirmLabel: confirmLabel,
      groups: options,
    );
    if (target == null || !context.mounted) return false;

    final created = await create();
    if (!created || target is SoapGroupTargetNone || groups == null) {
      return created;
    }
    final recordId = appState.soapRecord?.recordId;
    if (recordId == null) return created;
    final moved = await groups.moveRecord(recordId, target);
    if (!moved && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            groups.error ??
                'Catatan tersimpan, tetapi belum masuk grup. Pindahkan dari daftar grup.',
          ),
        ),
      );
    }
    return created;
  } finally {
    groups?.dispose();
  }
}
