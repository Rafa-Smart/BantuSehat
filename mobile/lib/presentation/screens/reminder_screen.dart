import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/di/service_locator.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/adherence_log_entity.dart';
import '../../domain/entities/reminder_entity.dart';
import '../../domain/repositories/i_file_share_service.dart';
import '../../domain/services/reminder_calendar_builder.dart';
import '../../domain/usecases/calculate_adherence_analytics_usecase.dart';
import '../state/healty_app_state.dart';
import '../widgets/adherence_analytics_card.dart';
import '../widgets/empty_state_card.dart';
import '../widgets/healty_app_bar.dart';

class ReminderScreen extends StatefulWidget {
  final HealtyAppState appState;

  /// Penyedia berbagi berkas; null memakai [FileShareService] bawaan.
  final IFileShareService? fileShare;

  /// Prefill dari radar obat / rute `/app/pengingat?title=&dosage=` (paritas web).
  final String? prefillTitle;
  final String? prefillDosage;

  const ReminderScreen({
    super.key,
    required this.appState,
    this.fileShare,
    this.prefillTitle,
    this.prefillDosage,
  });

  @override
  State<ReminderScreen> createState() => _ReminderScreenState();
}

class _ReminderScreenState extends State<ReminderScreen>
    with WidgetsBindingObserver {
  static const int _remindersPerPage = 20;
  int _selectedFilter = 0; // 0: Semua, 1: Obat, 2: Rawat Luka
  int _currentViewMode =
      0; // 0: Jadwal Pengingat, 1: Statistik & Riwayat Kepatuhan
  int _selectedDaysRange = 7; // 7 atau 30 hari
  int _visibleReminderCount = _remindersPerPage;
  final Map<String, AdherenceAction> _pendingAdherenceActions = {};
  final Set<String> _pendingReminderToggleIds = {};
  Timer? _clockRefreshTimer;

  final _analyticsUseCase = const CalculateAdherenceAnalyticsUseCase();
  late final IFileShareService _fileShare =
      widget.fileShare ?? ServiceLocator.fileShareService();

  /// Ekspor jadwal pengingat aktif sebagai berkas .ics (setara web "Unduh Jadwal").
  Future<void> _exportCalendar() async {
    final messenger = ScaffoldMessenger.of(context);
    final active = widget.appState.reminders
        .where((reminder) => reminder.isActive)
        .toList();
    if (active.isEmpty) {
      messenger.showSnackBar(
        const SnackBar(
          content: Text('Belum ada pengingat aktif untuk diunduh.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }
    try {
      await _fileShare.shareTextFile(
        filename: 'healty-pengingat.ics',
        content: buildReminderCalendar(active),
        mimeType: 'text/calendar',
        subject: 'Jadwal pengingat BantuSehat',
      );
    } catch (error) {
      messenger.showSnackBar(
        SnackBar(
          content: Text('Gagal menyiapkan jadwal kalender: $error'),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.appState.recordPatientVisit('/app/pengingat');
    // loadReminders() notifies listeners immediately; defer it past this build.
    if (widget.prefillTitle != null && widget.prefillTitle!.trim().isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        unawaited(
          _showAddDialog(
            initialType: ReminderType.medication,
            prefillTitle: widget.prefillTitle,
            prefillDosage: widget.prefillDosage,
          ),
        );
      });
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(
        widget.appState
            .loadReminders()
            .then((_) => widget.appState.syncReminders())
            .then<void>((_) {})
            .catchError((Object _) {}),
      );
    });
    _syncClockRefreshTimer();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _syncClockRefreshTimer();
  }

  void _syncClockRefreshTimer() {
    final shouldRefresh =
        WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed;
    if (shouldRefresh && _clockRefreshTimer == null) {
      _clockRefreshTimer = Timer.periodic(const Duration(minutes: 1), (_) {
        if (mounted) setState(() {});
      });
    } else if (!shouldRefresh) {
      _clockRefreshTimer?.cancel();
      _clockRefreshTimer = null;
    }
  }

  @override
  void dispose() {
    _clockRefreshTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  String _formatDate(DateTime date) =>
      '${date.day.toString().padLeft(2, '0')}/'
      '${date.month.toString().padLeft(2, '0')}/${date.year}';

  ReminderType _newReminderTypeForCurrentFilter() =>
      _selectedFilter == 2 ? ReminderType.woundCare : ReminderType.medication;

  Widget _buildReminderFilterChip(
    String label,
    int filter, {
    required bool highContrast,
  }) {
    final selected = _selectedFilter == filter;
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 48),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        onSelected: (value) {
          if (!value || selected) return;
          HapticFeedback.selectionClick();
          setState(() {
            _selectedFilter = filter;
            _visibleReminderCount = _remindersPerPage;
          });
        },
        backgroundColor: Colors.white,
        selectedColor: AppColors.navy800,
        checkmarkColor: Colors.white,
        labelStyle: AppTypography.bodySmall.copyWith(
          color: selected ? Colors.white : AppColors.textBody,
          fontWeight: FontWeight.w600,
        ),
        side: BorderSide(
          color: selected
              ? AppColors.navy800
              : highContrast
              ? AppColors.textMain
              : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
      ),
    );
  }

  List<String> _validScheduledTimes(ReminderEntity reminder) =>
      reminder.scheduledTimes
          .where(ReminderEntity.isValidScheduledTime)
          .toSet()
          .toList()
        ..sort();

  bool _isScheduledTimeDue(String value, DateTime now) {
    if (!ReminderEntity.isValidScheduledTime(value)) return false;
    final parts = value.split(':');
    final hour = int.parse(parts[0]);
    final minute = int.parse(parts[1]);
    return hour * 60 + minute <= now.hour * 60 + now.minute;
  }

  Future<String?> _chooseScheduledTime(
    ReminderEntity reminder, {
    required String actionLabel,
  }) async {
    final now = DateTime.now();
    final times = _validScheduledTimes(reminder)
        .where((time) => _isScheduledTimeDue(time, now))
        .toList();
    if (times.isEmpty) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Belum ada jam pengingat yang jatuh tempo hari ini.'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
      return null;
    }
    if (times.length == 1) return times.first;
    return showModalBottomSheet<String>(
      context: context,
      useSafeArea: true,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: AppColors.surfacePure,
      builder: (sheetContext) => SafeArea(
        top: false,
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(sheetContext).height * 0.75,
          ),
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Jadwal mana yang ingin ditandai $actionLabel?',
                  style: AppTypography.titleLarge,
                ),
                const SizedBox(height: 8),
                Text(reminder.title, style: AppTypography.bodySmall),
                const SizedBox(height: 12),
                for (final time in times)
                  ListTile(
                    leading: const Icon(Icons.schedule_rounded),
                    title: Text(time),
                    onTap: () => Navigator.pop(sheetContext, time),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _recordReminderAction(
    ReminderEntity reminder, {
    required AdherenceAction action,
    required String actionLabel,
  }) async {
    if (_pendingAdherenceActions.containsKey(reminder.id)) return;
    HapticFeedback.selectionClick();
    try {
      final scheduledTime = await _chooseScheduledTime(
        reminder,
        actionLabel: actionLabel,
      );
      if (scheduledTime == null || !mounted) return;
      setState(() => _pendingAdherenceActions[reminder.id] = action);
      final logId = generateUuidV4();
      await widget.appState.recordAdherence(
        id: logId,
        reminderId: reminder.id,
        scheduledTime: scheduledTime,
        action: action,
      );
      if (!mounted) return;
      final recordedActionLabel = action == AdherenceAction.taken
          ? 'Ditandai sudah dilakukan'
          : 'Ditandai dilewati';
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            '$recordedActionLabel: ${reminder.title} pukul $scheduledTime.',
          ),
          backgroundColor: AppColors.navy800,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Catatan belum tersimpan. Coba lagi.'),
          backgroundColor: AppColors.triageRed,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } finally {
      if (mounted && _pendingAdherenceActions.containsKey(reminder.id)) {
        setState(() => _pendingAdherenceActions.remove(reminder.id));
      }
    }
  }

  Future<void> _correctTodayDose(
    ReminderEntity reminder,
    List<String> slots,
  ) async {
    if (slots.isEmpty) return;
    final selected = slots.length == 1
        ? slots.first
        : await showModalBottomSheet<String>(
            context: context,
            builder: (sheetContext) => SafeArea(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const ListTile(
                    title: Text('Pilih dosis yang ingin dikoreksi'),
                  ),
                  for (final slot in slots)
                    ListTile(
                      title: Text(slot),
                      onTap: () => Navigator.pop(sheetContext, slot),
                    ),
                ],
              ),
            ),
          );
    if (selected == null) {
      return;
    }
    try {
      await widget.appState.correctDose(reminder.id, selected, DateTime.now());
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Catatan dosis dikoreksi.')),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Koreksi gagal disimpan. Periksa koneksi.'),
          ),
        );
      }
    }
  }

  Future<void> _confirmDeleteReminder(ReminderEntity reminder) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Hapus jadwal ini?'),
        content: Text(
          '“${reminder.title}” dan jadwal pengingatnya akan dihapus.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.triageRed),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Hapus jadwal'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await widget.appState.deleteReminder(reminder.id);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Jadwal belum terhapus. Coba lagi.'),
          backgroundColor: AppColors.triageRed,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  Future<void> _showAddDialog({
    ReminderEntity? existing,
    ReminderType? initialType,
    String? prefillTitle,
    String? prefillDosage,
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
    var startDate = DateUtils.dateOnly(existing?.startDate ?? DateTime.now());
    // Pengingat baru berlaku 30 hari secara default; bisa diubah atau dikosongkan.
    DateTime? endDate =
        existing?.endDate ??
        (existing == null ? startDate.add(const Duration(days: 30)) : null);
    // Jam minum tidak diisi otomatis: pengguna memilih sendiri (wajib minimal satu).
    final times = <String>[...(existing?.scheduledTimes ?? const <String>[])]
      ..sort();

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
                        'Nama dan dosis diisi dari Radar. Pilih jam minum dan tanggal selesai, lalu tekan Simpan. Pengingat dikirim ke perangkat ini dan Telegram jika aktif.',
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
                              width: MediaQuery.highContrastOf(context)
                                  ? 1.5
                                  : 1,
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
                              width: MediaQuery.highContrastOf(context)
                                  ? 1.5
                                  : 1,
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
                      'Isi dosis sesuai resep atau arahan tenaga kesehatan. HEALTY hanya mengingatkan jadwal yang Anda masukkan.',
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
                              width: MediaQuery.highContrastOf(context)
                                  ? 1.5
                                  : 0,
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
                                final today = DateUtils.dateOnly(
                                  DateTime.now(),
                                );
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
                        label: Text('Mulai ${_formatDate(startDate)}'),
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
                              : 'Sampai ${_formatDate(endDate!)}',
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
                            await widget.appState.updateReminder(updated);
                          } else if (reminderType == ReminderType.medication) {
                            final id = generateUuidV4();
                            await widget.appState.addMedicationReminder(
                              id: id,
                              medicineName: name,
                              dosageInstructions: instructions,
                              scheduledTimes: times,
                              startDate: startDate,
                              endDate: endDate,
                              source: ReminderSource.manual,
                            );
                          } else {
                            final id = generateUuidV4();
                            await widget.appState.addWoundCareReminder(
                              id: id,
                              woundTitle: name,
                              instructions: instructions,
                              scheduledTimes: times,
                              startDate: startDate,
                              endDate: endDate,
                            );
                          }
                          if (mounted && ctx.mounted) Navigator.of(ctx).pop();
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
                          if (mounted && ctx.mounted) {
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

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.appState,
      builder: (context, _) {
        final highContrast = MediaQuery.highContrastOf(context);
        final compactWidth = MediaQuery.sizeOf(context).width < 380;
        final allReminders = widget.appState.reminders;
        final filtered = allReminders.where((r) {
          if (_selectedFilter == 1) return r.type == ReminderType.medication;
          if (_selectedFilter == 2) return r.type == ReminderType.woundCare;
          return true;
        }).toList();
        final noReminders = allReminders.isEmpty;
        final emptyTitle = noReminders
            ? 'Belum ada jadwal pengingat'
            : _selectedFilter == 1
            ? 'Belum ada pengingat obat'
            : _selectedFilter == 2
            ? 'Belum ada pengingat rawat luka'
            : 'Tidak ada jadwal untuk ditampilkan';
        final visibleReminderCount = filtered.length < _visibleReminderCount
            ? filtered.length
            : _visibleReminderCount;
        final remainingReminderCount = filtered.length - visibleReminderCount;
        final nextReminderBatch = remainingReminderCount < _remindersPerPage
            ? remainingReminderCount
            : _remindersPerPage;

        final now = DateTime.now();
        final activeCount = allReminders
            .where((reminder) => reminder.nextOccurrence(now) != null)
            .length;
        final logs = widget.appState.adherenceLogs;

        final analytics = _currentViewMode == 1
            ? _analyticsUseCase.execute(
                reminders: allReminders,
                logs: logs,
                daysRange: _selectedDaysRange,
              )
            : null;
        final remindersById = _currentViewMode == 1
            ? {for (final reminder in allReminders) reminder.id: reminder}
            : const <String, ReminderEntity>{};

        return GlassBackdrop(
          child: Scaffold(
            backgroundColor: Colors.transparent,
            appBar: HealtyAppBar(
              backgroundColor: Colors.transparent,
              elevation: 0,
              leading: IconButton(
                tooltip: 'Kembali',
                icon: const Icon(
                  Icons.arrow_back_ios_new_rounded,
                  color: AppColors.navy800,
                ),
                onPressed: () => Navigator.of(context).pop(),
              ),
              title: Semantics(
                header: true,
                child: Text(
                  'Jadwal & Pengingat',
                  style: AppTypography.headlineMedium.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              actions: [
                IconButton(
                  tooltip: 'Unduh jadwal (.ics)',
                  icon: const Icon(
                    Icons.event_available_outlined,
                    color: AppColors.navy800,
                  ),
                  onPressed: _exportCalendar,
                ),
                IconButton(
                  tooltip: widget.appState.isSyncingReminders
                      ? 'Sedang menyinkronkan pengingat'
                      : 'Sinkronkan dengan Cloud',
                  icon: widget.appState.isSyncingReminders
                      ? const ExcludeSemantics(
                          child: SizedBox(
                            width: 20,
                            height: 20,
                            child: SkeletonAction(),
                          ),
                        )
                      : const Icon(
                          Icons.sync_rounded,
                          color: AppColors.navy800,
                        ),
                  onPressed: widget.appState.isSyncingReminders
                      ? null
                      : () async {
                          String message;
                          Color color;
                          try {
                            final synced = await widget.appState
                                .syncReminders();
                            message = synced == 0
                                ? 'Data sudah tersinkron. Tidak ada perubahan baru.'
                                : '$synced perubahan berhasil disinkronkan.';
                            color = AppColors.navy800;
                          } catch (_) {
                            message = 'Sinkronisasi gagal. Data lokal tetap tersimpan; coba lagi saat koneksi tersedia.';
                            color = AppColors.rose500;
                          }
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(message),
                                backgroundColor: color,
                                behavior: SnackBarBehavior.floating,
                              ),
                            );
                          }
                        },
                ),
              ],
            ),
            floatingActionButton: FloatingActionButton.extended(
              backgroundColor: AppColors.navy800,
              onPressed: () => _showAddDialog(
                initialType: _newReminderTypeForCurrentFilter(),
              ),
              icon: const Icon(Icons.add_rounded, color: Colors.white),
              label: const Text(
                'Tambah Jadwal',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            body: SafeArea(
              child: CustomScrollView(
                slivers: [
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(
                      compactWidth ? 16 : 20,
                      10,
                      compactWidth ? 16 : 20,
                      _currentViewMode == 1 && logs.isNotEmpty ? 12 : 90,
                    ),
                    sliver: SliverList(
                      delegate: SliverChildListDelegate([
                        // Mode Selector Segment
                        Container(
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.sky200,
                              width: highContrast ? 1.5 : 1,
                            ),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: _TabButton(
                                  label: 'Jadwal (${allReminders.length})',
                                  isSelected: _currentViewMode == 0,
                                  onTap: () =>
                                      setState(() => _currentViewMode = 0),
                                ),
                              ),
                              Expanded(
                                child: _TabButton(
                                  label: 'Statistik Kepatuhan',
                                  isSelected: _currentViewMode == 1,
                                  onTap: () =>
                                      setState(() => _currentViewMode = 1),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),

                        // View Mode 0: Jadwal Aktif
                        if (_currentViewMode == 0) ...[
                          FrostedGlassCard(
                            fillColor: highContrast
                                ? Colors.white
                                : const Color(0xEAF6FBFB),
                            borderColor: highContrast
                                ? AppColors.textMain
                                : null,
                            borderWidth: highContrast ? 1.5 : 1,
                            child: Row(
                              children: [
                                Container(
                                  width: 48,
                                  height: 48,
                                  decoration: BoxDecoration(
                                    color: highContrast
                                        ? Colors.white
                                        : AppColors.sky200,
                                    borderRadius: BorderRadius.circular(16),
                                    border: highContrast
                                        ? Border.all(
                                            color: AppColors.textMain,
                                            width: 1.5,
                                          )
                                        : null,
                                  ),
                                  child: Icon(
                                    Icons.notifications_active_rounded,
                                    color: highContrast
                                        ? AppColors.textMain
                                        : AppColors.navy800,
                                  ),
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        widget.appState.isLoadingReminders
                                            ? 'Memuat pengingat…'
                                            : widget
                                                      .appState
                                                      .remindersLoadError !=
                                                  null
                                            ? 'Jadwal belum tersedia'
                                            : '$activeCount Jadwal Terjadwal',
                                        style: AppTypography.titleMedium
                                            .copyWith(
                                              fontWeight: FontWeight.w700,
                                              color: AppColors.navy800,
                                            ),
                                      ),
                                      Text(
                                        widget.appState.remindersLoadError ?? 'Pengingat tersimpan di perangkat. Periksa izin notifikasi agar tetap menerima pemberitahuan.',
                                        style: AppTypography.caption.copyWith(
                                          color: highContrast
                                              ? AppColors.textMain
                                              : AppColors.textMuted,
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
                              _buildReminderFilterChip(
                                'Semua',
                                0,
                                highContrast: highContrast,
                              ),
                              _buildReminderFilterChip(
                                'Obat',
                                1,
                                highContrast: highContrast,
                              ),
                              _buildReminderFilterChip(
                                'Rawat Luka',
                                2,
                                highContrast: highContrast,
                              ),
                            ],
                          ),
                          const SizedBox(height: 16),
                          if (widget.appState.isLoadingReminders) ...[
                            Semantics(
                              container: true,
                              liveRegion: true,
                              label: 'Memuat daftar pengingat.',
                              child: ExcludeSemantics(
                                child: Padding(
                                  padding: EdgeInsets.symmetric(vertical: 36),
                                  child: Center(
                                    child: ContentSkeleton(count: 2),
                                  ),
                                ),
                              ),
                            ),
                          ] else if (widget.appState.remindersLoadError !=
                              null) ...[
                            Semantics(
                              container: true,
                              liveRegion: true,
                              child: FrostedGlassCard(
                                backgroundColor: highContrast
                                    ? Colors.white
                                    : AppColors.amber500.withValues(
                                        alpha: 0.08,
                                      ),
                                borderColor: highContrast
                                    ? AppColors.textMain
                                    : AppColors.sky200,
                                borderWidth: highContrast ? 1.5 : 1,
                                child: Column(
                                  children: [
                                    Icon(
                                      Icons.cloud_off_rounded,
                                      color: highContrast
                                          ? AppColors.textMain
                                          : AppColors.triageYellow,
                                      size: 30,
                                    ),
                                    const SizedBox(height: 10),
                                    Text(
                                      widget.appState.remindersLoadError!,
                                      textAlign: TextAlign.center,
                                      style: AppTypography.bodyMedium.copyWith(
                                        color: AppColors.textMain,
                                        height: 1.45,
                                      ),
                                    ),
                                    const SizedBox(height: 12),
                                    SizedBox(
                                      width: double.infinity,
                                      child: OutlinedButton.icon(
                                        onPressed:
                                            widget.appState.isLoadingReminders
                                            ? null
                                            : widget.appState.loadReminders,
                                        icon: const Icon(Icons.refresh_rounded),
                                        label: const Text('Coba lagi'),
                                        style: OutlinedButton.styleFrom(
                                          minimumSize: const Size.fromHeight(
                                            48,
                                          ),
                                          side: BorderSide(
                                            color: highContrast
                                                ? AppColors.textMain
                                                : AppColors.navy800,
                                            width: highContrast ? 1.5 : 1,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ] else if (filtered.isEmpty) ...[
                            EmptyStateCard(
                              icon: Icons.alarm_off_rounded,
                              title: emptyTitle,
                              message: noReminders
                                  ? 'Buat jadwal obat atau perawatan luka agar mudah mengingat rutinitas Anda.'
                                  : 'Coba kategori lain atau buat jadwal baru.',
                              actionLabel: 'Tambah jadwal',
                              actionIcon: Icons.add_rounded,
                              isActionPrimary: true,
                              onAction: () => _showAddDialog(
                                initialType: _newReminderTypeForCurrentFilter(),
                              ),
                            ),
                          ] else ...[
                            ...filtered.take(visibleReminderCount).map((
                              reminder,
                            ) {
                              final validScheduledTimes = _validScheduledTimes(
                                reminder,
                              );
                              final dueScheduledTimes = validScheduledTimes
                                  .where(
                                    (time) => _isScheduledTimeDue(time, now),
                                  )
                                  .toList();
                              final nextOccurrence = reminder.nextOccurrence(
                                now,
                              );
                              final startsLater = DateUtils.dateOnly(
                                reminder.startDate,
                              ).isAfter(DateUtils.dateOnly(now));
                              final statusLabel = !reminder.isActive
                                  ? 'Dinonaktifkan'
                                  : startsLater
                                  ? 'Mulai ${_formatDate(reminder.startDate)}'
                                  : validScheduledTimes.isEmpty
                                  ? 'Jam belum diatur'
                                  : nextOccurrence == null
                                  ? 'Periode berakhir'
                                  : 'Berjalan';
                              final statusColor = highContrast
                                  ? AppColors.textMain
                                  : !reminder.isActive
                                  ? AppColors.textMuted
                                  : AppColors.navy700;
                              final scheduleEnded =
                                  reminder.endDate != null &&
                                  DateUtils.dateOnly(reminder.endDate!)
                                      .isBefore(DateUtils.dateOnly(now));
                              final effectiveStatusColor = highContrast
                                  ? AppColors.textMain
                                  : reminder.isActive &&
                                        (scheduleEnded ||
                                            (validScheduledTimes.isNotEmpty &&
                                                nextOccurrence == null))
                                  ? AppColors.triageRed
                                  : statusColor;
                              final canRecordAdherence =
                                  reminder.isActive &&
                                  !startsLater &&
                                  dueScheduledTimes.isNotEmpty &&
                                  (reminder.endDate == null ||
                                      !DateUtils.dateOnly(reminder.endDate!)
                                          .isBefore(DateUtils.dateOnly(now)));
                              final pendingAdherenceAction =
                                  _pendingAdherenceActions[reminder.id];
                              final isRecordingAdherence =
                                  pendingAdherenceAction != null;
                              final isRecordingTaken =
                                  pendingAdherenceAction ==
                                  AdherenceAction.taken;
                              final isRecordingSkipped =
                                  pendingAdherenceAction ==
                                  AdherenceAction.skipped;
                              final canChooseAdherenceAction =
                                  canRecordAdherence && !isRecordingAdherence;
                              final takenTodaySlots =
                                  _validScheduledTimes(reminder)
                                      .where(
                                        (slot) => logs.any(
                                          (log) =>
                                              log.reminderId == reminder.id &&
                                              log.scheduledTime == slot &&
                                              log.action ==
                                                  AdherenceAction.taken &&
                                              DateUtils.isSameDay(
                                                log.scheduledDate ??
                                                    log.recordedAt,
                                                now,
                                              ),
                                        ),
                                      )
                                      .toList();
                              final isTogglingReminder =
                                  _pendingReminderToggleIds.contains(
                                    reminder.id,
                                  );
                              return Padding(
                                padding: const EdgeInsets.only(bottom: 12),
                                child: FrostedGlassCard(
                                  useRepaintBoundary: false,
                                  fillColor: Colors.white.withValues(
                                    alpha: 0.85,
                                  ),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Container(
                                            width: 46,
                                            height: 46,
                                            decoration: BoxDecoration(
                                              color: highContrast
                                                  ? Colors.white
                                                  : AppColors.sky100,
                                              borderRadius:
                                                  BorderRadius.circular(15),
                                              border: Border.all(
                                                color: highContrast
                                                    ? AppColors.textMain
                                                    : AppColors.sky200,
                                                width: highContrast ? 1.5 : 1,
                                              ),
                                            ),
                                            child: Icon(
                                              reminder.type ==
                                                      ReminderType.medication
                                                  ? Icons
                                                        .medication_liquid_outlined
                                                  : Icons.healing_outlined,
                                              color: highContrast
                                                  ? AppColors.textMain
                                                  : AppColors.navy800,
                                              size: 23,
                                            ),
                                          ),
                                          const SizedBox(width: 10),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  reminder.title,
                                                  style: AppTypography
                                                      .titleMedium
                                                      .copyWith(
                                                        fontWeight:
                                                            FontWeight.w700,
                                                        fontSize: 16,
                                                      ),
                                                ),
                                                const SizedBox(height: 3),
                                                Row(
                                                  children: [
                                                    Container(
                                                      width: 7,
                                                      height: 7,
                                                      decoration: BoxDecoration(
                                                        color:
                                                            effectiveStatusColor,
                                                        shape: BoxShape.circle,
                                                      ),
                                                    ),
                                                    const SizedBox(width: 6),
                                                    Flexible(
                                                      child: Text(
                                                        statusLabel,
                                                        style: AppTypography
                                                            .caption
                                                            .copyWith(
                                                              color:
                                                                  effectiveStatusColor,
                                                              fontWeight:
                                                                  FontWeight
                                                                      .w700,
                                                            ),
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                                if (reminder.dosageInstructions !=
                                                        null &&
                                                    reminder
                                                        .dosageInstructions!
                                                        .isNotEmpty)
                                                  Padding(
                                                    padding:
                                                        const EdgeInsets.only(
                                                          top: 7,
                                                        ),
                                                    child: Row(
                                                      crossAxisAlignment:
                                                          CrossAxisAlignment
                                                              .start,
                                                      children: [
                                                        const Padding(
                                                          padding:
                                                              EdgeInsets.only(
                                                                top: 2,
                                                              ),
                                                          child: Icon(
                                                            Icons.notes_rounded,
                                                            size: 15,
                                                            color: AppColors
                                                                .textMuted,
                                                          ),
                                                        ),
                                                        const SizedBox(
                                                          width: 6,
                                                        ),
                                                        Expanded(
                                                          child: Text(
                                                            reminder
                                                                .dosageInstructions!,
                                                            style: AppTypography
                                                                .bodySmall
                                                                .copyWith(
                                                                  color: AppColors
                                                                      .textBody,
                                                                  height: 1.4,
                                                                ),
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                  ),
                                              ],
                                            ),
                                          ),
                                          if (isTogglingReminder)
                                            Padding(
                                              padding: EdgeInsets.symmetric(
                                                horizontal: 14,
                                              ),
                                              child: Semantics(
                                                liveRegion: true,
                                                label: 'Menyimpan perubahan jadwal.',
                                                child: ExcludeSemantics(
                                                  child: SizedBox.square(
                                                    dimension: 18,
                                                    child: SkeletonAction(),
                                                  ),
                                                ),
                                              ),
                                            )
                                          else
                                            MergeSemantics(
                                              child: Semantics(
                                                label:
                                                    'Pengingat ${reminder.title}',
                                                child: Switch.adaptive(
                                                  value: reminder.isActive,
                                                  activeTrackColor:
                                                      AppColors.navy800,
                                                  onChanged: (val) async {
                                                    if (_pendingReminderToggleIds
                                                        .contains(
                                                          reminder.id,
                                                        )) {
                                                      return;
                                                    }
                                                    HapticFeedback.selectionClick();
                                                    setState(
                                                      () =>
                                                          _pendingReminderToggleIds
                                                              .add(reminder.id),
                                                    );
                                                    try {
                                                      await widget.appState
                                                          .toggleReminderActive(
                                                            reminder.id,
                                                            val,
                                                          );
                                                    } catch (error) {
                                                      if (context.mounted) {
                                                        ScaffoldMessenger.of(
                                                          context,
                                                        ).showSnackBar(
                                                          SnackBar(
                                                            content: Text(
                                                              error
                                                                  .toString()
                                                                  .replaceFirst(
                                                                    'Bad state: ',
                                                                    '',
                                                                  ),
                                                            ),
                                                          ),
                                                        );
                                                      }
                                                    } finally {
                                                      if (mounted) {
                                                        setState(
                                                          () =>
                                                              _pendingReminderToggleIds
                                                                  .remove(
                                                                    reminder.id,
                                                                  ),
                                                        );
                                                      }
                                                    }
                                                  },
                                                ),
                                              ),
                                            ),
                                        ],
                                      ),
                                      const SizedBox(height: 12),
                                      Wrap(
                                        spacing: 8,
                                        children: validScheduledTimes.map((
                                          time,
                                        ) {
                                          return Container(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 8,
                                              vertical: 4,
                                            ),
                                            decoration: BoxDecoration(
                                              color: highContrast
                                                  ? Colors.white
                                                  : AppColors.sky100,
                                              borderRadius:
                                                  BorderRadius.circular(8),
                                              border: Border.all(
                                                color: highContrast
                                                    ? AppColors.navy800
                                                    : AppColors.sky200,
                                                width: highContrast ? 1.5 : 1,
                                              ),
                                            ),
                                            child: Text(
                                              time,
                                              style: AppTypography.caption
                                                  .copyWith(
                                                    fontWeight: FontWeight.w700,
                                                    color: AppColors.navy800,
                                                    fontSize: 13,
                                                  ),
                                            ),
                                          );
                                        }).toList(),
                                      ),
                                      if (validScheduledTimes.isEmpty) ...[
                                        const SizedBox(height: 8),
                                        Container(
                                          width: double.infinity,
                                          padding: const EdgeInsets.all(10),
                                          decoration: BoxDecoration(
                                            color: highContrast
                                                ? Colors.white
                                                : AppColors.amber500.withValues(
                                                    alpha: 0.12,
                                                  ),
                                            borderRadius: BorderRadius.circular(
                                              12,
                                            ),
                                            border: highContrast
                                                ? Border.all(
                                                    color: AppColors.textMain,
                                                    width: 1.5,
                                                  )
                                                : null,
                                          ),
                                          child: Text(
                                            'Jam pengingat belum tercatat dengan benar. Pencatatan kepatuhan dinonaktifkan agar waktu tidak ditebak.',
                                            style: AppTypography.caption
                                                .copyWith(
                                                  color: highContrast
                                                      ? AppColors.textMain
                                                      : AppColors.textBody,
                                                ),
                                          ),
                                        ),
                                      ],
                                      if (reminder.isActive &&
                                          !scheduleEnded &&
                                          validScheduledTimes.isNotEmpty &&
                                          dueScheduledTimes.isEmpty) ...[
                                        const SizedBox(height: 8),
                                        Text(
                                          startsLater
                                              ? 'Pencatatan tersedia mulai ${_formatDate(reminder.startDate)}.'
                                              : 'Pencatatan tersedia setelah salah satu jam pengingat tiba.',
                                          style: AppTypography.caption.copyWith(
                                            color: highContrast
                                                ? AppColors.textMain
                                                : AppColors.textMuted,
                                          ),
                                        ),
                                      ],
                                      const SizedBox(height: 8),
                                      Row(
                                        children: [
                                          Icon(
                                            Icons.event_repeat_rounded,
                                            color: highContrast
                                                ? AppColors.textMain
                                                : AppColors.textMuted,
                                            size: 16,
                                          ),
                                          const SizedBox(width: 6),
                                          Expanded(
                                            child: Text(
                                              'Setiap hari · ${_formatDate(reminder.startDate)}'
                                              '${reminder.endDate == null ? ' sampai dinonaktifkan' : ' – ${_formatDate(reminder.endDate!)}'}',
                                              style: AppTypography.caption
                                                  .copyWith(
                                                    color: highContrast
                                                        ? AppColors.textMain
                                                        : AppColors.textMuted,
                                                  ),
                                            ),
                                          ),
                                        ],
                                      ),
                                      const Divider(height: 24),
                                      Wrap(
                                        alignment: WrapAlignment.spaceBetween,
                                        crossAxisAlignment:
                                            WrapCrossAlignment.center,
                                        spacing: 8,
                                        runSpacing: 8,
                                        children: [
                                          TextButton.icon(
                                            style: TextButton.styleFrom(
                                              minimumSize: const Size(0, 48),
                                            ),
                                            icon: const Icon(
                                              Icons.edit_outlined,
                                              size: 18,
                                            ),
                                            label: const Text('Ubah'),
                                            onPressed: () => _showAddDialog(
                                              existing: reminder,
                                            ),
                                          ),
                                          TextButton.icon(
                                            style: TextButton.styleFrom(
                                              foregroundColor:
                                                  AppColors.triageRed,
                                              minimumSize: const Size(0, 48),
                                            ),
                                            icon: const Icon(
                                              Icons.delete_outline,
                                              size: 18,
                                            ),
                                            label: const Text('Hapus'),
                                            onPressed: () =>
                                                _confirmDeleteReminder(
                                                  reminder,
                                                ),
                                          ),
                                          OutlinedButton.icon(
                                            icon: isRecordingSkipped
                                                ? Semantics(
                                                    liveRegion: true,
                                                    label: 'Menyimpan catatan bahwa jadwal dilewati.',
                                                    child: ExcludeSemantics(
                                                      child: SizedBox.square(
                                                        dimension: 16,
                                                        child: SkeletonAction(),
                                                      ),
                                                    ),
                                                  )
                                                : const Icon(
                                                    Icons.skip_next_rounded,
                                                    size: 18,
                                                  ),
                                            label: const Text('Lewati'),
                                            style: OutlinedButton.styleFrom(
                                              foregroundColor: highContrast
                                                  ? AppColors.textMain
                                                  : AppColors.triageRed,
                                              disabledForegroundColor:
                                                  highContrast
                                                  ? AppColors.textMain
                                                  : AppColors.textMuted,
                                              side: BorderSide(
                                                color: highContrast
                                                    ? AppColors.textMain
                                                    : canChooseAdherenceAction
                                                    ? AppColors.triageRed
                                                    : AppColors.textMuted,
                                                width: highContrast ? 1.5 : 1,
                                              ),
                                              minimumSize: const Size(0, 48),
                                            ),
                                            onPressed: canChooseAdherenceAction
                                                ? () => _recordReminderAction(
                                                    reminder,
                                                    action:
                                                        AdherenceAction.skipped,
                                                    actionLabel: 'dilewati',
                                                  )
                                                : null,
                                          ),
                                          ElevatedButton.icon(
                                            style: ElevatedButton.styleFrom(
                                              backgroundColor: highContrast
                                                  ? AppColors.navy800
                                                  : AppColors.sky500,
                                              foregroundColor: Colors.white,
                                              disabledBackgroundColor:
                                                  isRecordingTaken
                                                  ? highContrast
                                                        ? Colors.white
                                                        : AppColors.sky500
                                                  : highContrast
                                                  ? Colors.white
                                                  : AppColors.surfaceSoft,
                                              disabledForegroundColor:
                                                  highContrast
                                                  ? AppColors.textMain
                                                  : AppColors.textMuted,
                                              shape: RoundedRectangleBorder(
                                                borderRadius:
                                                    BorderRadius.circular(12),
                                                side: highContrast
                                                    ? const BorderSide(
                                                        color:
                                                            AppColors.textMain,
                                                        width: 1.5,
                                                      )
                                                    : BorderSide.none,
                                              ),
                                              elevation: 0,
                                            ),
                                            icon: isRecordingTaken
                                                ? Semantics(
                                                    liveRegion: true,
                                                    label: 'Menyimpan catatan bahwa jadwal sudah dilakukan.',
                                                    child: ExcludeSemantics(
                                                      child: SizedBox.square(
                                                        dimension: 16,
                                                        child: SkeletonAction(),
                                                      ),
                                                    ),
                                                  )
                                                : const Icon(
                                                    Icons.check,
                                                    size: 16,
                                                  ),
                                            label: const Text(
                                              'Sudah dilakukan',
                                              style: TextStyle(
                                                fontWeight: FontWeight.w700,
                                              ),
                                            ),
                                            onPressed: canChooseAdherenceAction
                                                ? () => _recordReminderAction(
                                                    reminder,
                                                    action:
                                                        AdherenceAction.taken,
                                                    actionLabel:
                                                        'sudah dilakukan',
                                                  )
                                                : null,
                                          ),
                                          if (reminder.type ==
                                                  ReminderType.medication &&
                                              takenTodaySlots.isNotEmpty)
                                            TextButton(
                                              onPressed: () =>
                                                  _correctTodayDose(
                                                    reminder,
                                                    takenTodaySlots,
                                                  ),
                                              child: const Text(
                                                'Koreksi catatan',
                                              ),
                                            ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            }),
                            if (remainingReminderCount > 0)
                              SizedBox(
                                width: double.infinity,
                                child: OutlinedButton.icon(
                                  onPressed: () => setState(() {
                                    _visibleReminderCount += _remindersPerPage;
                                  }),
                                  icon: const Icon(Icons.expand_more_rounded),
                                  label: Text(
                                    'Tampilkan $nextReminderBatch jadwal lagi',
                                  ),
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: highContrast
                                        ? AppColors.textMain
                                        : AppColors.navy800,
                                    minimumSize: const Size.fromHeight(48),
                                    side: BorderSide(
                                      color: highContrast
                                          ? AppColors.textMain
                                          : AppColors.sky200,
                                      width: highContrast ? 1.5 : 1,
                                    ),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(14),
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ] else ...[
                          // View Mode 1: Statistik Kepatuhan & Riwayat
                          AdherenceAnalyticsCard(
                            analytics: analytics!,
                            selectedDaysRange: _selectedDaysRange,
                            onDaysRangeChanged: (val) {
                              setState(() => _selectedDaysRange = val);
                            },
                          ),
                          const SizedBox(height: 24),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Semantics(
                                header: true,
                                child: Text(
                                  'Riwayat Catatan Kepatuhan',
                                  style: AppTypography.titleMedium.copyWith(
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.navy800,
                                  ),
                                ),
                              ),
                              Text(
                                '${logs.length} Total',
                                style: AppTypography.caption.copyWith(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.textMuted,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          if (logs.isEmpty) ...[
                            Container(
                              padding: const EdgeInsets.symmetric(
                                vertical: 36,
                                horizontal: 20,
                              ),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.sky200,
                                  width: highContrast ? 1.5 : 1,
                                ),
                              ),
                              child: Column(
                                children: [
                                  Icon(
                                    Icons.fact_check_outlined,
                                    size: 48,
                                    color: highContrast
                                        ? AppColors.textMain
                                        : AppColors.textMuted.withValues(
                                            alpha: 0.5,
                                          ),
                                  ),
                                  const SizedBox(height: 12),
                                  Text(
                                    'Belum Ada Catatan Kepatuhan',
                                    style: AppTypography.titleMedium.copyWith(
                                      color: highContrast
                                          ? AppColors.textMain
                                          : AppColors.textMuted,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Pilih "Sudah Dilakukan" atau "Lewati" pada jadwal untuk mulai mencatat riwayat kepatuhan.',
                                    textAlign: TextAlign.center,
                                    style: AppTypography.caption.copyWith(
                                      color: highContrast
                                          ? AppColors.textMain
                                          : AppColors.textMuted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ]),
                    ),
                  ),
                  if (_currentViewMode == 1 && logs.isNotEmpty)
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(20, 0, 20, 90),
                      sliver: SliverList(
                        delegate: SliverChildBuilderDelegate((context, index) {
                          final log = logs[logs.length - index - 1];
                          final reminder =
                              remindersById[log.reminderId] ??
                              ReminderEntity(
                                id: log.reminderId,
                                patientId: 'local',
                                title: 'Pengingat Obat/Luka',
                                type: ReminderType.medication,
                                scheduledTimes: [log.scheduledTime],
                                startDate: log.recordedAt,
                                updatedAt: log.recordedAt,
                              );
                          return _buildAdherenceLogCard(log, reminder);
                        }, childCount: logs.length),
                      ),
                    ),
                ],
              ),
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

  Widget _buildAdherenceLogCard(
    AdherenceLogEntity log,
    ReminderEntity reminder,
  ) {
    final highContrast = MediaQuery.highContrastOf(context);
    final isTaken = log.action == AdherenceAction.taken;
    final isSkipped = log.action == AdherenceAction.skipped;
    final statusColor = highContrast
        ? AppColors.textMain
        : isTaken
        ? AppColors.triageGreen
        : isSkipped
        ? AppColors.triageRed
        : AppColors.triageYellow;
    final statusBackground = isTaken
        ? const Color(0xFFECFDF5)
        : isSkipped
        ? const Color(0xFFFEF2F2)
        : const Color(0xFFFFFBEB);
    final effectiveStatusBackground = highContrast
        ? Colors.white
        : statusBackground;
    final statusLabel = isTaken
        ? reminder.type == ReminderType.medication
              ? 'Diminum'
              : 'Dilakukan'
        : isSkipped
        ? 'Dilewati'
        : 'Ditunda';

    final statusPill = Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: effectiveStatusBackground,
        borderRadius: BorderRadius.circular(9),
        border: highContrast
            ? Border.all(color: statusColor, width: 1.5)
            : null,
      ),
      child: Text(
        statusLabel,
        style: AppTypography.caption.copyWith(
          fontWeight: FontWeight.w700,
          color: statusColor,
          fontSize: 12,
        ),
      ),
    );

    return LayoutBuilder(
      builder: (context, constraints) {
        final useStackedLayout =
            constraints.maxWidth < 340 ||
            MediaQuery.textScalerOf(context).scale(14) > 16;
        final details = Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: effectiveStatusBackground,
                borderRadius: BorderRadius.circular(12),
                border: highContrast
                    ? Border.all(color: statusColor, width: 1.5)
                    : null,
              ),
              child: Icon(
                isTaken
                    ? Icons.check_circle_rounded
                    : isSkipped
                    ? Icons.cancel_rounded
                    : Icons.snooze_rounded,
                size: 20,
                color: statusColor,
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
                    'Jadwal ${log.scheduledTime} · Dicatat ${_formatLogDateTime(log.recordedAt)}',
                    style: AppTypography.caption.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
          ],
        );

        return Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: highContrast
                  ? AppColors.textMain
                  : AppColors.sky200.withValues(alpha: 0.8),
              width: highContrast ? 1.5 : 1,
            ),
          ),
          child: useStackedLayout
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    details,
                    const SizedBox(height: 8),
                    Align(alignment: Alignment.centerRight, child: statusPill),
                  ],
                )
              : Row(
                  children: [
                    Expanded(child: details),
                    const SizedBox(width: 8),
                    statusPill,
                  ],
                ),
        );
      },
    );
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
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      button: true,
      selected: isSelected,
      label: label,
      onTap: onTap,
      child: ExcludeSemantics(
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: AnimatedContainer(
            duration: MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : const Duration(milliseconds: 200),
            decoration: BoxDecoration(
              color: isSelected ? AppColors.navy800 : Colors.transparent,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(12),
              child: InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: () {
                  HapticFeedback.selectionClick();
                  onTap();
                },
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    vertical: 14,
                    horizontal: 8,
                  ),
                  child: Center(
                    child: Text(
                      label,
                      textAlign: TextAlign.center,
                      style: AppTypography.bodySmall.copyWith(
                        color: isSelected
                            ? Colors.white
                            : highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                        fontWeight: isSelected
                            ? FontWeight.w700
                            : FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
