import 'package:flutter/foundation.dart';

import '../../domain/entities/community_entities.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../../domain/services/consultation_timing.dart';

/// Waktu sesi janji sekarang; dipakai tombol "Buka ruang tunggu" dan "Selesaikan".
AppointmentTiming appointmentTimingOf(AppointmentEntity appt) =>
    getAppointmentTimeState(
      startsAt: DateTime.tryParse(appt.slot?.startsAt ?? ''),
      endsAt: DateTime.tryParse(appt.slot?.endsAt ?? ''),
      nowMs: DateTime.now().millisecondsSinceEpoch,
    );

/// Selesai hanya bisa ditandai saat sesi sudah siap, berjalan, atau berakhir (seperti web).
bool canCompleteAppointment(AppointmentEntity appt) {
  final state = appointmentTimingOf(appt).state;
  return state == AppointmentTimeState.ready ||
      state == AppointmentTimeState.live ||
      state == AppointmentTimeState.ended;
}

/// Data bersama portal dokter (profil, janji, slot). Tiap menu memakai instance sendiri.
class DoctorWorkspaceController extends ChangeNotifier {
  DoctorWorkspaceController({required this.repository});

  final ICommunityRepository repository;

  CommunityMemberEntity? me;
  List<DoctorSlotEntity> slots = const [];
  List<AppointmentEntity> appointments = const [];
  bool loading = true;
  String? error;
  bool _disposed = false;

  Future<void> load() async {
    _update(() {
      loading = true;
      error = null;
    });
    try {
      final profile = await repository.fetchMeTyped();
      final upcoming = await repository.fetchAppointmentsTyped();
      final available = profile.isDoctor
          ? await repository.fetchDoctorSlotsTyped(profile.userId)
          : const <DoctorSlotEntity>[];
      _update(() {
        me = profile;
        appointments = upcoming;
        slots = available;
      });
    } catch (e) {
      _update(() => error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      _update(() => loading = false);
    }
  }

  Future<void> createSlots(SlotBatch batch) async {
    await repository.createSlots(batch);
    await load();
  }

  Future<void> closeSlot(String slotId) async {
    await repository.closeSlot(slotId);
    await load();
  }

  Future<void> updateSlot(String slotId, SlotUpdate update) async {
    await repository.updateSlot(slotId, update);
    await load();
  }

  Future<void> act(String appointmentId, String action) async {
    await repository.act(appointmentId, action);
    await load();
  }

  Future<void> saveNote(
    String appointmentId,
    String note, {
    bool? share,
  }) async {
    await repository.saveAppointmentNote(
      appointmentId,
      note,
      shareWithPatient: share,
    );
    await load();
  }

  void _update(void Function() change) {
    if (_disposed) return;
    change();
    notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
