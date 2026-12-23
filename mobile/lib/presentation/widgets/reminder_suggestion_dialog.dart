import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/reminder_entity.dart';
import '../state/healty_app_state.dart';

class ReminderSuggestionDialog extends StatefulWidget {
  final HealtyAppState appState;
  final String title;
  final ReminderType type;
  final String? instructions;
  final ReminderSource source;

  /// Jam dari draf chat; kosong bila pengguna memilih sendiri. Tidak ada jam tebakan.
  final List<String> initialTimes;

  const ReminderSuggestionDialog({
    super.key,
    required this.appState,
    required this.title,
    required this.type,
    this.instructions,
    required this.source,
    this.initialTimes = const [],
  });

  static Future<bool?> show(
    BuildContext context, {
    required HealtyAppState appState,
    required String title,
    required ReminderType type,
    String? instructions,
    required ReminderSource source,
    List<String> initialTimes = const [],
  }) {
    return showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => ReminderSuggestionDialog(
        appState: appState,
        title: title,
        type: type,
        instructions: instructions,
        source: source,
        initialTimes: initialTimes,
      ),
    );
  }

  @override
  State<ReminderSuggestionDialog> createState() =>
      _ReminderSuggestionDialogState();
}

class _ReminderSuggestionDialogState extends State<ReminderSuggestionDialog> {
  late final TextEditingController _titleController;
  late List<String> _times;
  late DateTime _startDate;
  DateTime? _endDate;
  bool _isSaving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _times = List.of(widget.initialTimes)..sort();
    _titleController = TextEditingController(text: widget.title);
    _startDate = DateUtils.dateOnly(DateTime.now());
  }

  @override
  void dispose() {
    _titleController.dispose();
    super.dispose();
  }

  String _formatDate(DateTime date) =>
      '${date.day.toString().padLeft(2, '0')}/'
      '${date.month.toString().padLeft(2, '0')}/${date.year}';

  Future<void> _chooseStartDate() async {
    if (_isSaving) return;
    final today = DateUtils.dateOnly(DateTime.now());
    final picked = await showDatePicker(
      context: context,
      initialDate: _startDate.isBefore(today) ? today : _startDate,
      firstDate: today,
      lastDate: today.add(const Duration(days: 365 * 5)),
    );
    if (!mounted || picked == null) return;
    setState(() {
      _startDate = DateUtils.dateOnly(picked);
      if (_endDate != null && _endDate!.isBefore(_startDate)) {
        _endDate = null;
      }
    });
  }

  Future<void> _chooseEndDate() async {
    if (_isSaving) return;
    final picked = await showDatePicker(
      context: context,
      initialDate: _endDate ?? _startDate,
      firstDate: _startDate,
      lastDate: _startDate.add(const Duration(days: 365 * 5)),
    );
    if (!mounted || picked == null) return;
    setState(() => _endDate = DateUtils.dateOnly(picked));
  }

  Future<void> _addTime() async {
    if (_isSaving) return;
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.now(),
    );
    if (!mounted || picked == null) return;
    final formatted =
        '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    HapticFeedback.selectionClick();
    setState(() {
      if (!_times.contains(formatted)) {
        _times
          ..add(formatted)
          ..sort();
      }
      _error = null;
    });
  }

  Future<void> _saveReminder() async {
    final title = _titleController.text.trim();
    if (title.isEmpty) {
      setState(
        () => _error = widget.type == ReminderType.medication
            ? 'Masukkan nama obat terlebih dahulu.'
            : 'Masukkan nama perawatan terlebih dahulu.',
      );
      return;
    }
    if (_times.isEmpty) {
      setState(
        () => _error = 'Pilih setidaknya satu jam notifikasi terlebih dahulu.',
      );
      return;
    }
    setState(() => _isSaving = true);
    final id = 'rem_${DateTime.now().millisecondsSinceEpoch}';

    try {
      if (widget.type == ReminderType.medication) {
        await widget.appState.addMedicationReminder(
          id: id,
          medicineName: title,
          dosageInstructions: widget.instructions,
          scheduledTimes: _times,
          startDate: _startDate,
          endDate: _endDate,
          source: widget.source,
        );
      } else {
        await widget.appState.addWoundCareReminder(
          id: id,
          woundTitle: title,
          instructions: widget.instructions,
          scheduledTimes: _times,
          startDate: _startDate,
          endDate: _endDate,
          source: widget.source,
        );
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isSaving = false;
        _error = 'Pengingat belum tersimpan. Periksa isian lalu coba lagi.';
      });
      return;
    }

    if (!mounted) return;
    final messenger = ScaffoldMessenger.of(context);
    HapticFeedback.lightImpact();
    setState(() => _isSaving = false);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      Navigator.of(context).pop(true);
      messenger.showSnackBar(
        SnackBar(
          content: Text('Pengingat "$title" berhasil disimpan.'),
          backgroundColor: AppColors.navy800,
          behavior: SnackBarBehavior.floating,
        ),
      );
    });
  }

  Widget _buildLaterButton() {
    final highContrast = MediaQuery.highContrastOf(context);
    final foreground = highContrast ? AppColors.textMain : AppColors.textMuted;
    return OutlinedButton(
      onPressed: _isSaving ? null : () => Navigator.of(context).pop(false),
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(48),
        padding: const EdgeInsets.symmetric(vertical: 14),
        foregroundColor: foreground,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        side: BorderSide(
          color: highContrast ? AppColors.textMain : AppColors.sky300,
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Text(
        'Nanti Saja',
        style: AppTypography.button.copyWith(color: foreground),
      ),
    );
  }

  Widget _buildSaveButton() {
    final highContrast = MediaQuery.highContrastOf(context);
    return ElevatedButton(
      onPressed: _isSaving ? null : _saveReminder,
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.navy800,
        padding: const EdgeInsets.symmetric(vertical: 14),
        minimumSize: const Size.fromHeight(48),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: highContrast
              ? const BorderSide(color: Colors.white, width: 1.5)
              : BorderSide.none,
        ),
        elevation: 0,
        disabledBackgroundColor: AppColors.navy800,
        disabledForegroundColor: Colors.white,
      ),
      child: _isSaving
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
                    Text(
                      'Menyimpan…',
                      style: AppTypography.button.copyWith(color: Colors.white),
                    ),
                  ],
                ),
              ),
            )
          : FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                'Simpan pengingat',
                style: AppTypography.button.copyWith(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
    );
  }

  Widget _buildActionButtons() => LayoutBuilder(
    builder: (context, constraints) {
      final stackVertically =
          constraints.maxWidth < 310 ||
          MediaQuery.textScalerOf(context).scale(14) > 15;
      final laterButton = _buildLaterButton();
      final saveButton = _buildSaveButton();

      if (stackVertically) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [laterButton, const SizedBox(height: 8), saveButton],
        );
      }

      return Row(
        children: [
          Expanded(child: laterButton),
          const SizedBox(width: 12),
          Expanded(flex: 2, child: saveButton),
        ],
      );
    },
  );

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return PopScope(
      canPop: !_isSaving,
      child: SafeArea(
        child: Padding(
          padding: EdgeInsets.fromLTRB(
            16,
            12,
            16,
            12 + MediaQuery.viewInsetsOf(context).bottom,
          ),
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(28),
              border: highContrast
                  ? Border.all(color: AppColors.textMain, width: 1.5)
                  : null,
              boxShadow: highContrast
                  ? const []
                  : const [
                      BoxShadow(
                        color: Color(0x18155365),
                        blurRadius: 32,
                        offset: Offset(0, 8),
                      ),
                    ],
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: highContrast ? Colors.white : AppColors.sky200,
                          borderRadius: BorderRadius.circular(14),
                          border: highContrast
                              ? Border.all(
                                  color: AppColors.textMain,
                                  width: 1.5,
                                )
                              : null,
                        ),
                        child: Icon(
                          widget.type == ReminderType.medication
                              ? Icons.medication_liquid_rounded
                              : Icons.healing_rounded,
                          color: AppColors.navy800,
                          size: 24,
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Buat pengingat',
                              style: AppTypography.titleMedium.copyWith(
                                fontWeight: FontWeight.w700,
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.navy800,
                              ),
                            ),
                            Text(
                              'Atur jam sesuai arahan tenaga kesehatan',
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
                  const SizedBox(height: 18),
                  TextField(
                    controller: _titleController,
                    enabled: !_isSaving,
                    textCapitalization: TextCapitalization.sentences,
                    textInputAction: TextInputAction.next,
                    onChanged: (_) => setState(() => _error = null),
                    decoration: InputDecoration(
                      labelText: widget.type == ReminderType.medication
                          ? 'Nama obat'
                          : 'Nama perawatan',
                      hintText: widget.type == ReminderType.medication
                          ? 'Tulis sesuai kemasan atau resep'
                          : 'Contoh: Ganti balutan',
                    ),
                  ),
                  if (widget.instructions?.trim().isNotEmpty == true) ...[
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: highContrast ? Colors.white : AppColors.canvasBg,
                        borderRadius: BorderRadius.circular(14),
                        border: highContrast
                            ? Border.all(color: AppColors.textMain, width: 1.5)
                            : null,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Catatan dari panduan',
                            style: AppTypography.caption.copyWith(
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.textMuted,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            widget.instructions!.trim(),
                            style: AppTypography.bodySmall.copyWith(
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.textBody,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 18),
                  Text(
                    'Jam notifikasi',
                    style: AppTypography.bodyMedium.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Pilih waktu pengingat sendiri. Jadwal ini hanya mengatur notifikasi, bukan dosis atau petunjuk penggunaan.',
                    style: AppTypography.caption.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      ..._times.map((time) {
                        return ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 48),
                          child: InputChip(
                            label: Text(
                              time,
                              style: AppTypography.bodyMedium.copyWith(
                                fontWeight: FontWeight.w700,
                                color: AppColors.navy800,
                              ),
                            ),
                            onDeleted: _isSaving
                                ? null
                                : () {
                                    HapticFeedback.selectionClick();
                                    setState(() {
                                      _times.remove(time);
                                      _error = null;
                                    });
                                  },
                            deleteButtonTooltipMessage: 'Hapus jam $time',
                            backgroundColor: MediaQuery.highContrastOf(context)
                                ? Colors.white
                                : AppColors.sky200,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            side: MediaQuery.highContrastOf(context)
                                ? const BorderSide(
                                    color: AppColors.textMain,
                                    width: 1.5,
                                  )
                                : BorderSide.none,
                          ),
                        );
                      }),
                      ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 48),
                        child: ActionChip(
                          avatar: const Icon(Icons.add_rounded, size: 18),
                          label: const Text('Pilih jam'),
                          side: MediaQuery.highContrastOf(context)
                              ? const BorderSide(
                                  color: AppColors.textMain,
                                  width: 1.5,
                                )
                              : null,
                          onPressed: _isSaving ? null : _addTime,
                        ),
                      ),
                    ],
                  ),
                  if (_times.isEmpty || _error != null) ...[
                    const SizedBox(height: 8),
                    Semantics(
                      liveRegion: true,
                      child: Text(
                        _error ?? 'Tambahkan setidaknya satu jam notifikasi.',
                        style: AppTypography.caption.copyWith(
                          color: _error == null
                              ? highContrast
                                    ? AppColors.textMain
                                    : AppColors.textMuted
                              : highContrast
                              ? AppColors.textMain
                              : AppColors.triageRed,
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 18),
                  Text(
                    'Periode pengingat',
                    style: AppTypography.bodyMedium.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    _endDate == null
                        ? 'Berulang setiap hari mulai ${_formatDate(_startDate)} sampai Anda menonaktifkannya.'
                        : 'Berulang setiap hari mulai ${_formatDate(_startDate)} sampai ${_formatDate(_endDate!)}.',
                    style: AppTypography.caption.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton.icon(
                        onPressed: _isSaving ? null : _chooseStartDate,
                        icon: const Icon(Icons.event_available_outlined),
                        label: Text('Mulai ${_formatDate(_startDate)}'),
                      ),
                      OutlinedButton.icon(
                        onPressed: _isSaving ? null : _chooseEndDate,
                        icon: const Icon(Icons.event_outlined),
                        label: Text(
                          _endDate == null
                              ? 'Atur tanggal akhir'
                              : 'Sampai ${_formatDate(_endDate!)}',
                        ),
                      ),
                      if (_endDate != null)
                        TextButton(
                          onPressed: _isSaving
                              ? null
                              : () => setState(() => _endDate = null),
                          child: const Text('Hapus tanggal akhir'),
                        ),
                    ],
                  ),
                  const SizedBox(height: 22),
                  _buildActionButtons(),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
