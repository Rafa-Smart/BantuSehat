import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/doctor_handshake_entity.dart';
import '../../domain/entities/reminder_entity.dart';
import '../../domain/usecases/auto_convert_handshake_prescriptions_usecase.dart';
import '../../domain/usecases/get_doctor_handshake_status_usecase.dart';

class DoctorHandshakeDialog extends StatefulWidget {
  final DoctorHandshakeSessionEntity session;
  final String patientId;
  final GetDoctorHandshakeStatusUseCase statusUseCase;
  final AutoConvertHandshakePrescriptionsUseCase autoConvertUseCase;
  final void Function(
    DoctorHandshakeStatusEntity status,
    List<ReminderEntity> createdReminders,
  )?
  onCompleted;
  final Duration pollInterval;
  final bool autoDismissOnCompletion;

  const DoctorHandshakeDialog({
    super.key,
    required this.session,
    required this.patientId,
    required this.statusUseCase,
    required this.autoConvertUseCase,
    this.onCompleted,
    this.pollInterval = const Duration(seconds: 3),
    this.autoDismissOnCompletion = true,
  });

  @override
  State<DoctorHandshakeDialog> createState() => _DoctorHandshakeDialogState();
}

class _DoctorHandshakeDialogState extends State<DoctorHandshakeDialog> {
  late int _remainingSeconds;
  Timer? _countdownTimer;
  Timer? _pollTimer;
  bool _isPolling = false;
  String _currentStatus = 'pending';
  bool _isExpired = false;
  bool _isSuccess = false;
  DoctorHandshakeStatusEntity? _completedStatus;

  @override
  void initState() {
    super.initState();
    _remainingSeconds = widget.session.remainingSeconds;
    _currentStatus = widget.session.status;
    _startCountdown();
    _startPolling();
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _pollTimer?.cancel();
    super.dispose();
  }

  void _startCountdown() {
    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_remainingSeconds <= 1) {
        setState(() {
          _remainingSeconds = 0;
          _isExpired = true;
          _currentStatus = 'expired';
        });
        timer.cancel();
        _pollTimer?.cancel();
      } else {
        setState(() {
          _remainingSeconds--;
        });
      }
    });
  }

  void _startPolling() {
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(widget.pollInterval, (_) => _pollStatus());
  }

  Future<void> _pollStatus() async {
    if (_isPolling || _isExpired || _isSuccess || !mounted) return;
    _isPolling = true;

    try {
      final status = await widget.statusUseCase.execute(
        handshakeId: widget.session.handshakeId,
      );

      if (!mounted) return;

      if (status.status != _currentStatus) {
        setState(() {
          _currentStatus = status.status;
        });
      }

      if (status.isExpired) {
        setState(() {
          _isExpired = true;
          _currentStatus = 'expired';
        });
        _countdownTimer?.cancel();
        _pollTimer?.cancel();
        return;
      }

      if (status.isCompleted) {
        _countdownTimer?.cancel();
        _pollTimer?.cancel();

        List<ReminderEntity> created = [];
        if (status.prescribedMedications.isNotEmpty) {
          created = await widget.autoConvertUseCase.execute(
            patientId: widget.patientId,
            prescriptions: status.prescribedMedications,
          );
        }

        if (!mounted) return;

        setState(() {
          _isSuccess = true;
          _currentStatus = 'completed';
          _completedStatus = status;
        });

        HapticFeedback.heavyImpact();
        widget.onCompleted?.call(status, created);

        if (widget.autoDismissOnCompletion) {
          await Future.delayed(const Duration(milliseconds: 1400));
          if (mounted && Navigator.canPop(context)) {
            Navigator.of(context).pop();
          }
        }
      }
    } catch (_) {
      // Polling is best-effort and silent to prevent blocking UI
    } finally {
      _isPolling = false;
    }
  }

  String _formatTimer(int seconds) {
    final m = (seconds ~/ 60).toString().padLeft(2, '0');
    final s = (seconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  Future<void> _copyPinToClipboard() async {
    await Clipboard.setData(ClipboardData(text: widget.session.pin));
    HapticFeedback.lightImpact();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('PIN 4-digit berhasil disalin.'),
        duration: Duration(seconds: 2),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final formattedPin = widget.session.pin.split('').join('  ');

    return Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
      child: FrostedGlassCard(
        enableDoubleBezel: !highContrast,
        backgroundColor: highContrast ? Colors.white : AppColors.surfacePure,
        padding: const EdgeInsets.all(22),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _buildHeader(highContrast),
              const SizedBox(height: 18),
              if (_isSuccess) ...[
                _buildSuccessContent(highContrast),
              ] else if (_isExpired) ...[
                _buildExpiredContent(highContrast),
              ] else ...[
                _buildActiveContent(formattedPin, highContrast),
              ],
              const SizedBox(height: 20),
              _buildFooterActions(highContrast),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(bool highContrast) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: highContrast
                    ? AppColors.textMain
                    : AppColors.sky500.withValues(alpha: 0.15),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.handshake_rounded,
                size: 20,
                color: highContrast ? Colors.white : AppColors.navy800,
              ),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'DOKTER HANDSHAKE',
                  style: AppTypography.eyebrow.copyWith(
                    fontSize: 9,
                    letterSpacing: 1.5,
                    color: highContrast
                        ? AppColors.textMain
                        : const Color(0xFF7193A4),
                  ),
                ),
                Text(
                  'Tunjukkan ke Dokter',
                  style: AppTypography.heading2.copyWith(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textMain,
                  ),
                ),
              ],
            ),
          ],
        ),
        IconButton(
          tooltip: 'Tutup',
          icon: Icon(
            Icons.close_rounded,
            color: highContrast ? AppColors.textMain : AppColors.textMuted,
          ),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ],
    );
  }

  Widget _buildActiveContent(String formattedPin, bool highContrast) {
    return Column(
      children: [
        Text(
          'Tunjukkan QR ini kepada tenaga kesehatan untuk membuka ringkasan yang Anda pilih untuk dibagikan.',
          textAlign: TextAlign.center,
          style: AppTypography.bodySmall.copyWith(
            color: highContrast ? AppColors.textMain : AppColors.textMuted,
            fontSize: 12,
          ),
        ),
        const SizedBox(height: 16),
        // High-contrast QR Container
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
              width: highContrast ? 2 : 1,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.06),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Semantics(
            label: 'QR Code untuk autentikasi dokter di faskes',
            child: QrImageView(
              data: widget.session.webReviewUrl,
              version: QrVersions.auto,
              size: 170,
              backgroundColor: Colors.white,
              padding: EdgeInsets.zero,
            ),
          ),
        ),
        const SizedBox(height: 16),
        // PIN container
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
          decoration: BoxDecoration(
            color: highContrast ? Colors.white : AppColors.sky100,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
              width: highContrast ? 2 : 1,
            ),
          ),
          child: Column(
            children: [
              Text(
                'ATAU KETIK 4-DIGIT PIN INI',
                style: AppTypography.eyebrow.copyWith(
                  fontSize: 10,
                  letterSpacing: 1.2,
                  color: highContrast ? AppColors.textMain : AppColors.navy800,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 6),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Semantics(
                    label: 'Kode PIN empat digit: ${widget.session.pin}',
                    child: Text(
                      formattedPin,
                      style: TextStyle(
                        fontSize: 34,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 4,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.navy800,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton(
                    tooltip: 'Salin PIN',
                    icon: const Icon(Icons.copy_rounded, size: 20),
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    onPressed: _copyPinToClipboard,
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        // Status indicator & countdown timer
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            _buildStatusBadge(highContrast),
            Row(
              children: [
                Icon(
                  Icons.timer_outlined,
                  size: 16,
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                ),
                const SizedBox(width: 4),
                Text(
                  _formatTimer(_remainingSeconds),
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: _remainingSeconds < 60
                        ? AppColors.rose500
                        : (highContrast
                              ? AppColors.textMain
                              : AppColors.navy800),
                    fontFamily: 'monospace',
                  ),
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildStatusBadge(bool highContrast) {
    if (_currentStatus == 'claimed') {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: highContrast ? Colors.white : AppColors.sky200,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: highContrast ? AppColors.textMain : AppColors.navy800,
            width: 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox.square(
              dimension: 10,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: highContrast ? AppColors.textMain : AppColors.navy800,
              ),
            ),
            const SizedBox(width: 6),
            Text(
              'Dokter memeriksa…',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: highContrast ? AppColors.textMain : AppColors.navy800,
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : AppColors.sky100,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: 1,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 7,
            height: 7,
            decoration: const BoxDecoration(
              color: Colors.amber,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 6),
          Text(
            'Menunggu dokter…',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w500,
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSuccessContent(bool highContrast) {
    final rxCount = _completedStatus?.prescribedMedications.length ?? 0;
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.green.withValues(alpha: 0.15),
            shape: BoxShape.circle,
          ),
          child: const Icon(
            Icons.check_circle_rounded,
            color: Colors.green,
            size: 48,
          ),
        ),
        const SizedBox(height: 14),
        Text(
          'Pemeriksaan Selesai!',
          style: AppTypography.heading2.copyWith(
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: AppColors.textMain,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          'Dokter telah memverifikasi rekam medis Anda.',
          textAlign: TextAlign.center,
          style: AppTypography.bodySmall.copyWith(
            color: highContrast ? AppColors.textMain : AppColors.textMuted,
          ),
        ),
        if (rxCount > 0) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: highContrast ? Colors.white : AppColors.sky100,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: highContrast ? AppColors.textMain : AppColors.sky200,
              ),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.alarm_on_rounded,
                  color: Colors.green,
                  size: 22,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    '$rxCount resep obat disahkan & alarm otomatis terpasang!',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.navy800,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
        if (_completedStatus?.doctorNotes != null &&
            _completedStatus!.doctorNotes!.isNotEmpty) ...[
          const SizedBox(height: 10),
          Text(
            'Catatan dokter: "${_completedStatus!.doctorNotes}"',
            style: const TextStyle(
              fontSize: 12,
              fontStyle: FontStyle.italic,
              color: AppColors.textMuted,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ],
    );
  }

  Widget _buildExpiredContent(bool highContrast) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.rose500.withValues(alpha: 0.15),
            shape: BoxShape.circle,
          ),
          child: const Icon(
            Icons.timer_off_rounded,
            color: AppColors.rose500,
            size: 44,
          ),
        ),
        const SizedBox(height: 12),
        Text(
          'Sesi Telah Berakhir',
          style: AppTypography.heading2.copyWith(
            fontSize: 17,
            fontWeight: FontWeight.w700,
            color: AppColors.textMain,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          'Batas waktu 10 menit telah habis demi keamanan privasi Anda. Silakan buka sesi baru bila masih di ruang periksa.',
          textAlign: TextAlign.center,
          style: AppTypography.bodySmall.copyWith(
            color: highContrast ? AppColors.textMain : AppColors.textMuted,
          ),
        ),
      ],
    );
  }

  Widget _buildFooterActions(bool highContrast) {
    return SizedBox(
      width: double.infinity,
      child: OutlinedButton(
        onPressed: () => Navigator.of(context).pop(),
        style: OutlinedButton.styleFrom(
          foregroundColor: highContrast
              ? AppColors.textMain
              : AppColors.navy800,
          side: BorderSide(
            color: highContrast ? AppColors.textMain : AppColors.navy800,
            width: highContrast ? 1.5 : 1,
          ),
          shape: RoundedRectangle64(borderRadius: BorderRadius.circular(12)),
          padding: const EdgeInsets.symmetric(vertical: 12),
        ),
        child: Text(_isSuccess ? 'Tutup & Kembali' : 'Tutup Sesi'),
      ),
    );
  }
}

class RoundedRectangle64 extends OutlinedBorder {
  final BorderRadius borderRadius;

  const RoundedRectangle64({this.borderRadius = BorderRadius.zero});

  @override
  OutlinedBorder copyWith({BorderSide? side}) => this;

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) {
    return Path()..addRRect(borderRadius.toRRect(rect).deflate(side.width));
  }

  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) {
    return Path()..addRRect(borderRadius.toRRect(rect));
  }

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {
    final paint = side.toPaint();
    canvas.drawRRect(borderRadius.toRRect(rect), paint);
  }

  @override
  ShapeBorder scale(double t) => this;
}
