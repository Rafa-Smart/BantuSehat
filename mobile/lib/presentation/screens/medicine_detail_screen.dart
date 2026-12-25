import 'package:flutter/material.dart';

import '../widgets/healty_app_bar.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/medicine_entity.dart';
import '../state/healty_app_state.dart';

const _disclaimer =
    'Halaman ini hanya memuat registrasi produk dari Cek BPOM. Indikasi dan dosis mengikuti label kemasan atau anjuran apoteker dan dokter.';

/// Detail satu produk dari katalog live Cek BPOM (tanpa dosis; data registrasi saja).
class MedicineDetailScreen extends StatefulWidget {
  const MedicineDetailScreen({
    super.key,
    required this.appState,
    required this.productRef,
    required this.onReminder,
    required this.onVerify,
  });

  final HealtyAppState appState;
  final String productRef;
  final ValueChanged<MedicineEntity> onReminder;
  final ValueChanged<Uri> onVerify;

  @override
  State<MedicineDetailScreen> createState() => _MedicineDetailScreenState();
}

class _MedicineDetailScreenState extends State<MedicineDetailScreen> {
  late final Future<MedicineEntity?> _detail = widget.appState
      .loadMedicineDetail(widget.productRef);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const HealtyAppBar(title: 'Detail Obat BPOM'),
      body: FutureBuilder<MedicineEntity?>(
        future: _detail,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return _MessagePanel(
              message: 'Detail obat tidak dapat dimuat. Coba lagi nanti.',
            );
          }
          final med = snapshot.data;
          if (med == null) {
            return _MessagePanel(
              message: 'Produk tidak ditemukan atau izin edarnya sudah tidak berlaku.',
            );
          }
          return _MedicineDetailBody(
            med: med,
            onReminder: () => widget.onReminder(med),
            onVerify: widget.onVerify,
          );
        },
      ),
    );
  }
}

class _MedicineDetailBody extends StatelessWidget {
  const _MedicineDetailBody({
    required this.med,
    required this.onReminder,
    required this.onVerify,
  });

  final MedicineEntity med;
  final VoidCallback onReminder;
  final ValueChanged<Uri> onVerify;

  @override
  Widget build(BuildContext context) {
    final verificationUri = med.bpomVerificationUri;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(med.genericName, style: AppTypography.titleMedium),
        const SizedBox(height: 4),
        Text(
          'Merk: ${med.brandNamesFormatted}',
          style: AppTypography.bodySmall.copyWith(color: AppColors.textMuted),
        ),
        const SizedBox(height: 10),
        Text(
          med.drugClass.displayName,
          style: AppTypography.caption.copyWith(fontWeight: FontWeight.w700),
        ),
        if (med.isPrescriptionRequired) ...[
          const SizedBox(height: 10),
          Text(
            'Obat ini wajib resep dokter. Konsultasikan dengan dokter sebelum menggunakannya.',
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.rose500,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
        const SizedBox(height: 14),
        _Fact(
          label: 'Nomor Izin Edar (NIE)',
          value: med.bpomRegistrationNumber ?? '-',
        ),
        _Fact(
          label: 'Izin edar berlaku s/d',
          value: med.registrationExpiresAt ?? '-',
        ),
        _Fact(
          label: 'Resep',
          value: med.isPrescriptionRequired
              ? 'Wajib resep dokter'
              : 'Tanpa resep dokter',
        ),
        if (med.warnings?.trim().isNotEmpty == true) ...[
          const SizedBox(height: 10),
          Text(med.warnings!.trim(), style: AppTypography.bodySmall),
        ],
        const SizedBox(height: 10),
        Text(
          _disclaimer,
          style: AppTypography.caption.copyWith(color: AppColors.textMuted),
        ),
        const SizedBox(height: 16),
        ElevatedButton.icon(
          style: ElevatedButton.styleFrom(
            minimumSize: const Size(0, 48),
            backgroundColor: AppColors.navy800,
            foregroundColor: Colors.white,
          ),
          icon: const Icon(Icons.alarm_add_rounded, size: 18),
          label: const Text('Buat pengingat minum'),
          onPressed: onReminder,
        ),
        if (verificationUri != null) ...[
          const SizedBox(height: 8),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(minimumSize: const Size(0, 48)),
            icon: const Icon(Icons.verified_outlined, size: 18),
            label: const Text('Cek izin edar BPOM'),
            onPressed: () => onVerify(verificationUri),
          ),
        ],
      ],
    );
  }
}

class _Fact extends StatelessWidget {
  const _Fact({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: AppTypography.caption.copyWith(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w700,
            ),
          ),
          Text(value, style: AppTypography.bodySmall),
        ],
      ),
    );
  }
}

class _MessagePanel extends StatelessWidget {
  const _MessagePanel({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Text(
          message,
          textAlign: TextAlign.center,
          style: AppTypography.bodySmall,
        ),
      ),
    );
  }
}
