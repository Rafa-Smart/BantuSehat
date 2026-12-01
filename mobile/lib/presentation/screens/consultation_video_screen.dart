import 'dart:async';

import 'package:daily_flutter/daily_flutter.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../state/healty_app_state.dart';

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
  late final ICommunityRepository _repository;
  final VideoViewController _localVideo = VideoViewController();
  final VideoViewController _remoteVideo = VideoViewController();
  CallClient? _call;
  StreamSubscription<Event>? _events;
  bool _joining = false;
  bool _joined = false;
  bool _cameraEnabled = true;
  bool _microphoneEnabled = true;
  String _status =
      'Ruang tersedia lima menit sebelum jadwal yang telah dikonfirmasi.';

  @override
  void initState() {
    super.initState();
    _repository = widget.appState.communityRepository;
  }

  Future<void> _refreshTracks() async {
    final call = _call;
    if (call == null) return;
    await _localVideo.setTrack(call.participants.local.media?.camera.track);
    final remote = call.participants.remote.values;
    await _remoteVideo.setTrack(
      remote.isEmpty ? null : remote.first.media?.camera.track,
    );
    if (mounted) setState(() {});
  }

  static const _videoCallChannel = MethodChannel('id.healty.mobile/video_call');

  Future<bool> _ensureCallPermissions() async {
    try {
      final granted = await _videoCallChannel.invokeMethod<bool>(
        'requestCallPermissions',
      );
      return granted ?? true;
    } on MissingPluginException {
      return true;
    }
  }

  Future<void> _join() async {
    if (_joining || _joined) return;
    setState(() {
      _joining = true;
      _status = 'Memeriksa izin kamera dan mikrofon…';
    });
    try {
      final permitted = await _ensureCallPermissions();
      if (!permitted) {
        if (mounted) {
          setState(() {
            _status =
                'Izin kamera dan mikrofon diperlukan untuk konsultasi video. Aktifkan di Pengaturan aplikasi lalu coba lagi.';
          });
        }
        return;
      }
      if (mounted) {
        setState(() => _status = 'Membuka ruang video…');
      }
      final credentials = await _repository.joinAppointment(
        widget.appointmentId,
      );
      final url = Uri.parse(credentials['room_url'] as String);
      final token = credentials['token'] as String;
      final call = await CallClient.create();
      _call = call;
      _events = call.events.listen((_) {
        unawaited(_refreshTracks());
      });
      await call.join(url: url, token: token);
      await _refreshTracks();
      if (mounted) {
        setState(() {
          _joined = true;
          _status = 'Konsultasi terhubung.';
        });
      }
    } catch (error) {
      await _cleanupCall();
      if (mounted) setState(() => _status = 'Tidak dapat masuk: $error');
    } finally {
      if (mounted) setState(() => _joining = false);
    }
  }

  Future<void> _cleanupCall() async {
    await _events?.cancel();
    _events = null;
    final call = _call;
    _call = null;
    if (call != null) {
      try {
        await call.leave();
      } catch (_) {}
      await call.dispose();
    }
    if (mounted) {
      await _localVideo.setTrack(null);
      await _remoteVideo.setTrack(null);
    }
  }

  Future<void> _leave() async {
    await _cleanupCall();
    if (mounted) {
      setState(() {
        _joined = false;
        _status = 'Panggilan selesai.';
      });
    }
  }

  Future<void> _toggleCamera() async {
    final call = _call;
    if (call == null) return;
    try {
      await call.updateInputs(
        inputs: InputSettingsUpdate.set(
          camera: CameraInputSettingsUpdate.set(
            isEnabled: BoolUpdate.set(!_cameraEnabled),
          ),
        ),
      );
      if (mounted) setState(() => _cameraEnabled = !_cameraEnabled);
    } catch (error) {
      if (mounted) setState(() => _status = 'Kamera gagal diubah: $error');
    }
  }

  Future<void> _toggleMicrophone() async {
    final call = _call;
    if (call == null) return;
    try {
      await call.updateInputs(
        inputs: InputSettingsUpdate.set(
          microphone: MicrophoneInputSettingsUpdate.set(
            isEnabled: BoolUpdate.set(!_microphoneEnabled),
          ),
        ),
      );
      if (mounted) setState(() => _microphoneEnabled = !_microphoneEnabled);
    } catch (error) {
      if (mounted) setState(() => _status = 'Mikrofon gagal diubah: $error');
    }
  }

  @override
  void dispose() {
    final events = _events;
    if (events != null) unawaited(events.cancel());
    final call = _call;
    _call = null;
    if (call != null) {
      unawaited(() async {
        try {
          await call.leave();
        } catch (_) {}
        await call.dispose();
      }());
    }
    _localVideo.dispose();
    _remoteVideo.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppColors.navy950,
    appBar: AppBar(
      title: const Text('Konsultasi privat'),
      backgroundColor: AppColors.navy900,
      foregroundColor: Colors.white,
    ),
    body: SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Expanded(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(22),
                child: ColoredBox(
                  color: AppColors.navy900,
                  child: Stack(
                    children: [
                      Positioned.fill(
                        child: _joined
                            ? VideoView(
                                controller: _remoteVideo,
                                fit: VideoViewFit.cover,
                              )
                            : const Center(
                                child: Icon(
                                  Icons.video_call_rounded,
                                  color: AppColors.sky300,
                                  size: 68,
                                ),
                              ),
                      ),
                      if (_joined)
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
                                controller: _localVideo,
                                fit: VideoViewFit.cover,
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
            Text(
              _status,
              textAlign: TextAlign.center,
              style: const TextStyle(color: AppColors.sky100),
            ),
            const SizedBox(height: 16),
            if (!_joined)
              FilledButton.icon(
                onPressed: _joining ? null : _join,
                icon: const Icon(Icons.video_call_rounded),
                label: Text(_joining ? 'Menghubungkan…' : 'Masuk video'),
              ),
            if (_joined)
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  IconButton.filledTonal(
                    onPressed: _toggleCamera,
                    tooltip: _cameraEnabled
                        ? 'Matikan kamera'
                        : 'Nyalakan kamera',
                    icon: Icon(
                      _cameraEnabled
                          ? Icons.videocam_rounded
                          : Icons.videocam_off_rounded,
                    ),
                  ),
                  const SizedBox(width: 10),
                  IconButton.filledTonal(
                    onPressed: _toggleMicrophone,
                    tooltip: _microphoneEnabled
                        ? 'Bisukan'
                        : 'Nyalakan mikrofon',
                    icon: Icon(
                      _microphoneEnabled
                          ? Icons.mic_rounded
                          : Icons.mic_off_rounded,
                    ),
                  ),
                  const SizedBox(width: 10),
                  FilledButton.icon(
                    onPressed: _leave,
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.rose600,
                    ),
                    icon: const Icon(Icons.call_end_rounded),
                    label: const Text('Akhiri'),
                  ),
                ],
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    ),
  );
}
