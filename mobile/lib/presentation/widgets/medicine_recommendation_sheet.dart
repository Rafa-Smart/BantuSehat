import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/di/service_locator.dart';
import '../../domain/entities/medicine_recommendation_entity.dart';
import '../../domain/usecases/recommend_medicines_usecase.dart';
import '../screens/medicine_detail_screen.dart';
import '../state/healty_app_state.dart';

/// Panel rekomendasi obat: tanpa dosis, tiap butir punya bukti, dan produk BPOM yang masih berlaku.
class MedicineRecommendationSheet extends StatefulWidget {
  const MedicineRecommendationSheet({
    super.key,
    required this.appState,
    required this.question,
    required this.onRemind,
    this.useCase,
  });

  final HealtyAppState appState;
  final String question;

  /// Dipanggil setelah panel tertutup; pemanggil membuka popup pengingat dengan nama obat.
  final ValueChanged<String> onRemind;
  final RecommendMedicinesUseCase? useCase;

  static Future<void> show(
    BuildContext context, {
    required HealtyAppState appState,
    required String question,
    required ValueChanged<String> onRemind,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => MedicineRecommendationSheet(
        appState: appState,
        question: question,
        onRemind: onRemind,
      ),
    );
  }

  @override
  State<MedicineRecommendationSheet> createState() =>
      _MedicineRecommendationSheetState();
}

const _statusNotices = {
  'blocked': 'Untuk kondisi ini rekomendasi obat tidak ditampilkan. Segera hubungi tenaga kesehatan. Dalam keadaan darurat, hubungi 119 (tekan 8).',
  'no_evidence': 'Belum ada rujukan klinis yang cukup untuk merekomendasikan obat. Tanyakan langsung ke apoteker atau dokter.',
  'catalog_unavailable':
      'Katalog BPOM sedang tidak tersedia. Coba lagi beberapa saat lagi.',
};

class _MedicineRecommendationSheetState
    extends State<MedicineRecommendationSheet> {
  late final Future<MedicineRecommendationEntity> _future;

  @override
  void initState() {
    super.initState();
    final useCase =
        widget.useCase ?? ServiceLocator.recommendMedicinesUseCase();
    _future = useCase.execute(widget.question);
  }

  void _openDetail(RecommendedProductEntity product) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => MedicineDetailScreen(
          appState: widget.appState,
          productRef: product.bpomRef,
          onReminder: (_) {},
          onVerify: (uri) =>
              launchUrl(uri, mode: LaunchMode.externalApplication),
        ),
      ),
    );
  }

  void _remind(String name) {
    Navigator.of(context).pop();
    widget.onRemind(name);
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Rekomendasi obat',
              style: Theme.of(context).textTheme.titleMedium
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 2),
            const Text(
              'Dari rujukan klinis dan katalog BPOM. Bukan resep.',
              style: TextStyle(fontSize: 11, color: Colors.black54),
            ),
            const SizedBox(height: 12),
            Flexible(
              child: SingleChildScrollView(
                child: FutureBuilder<MedicineRecommendationEntity>(
                  future: _future,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState != ConnectionState.done) {
                      return const Padding(
                        padding: EdgeInsets.symmetric(vertical: 24),
                        child: Center(child: CircularProgressIndicator()),
                      );
                    }
                    if (snapshot.hasError) {
                      return const Text(
                        'Rekomendasi obat belum dapat dimuat. Coba lagi nanti.',
                        style: TextStyle(color: Color(0xFFB91C1C)),
                      );
                    }
                    return _results(snapshot.data!);
                  },
                ),
              ),
            ),
            const Divider(height: 24),
            const Text(
              'Rekomendasi ini tidak memuat dosis dan bukan resep. Ikuti petunjuk pada kemasan, dan tanyakan apoteker atau dokter sebelum mengonsumsi.',
              style: TextStyle(fontSize: 11, color: Colors.black54),
            ),
          ],
        ),
      ),
    );
  }

  Widget _results(MedicineRecommendationEntity result) {
    if (result.status != 'ok') {
      return Text(
        _statusNotices[result.status] ?? 'Rekomendasi obat belum tersedia.',
      );
    }
    if (result.recommendations.isEmpty) {
      return const Text(
        'Tidak ada obat yang lolos verifikasi rujukan dan registrasi BPOM untuk pertanyaan ini.',
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final medicine in result.recommendations) _card(medicine),
      ],
    );
  }

  Widget _card(RecommendedMedicineEntity medicine) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FCFF),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFBAE6FD)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                medicine.matchedName,
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
              if (medicine.requiresPrescription)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFEF3C7),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Text(
                    'Resep dokter · hanya informasi',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF92400E),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(medicine.rationale, style: const TextStyle(fontSize: 12)),
          const SizedBox(height: 6),
          Text(
            '“${medicine.evidenceQuote}”',
            style: const TextStyle(
              fontSize: 11,
              fontStyle: FontStyle.italic,
              color: Colors.black87,
            ),
          ),
          TextButton(
            style: TextButton.styleFrom(
              padding: EdgeInsets.zero,
              minimumSize: const Size(0, 28),
            ),
            onPressed: () => launchUrl(
              Uri.parse(medicine.evidenceSourceUrl),
              mode: LaunchMode.externalApplication,
            ),
            child: Text(
              medicine.evidenceSourceTitle,
              style: const TextStyle(fontSize: 11),
            ),
          ),
          for (final product in medicine.products)
            InkWell(
              onTap: () => _openDetail(product),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Text(
                  product.registrationExpiresAt == null
                      ? product.name
                      : '${product.name} · registrasi s.d. ${product.registrationExpiresAt}',
                  style: const TextStyle(
                    fontSize: 11,
                    color: Color(0xFF0E7490),
                    decoration: TextDecoration.underline,
                  ),
                ),
              ),
            ),
          const SizedBox(height: 6),
          FilledButton.icon(
            onPressed: () => _remind(medicine.matchedName),
            icon: const Icon(Icons.alarm_add_rounded, size: 16),
            label: const Text('Buat pengingat', style: TextStyle(fontSize: 12)),
          ),
        ],
      ),
    );
  }
}
