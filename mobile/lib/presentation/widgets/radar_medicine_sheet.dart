import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/medicine_entity.dart';
import '../state/healty_app_state.dart';

/// Bottom-sheet in-context Radar Obat untuk Chat AI Mobile
/// (Paritas RadarMedicineDrawer di Web).
class RadarMedicineSheet extends StatefulWidget {
  final HealtyAppState appState;
  final String initialQuery;

  const RadarMedicineSheet({
    super.key,
    required this.appState,
    required this.initialQuery,
  });

  static Future<void> show(
    BuildContext context, {
    required HealtyAppState appState,
    required String medicineName,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => RadarMedicineSheet(
        appState: appState,
        initialQuery: medicineName,
      ),
    );
  }

  @override
  State<RadarMedicineSheet> createState() => _RadarMedicineSheetState();
}

class _RadarMedicineSheetState extends State<RadarMedicineSheet> {
  late final TextEditingController _queryController;

  @override
  void initState() {
    super.initState();
    _queryController = TextEditingController(text: widget.initialQuery);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        widget.appState.searchMedicines(widget.initialQuery);
      }
    });
  }

  @override
  void dispose() {
    _queryController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.appState,
      builder: (context, _) {
        final isLoading = widget.appState.isSearchingMedicines;
        final results = widget.appState.searchedMedicines;

        return SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              16,
              14,
              16,
              16 + MediaQuery.of(context).viewInsets.bottom,
            ),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxHeight: MediaQuery.of(context).size.height * 0.72,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: const Color(0xFFCBD5E1),
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      const Icon(
                        Icons.medication_outlined,
                        color: AppColors.sky500,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Radar Obat & Apotek (BPOM)',
                          style: AppTypography.titleMedium.copyWith(
                            color: AppColors.navy800,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      IconButton(
                        tooltip: 'Tutup',
                        onPressed: () => Navigator.of(context).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _queryController,
                          decoration: InputDecoration(
                            hintText: 'Cari nama obat BPOM...',
                            isDense: true,
                            filled: true,
                            fillColor: const Color(0xFFF8FAFC),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                          onSubmitted: (q) {
                            if (q.trim().isNotEmpty) {
                              widget.appState.searchMedicines(q.trim());
                            }
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        onPressed: isLoading
                            ? null
                            : () {
                                final q = _queryController.text.trim();
                                if (q.isNotEmpty) {
                                  widget.appState.searchMedicines(q);
                                }
                              },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.sky500,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: const Text('Cari'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Flexible(
                    child: isLoading
                        ? const Padding(
                            padding: EdgeInsets.symmetric(vertical: 28),
                            child: Center(
                              child: CircularProgressIndicator(
                                color: AppColors.sky500,
                              ),
                            ),
                          )
                        : results.isEmpty
                            ? const Padding(
                                padding: EdgeInsets.symmetric(vertical: 24),
                                child: Text(
                                  'Belum ada hasil obat yang cocok. Coba kata kunci generik (misal Parasetamol, Antasida) atau buka peta apotek terdekat.',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 13,
                                    color: Color(0xFF64748B),
                                  ),
                                ),
                              )
                            : ListView.separated(
                                shrinkWrap: true,
                                itemCount: results.length,
                                separatorBuilder: (_, _) =>
                                    const SizedBox(height: 8),
                                itemBuilder: (_, index) =>
                                    _buildMedicineTile(results[index]),
                              ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: () {
                      Navigator.of(context).pop();
                      widget.appState.setTabIndex(3);
                    },
                    icon: const Icon(Icons.map_outlined, size: 18),
                    label: const Text('Buka Peta Apotek & Faskes Terdekat'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.navy800,
                      side: const BorderSide(color: Color(0xFFBAE6FD)),
                      minimumSize: const Size.fromHeight(44),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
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

  Widget _buildMedicineTile(MedicineEntity med) {
    final brands = med.brandNames.take(3).join(', ');
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  med.genericName,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Flexible(
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFE0F2FE),
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Text(
                    med.drugClass.displayName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0369A1),
                    ),
                  ),
                ),
              ),
            ],
          ),
          if (brands.isNotEmpty) ...[
            const SizedBox(height: 2),
            Text(
              'Merek: $brands',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: Color(0xFF0369A1),
              ),
            ),
          ],
          if (med.indication.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              med.indication,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 12,
                color: Color(0xFF475569),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
