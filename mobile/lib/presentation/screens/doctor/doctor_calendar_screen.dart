import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/widgets/frosted_glass_card.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../controllers/doctor_workspace_controller.dart';
import '../../state/healty_app_state.dart';
import '../../widgets/community/doctor_calendar_tab.dart';
import '../../widgets/doctor/doctor_workspace_scaffold.dart';
import '../../widgets/doctor/doctor_only_notice.dart';

/// Menu "Kalender jadwal": atur slot video call dan tatap muka.
class DoctorCalendarScreen extends StatefulWidget {
  final HealtyAppState appState;

  const DoctorCalendarScreen({super.key, required this.appState});

  @override
  State<DoctorCalendarScreen> createState() => _DoctorCalendarScreenState();
}

class _DoctorCalendarScreenState extends State<DoctorCalendarScreen> {
  late final DoctorWorkspaceController _ws = DoctorWorkspaceController(
    repository: widget.appState.communityRepository,
  );

  @override
  void initState() {
    super.initState();
    unawaited(_ws.load());
  }

  @override
  void dispose() {
    _ws.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _ws,
      builder: (context, _) {
        final me = _ws.me;
        return DoctorWorkspaceScaffold(
          title: 'Kalender jadwal',
          onRefresh: _ws.load,
          actions: [
            if (me?.isDoctor == true)
              IconButton(
                tooltip: 'Muat ulang jadwal',
                onPressed: _ws.loading ? null : _ws.load,
                icon: const Icon(Icons.refresh_rounded),
              ),
          ],
          children: [
            if (_ws.error != null)
              FrostedGlassCard(
                padding: const EdgeInsets.all(14),
                child: Text(_ws.error!),
              )
            else if (_ws.loading && me == null)
              const Padding(
                padding: EdgeInsets.all(32),
                child: ContentSkeleton(count: 2),
              )
            else if (me != null && !me.isDoctor)
              const DoctorOnlyNotice()
            else
              DoctorCalendarTab(
                slots: _ws.slots,
                appointments: _ws.appointments,
                onCreate: (batch) async {
                  await _ws.createSlots(batch);
                  if (!context.mounted) return;
                  showDoctorNotice(
                    context,
                    '${batch.starts.length} jadwal ditambahkan ke kalender.',
                  );
                },
                onUpdate: (slotId, update) async {
                  await _ws.updateSlot(slotId, update);
                  if (!context.mounted) return;
                  showDoctorNotice(context, 'Jadwal diperbarui.');
                },
                onClose: (slotId) async {
                  await _ws.closeSlot(slotId);
                  if (!context.mounted) return;
                  showDoctorNotice(context, 'Jadwal ditutup.');
                },
              ),
          ],
        );
      },
    );
  }
}
