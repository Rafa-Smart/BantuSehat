import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/services/consultation_timing.dart';
import '../state/healty_app_state.dart';
import '../widgets/community/slot_kind_chip.dart';
import 'consultation_video_screen.dart';

class PatientConsultationsScreen extends StatefulWidget {
  final HealtyAppState appState;

  const PatientConsultationsScreen({super.key, required this.appState});

  @override
  State<PatientConsultationsScreen> createState() =>
      _PatientConsultationsScreenState();
}

class _PatientConsultationsScreenState
    extends State<PatientConsultationsScreen> {
  List<AppointmentEntity> _items = const [];
  String _filter = 'active';
  bool _loading = true;
  String? _error;
  DateTime _now = DateTime.now();
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
    unawaited(_load());
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await widget.appState.communityRepository
          .fetchAppointmentsTyped();
      if (!mounted) return;
      setState(() => _items = list);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openVideo(String appointmentId) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ConsultationVideoScreen(
          appState: widget.appState,
          appointmentId: appointmentId,
        ),
      ),
    );
  }

  Future<void> _cancel(String id) async {
    await widget.appState.communityRepository.act(id, 'cancel');
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final active = _items
        .where((a) => a.status == 'requested' || a.status == 'confirmed')
        .toList(growable: false);
    final past = _items
        .where(
          (a) =>
              a.status == 'completed' ||
              a.status == 'cancelled' ||
              a.status == 'declined',
        )
        .toList(growable: false);
    final shown = _filter == 'past' ? past : active;

    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: Text('Konsultasi Saya', style: AppTypography.titleLarge),
        ),
        body: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              GlassSegmentedControl(
                items: [
                  (
                    label: 'Aktif (${active.length})',
                    icon: Icons.upcoming_outlined,
                  ),
                  (
                    label: 'Riwayat (${past.length})',
                    icon: Icons.history_rounded,
                  ),
                ],
                selectedIndex: _filter == 'past' ? 1 : 0,
                onChanged: (idx) =>
                    setState(() => _filter = idx == 1 ? 'past' : 'active'),
              ),
              const SizedBox(height: 14),
              if (_error != null)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    _error!,
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.triageRed,
                    ),
                  ),
                )
              else if (_loading && _items.isEmpty)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: CircularProgressIndicator(),
                  ),
                )
              else if (shown.isEmpty)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(18),
                  child: Text(
                    _filter == 'past'
                        ? 'Belum ada riwayat konsultasi.'
                        : 'Belum ada jadwal konsultasi aktif. Pilih dokter di Direktori Komunitas untuk memesan sesi.',
                    style: AppTypography.bodyMedium,
                  ),
                )
              else
                for (final item in shown) _buildAppointmentCard(item),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAppointmentCard(AppointmentEntity item) {
    final startsAt = item.slot?.startsAt ?? '';
    final timing = getAppointmentTimeState(
      startsAt: DateTime.tryParse(startsAt),
      endsAt: DateTime.tryParse(item.slot?.endsAt ?? ''),
      nowMs: _now.millisecondsSinceEpoch,
    );
    final canJoin =
        item.status == 'confirmed' &&
        (timing.state == AppointmentTimeState.ready ||
            timing.state == AppointmentTimeState.live);
    final canCancel =
        (item.status == 'requested' || item.status == 'confirmed') &&
        timing.state == AppointmentTimeState.upcoming;
    final statusColor = switch (item.status) {
      'confirmed' => AppColors.triageGreen,
      'requested' => AppColors.amber600,
      'completed' => AppColors.sky600,
      _ => AppColors.triageRed,
    };

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: FrostedGlassCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    item.doctorName ?? 'Dokter',
                    style: AppTypography.titleMedium,
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    formatAppointmentStatusId(item.status),
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: statusColor,
                    ),
                  ),
                ),
              ],
            ),
            if (item.doctorSpecialty?.isNotEmpty == true)
              Text(item.doctorSpecialty!, style: AppTypography.caption),
            if (startsAt.isNotEmpty) ...[
              const SizedBox(height: 6),
              Row(
                children: [
                  const Icon(
                    Icons.schedule_rounded,
                    size: 15,
                    color: AppColors.textMuted,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    formatRelativeTimeId(startsAt),
                    style: AppTypography.bodySmall,
                  ),
                ],
              ),
            ],
            if (item.note.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text('Keluhan: ${item.note}', style: AppTypography.bodySmall),
            ],
            if (item.doctorNote.isNotEmpty) ...[
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.sky100,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  'Catatan Dokter: ${item.doctorNote}',
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.navy800,
                  ),
                ),
              ),
            ],
            if (item.status == 'confirmed' || item.status == 'requested') ...[
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  if (item.slot?.isInPerson ?? false)
                    SlotKindChip(slot: item.slot!)
                  else if (canJoin)
                    FilledButton.icon(
                      onPressed: () => _openVideo(item.id),
                      icon: const Icon(Icons.video_call_rounded, size: 18),
                      label: const Text('Masuk ruang video'),
                    )
                  else if (item.status == 'confirmed' &&
                      timing.state == AppointmentTimeState.upcoming)
                    OutlinedButton.icon(
                      onPressed: () => _openVideo(item.id),
                      icon: const Icon(Icons.hourglass_bottom_rounded, size: 18),
                      label: Text(
                        'Buka ruang tunggu (buka dalam ${formatCountdown(timing.msUntilOpen)})',
                      ),
                    )
                  else if (item.status == 'confirmed')
                    Text(
                      'Waktu sesi telah berakhir.',
                      style: AppTypography.bodySmall,
                    ),
                  if (canCancel)
                    OutlinedButton(
                      onPressed: () => _cancel(item.id),
                      child: const Text('Batalkan janji'),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
