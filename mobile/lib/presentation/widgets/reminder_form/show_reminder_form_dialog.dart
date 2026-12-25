import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/utils/uuid_v4.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/reminder_entity.dart';
import '../../state/healty_app_state.dart';

String _formatReminderDate(DateTime date) =>
    '${date.day.toString().padLeft(2, '0')}/'
    '${date.month.toString().padLeft(2, '0')}/${date.year}';

/// Form tambah/ubah pengingat yang dipakai bersama halaman Pengingat dan chat AI,
/// sehingga isi dan perilakunya identik di kedua tempat.
Future<void> showReminderFormDialog({
  required BuildContext context,
  required HealtyAppState appState,
  ReminderEntity? existing,
  ReminderType? initialType,
  String? prefillTitle,
  String? prefillDosage,
  List<String> prefillTimes = const <String>[],
  DateTime? prefillStartDate,
  DateTime? prefillEndDate,
  String? prefillNote,
  ReminderSource source = ReminderSource.manual,
}) async {
  final titleController = TextEditingController(
    text: existing?.title ?? prefillTitle ?? '',
  );
  var reminderType = existing?.type ?? initialType ?? ReminderType.medication;
  final medicationInstructionsController = TextEditingController(
    text: reminderType == ReminderType.medication
        ? existing?.dosageInstructions ?? prefillDosage ?? ''
        : '',
  );
  final woundCareInstructionsController = TextEditingController(
    text: reminderType == ReminderType.woundCare
        ? existing?.dosageInstructions ?? ''
        : '',
  );
  var isSaving = false;
  String? formError;
  var startDate = DateUtils.dateOnly(
    existing?.startDate ?? prefillStartDate ?? DateTime.now(),
  );
  // Pengingat baru berlaku 30 hari secara default; bisa diubah atau dikosongkan.
  DateTime? endDate =
      existing?.endDate ??
      (prefillEndDate != null ? DateUtils.dateOnly(prefillEndDate) : null) ??
      (existing == null ? startDate.add(const Duration(days: 30)) : null);
  // Jam minum tidak diisi otomatis: pengguna memilih sendiri (wajib minimal satu).
  final times = <String>[...(existing?.scheduledTimes ?? prefillTimes)]..sort();

  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (context, setDialogState) => PopScope(
        canPop: !isSaving,
        child: AlertDialog(
          insetPadding: EdgeInsets.symmetric(
            horizontal: MediaQuery.sizeOf(context).width < 400 ? 16 : 40,
            vertical: 24,
          ),
          backgroundColor: Colors.white,
          title: Text(
            existing == null ? 'Tambah pengingat' : 'Ubah pengingat',
            style: AppTypography.headlineMedium.copyWith(
              color: AppColors.navy800,
              fontWeight: FontWeight.w700,
            ),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (existing == null &&
                    prefillTitle != null &&
                    prefillTitle.trim().isNotEmpty) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.sky200,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      prefillNote ?? 'Nama dan dosis diisi dari Radar. Pilih jam minum dan tanggal selesai, lalu tekan Simpan. Pengingat dikirim ke perangkat ini dan Telegram jika aktif.',
                      style: AppTypography.bodyMedium,
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (existing == null)
                  Text(
                    'Tipe Pengingat:',
                    style: AppTypography.bodyMedium.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                if (existing == null) const SizedBox(height: 8),
                if (existing == null)
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 48),
                        child: ChoiceChip(
                          label: const Text('Obat'),
                          selected: reminderType == ReminderType.medication,
                          onSelected: isSaving
                              ? null
                              : (_) => setDialogState(() {
                                  reminderType = ReminderType.medication;
                                  formError = null;
                                }),
                          backgroundColor: Colors.white,
                          selectedColor: AppColors.navy800,
                          checkmarkColor: Colors.white,
                          labelStyle: TextStyle(
                            color: reminderType == ReminderType.medication
                                ? Colors.white
                                : AppColors.textBody,
                            fontWeight: FontWeight.w600,
                          ),
                          side: BorderSide(
                            color: reminderType == ReminderType.medication
                                ? AppColors.navy800
                                : MediaQuery.highContrastOf(context)
                                ? AppColors.textMain
                                : AppColors.sky200,
                            width: MediaQuery.highContrastOf(context) ? 1.5 : 1,
                          ),
                        ),
                      ),
                      ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 48),
                        child: ChoiceChip(
                          label: const Text('Rawat Luka'),
                          selected: reminderType == ReminderType.woundCare,
                          onSelected: isSaving
                              ? null
                              : (_) => setDialogState(() {
                                  reminderType = ReminderType.woundCare;
                                  formError = null;
                                }),
                          backgroundColor: Colors.white,
                          selectedColor: AppColors.navy800,
                          checkmarkColor: Colors.white,
                          labelStyle: TextStyle(
                            color: reminderType == ReminderType.woundCare
                                ? Colors.white
                                : AppColors.textBody,
                            fontWeight: FontWeight.w600,
                          ),
                          side: BorderSide(
                            color: reminderType == ReminderType.woundCare
                                ? AppColors.navy800
                                : MediaQuery.highContrastOf(context)
                                ? AppColors.textMain
                                : AppColors.sky200,
                            width: MediaQuery.highContrastOf(context) ? 1.5 : 1,
                          ),
                        ),
                      ),
                    ],
                  ),
                const SizedBox(height: 14),
                TextField(
                  controller: titleController,
                  enabled: !isSaving,
                  textInputAction: TextInputAction.next,
                  onSubmitted: (_) => FocusScope.of(context).nextFocus(),
                  onChanged: (_) {
                    if (formError != null) {
                      setDialogState(() => formError = null);
                    }
                  },
                  decoration: InputDecoration(
                    labelText: reminderType == ReminderType.medication
                        ? 'Nama obat'
                        : 'Nama tindakan rawat luka',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: reminderType == ReminderType.medication
                      ? medicationInstructionsController
                      : woundCareInstructionsController,
                  enabled: !isSaving,
                  minLines: 1,
                  maxLines: 3,
                  textCapitalization: TextCapitalization.sentences,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => FocusScope.of(context).unfocus(),
                  decoration: InputDecoration(
                    labelText: reminderType == ReminderType.medication
                        ? 'Dosis (cth: 1 tablet sesudah makan)'
                        : 'Instruksi (cth: Bersihkan & balut kasa)',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                ),
                if (reminderType == ReminderType.medication) ...[
                  const SizedBox(height: 6),
                  Text(
                    'Isi dosis sesuai resep atau arahan tenaga kesehatan. BantuSehat hanya mengingatkan jadwal yang Anda masukkan.',
                    style: AppTypography.caption.copyWith(
                      color: MediaQuery.highContrastOf(context)
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                ],
                const SizedBox(height: 14),
                Text(
                  'Jam pengingat',
                  style: AppTypography.bodyMedium.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 8),
                if (times.isEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(
                      'Belum ada jam. Pilih jam minum dengan tombol Tambah jam.',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMain,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                Wrap(
                  spacing: 8,
                  children: [
                    ...times.map(
                      (t) => ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 48),
                        child: Chip(
                          label: Text(t),
                          backgroundColor: MediaQuery.highContrastOf(context)
                              ? Colors.white
                              : AppColors.sky200,
                          side: BorderSide(
                            color: MediaQuery.highContrastOf(context)
                                ? AppColors.textMain
                                : Colors.transparent,
                            width: MediaQuery.highContrastOf(context) ? 1.5 : 0,
                          ),
                          deleteButtonTooltipMessage: 'Hapus jam $t',
                          onDeleted: !isSaving && times.length > 1
                              ? () {
                                  HapticFeedback.selectionClick();
                                  setDialogState(() => times.remove(t));
                                }
                              : null,
                        ),
                      ),
                    ),
                    ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 48),
                      child: ActionChip(
                        avatar: const Icon(Icons.add, size: 16),
                        label: const Text('Tambah jam'),
                        side: MediaQuery.highContrastOf(context)
                            ? const BorderSide(
                                color: AppColors.textMain,
                                width: 1.5,
                              )
                            : null,
                        onPressed: isSaving
                            ? null
                            : () async {
                                final picked = await showTimePicker(
                                  context: context,
                                  initialTime: TimeOfDay.now(),
                                );
                                if (picked != null) {
                                  final formatted =
                                      '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
                                  if (!times.contains(formatted)) {
                                    HapticFeedback.selectionClick();
                                    setDialogState(() {
                                      times
                                        ..add(formatted)
                                        ..sort();
                                    });
                                  }
                                }
                              },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Text(
                  'Periode pengingat',
                  style: AppTypography.bodyMedium.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Berulang setiap hari sampai tanggal akhir atau dinonaktifkan.',
                  style: AppTypography.bodySmall,
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    OutlinedButton.icon(
                      onPressed: isSaving
                          ? null
                          : () async {
                              final today = DateUtils.dateOnly(DateTime.now());
                              final picked = await showDatePicker(
                                context: context,
                                initialDate: startDate.isBefore(today)
                                    ? today
                                    : startDate,
                                firstDate: today,
                                lastDate: today.add(
                                  const Duration(days: 365 * 5),
                                ),
                              );
                              if (picked != null) {
                                setDialogState(() {
                                  startDate = DateUtils.dateOnly(picked);
                                  if (endDate != null &&
                                      endDate!.isBefore(startDate)) {
                                    endDate = null;
                                  }
                                });
                              }
                            },
                      icon: const Icon(Icons.event_available_outlined),
                      label: Text('Mulai ${_formatReminderDate(startDate)}'),
                    ),
                    OutlinedButton.icon(
                      onPressed: isSaving
                          ? null
                          : () async {
                              final picked = await showDatePicker(
                                context: context,
                                initialDate: endDate ?? startDate,
                                firstDate: startDate,
                                lastDate: startDate.add(
                                  const Duration(days: 365 * 5),
                                ),
                              );
                              if (picked != null) {
                                setDialogState(
                                  () => endDate = DateUtils.dateOnly(picked),
                                );
                              }
                            },
                      icon: const Icon(Icons.event_outlined),
                      label: Text(
                        endDate == null
                            ? 'Atur tanggal akhir'
                            : 'Sampai ${_formatReminderDate(endDate!)}',
                      ),
                    ),
                    if (endDate != null)
                      TextButton(
                        onPressed: isSaving
                            ? null
                            : () => setDialogState(() => endDate = null),
                        child: const Text('Hapus tanggal akhir'),
                      ),
                  ],
                ),
                if (formError != null) ...[
                  const SizedBox(height: 12),
                  Semantics(
                    liveRegion: true,
                    child: Text(
                      formError!,
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.triageRed,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: isSaving ? null : () => Navigator.of(ctx).pop(),
              child: const Text('Batal'),
            ),
            FilledButton(
              style: FilledButton.styleFrom(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
                disabledBackgroundColor: AppColors.navy800,
                disabledForegroundColor: Colors.white,
              ),
              onPressed: isSaving
                  ? null
                  : () async {
                      final name = titleController.text.trim();
                      if (name.isEmpty) {
                        setDialogState(
                          () => formError =
                              reminderType == ReminderType.medication
                              ? 'Masukkan nama obat terlebih dahulu.'
                              : 'Masukkan nama tindakan perawatan terlebih dahulu.',
                        );
                        return;
                      }
                      if (times.isEmpty ||
                          times.any(
                            (time) =>
                                !ReminderEntity.isValidScheduledTime(time),
                          )) {
                        setDialogState(
                          () => formError = 'Tambahkan minimal satu jam pengingat yang valid sebelum menyimpan.',
                        );
                        return;
                      }
                      setDialogState(() {
                        isSaving = true;
                        formError = null;
                      });
                      final instructions =
                          reminderType == ReminderType.medication
                          ? medicationInstructionsController.text.trim()
                          : woundCareInstructionsController.text.trim();
                      try {
                        if (existing != null) {
                          final updated = existing.copyWith(
                            title: name,
                            dosageInstructions: instructions,
                            scheduledTimes: List<String>.unmodifiable(times),
                            startDate: startDate,
                            endDate: endDate,
                            clearEndDate: endDate == null,
                            updatedAt: DateTime.now(),
                            synced: false,
                          );
                          await appState.updateReminder(updated);
                        } else if (reminderType == ReminderType.medication) {
                          final id = generateUuidV4();
                          await appState.addMedicationReminder(
                            id: id,
                            medicineName: name,
                            dosageInstructions: instructions,
                            scheduledTimes: times,
                            startDate: startDate,
                            endDate: endDate,
                            source: source,
                          );
                        } else {
                          final id = generateUuidV4();
                          await appState.addWoundCareReminder(
                            id: id,
                            woundTitle: name,
                            instructions: instructions,
                            scheduledTimes: times,
                            startDate: startDate,
                            endDate: endDate,
                          );
                        }
                        if (ctx.mounted && context.mounted) {
                          Navigator.of(ctx).pop();
                        }
                      } catch (error) {
                        final actionableMessage = switch (error) {
                          StateError() => error.toString().replaceFirst(
                            'Bad state: ',
                            '',
                          ),
                          ArgumentError() => error.toString().replaceFirst(
                            'Invalid argument(s): ',
                            '',
                          ),
                          _ => 'Pengingat belum tersimpan. Periksa izin notifikasi dan alarm, lalu coba lagi.',
                        };
                        if (ctx.mounted && context.mounted) {
                          setDialogState(() {
                            isSaving = false;
                            formError = actionableMessage;
                          });
                        }
                      }
                    },
              child: isSaving
                  ? Semantics(
                      liveRegion: true,
                      label: 'Menyimpan pengingat.',
                      child: ExcludeSemantics(
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const SizedBox.square(
                              dimension: 18,
                              child: SkeletonAction(inverse: true),
                            ),
                            const SizedBox(width: 8),
                            Text('Menyimpan…', style: AppTypography.button),
                          ],
                        ),
                      ),
                    )
                  : Text(existing == null ? 'Simpan' : 'Simpan perubahan'),
            ),
          ],
        ),
      ),
    ),
  );
  titleController.dispose();
  medicationInstructionsController.dispose();
  woundCareInstructionsController.dispose();
}
