import 'dart:async';

import 'package:daily_flutter/daily_flutter.dart';
import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../../domain/services/consultation_timing.dart';
import '../controllers/consultation_media_session.dart';
import '../state/healty_app_state.dart';
import '../../core/di/service_locator.dart';
import '../widgets/consultation/consultation_side_panel.dart';
import '../widgets/healty_app_bar.dart';

class ConsultationVideoScreen extends StatefulWidget {
  final HealtyAppState appState;
  final String appointmentId;

  const ConsultationVideoScreen({
    super.key,
    required this.appState,
    required this.appointmentId,
  });

  @override
  State<ConsultationVideoScreen> createState() =>
      _ConsultationVideoScreenState();
}

class _ConsultationVideoScreenState extends State<ConsultationVideoScreen> {
  late final _soapSharing = ServiceLocator.soapSharingRepository(
    auth: widget.appState.authRepository!,
  );
  List<Map<String, dynamic>> _sessionSoaps = [];
  Timer? _soapTimer;
  late final ICommunityRepository _repository;
  late final ConsultationMediaSession _media;
  Timer? _clockTimer;
  Timer? _metadataTimer;
  final ValueNotifier<String> _remainingLabel = ValueNotifier('');
  DateTime? _startsAt;
  DateTime? _expiresAt;
  Duration _serverOffset = Duration.zero;
  Map<String, dynamic>? _appointment;
  Map<String, dynamic>? _me;
  bool _loadingDetails = false;
  String? _detailError;
  bool _completing = false;
  String? _status;
  String? _lastMediaNotice;

  DateTime get _now => DateTime.now().add(_serverOffset);
  bool get _isVideo =>
      _appointment?['doctor_slots'] is Map &&
      (_appointment?['doctor_slots'] as Map)['kind'] != 'in_person';
  bool get _isDoctorOwner =>
      _me?['role'] == 'doctor' &&
      _me?['user_id'] != null &&
      _me?['user_id'] == _appointment?['doctor_id'];

  AppointmentTiming get _timing => getAppointmentTimeState(
    startsAt: _media.startsAt ?? _startsAt,
    endsAt: _media.expiresAt ?? _expiresAt,
    nowMs: _now.millisecondsSinceEpoch,
  );

  bool get _canJoin =>
      _isVideo &&
      _appointment?['status'] == 'confirmed' &&
      (_timing.state == AppointmentTimeState.ready ||
          _timing.state == AppointmentTimeState.live);

  @override
  void initState() {
    super.initState();
    _repository = widget.appState.communityRepository;
    _media = ConsultationMediaSession(
      fetchCredentials: () => _repository.joinAppointment(widget.appointmentId),
    )..addListener(_onMediaChanged);
    unawaited(_loadMetadata());
    unawaited(_loadMember());
    _metadataTimer = Timer.periodic(const Duration(seconds: 8), (_) {
      if (_appointment == null ||
          ['requested', 'confirmed'].contains(_appointment?['status'])) {
        unawaited(_loadMetadata());
      }
    });
    _clockTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      _checkCallWindow();
      if (_media.joined) {
        _remainingLabel.value = _remainingText();
      } else if (_appointment?['status'] == 'confirmed') {
        setState(() {});
      }
    });
    _soapTimer = Timer.periodic(
      const Duration(seconds: 5),
      (_) => _loadSessionSoaps(),
    );
  }

  Future<void> _loadSessionSoaps() async {
    if (!_media.joined || !_isDoctorOwner) return;
    try {
      final rows = await _soapSharing.sessionRecords(widget.appointmentId);
      if (mounted) setState(() => _sessionSoaps = rows);
    } catch (_) {
      /* sesi dapat berakhir saat pemuatan */
    }
  }

  Future<void> _sendSoap() async {
    await widget.appState.loadSoapHistory();
    if (!mounted) return;
    final item = await showModalBottomSheet<dynamic>(
      context: context,
      builder: (context) => ListView(
        children: [
          const ListTile(title: Text('Pilih SOAP untuk dokter di sesi ini')),
          for (final record in widget.appState.soapHistoryItems)
            ListTile(
              title: Text(record.chiefComplaint),
              subtitle: Text(record.recordNumber),
              onTap: () => Navigator.pop(context, record),
            ),
        ],
      ),
    );
    if (item == null) return;
    try {
      await _soapSharing.sendToSession(
        widget.appointmentId,
        item.recordId as String,
      );
      if (mounted) {
        setState(() => _status = 'SOAP dikirim privat ke dokter di sesi ini.');
      }
    } catch (error) {
      if (mounted) setState(() => _status = error.toString());
    }
  }

  Future<void> _saveSessionSoap(String recordId) async {
    try {
      await _soapSharing.saveSession(widget.appointmentId, recordId);
      if (mounted) {
        setState(() => _status = 'SOAP tersimpan di riwayat dokter.');
      }
    } catch (error) {
      if (mounted) setState(() => _status = error.toString());
    }
  }

  Future<void> _showSessionSoaps() async {
    await _loadSessionSoaps();
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(sheetContext).height * 0.75,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              const Text(
                'SOAP pasien dalam sesi ini',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              const Text(
                'Akses berakhir saat konsultasi selesai. Simpan salinan sebelum sesi berakhir.',
              ),
              if (_sessionSoaps.isEmpty)
                const ListTile(
                  title: Text('Belum ada SOAP yang dikirim pasien.'),
                ),
              for (final soap in _sessionSoaps)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          soap['patient_name']?.toString() ?? 'Pasien',
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        Text('Subjektif: ${soap['subjective']}'),
                        Text('Objektif: ${soap['objective']}'),
                        Text('Asesmen: ${soap['assessment']}'),
                        Text('Rencana: ${soap['plan']}'),
                        FilledButton(
                          onPressed: () async {
                            await _saveSessionSoap(
                              soap['record_id'].toString(),
                            );
                            if (sheetContext.mounted) {
                              Navigator.pop(sheetContext);
                            }
                          },
                          child: const Text('Simpan ke riwayat'),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  void _onMediaChanged() {
    if (!mounted) return;
    setState(() {
      if (_media.notice != _lastMediaNotice) {
        _status = _media.notice;
        _lastMediaNotice = _media.notice;
      }
    });
    if (_media.joined) _remainingLabel.value = _remainingText();
  }

  Future<void> _loadMember() async {
    try {
      final member = await _repository.me();
      if (mounted) setState(() => _me = member);
    } catch (_) {
      // Join still uses the authenticated backend and validates appointment ownership.
    }
  }

  Future<void> _loadMetadata() async {
    if (_loadingDetails) return;
    _loadingDetails = true;
    try {
      final detail = await _repository.appointmentDetail(widget.appointmentId);
      if (!mounted) return;
      final slot = detail['doctor_slots'] as Map?;
      final serverNow = DateTime.tryParse(
        detail['server_now']?.toString() ?? '',
      );
      final wasConfirmed = _appointment?['status'] == 'confirmed';
      setState(() {
        _detailError = null;
        _appointment = detail;
        _startsAt = DateTime.tryParse(slot?['starts_at']?.toString() ?? '');
        _expiresAt = DateTime.tryParse(slot?['ends_at']?.toString() ?? '');
        if (serverNow != null) {
          _serverOffset = serverNow.difference(DateTime.now());
        }
      });
      if (wasConfirmed && detail['status'] != 'confirmed') {
        await _media.leave(reason: 'Janji konsultasi sudah ditutup.');
      }
    } catch (error) {
      if (mounted && _appointment == null) {
        setState(
          () => _detailError = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      _loadingDetails = false;
    }
  }

  void _checkCallWindow() {
    if (!_media.joined) return;
    if (_timing.state == AppointmentTimeState.ended) {
      unawaited(_media.leave(reason: 'Waktu konsultasi sudah berakhir.'));
      return;
    }
    final startsAt = _media.startsAt ?? _startsAt;
    final joinedAt = _media.joinedAt;
    if (!_media.peerJoinedOnce &&
        startsAt != null &&
        joinedAt != null &&
        !_now.isBefore(noShowDeadline(startsAt, joinedAt.add(_serverOffset)))) {
      unawaited(
        _media.leave(
          reason: 'Lawan bicara belum bergabung dalam batas waktu tunggu. Anda bisa masuk kembali selama jadwal masih aktif.',
        ),
      );
    }
  }

  Future<void> _complete() async {
    if (_completing) return;
    setState(() => _completing = true);
    try {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Selesaikan konsultasi?'),
          content: const Text('Janji akan dipindahkan ke riwayat konsultasi.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Selesaikan'),
            ),
          ],
        ),
      );
      if (!mounted || confirmed != true) return;
      await _repository.act(widget.appointmentId, 'complete');
      if (!mounted) return;
      await _media.leave(reason: 'Konsultasi ditandai selesai.');
      if (!mounted) return;
      setState(() {
        _appointment = {...?_appointment, 'status': 'completed'};
        _status = 'Konsultasi ditandai selesai.';
      });
    } catch (error) {
      if (mounted) {
        setState(() => _status = 'Gagal menyelesaikan konsultasi: $error');
      }
    } finally {
      if (mounted) setState(() => _completing = false);
    }
  }

  String _lobbyStatus() {
    if (_appointment == null) return _detailError ?? 'Memuat detail janji…';
    if (!_isVideo) return 'Janji ini tidak memiliki ruang video.';
    if (_appointment?['status'] == 'requested') {
      return 'Menunggu konfirmasi dokter.';
    }
    if (_appointment?['status'] != 'confirmed') {
      return 'Janji konsultasi sudah ditutup.';
    }
    if (_startsAt == null) return 'Jadwal konsultasi belum tersedia.';
    return switch (_timing.state) {
      AppointmentTimeState.upcoming =>
        'Ruang dibuka dalam ${formatCountdown(_timing.msUntilOpen)}',
      AppointmentTimeState.ended => 'Waktu konsultasi sudah berakhir.',
      _ => 'Ruang video siap dibuka.',
    };
  }

  Future<void> _saveNote(String note, bool share) async {
    try {
      await _repository.saveAppointmentNote(
        widget.appointmentId,
        note,
        shareWithPatient: share,
      );
      if (!mounted) return;
      setState(() {
        _appointment = {
          ...?_appointment,
          'doctor_note': note,
          'doctor_note_shared': share,
        };
        _status = share
            ? 'Catatan tersimpan dan dikirim ke pasien.'
            : 'Catatan klinis tersimpan.';
      });
    } catch (error) {
      if (mounted) setState(() => _status = 'Catatan gagal disimpan: $error');
      rethrow;
    }
  }

  Widget _sidePanel() => ConsultationSidePanel(
    complaint: _appointment?['note']?.toString() ?? '',
    doctorNote: _appointment?['doctor_note']?.toString() ?? '',
    noteShared: _appointment?['doctor_note_shared'] == true,
    isDoctorOwner: _isDoctorOwner,
    canWriteNote: ['confirmed', 'completed'].contains(_appointment?['status']),
    onSave: _saveNote,
  );

  /// Layar sempit: panel keluhan & catatan dibuka sebagai sheet agar video tetap lega.
  void _openSidePanelSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) => Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(sheetContext).bottom,
        ),
        child: SizedBox(
          height: MediaQuery.sizeOf(sheetContext).height * 0.7,
          child: _sidePanel(),
        ),
      ),
    );
  }

  String _remainingText() => formatCountdown(_timing.msUntilEnd);

  @override
  void dispose() {
    _clockTimer?.cancel();
    _soapTimer?.cancel();
    _metadataTimer?.cancel();
    _media.removeListener(_onMediaChanged);
    _media.dispose();
    _remainingLabel.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDoctorOwner = _isDoctorOwner;
    final loadingDetails = _appointment == null && _detailError == null;
    final canComplete =
        _isVideo &&
        isDoctorOwner &&
        _appointment?['status'] == 'confirmed' &&
        _timing.state != AppointmentTimeState.upcoming;
    final peerTitle = _appointment == null
        ? 'Konsultasi privat'
        : isDoctorOwner
        ? 'Pasien: ${_appointment!['patient_name'] ?? 'Pasien'}'
        : 'Dokter: ${_appointment!['doctor_name'] ?? 'Dokter'}';
    final wide = MediaQuery.sizeOf(context).width >= 900;

    return Scaffold(
      backgroundColor: AppColors.navy950,
      appBar: HealtyAppBar(
        title: peerTitle,
        actions: [
          if (_appointment != null && !wide)
            IconButton(
              key: const Key('consultation-open-panel'),
              tooltip: 'Keluhan & catatan',
              onPressed: _openSidePanelSheet,
              icon: const Icon(Icons.assignment_outlined),
            ),
        ],
        tone: HeaderTone.dark,
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: _withPanel(
            wide,
            Column(
              children: [
                Expanded(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(22),
                    child: ColoredBox(
                      color: AppColors.navy900,
                      child: Stack(
                        children: [
                          Positioned.fill(
                            child: _media.joined
                                ? VideoView(
                                    controller: _media.remoteVideo,
                                    fit: VideoViewFit.cover,
                                  )
                                : _media.busy || loadingDetails
                                ? const Center(
                                    child: SizedBox(
                                      width: 96,
                                      child: SkeletonBlock(
                                        height: 64,
                                        inverse: true,
                                      ),
                                    ),
                                  )
                                : const Center(
                                    child: Icon(
                                      Icons.video_call_rounded,
                                      color: AppColors.sky300,
                                      size: 68,
                                    ),
                                  ),
                          ),
                          if (_media.joined)
                            Positioned(
                              right: 12,
                              top: 12,
                              width: 116,
                              height: 156,
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(16),
                                child: ColoredBox(
                                  color: AppColors.navy800,
                                  child: VideoView(
                                    controller: _media.localVideo,
                                    fit: VideoViewFit.cover,
                                  ),
                                ),
                              ),
                            ),
                          if (_media.joined &&
                              (_media.expiresAt ?? _expiresAt) != null)
                            Positioned(
                              left: 12,
                              top: 12,
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 6,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.black54,
                                  borderRadius: BorderRadius.circular(20),
                                ),
                                child: ValueListenableBuilder<String>(
                                  valueListenable: _remainingLabel,
                                  builder: (_, remaining, _) => Text(
                                    'Sisa $remaining',
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                if (loadingDetails)
                  Semantics(
                    label: 'Memuat detail janji konsultasi',
                    liveRegion: true,
                    child: const SkeletonBlock(
                      width: 180,
                      height: 12,
                      inverse: true,
                    ),
                  )
                else
                  Text(
                    _status ?? _lobbyStatus(),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: AppColors.sky100),
                  ),
                if (_detailError != null)
                  TextButton(
                    onPressed: _loadMetadata,
                    child: const Text('Muat ulang detail'),
                  ),
                if (_media.joined)
                  Text(
                    _media.peerOnline
                        ? 'Lawan bicara terhubung'
                        : 'Menunggu lawan bicara…',
                    style: const TextStyle(color: AppColors.sky100),
                  ),
                if (_media.joined)
                  TextButton.icon(
                    onPressed: isDoctorOwner ? _showSessionSoaps : _sendSoap,
                    icon: const Icon(Icons.description_outlined),
                    label: Text(
                      isDoctorOwner
                          ? 'SOAP pasien (${_sessionSoaps.length})'
                          : 'Kirim SOAP',
                    ),
                  ),
                const SizedBox(height: 16),
                if (!_media.joined)
                  FilledButton.icon(
                    onPressed: _media.busy || !_canJoin ? null : _media.join,
                    icon: const Icon(Icons.video_call_rounded),
                    label: SkeletonLabel('Masuk konsultasi', busy: _media.busy),
                  ),
                if (_media.busy && !_media.joined)
                  TextButton(
                    onPressed: () => _media.leave(
                      reason: 'Masuk ke ruang video dibatalkan.',
                    ),
                    child: const Text('Batal masuk'),
                  ),
                if (_media.joined)
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      IconButton.filledTonal(
                        onPressed: _media.toggleCamera,
                        tooltip: _media.cameraEnabled
                            ? 'Matikan kamera'
                            : 'Nyalakan kamera',
                        icon: Icon(
                          _media.cameraEnabled
                              ? Icons.videocam_rounded
                              : Icons.videocam_off_rounded,
                        ),
                      ),
                      const SizedBox(width: 10),
                      IconButton.filledTonal(
                        onPressed: _media.toggleMicrophone,
                        tooltip: _media.microphoneEnabled
                            ? 'Bisukan'
                            : 'Nyalakan mikrofon',
                        icon: Icon(
                          _media.microphoneEnabled
                              ? Icons.mic_rounded
                              : Icons.mic_off_rounded,
                        ),
                      ),
                      const SizedBox(width: 10),
                      FilledButton.icon(
                        onPressed: () => unawaited(_media.leave()),
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.rose600,
                        ),
                        icon: const Icon(Icons.call_end_rounded),
                        label: const Text('Keluar'),
                      ),
                    ],
                  ),
                if (canComplete)
                  TextButton(
                    onPressed: _completing ? null : _complete,
                    child: const Text('Tandai konsultasi selesai'),
                  ),
                const SizedBox(height: 12),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// Layar lebar: video di kiri, keluhan & catatan di kanan agar dokter bisa menelepon sambil mencatat.
  Widget _withPanel(bool wide, Widget call) {
    if (!wide || _appointment == null) return call;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(child: call),
        const SizedBox(width: 16),
        SizedBox(
          width: 380,
          child: Material(
            color: Colors.white,
            borderRadius: BorderRadius.circular(22),
            clipBehavior: Clip.antiAlias,
            child: _sidePanel(),
          ),
        ),
      ],
    );
  }
}
