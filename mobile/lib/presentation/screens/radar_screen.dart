import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/facility_entity.dart';
import '../../domain/entities/medicine_entity.dart';
import '../state/healty_app_state.dart';

class RadarScreen extends StatefulWidget {
  final HealtyAppState appState;

  const RadarScreen({super.key, required this.appState});

  @override
  State<RadarScreen> createState() => _RadarScreenState();
}

class _RadarScreenState extends State<RadarScreen> {
  int _activeSegment = 0; // 0: Radar Faskes, 1: Direktori Obat BPOM
  String? _selectedFacilityFilter;
  String? _selectedDrugClassFilter;
  final TextEditingController _medicineSearchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && widget.appState.radarResult == null && !widget.appState.isLoadingRadar) {
        widget.appState.loadRadarNearby();
      }
    });
  }

  @override
  void dispose() {
    _medicineSearchController.dispose();
    super.dispose();
  }

  Future<void> _openMaps(String? url) async {
    if (url == null || url.isEmpty) return;
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  Future<void> _makeCall(String? phone) async {
    if (phone == null || phone.isEmpty) return;
    final uri = Uri.parse('tel:$phone');
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }

  void _showBpomGuardDialog(MedicineEntity med) {
    HapticFeedback.heavyImpact();
    showDialog(
      context: context,
      builder: (ctx) {
        return AlertDialog(
          backgroundColor: AppColors.darkSurface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: const BorderSide(color: AppColors.rose500, width: 1.5),
          ),
          title: Row(
            children: [
              const Icon(Icons.shield_rounded, color: AppColors.rose500, size: 24),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'BPOM Prescription Guard',
                  style: AppTypography.heading2.copyWith(fontSize: 16, color: AppColors.rose500),
                ),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                med.genericName,
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 16),
              ),
              const SizedBox(height: 4),
              Text(
                'Golongan: ${med.drugClass.displayName}',
                style: const TextStyle(color: Colors.orangeAccent, fontSize: 12, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.rose500.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Text(
                  '⚠️ PERINGATAN REGULASI BPOM & PERMENKES:\n'
                  'Obat Keras (Daftar G) HANYA dapat diserahkan dengan Resep Dokter asli. Penjualan bebas secara online dilarang demi mencegah resistensi antibiotik & intoksikasi obat.',
                  style: TextStyle(color: Colors.white, fontSize: 11, height: 1.4),
                ),
              ),
              if (med.warnings != null) ...[
                const SizedBox(height: 10),
                Text(
                  'Peringatan: ${med.warnings}',
                  style: const TextStyle(color: Colors.white70, fontSize: 11, fontStyle: FontStyle.italic),
                ),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Batal', style: TextStyle(color: Colors.white60)),
            ),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.sky500,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              ),
              icon: const Icon(Icons.local_pharmacy_rounded, size: 16),
              label: const Text('Cari Apotek Terdekat'),
              onPressed: () {
                Navigator.pop(ctx);
                setState(() {
                  _activeSegment = 0;
                  _selectedFacilityFilter = 'Apotek';
                });
                widget.appState.loadRadarNearby(facilityType: 'Apotek');
              },
            ),
          ],
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.appState,
      builder: (context, _) {
        final result = widget.appState.radarResult;
        final isLoading = widget.appState.isLoadingRadar;
        final err = widget.appState.radarErrorMessage;

        return Scaffold(
          backgroundColor: Colors.transparent,
          body: SafeArea(
            bottom: false,
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 120),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildHeader(),
                  const SizedBox(height: 18),
                  _buildSegmentSwitch(),
                  const SizedBox(height: 16),
                  if (_activeSegment == 0) ...[
                    _buildLocationBar(),
                    const SizedBox(height: 14),
                    _buildFacilityFilterChips(),
                    const SizedBox(height: 20),
                    if (isLoading)
                      const Center(
                        child: Padding(
                          padding: EdgeInsets.symmetric(vertical: 40),
                          child: CircularProgressIndicator(color: AppColors.sky500),
                        ),
                      )
                    else if (err != null)
                      _buildErrorCard(err)
                    else if (result != null) ...[
                      if (result.emergencyFacility != null) ...[
                        _buildEmergencySpotlight(result.emergencyFacility!),
                        const SizedBox(height: 20),
                      ],
                      _buildFacilityList(result.facilities),
                    ] else
                      _buildEmptyState('Memuat data radar faskes terdekat...'),
                  ] else ...[
                    _buildMedicineCatalogView(),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildHeader() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Radar Faskes & Apotek',
          style: AppTypography.displayLarge.copyWith(fontSize: 26),
        ),
        const SizedBox(height: 4),
        Text(
          'Integrasi OpenStreetMap, IGD 24 Jam, & Hybrid Search BPOM',
          style: AppTypography.caption.copyWith(color: Colors.white.withValues(alpha: 0.7), fontSize: 12),
        ),
      ],
    );
  }

  Widget _buildSegmentSwitch() {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
      ),
      child: Row(
        children: [
          Expanded(
            child: GestureDetector(
              onTap: () {
                HapticFeedback.selectionClick();
                setState(() => _activeSegment = 0);
              },
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(
                  color: _activeSegment == 0 ? AppColors.sky500 : Colors.transparent,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.local_hospital_rounded,
                      size: 16,
                      color: _activeSegment == 0 ? Colors.white : Colors.white60,
                    ),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        'Faskes & IGD',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.caption.copyWith(
                          color: _activeSegment == 0 ? Colors.white : Colors.white60,
                          fontWeight: _activeSegment == 0 ? FontWeight.w700 : FontWeight.w500,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          Expanded(
            child: GestureDetector(
              onTap: () {
                HapticFeedback.selectionClick();
                setState(() => _activeSegment = 1);
                if (widget.appState.searchedMedicines.isEmpty) {
                  widget.appState.searchMedicines('paracetamol');
                }
              },
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(
                  color: _activeSegment == 1 ? AppColors.sky500 : Colors.transparent,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.medication_rounded,
                      size: 16,
                      color: _activeSegment == 1 ? Colors.white : Colors.white60,
                    ),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        'Katalog BPOM',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.caption.copyWith(
                          color: _activeSegment == 1 ? Colors.white : Colors.white60,
                          fontWeight: _activeSegment == 1 ? FontWeight.w700 : FontWeight.w500,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLocationBar() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
      ),
      child: Row(
        children: [
          const Icon(Icons.my_location_rounded, color: AppColors.sky500, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'Lokasi: Jakarta Pusat (-6.2088, 106.8456) | Radius 5.0 km',
              style: AppTypography.caption.copyWith(color: Colors.white, fontSize: 11),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.refresh_rounded, color: AppColors.sky500, size: 20),
            onPressed: () => widget.appState.loadRadarNearby(facilityType: _selectedFacilityFilter),
          ),
        ],
      ),
    );
  }

  Widget _buildFacilityFilterChips() {
    final filters = ['Semua', 'Rumah Sakit', 'Puskesmas', 'Klinik', 'Apotek'];

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      child: Row(
        children: filters.map((f) {
          final isSelected = (_selectedFacilityFilter == null && f == 'Semua') ||
              (_selectedFacilityFilter == f);

          return Padding(
            padding: const EdgeInsets.only(right: 8),
            child: FilterChip(
              label: Text(f),
              selected: isSelected,
              onSelected: (selected) {
                HapticFeedback.selectionClick();
                setState(() {
                  _selectedFacilityFilter = f == 'Semua' ? null : f;
                });
                widget.appState.loadRadarNearby(facilityType: _selectedFacilityFilter);
              },
              backgroundColor: Colors.white.withValues(alpha: 0.05),
              selectedColor: AppColors.sky500,
              labelStyle: TextStyle(
                color: isSelected ? Colors.white : Colors.white70,
                fontSize: 11,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
              ),
              side: BorderSide(
                color: isSelected ? AppColors.sky500 : Colors.white.withValues(alpha: 0.1),
              ),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildEmergencySpotlight(HealthcareFacilityEntity ef) {
    return FrostedGlassCard(
      backgroundColor: AppColors.rose500.withValues(alpha: 0.15),
      borderColor: AppColors.rose500.withValues(alpha: 0.6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: const BoxDecoration(color: AppColors.rose500, shape: BoxShape.circle),
                child: const Icon(Icons.local_hospital_rounded, color: Colors.white, size: 16),
              ),
              const SizedBox(width: 8),
              Text(
                'IGD 24 JAM TERDEKAT (KODE MERAH)',
                style: AppTypography.eyebrow.copyWith(
                  color: AppColors.rose500,
                  fontWeight: FontWeight.w800,
                  fontSize: 11,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(ef.name, style: AppTypography.heading2.copyWith(fontSize: 16)),
          const SizedBox(height: 4),
          Text(
            '${ef.address} • ${ef.formattedDistance}',
            style: const TextStyle(color: Colors.white70, fontSize: 12),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              if (ef.phone != null) ...[
                Expanded(
                  child: ButtonInButton(
                    label: 'Telepon IGD',
                    icon: Icons.phone_in_talk_rounded,
                    onPressed: () => _makeCall(ef.phone),
                  ),
                ),
                const SizedBox(width: 10),
              ],
              Expanded(
                child: ButtonInButton(
                  label: 'Rute Peta Maps',
                  icon: Icons.directions_rounded,
                  onPressed: () => _openMaps(ef.gmapsUrl),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildFacilityList(List<HealthcareFacilityEntity> facilities) {
    if (facilities.isEmpty) {
      return _buildEmptyState('Tidak ada fasilitas kesehatan ditemukan dalam radius ini.');
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Ditemukan ${facilities.length} Fasilitas di Sekitar Anda',
          style: AppTypography.caption.copyWith(color: Colors.white70, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 10),
        ...facilities.map((f) => _buildFacilityCard(f)),
      ],
    );
  }

  Widget _buildFacilityCard(HealthcareFacilityEntity f) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    f.name,
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 14),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: AppColors.sky500.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.sky500.withValues(alpha: 0.4)),
                  ),
                  child: Text(
                    f.formattedDistance,
                    style: const TextStyle(color: AppColors.sky500, fontWeight: FontWeight.w700, fontSize: 11),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              '${f.facilityType} • ${f.address}',
              style: TextStyle(color: Colors.white.withValues(alpha: 0.65), fontSize: 11),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                if (f.isOpen24h)
                  Container(
                    margin: const EdgeInsets.only(right: 6),
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.kemenkesGreen.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: const Text('24 Jam', style: TextStyle(color: AppColors.kemenkesGreen, fontSize: 9, fontWeight: FontWeight.w700)),
                  ),
                const Spacer(),
                if (f.phone != null)
                  IconButton(
                    icon: const Icon(Icons.phone_rounded, color: AppColors.sky500, size: 18),
                    onPressed: () => _makeCall(f.phone),
                  ),
                IconButton(
                  icon: const Icon(Icons.navigation_rounded, color: AppColors.sky500, size: 18),
                  onPressed: () => _openMaps(f.gmapsUrl),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  // --- Feature 5 Sub-mode: BPOM Medicine Catalog ---
  Widget _buildMedicineCatalogView() {
    final medicines = widget.appState.searchedMedicines;
    final isSearching = widget.appState.isSearchingMedicines;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.06),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.white.withValues(alpha: 0.12)),
          ),
          child: TextField(
            controller: _medicineSearchController,
            style: const TextStyle(color: Colors.white, fontSize: 13),
            onSubmitted: (q) => widget.appState.searchMedicines(q, drugClass: _selectedDrugClassFilter),
            decoration: InputDecoration(
              icon: const Icon(Icons.search_rounded, color: AppColors.sky500, size: 20),
              hintText: 'Cari nama generik, merk, atau indikasi (FTS & Hybrid)...',
              hintStyle: TextStyle(color: Colors.white.withValues(alpha: 0.4), fontSize: 12),
              border: InputBorder.none,
              suffixIcon: IconButton(
                icon: const Icon(Icons.arrow_forward_rounded, color: AppColors.sky500, size: 18),
                onPressed: () => widget.appState.searchMedicines(_medicineSearchController.text, drugClass: _selectedDrugClassFilter),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _buildDrugClassChips(),
        const SizedBox(height: 16),
        if (isSearching)
          const Center(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: 30),
              child: CircularProgressIndicator(color: AppColors.sky500),
            ),
          )
        else if (medicines.isEmpty)
          _buildEmptyState('Ketik nama obat untuk menelusuri katalog BPOM...')
        else ...[
          Text(
            'Ditemukan ${medicines.length} Produk Obat Tervalidasi BPOM',
            style: AppTypography.caption.copyWith(color: Colors.white70, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 10),
          ...medicines.map((m) => _buildMedicineCard(m)),
        ],
      ],
    );
  }

  Widget _buildDrugClassChips() {
    final classes = ['Semua Golongan', 'Bebas', 'Bebas Terbatas', 'Keras'];

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      child: Row(
        children: classes.map((c) {
          final isSelected = (_selectedDrugClassFilter == null && c == 'Semua Golongan') ||
              (_selectedDrugClassFilter == c);

          return Padding(
            padding: const EdgeInsets.only(right: 8),
            child: FilterChip(
              label: Text(c),
              selected: isSelected,
              onSelected: (selected) {
                HapticFeedback.selectionClick();
                setState(() {
                  _selectedDrugClassFilter = c == 'Semua Golongan' ? null : c;
                });
                widget.appState.searchMedicines(
                  _medicineSearchController.text.isNotEmpty ? _medicineSearchController.text : 'paracetamol',
                  drugClass: _selectedDrugClassFilter,
                );
              },
              backgroundColor: Colors.white.withValues(alpha: 0.05),
              selectedColor: AppColors.sky500,
              labelStyle: TextStyle(
                color: isSelected ? Colors.white : Colors.white70,
                fontSize: 11,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
              ),
              side: BorderSide(
                color: isSelected ? AppColors.sky500 : Colors.white.withValues(alpha: 0.1),
              ),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildMedicineCard(MedicineEntity med) {
    Color classColor = AppColors.kemenkesGreen;
    if (med.drugClass == DrugClassification.bebasTerbatas) classColor = AppColors.sky500;
    if (med.drugClass == DrugClassification.keras) classColor = AppColors.rose500;

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    med.genericName,
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 15),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: classColor.withValues(alpha: 0.18),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: classColor),
                  ),
                  child: Text(
                    med.drugClass.displayName,
                    style: TextStyle(color: classColor, fontSize: 10, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              'Merk: ${med.brandNamesFormatted}',
              style: TextStyle(color: Colors.white.withValues(alpha: 0.7), fontSize: 12),
            ),
            const SizedBox(height: 6),
            Text(
              'Indikasi: ${med.indication}',
              style: TextStyle(color: Colors.white.withValues(alpha: 0.85), fontSize: 12),
            ),
            const SizedBox(height: 4),
            Text(
              'Dosis Standar: ${med.standardDosage}',
              style: TextStyle(color: Colors.white.withValues(alpha: 0.6), fontSize: 11),
            ),
            const SizedBox(height: 12),
            Align(
              alignment: Alignment.centerRight,
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: med.isPrescriptionRequired ? AppColors.rose500 : AppColors.kemenkesGreen,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                icon: Icon(
                  med.isPrescriptionRequired ? Icons.lock_clock_rounded : Icons.shopping_bag_outlined,
                  size: 16,
                ),
                label: Text(
                  med.isPrescriptionRequired ? 'Cek Regulasi Resep' : 'Beli Online Terverifikasi',
                  style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                ),
                onPressed: () {
                  if (med.isPrescriptionRequired) {
                    _showBpomGuardDialog(med);
                  } else {
                    _openMaps('https://www.google.com/search?q=apotek+terdekat+jual+${Uri.encodeComponent(med.genericName)}');
                  }
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorCard(String err) {
    return FrostedGlassCard(
      backgroundColor: AppColors.rose500.withValues(alpha: 0.15),
      borderColor: AppColors.rose500.withValues(alpha: 0.4),
      child: Text('Terjadi kesalahan: $err', style: const TextStyle(color: Colors.white)),
    );
  }

  Widget _buildEmptyState(String msg) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 40),
        child: Text(
          msg,
          textAlign: TextAlign.center,
          style: TextStyle(color: Colors.white.withValues(alpha: 0.5), fontSize: 12),
        ),
      ),
    );
  }
}
