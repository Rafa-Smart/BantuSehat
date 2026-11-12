import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/adherence_log_entity.dart';
import '../../domain/entities/reminder_entity.dart';
import '../../domain/usecases/calculate_adherence_analytics_usecase.dart';
import '../state/healty_app_state.dart';
import '../widgets/adherence_analytics_card.dart';

class ReminderScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ReminderScreen({super.key, required this.appState});

  @override
  State<ReminderScreen> createState() => _ReminderScreenState();
}

class _ReminderScreenState extends State<ReminderScreen> {
  int _selectedFilter = 0; // 0: Semua, 1: Obat, 2: Rawat Luka
  int _currentViewMode = 0; // 0: Jadwal Pengingat, 1: Statistik & Riwayat Kepatuhan
  int _selectedDaysRange = 7; // 7 atau 30 hari

  final _analyticsUseCase = const CalculateAdherenceAnalyticsUseCase();

  @override
  void initState() {
    super.initState();
    widget.appState.loadReminders();
  }

  void _showAddDialog() {
    final titleController = TextEditingController();
    final dosageController = TextEditingController();
    var reminderType = ReminderType.medication;
    final times = <String>['08:00'];

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
          ),
          backgroundColor: Colors.white,
          title: Text(
            'Tambah Jadwal Baru',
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
                Text(
                  'Tipe Pengingat:',
                  style: AppTypography.bodyMedium.copyWith(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ChoiceChip(
                      label: const Text('Obat'),
                      selected: reminderType == ReminderType.medication,
                      onSelected: (val) => setDialogState(() {
                        reminderType = ReminderType.medication;
                      }),
                      selectedColor: AppColors.sky200,
                    ),
                    ChoiceChip(
                      label: const Text('Rawat Luka'),
                      selected: reminderType == ReminderType.woundCare,
                      onSelected: (val) => setDialogState(() {
                        reminderType = ReminderType.woundCare;
                      }),
                      selectedColor: AppColors.sky200,
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: titleController,
                  decoration: InputDecoration(
                    labelText: reminderType == ReminderType.medication
                        ? 'Nama Obat'
                        : 'Nama Tindakan Luka',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: dosageController,
                  decoration: InputDecoration(
                    labelText: reminderType == ReminderType.medication
                        ? 'Dosis (cth: 1 tablet sesudah makan)'
                        : 'Instruksi (cth: Bersihkan & balut kasa)',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                Text(
                  'Jam Pengingat:',
                  style: AppTypography.bodyMedium.copyWith(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  children: [
                    ...times.map(
                      (t) => Chip(
                        label: Text(t),
                        backgroundColor: AppColors.sky200,
                        onDeleted: times.length > 1
                            ? () => setDialogState(() => times.remove(t))
                            : null,
                      ),
                    ),
                    ActionChip(
                      avatar: const Icon(Icons.add, size: 16),
                      label: const Text('Jam'),
                      onPressed: () async {
                        final picked = await showTimePicker(
                          context: context,
                          initialTime: TimeOfDay.now(),
                        );
                        if (picked != null) {
                          final formatted =
                              '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
                          if (!times.contains(formatted)) {
                            setDialogState(() => times.add(formatted));
                          }
                        }
                      },
                    ),
                  ],
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Batal'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.navy800,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              onPressed: () async {
                final name = titleController.text.trim();
                if (name.isEmpty) return;
                final id = 'rem_${DateTime.now().millisecondsSinceEpoch}';

                if (reminderType == ReminderType.medication) {
                  await widget.appState.addMedicationReminder(
                    id: id,
                    medicineName: name,
                    dosageInstructions: dosageController.text.trim(),
                    scheduledTimes: times,
                  );
                } else {
                  await widget.appState.addWoundCareReminder(
                    id: id,
                    woundTitle: name,
                    instructions: dosageController.text.trim(),
                    scheduledTimes: times,
                  );
                }
                if (mounted && ctx.mounted) Navigator.of(ctx).pop();
              },
              child: const Text('Simpan', style: TextStyle(color: Colors.white)),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.appState,
      builder: (context, _) {
        final allReminders = widget.appState.reminders;
        final filtered = allReminders.where((r) {
          if (_selectedFilter == 1) return r.type == ReminderType.medication;
          if (_selectedFilter == 2) return r.type == ReminderType.woundCare;
          return true;
        }).toList();

        final activeCount = allReminders.where((r) => r.isActive).length;
        final logs = widget.appState.adherenceLogs;

        final analytics = _analyticsUseCase.execute(
          reminders: allReminders,
          logs: logs,
          daysRange: _selectedDaysRange,
        );

        return Scaffold(
          backgroundColor: AppColors.canvasBg,
          appBar: AppBar(
            backgroundColor: Colors.transparent,
            elevation: 0,
            leading: IconButton(
              icon: const Icon(Icons.arrow_back_ios_new_rounded, color: AppColors.navy800),
              onPressed: () => Navigator.of(context).pop(),
            ),
            title: Text(
              'Jadwal & Pengingat',
              style: AppTypography.headlineMedium.copyWith(
                color: AppColors.navy800,
                fontWeight: FontWeight.w700,
              ),
            ),
            actions: [
              IconButton(
                icon: widget.appState.isSyncingReminders
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: AppColors.navy800,
                        ),
                      )
                    : const Icon(Icons.sync_rounded, color: AppColors.navy800),
                tooltip: 'Sinkronkan dengan Cloud',
                onPressed: widget.appState.isSyncingReminders
                    ? null
                    : () async {
                        final synced = await widget.appState.syncReminders();
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('✓ $synced data tersinkronisasi.'),
                              backgroundColor: AppColors.navy800,
                              behavior: SnackBarBehavior.floating,
                            ),
                          );
                        }
                      },
              ),
            ],
          ),
          floatingActionButton: _currentViewMode == 0
              ? FloatingActionButton.extended(
                  backgroundColor: AppColors.navy800,
                  onPressed: _showAddDialog,
                  icon: const Icon(Icons.add_rounded, color: Colors.white),
                  label: const Text(
                    'Tambah Jadwal',
                    style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                  ),
                )
              : null,
          body: SafeArea(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 90),
              children: [
                // Mode Selector Segment
                Container(
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppColors.sky200),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: _TabButton(
                          label: 'Jadwal Aktif (${allReminders.length})',
                          isSelected: _currentViewMode == 0,
                          onTap: () => setState(() => _currentViewMode = 0),
                        ),
                      ),
                      Expanded(
                        child: _TabButton(
                          label: 'Statistik Kepatuhan',
                          isSelected: _currentViewMode == 1,
                          onTap: () => setState(() => _currentViewMode = 1),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),

                // View Mode 0: Jadwal Aktif
                if (_currentViewMode == 0) ...[
                  FrostedGlassCard(
                    fillColor: const Color(0xEAF6FBFB),
                    child: Row(
                      children: [
                        Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: AppColors.sky200,
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: const Icon(
                            Icons.notifications_active_rounded,
                            color: AppColors.navy800,
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '$activeCount Alarm Aktif',
                                style: AppTypography.titleMedium.copyWith(
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.navy800,
                                ),
                              ),
                              Text(
                                'Alarm Android Exact berbunyi tepat waktu offline',
                                style: AppTypography.caption.copyWith(
                                  color: AppColors.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Semua'),
                        selected: _selectedFilter == 0,
                        onSelected: (_) => setState(() => _selectedFilter = 0),
                        selectedColor: AppColors.sky200,
                      ),
                      ChoiceChip(
                        label: const Text('Obat'),
                        selected: _selectedFilter == 1,
                        onSelected: (_) => setState(() => _selectedFilter = 1),
                        selectedColor: AppColors.sky200,
                      ),
                      ChoiceChip(
                        label: const Text('Rawat Luka'),
                        selected: _selectedFilter == 2,
                        onSelected: (_) => setState(() => _selectedFilter = 2),
                        selectedColor: AppColors.sky200,
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  if (filtered.isEmpty) ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 40),
                      child: Center(
                        child: Column(
                          children: [
                            Icon(
                              Icons.alarm_off_rounded,
                              size: 56,
                              color: AppColors.textMuted.withValues(alpha: 0.5),
                            ),
                            const SizedBox(height: 12),
                            Text(
                              'Tidak ada jadwal pengingat',
                              style: AppTypography.titleMedium.copyWith(
                                color: AppColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ] else ...[
                    ...filtered.map((reminder) {
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: FrostedGlassCard(
                          fillColor: Colors.white.withValues(alpha: 0.85),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Icon(
                                    reminder.type == ReminderType.medication
                                        ? Icons.medication_liquid_outlined
                                        : Icons.healing_outlined,
                                    color: AppColors.navy800,
                                    size: 24,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          reminder.title,
                                          style: AppTypography.titleMedium.copyWith(
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                        if (reminder.dosageInstructions != null &&
                                            reminder.dosageInstructions!.isNotEmpty)
                                          Text(
                                            reminder.dosageInstructions!,
                                            style: AppTypography.bodySmall.copyWith(
                                              color: AppColors.textBody,
                                            ),
                                          ),
                                      ],
                                    ),
                                  ),
                                  Switch.adaptive(
                                    value: reminder.isActive,
                                    activeTrackColor: AppColors.navy800,
                                    onChanged: (val) {
                                      widget.appState.toggleReminderActive(reminder.id, val);
                                    },
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              Wrap(
                                spacing: 8,
                                children: reminder.scheduledTimes.map((time) {
                                  return Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppColors.sky200,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      time,
                                      style: AppTypography.caption.copyWith(
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.navy800,
                                      ),
                                    ),
                                  );
                                }).toList(),
                              ),
                              const Divider(height: 24),
                              Wrap(
                                alignment: WrapAlignment.spaceBetween,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  TextButton.icon(
                                    style: TextButton.styleFrom(
                                      foregroundColor: Colors.red.shade700,
                                    ),
                                    icon: const Icon(Icons.delete_outline, size: 18),
                                    label: const Text('Hapus'),
                                    onPressed: () {
                                      widget.appState.deleteReminder(reminder.id);
                                    },
                                  ),
                                  ElevatedButton.icon(
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: AppColors.sky500,
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                      elevation: 0,
                                    ),
                                    icon: const Icon(Icons.check, size: 16, color: Colors.white),
                                    label: const Text(
                                      'Sudah Dilakukan',
                                      style: TextStyle(
                                        color: Colors.white,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    onPressed: () async {
                                      final logId = 'log_${DateTime.now().millisecondsSinceEpoch}';
                                      await widget.appState.recordAdherence(
                                        id: logId,
                                        reminderId: reminder.id,
                                        scheduledTime: reminder.scheduledTimes.isNotEmpty
                                            ? reminder.scheduledTimes.first
                                            : '08:00',
                                        action: AdherenceAction.taken,
                                      );
                                      if (context.mounted) {
                                        ScaffoldMessenger.of(context).showSnackBar(
                                          SnackBar(
                                            content: Text('✓ Kepatuhan tercatat untuk ${reminder.title}.'),
                                            backgroundColor: AppColors.navy800,
                                            behavior: SnackBarBehavior.floating,
                                          ),
                                        );
                                      }
                                    },
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    }),
                  ],
                ] else ...[
                  // View Mode 1: Statistik Kepatuhan & Riwayat
                  AdherenceAnalyticsCard(
                    analytics: analytics,
                    selectedDaysRange: _selectedDaysRange,
                    onDaysRangeChanged: (val) {
                      setState(() => _selectedDaysRange = val);
                    },
                  ),
                  const SizedBox(height: 24),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Riwayat Catatan Kepatuhan',
                        style: AppTypography.titleMedium.copyWith(
                          fontWeight: FontWeight.w700,
                          color: AppColors.navy800,
                        ),
                      ),
                      Text(
                        '${logs.length} Total',
                        style: AppTypography.caption.copyWith(
                          color: AppColors.textMuted,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  if (logs.isEmpty) ...[
                    Container(
                      padding: const EdgeInsets.symmetric(vertical: 36, horizontal: 20),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: AppColors.sky200),
                      ),
                      child: Column(
                        children: [
                          Icon(
                            Icons.fact_check_outlined,
                            size: 48,
                            color: AppColors.textMuted.withValues(alpha: 0.5),
                          ),
                          const SizedBox(height: 12),
                          Text(
                            'Belum Ada Catatan Kepatuhan',
                            style: AppTypography.titleMedium.copyWith(
                              color: AppColors.textMuted,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Tekan "Sudah Dilakukan" pada kartu pengingat untuk mulai melacak riwayat kepatuhan Anda.',
                            textAlign: TextAlign.center,
                            style: AppTypography.caption.copyWith(
                              color: AppColors.textMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ] else ...[
                    ...logs.reversed.map((log) {
                      final reminder = allReminders.firstWhere(
                        (r) => r.id == log.reminderId,
                        orElse: () => ReminderEntity(
                          id: log.reminderId,
                          patientId: 'local',
                          title: 'Pengingat Obat/Luka',
                          type: ReminderType.medication,
                          scheduledTimes: [log.scheduledTime],
                          startDate: log.recordedAt,
                          updatedAt: log.recordedAt,
                        ),
                      );

                      final isTaken = log.action == AdherenceAction.taken;
                      final isSkipped = log.action == AdherenceAction.skipped;

                      return Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: AppColors.sky200.withValues(alpha: 0.8)),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 36,
                              height: 36,
                              decoration: BoxDecoration(
                                color: isTaken
                                    ? const Color(0xFFD1FAE5)
                                    : isSkipped
                                        ? const Color(0xFFFEE2E2)
                                        : const Color(0xFFFEF3C7),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Icon(
                                isTaken
                                    ? Icons.check_circle_rounded
                                    : isSkipped
                                        ? Icons.cancel_rounded
                                        : Icons.snooze_rounded,
                                size: 20,
                                color: isTaken
                                    ? const Color(0xFF059669)
                                    : isSkipped
                                        ? const Color(0xFFDC2626)
                                        : const Color(0xFFD97706),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    reminder.title,
                                    style: AppTypography.bodyMedium.copyWith(
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.navy800,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    'Jadwal: ${log.scheduledTime} • Dicatat: ${_formatLogDateTime(log.recordedAt)}',
                                    style: AppTypography.caption.copyWith(
                                      color: AppColors.textMuted,
                                      fontSize: 11,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: isTaken
                                    ? const Color(0xFFECFDF5)
                                    : isSkipped
                                        ? const Color(0xFFFEF2F2)
                                        : const Color(0xFFFFFBEB),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                isTaken
                                    ? 'Diminum'
                                    : isSkipped
                                        ? 'Dilewati'
                                        : 'Ditunda',
                                style: AppTypography.caption.copyWith(
                                  fontWeight: FontWeight.w700,
                                  color: isTaken
                                      ? const Color(0xFF059669)
                                      : isSkipped
                                          ? const Color(0xFFDC2626)
                                          : const Color(0xFFD97706),
                                  fontSize: 11,
                                ),
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                  ],
                ],
              ],
            ),
          ),
        );
      },
    );
  }

  String _formatLogDateTime(DateTime dt) {
    final day = dt.day.toString().padLeft(2, '0');
    final month = dt.month.toString().padLeft(2, '0');
    final hour = dt.hour.toString().padLeft(2, '0');
    final minute = dt.minute.toString().padLeft(2, '0');
    return '$day/$month $hour:$minute';
  }
}

class _TabButton extends StatelessWidget {
  final String label;
  final bool isSelected;
  final VoidCallback onTap;

  const _TabButton({
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? AppColors.navy800 : Colors.transparent,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Center(
          child: Text(
            label,
            style: AppTypography.bodySmall.copyWith(
              color: isSelected ? Colors.white : AppColors.textMuted,
              fontWeight: isSelected ? FontWeight.w700 : FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }
}
