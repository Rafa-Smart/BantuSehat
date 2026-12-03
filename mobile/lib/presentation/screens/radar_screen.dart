import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/network/phone_uri.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../domain/entities/facility_entity.dart';
import '../../domain/entities/medicine_entity.dart';
import '../state/healty_app_state.dart';
import '../widgets/empty_state_card.dart';
import '../widgets/facility_map_view.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/clone_section_header.dart';

class RadarScreen extends StatefulWidget {
  final HealtyAppState appState;

  const RadarScreen({super.key, required this.appState});

  @override
  State<RadarScreen> createState() => _RadarScreenState();
}

class _RadarScreenState extends State<RadarScreen> {
  int _activeSegment = 0; // 0: Radar Faskes, 1: Direktori Obat BPOM
  String? _selectedFacilityFilter;
  double _selectedRadiusKm = 5;
  String? _lastLocationSearchQuery;
  String? _selectedDrugClassFilter;
  HealthcareFacilityEntity? _selectedFacility;
  final TextEditingController _medicineSearchController =
      TextEditingController();
  final TextEditingController _locationSearchController =
      TextEditingController();
  Timer? _medicineSearchDebounce;
  bool _isMedicineSearchDebouncing = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (widget.appState.radarResult == null &&
          !widget.appState.isLoadingRadar) {
        widget.appState.loadRadarNearby();
      }
      if (widget.appState.searchedMedicines.isEmpty &&
          !widget.appState.isSearchingMedicines) {
        widget.appState.searchMedicines('');
      }
    });
  }

  @override
  void dispose() {
    _medicineSearchDebounce?.cancel();
    _medicineSearchController.dispose();
    _locationSearchController.dispose();
    super.dispose();
  }

  void _onMedicineSearchChanged(String value) {
    _medicineSearchDebounce?.cancel();
    final query = value.trim();
    if (query.isEmpty || query.length < 2) {
      if (_isMedicineSearchDebouncing) {
        setState(() => _isMedicineSearchDebouncing = false);
      }
      widget.appState.searchMedicines('');
      return;
    }
    setState(() => _isMedicineSearchDebouncing = true);
    // Invalidate any in-flight request and clear results for the previous
    // query before the debounce timer starts the next search.
    widget.appState.searchMedicines('');
    _medicineSearchDebounce = Timer(const Duration(milliseconds: 350), () {
      if (!mounted) return;
      setState(() => _isMedicineSearchDebouncing = false);
      widget.appState.searchMedicines(
        query,
        drugClass: _selectedDrugClassFilter,
      );
    });
  }

  void _submitMedicineSearch() {
    _medicineSearchDebounce?.cancel();
    if (_isMedicineSearchDebouncing) {
      setState(() => _isMedicineSearchDebouncing = false);
    }
    final query = _medicineSearchController.text.trim();
    if (query.length < 2) {
      _showActionMessage('Masukkan minimal 2 karakter untuk mencari obat.');
      return;
    }
    FocusScope.of(context).unfocus();
    widget.appState.searchMedicines(query, drugClass: _selectedDrugClassFilter);
  }

  void _searchLocation() {
    if (widget.appState.isLoadingRadar) return;
    final query = _locationSearchController.text.trim();
    if (query.isEmpty) {
      _showActionMessage(
        'Masukkan nama kota atau alamat untuk mencari lokasi.',
      );
      return;
    }
    FocusScope.of(context).unfocus();
    _lastLocationSearchQuery = query;
    setState(() => _selectedFacility = null);
    widget.appState.searchRadarLocation(
      query,
      facilityType: _selectedFacilityFilter,
      radiusKm: _selectedRadiusKm,
    );
  }

  void _reloadFacilities({bool forceCurrentLocation = false}) {
    if (forceCurrentLocation) {
      _lastLocationSearchQuery = null;
      _locationSearchController.clear();
    }

    final query = _lastLocationSearchQuery;
    if (!forceCurrentLocation && query != null) {
      widget.appState.searchRadarLocation(
        query,
        facilityType: _selectedFacilityFilter,
        radiusKm: _selectedRadiusKm,
      );
      return;
    }
    widget.appState.loadRadarNearby(
      forceCurrentLocation: forceCurrentLocation,
      facilityType: _selectedFacilityFilter,
      radiusKm: _selectedRadiusKm,
    );
  }

  void _broadenFacilitySearch() {
    setState(() {
      _selectedFacility = null;
      if (_selectedFacilityFilter != null) {
        _selectedFacilityFilter = null;
      } else {
        const radiusOptions = [5.0, 10.0, 25.0, 50.0];
        _selectedRadiusKm = radiusOptions.firstWhere(
          (radius) => radius > _selectedRadiusKm,
          orElse: () => _selectedRadiusKm,
        );
      }
    });
    _reloadFacilities();
  }

  Future<void> _openMaps(String? url) => _openExternalLink(
    url,
    unavailableMessage:
        'Rute peta belum tersedia atau tidak dapat dibuka di perangkat ini.',
  );

  Future<void> _openSourceLink(String? url) => _openExternalLink(
    url,
    unavailableMessage: 'Tautan sumber belum tersedia atau tidak dapat dibuka.',
  );

  Future<void> _openExternalLink(
    String? url, {
    required String unavailableMessage,
  }) async {
    final uri = url == null ? null : Uri.tryParse(url);
    if (uri == null ||
        (uri.scheme != 'https' && uri.scheme != 'http') ||
        uri.host.isEmpty) {
      _showActionMessage(unavailableMessage);
      return;
    }

    try {
      if (await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        return;
      }
    } catch (_) {
      // Surface the same actionable message when the platform rejects a URL.
    }
    _showActionMessage(unavailableMessage);
  }

  Future<void> _makeCall(String? phone) async {
    final uri = safePhoneUri(phone);
    if (uri != null) {
      try {
        if (await launchUrl(uri)) return;
      } catch (_) {
        // Show a clear fallback below if the platform cannot place a call.
      }
    }
    _showActionMessage(
      'Panggilan tidak dapat dibuka. Periksa nomor atau gunakan aplikasi Telepon.',
    );
  }

  void _showActionMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(message), behavior: SnackBarBehavior.floating),
      );
  }

  @override
  Widget build(BuildContext context) {
    return TabStateBuilder(
      appState: widget.appState,
      tabIndex: 3,
      builder: (context, _) {
        final highContrast = MediaQuery.highContrastOf(context);
        final compactWidth = MediaQuery.sizeOf(context).width < 380;
        final result = widget.appState.radarResult;
        final isLoading = widget.appState.isLoadingRadar;
        final err = widget.appState.radarErrorMessage;
        final selectedFacilityId = _selectedFacility?.id;
        final selectedFacilityIsInResults =
            result?.facilities.any(
              (facility) => facility.id == selectedFacilityId,
            ) ??
            false;
        final remainingFacilities = result == null
            ? const <HealthcareFacilityEntity>[]
            : result.facilities
                  .where(
                    (facility) =>
                        !selectedFacilityIsInResults ||
                        facility.id != selectedFacilityId,
                  )
                  .toList();
        final horizontalGutter = compactWidth ? 16.0 : 20.0;

        return Scaffold(
          backgroundColor: Colors.transparent,
          body: SafeArea(
            bottom: false,
            child: CustomScrollView(
              physics: const BouncingScrollPhysics(),
              slivers: [
                SliverPadding(
                  padding: EdgeInsets.fromLTRB(
                    horizontalGutter,
                    10,
                    horizontalGutter,
                    0,
                  ),
                  sliver: SliverList.list(
                    children: [
                      _buildHeader(),
                      const SizedBox(height: 18),
                      _buildSegmentSwitch(),
                      const SizedBox(height: 16),
                      if (_activeSegment == 0) ...[
                        _buildLocationBar(),
                        const SizedBox(height: 14),
                        _buildRadiusFilter(),
                        const SizedBox(height: 10),
                        _buildFacilityFilterChips(),
                        const SizedBox(height: 20),
                        if (isLoading)
                          _buildInlineLoading(
                            'Mencari fasilitas kesehatan di sekitar lokasi ini…',
                            verticalPadding: 40,
                          )
                        else if (err != null)
                          _buildErrorCard(onRetry: _reloadFacilities)
                        else if (result != null) ...[
                          for (final warning in result.dataWarnings) ...[
                            _buildDataWarningCard(warning),
                            const SizedBox(height: 12),
                          ],
                          if (result.emergencyFacility != null) ...[
                            _buildEmergencySpotlight(result.emergencyFacility!),
                            const SizedBox(height: 20),
                          ],
                          FacilityMapView(
                            userLatitude: widget.appState.userLocation.latitude,
                            userLongitude:
                                widget.appState.userLocation.longitude,
                            isApproximateLocation:
                                widget.appState.userLocation.isApproximate,
                            facilities: result.facilities,
                            selectedFacilityId: _selectedFacility?.id,
                            onFacilityTap: (facility) {
                              HapticFeedback.selectionClick();
                              setState(() => _selectedFacility = facility);
                            },
                          ),
                          const SizedBox(height: 12),
                          if (selectedFacilityIsInResults &&
                              _selectedFacility != null) ...[
                            Container(
                              margin: const EdgeInsets.only(bottom: 8),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 6,
                              ),
                              decoration: BoxDecoration(
                                color: highContrast
                                    ? Colors.white
                                    : AppColors.sky100,
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(
                                  color: highContrast
                                      ? AppColors.navy800
                                      : AppColors.sky200,
                                  width: highContrast ? 1.5 : 1,
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(
                                    Icons.location_on_rounded,
                                    size: 15,
                                    color: AppColors.navy800,
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    'Fasilitas dipilih',
                                    style: AppTypography.caption.copyWith(
                                      color: AppColors.navy800,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            _buildFacilityCard(_selectedFacility!),
                            const SizedBox(height: 8),
                          ],
                          _buildFacilityListHeading(
                            remainingFacilities.length,
                            hasSelectedFacility: selectedFacilityIsInResults,
                          ),
                          if (remainingFacilities.isNotEmpty)
                            const SizedBox(height: 10),
                        ] else
                          _buildEmptyState(
                            'Periksa lokasi pencarian atau muat ulang untuk mencari lagi.',
                            title: 'Belum ada fasilitas ditemukan',
                            actionLabel: 'Coba cari lagi',
                            onPressed: _reloadFacilities,
                          ),
                      ] else ...[
                        _buildMedicineCatalogView(),
                      ],
                    ],
                  ),
                ),
                if (_activeSegment == 0 &&
                    result != null &&
                    !isLoading &&
                    err == null &&
                    remainingFacilities.isNotEmpty)
                  SliverPadding(
                    padding: EdgeInsets.symmetric(horizontal: horizontalGutter),
                    sliver: SliverList.builder(
                      itemCount: remainingFacilities.length,
                      itemBuilder: (context, index) {
                        final facility = remainingFacilities[index];
                        return KeyedSubtree(
                          key: ValueKey(facility.id),
                          child: _buildFacilityCard(facility),
                        );
                      },
                    ),
                  ),
                const SliverToBoxAdapter(child: SizedBox(height: 28)),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildHeader() {
    return const CloneSectionHeader(
      eyebrow: 'JELAJAHI LAYANAN',
      title: 'Radar kesehatan',
      description: 'Temukan fasilitas dan direktori obat.',
      glyph: '⌖',
    );
  }

  Widget _buildSegmentSwitch() {
    return GlassSegmentedControl(
      items: const [
        (label: 'Radar Faskes', icon: Icons.local_hospital_outlined),
        (label: 'Direktori Obat', icon: Icons.medication_outlined),
      ],
      selectedIndex: _activeSegment,
      onChanged: (index) {
        setState(() => _activeSegment = index);
        if (index == 1 && _medicineSearchController.text.trim().length < 2) {
          widget.appState.searchMedicines('');
        }
      },
    );
  }

  Widget _buildLocationBar() {
    final highContrast = MediaQuery.highContrastOf(context);
    final location = widget.appState.userLocation;
    final locationLabel = location.label?.trim();
    final locationTitle = location.isFallback
        ? 'Lokasi belum tersedia'
        : locationLabel?.isNotEmpty == true
        ? locationLabel!
        : 'Lokasi GPS saat ini';
    final locationSourceLabel = location.isFallback
        ? 'Gunakan GPS atau cari kota/alamat.'
        : location.isApproximate
        ? 'Titik lokasi perkiraan.'
        : locationLabel?.isNotEmpty == true
        ? 'Lokasi hasil pencarian.'
        : 'Berdasarkan koordinat perangkat.';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : Colors.white.withValues(alpha: 0.9),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
        boxShadow: highContrast
            ? const []
            : const [
                BoxShadow(
                  color: Color(0x0817313B),
                  blurRadius: 16,
                  offset: Offset(0, 6),
                ),
              ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.my_location_rounded,
                color: highContrast ? AppColors.textMain : AppColors.sky500,
                size: 20,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Semantics(
                  label: '$locationTitle. $locationSourceLabel',
                  child: ExcludeSemantics(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          locationTitle,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.textMain,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          locationSourceLabel,
                          style: AppTypography.caption.copyWith(
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              IconButton(
                tooltip: widget.appState.isLoadingRadar
                    ? 'Sedang mencari fasilitas'
                    : 'Gunakan GPS',
                icon: widget.appState.isLoadingRadar
                    ? const ExcludeSemantics(
                        child: SizedBox.square(
                          dimension: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                      )
                    : Icon(
                        Icons.gps_fixed_rounded,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.sky500,
                        size: 20,
                      ),
                onPressed: widget.appState.isLoadingRadar
                    ? null
                    : () {
                        setState(() => _selectedFacility = null);
                        _reloadFacilities(forceCurrentLocation: true);
                      },
              ),
            ],
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _locationSearchController,
            enabled: !widget.appState.isLoadingRadar,
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => _searchLocation(),
            decoration: InputDecoration(
              hintText: 'Cari kota atau alamat',
              prefixIcon: const Icon(Icons.search_rounded),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(
                  color: AppColors.navy800,
                  width: 1.5,
                ),
              ),
              filled: true,
              fillColor: highContrast ? Colors.white : AppColors.surfaceOff,
              suffixIcon: ValueListenableBuilder<TextEditingValue>(
                valueListenable: _locationSearchController,
                builder: (context, value, _) {
                  final hasQuery = value.text.trim().isNotEmpty;
                  if (widget.appState.isLoadingRadar) {
                    return const ExcludeSemantics(
                      child: Padding(
                        padding: EdgeInsets.all(14),
                        child: SizedBox.square(
                          dimension: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                      ),
                    );
                  }
                  return Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (hasQuery)
                        IconButton(
                          tooltip: 'Hapus teks pencarian',
                          icon: const Icon(Icons.close_rounded),
                          onPressed: () {
                            HapticFeedback.selectionClick();
                            _locationSearchController.clear();
                          },
                        ),
                      IconButton(
                        tooltip: hasQuery
                            ? 'Cari lokasi'
                            : 'Masukkan kota atau alamat',
                        icon: const Icon(Icons.arrow_forward_rounded),
                        onPressed: hasQuery ? _searchLocation : null,
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
          if (widget.appState.userLocation.isApproximate)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                'Koordinat perkiraan titik pusat kota; gunakan GPS untuk hasil yang lebih tepat.',
                style: AppTypography.caption.copyWith(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                ),
              ),
            ),
          const SizedBox(height: 10),
          _buildQuickCityChips(),
        ],
      ),
    );
  }

  Widget _buildQuickCityChips() {
    final highContrast = MediaQuery.highContrastOf(context);
    final cities = const [
      ('Jakarta', -6.2088, 106.8456),
      ('Bandung', -6.9175, 107.6191),
      ('Surabaya', -7.2575, 112.7521),
      ('Yogyakarta', -7.7956, 110.3695),
      ('Semarang', -6.9667, 110.4167),
      ('Medan', 3.5952, 98.6722),
      ('Bali', -8.6705, 115.2126),
      ('Makassar', -5.1477, 119.4327),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'PILIH KOTA CEPAT',
          style: AppTypography.eyebrow.copyWith(
            fontSize: 12,
            letterSpacing: 1.1,
            color: highContrast ? AppColors.textMain : AppColors.sky600,
          ),
        ),
        const SizedBox(height: 6),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          child: Row(
            children: cities.map((city) {
              final isCurrentCity = widget.appState.userLocation.label
                      ?.toLowerCase()
                      .contains(city.$1.toLowerCase()) ??
                  false;
              return Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ActionChip(
                  avatar: Icon(
                    Icons.location_city_rounded,
                    size: 14,
                    color: isCurrentCity
                        ? Colors.white
                        : (highContrast
                            ? AppColors.textMain
                            : AppColors.navy800),
                  ),
                  label: Text(city.$1),
                  labelStyle: TextStyle(
                    fontSize: 12,
                    fontWeight:
                        isCurrentCity ? FontWeight.w700 : FontWeight.w500,
                    color: isCurrentCity
                        ? Colors.white
                        : (highContrast
                            ? AppColors.textMain
                            : AppColors.navy800),
                  ),
                  backgroundColor: isCurrentCity
                      ? AppColors.navy800
                      : (highContrast ? Colors.white : AppColors.sky100),
                  side: BorderSide(
                    color: isCurrentCity
                        ? AppColors.navy800
                        : (highContrast
                            ? AppColors.textMain
                            : AppColors.sky200),
                    width: highContrast ? 1.5 : 1,
                  ),
                  onPressed: widget.appState.isLoadingRadar
                      ? null
                      : () {
                          HapticFeedback.selectionClick();
                          setState(() => _selectedFacility = null);
                          _lastLocationSearchQuery = null;
                          _locationSearchController.clear();
                          widget.appState.loadRadarNearby(
                            lat: city.$2,
                            lng: city.$3,
                            locationLabel: city.$1,
                            isApproximate: true,
                            facilityType: _selectedFacilityFilter,
                            radiusKm: _selectedRadiusKm,
                          );
                        },
                ),
              );
            }).toList(),
          ),
        ),
      ],
    );
  }

  Widget _buildFacilityFilterChips() {
    final highContrast = MediaQuery.highContrastOf(context);
    final filters = ['Semua', 'Rumah Sakit', 'Puskesmas', 'Klinik', 'Apotek'];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Jenis fasilitas',
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: filters.map((f) {
            final isSelected =
                (_selectedFacilityFilter == null && f == 'Semua') ||
                (_selectedFacilityFilter == f);

            return ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: FilterChip(
                label: Text(f),
                selected: isSelected,
                onSelected: widget.appState.isLoadingRadar
                    ? null
                    : (selected) {
                        if (!selected || isSelected) return;
                        HapticFeedback.selectionClick();
                        setState(() {
                          _selectedFacilityFilter = f == 'Semua' ? null : f;
                          _selectedFacility = null;
                        });
                        _reloadFacilities();
                      },
                backgroundColor: highContrast
                    ? Colors.white
                    : AppColors.surfacePure.withValues(alpha: 0.72),
                selectedColor: AppColors.navy800,
                checkmarkColor: Colors.white,
                labelStyle: TextStyle(
                  color: isSelected
                      ? Colors.white
                      : highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 12,
                  fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                ),
                side: BorderSide(
                  color: isSelected
                      ? AppColors.navy800
                      : highContrast
                      ? AppColors.textMain
                      : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(20),
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildRadiusFilter() {
    final highContrast = MediaQuery.highContrastOf(context);
    const radii = [5.0, 10.0, 25.0, 50.0];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Radius pencarian',
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: radii.map((radius) {
            final selected = radius == _selectedRadiusKm;
            final label = '${radius.toStringAsFixed(0)} km';
            return ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: ChoiceChip(
                label: Text(label),
                selected: selected,
                onSelected: widget.appState.isLoadingRadar
                    ? null
                    : (_) {
                        if (selected) return;
                        HapticFeedback.selectionClick();
                        setState(() {
                          _selectedRadiusKm = radius;
                          _selectedFacility = null;
                        });
                        _reloadFacilities();
                      },
                backgroundColor: highContrast
                    ? Colors.white
                    : AppColors.surfacePure.withValues(alpha: 0.72),
                selectedColor: AppColors.navy800,
                checkmarkColor: Colors.white,
                labelStyle: TextStyle(
                  color: selected
                      ? Colors.white
                      : highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 12,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                ),
                side: BorderSide(
                  color: highContrast
                      ? selected
                            ? AppColors.navy800
                            : AppColors.textMain
                      : selected
                      ? AppColors.navy800
                      : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(20),
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildEmergencySpotlight(HealthcareFacilityEntity ef) {
    final highContrast = MediaQuery.highContrastOf(context);
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    return FrostedGlassCard(
      backgroundColor: highContrast
          ? Colors.white
          : AppColors.rose500.withValues(alpha: 0.15),
      borderColor: highContrast
          ? AppColors.rose500
          : AppColors.rose500.withValues(alpha: 0.6),
      borderWidth: highContrast ? 2 : 1,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: const BoxDecoration(
                  color: AppColors.rose500,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.local_hospital_rounded,
                  color: Colors.white,
                  size: 16,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'IGD 24 JAM TERDEKAT (KODE MERAH)',
                  style: AppTypography.eyebrow.copyWith(
                    color: AppColors.rose500,
                    fontWeight: FontWeight.w800,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(ef.name, style: AppTypography.heading2.copyWith(fontSize: 16)),
          const SizedBox(height: 4),
          Text(
            '${ef.address} • ${ef.formattedDistance}',
            style: TextStyle(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontSize: 12,
            ),
          ),
          if (ef.source != null) ...[
            const SizedBox(height: 5),
            Text(
              'Sumber: ${ef.source}',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textBody,
                fontSize: 12.5,
                height: 1.35,
              ),
            ),
          ],
          const SizedBox(height: 12),
          LayoutBuilder(
            builder: (context, constraints) {
              final stackActions =
                  constraints.maxWidth < 380 || textScale > 1.15;
              final phoneAction = safePhoneUri(ef.phone) == null
                  ? null
                  : ButtonInButton(
                      label: 'Telepon fasilitas',
                      icon: Icons.phone_in_talk_rounded,
                      onPressed: () => _makeCall(ef.phone),
                    );
              final routeAction = ef.gmapsUrl == null
                  ? _unavailableRouteStatus()
                  : ButtonInButton(
                      label: 'Rute Peta Maps',
                      icon: Icons.directions_rounded,
                      onPressed: () => _openMaps(ef.gmapsUrl),
                    );

              if (stackActions) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (phoneAction != null) ...[
                      phoneAction,
                      const SizedBox(height: 10),
                    ],
                    routeAction,
                  ],
                );
              }

              return Row(
                children: [
                  if (phoneAction != null) ...[
                    Expanded(child: phoneAction),
                    const SizedBox(width: 10),
                  ],
                  Expanded(child: routeAction),
                ],
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _unavailableRouteStatus() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      label: 'Rute peta belum tersedia untuk fasilitas ini',
      child: Container(
        constraints: const BoxConstraints(minHeight: 48),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: highContrast ? Colors.white : AppColors.surfaceSoft,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: highContrast ? AppColors.textMain : AppColors.sky200,
            width: highContrast ? 1.5 : 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.directions_off_outlined,
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              size: 18,
            ),
            const SizedBox(width: 7),
            Text(
              'Rute belum tersedia',
              textAlign: TextAlign.center,
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFacilityListHeading(
    int remainingCount, {
    required bool hasSelectedFacility,
  }) {
    if (remainingCount == 0) {
      if (hasSelectedFacility) return const SizedBox.shrink();
      final filter = _selectedFacilityFilter;
      final radius = _selectedRadiusKm.toStringAsFixed(0);
      final message = filter == null
          ? 'Tidak ada fasilitas kesehatan dalam radius $radius km.'
          : 'Tidak ada hasil untuk filter “$filter” dalam radius $radius km.';
      final emergencyNote =
          widget.appState.radarResult?.emergencyFacility != null
          ? ' IGD terverifikasi yang tersedia ditampilkan terpisah di atas.'
          : '';
      final canBroadenSearch = filter != null || _selectedRadiusKm < 50;
      return _buildEmptyState(
        '$message$emergencyNote',
        title: 'Hasil pencarian kosong',
        actionLabel: filter != null
            ? 'Tampilkan semua jenis'
            : _selectedRadiusKm < 50
            ? 'Perbesar radius'
            : 'Muat ulang pencarian',
        onPressed: canBroadenSearch
            ? _broadenFacilitySearch
            : () => _reloadFacilities(),
      );
    }

    return Text(
      hasSelectedFacility
          ? '$remainingCount fasilitas lainnya'
          : 'Ditemukan $remainingCount fasilitas di sekitar Anda',
      style: AppTypography.titleMedium.copyWith(
        color: AppColors.textMain,
        fontSize: 14,
      ),
    );
  }

  Widget _buildFacilityCard(HealthcareFacilityEntity f) {
    final highContrast = MediaQuery.highContrastOf(context);
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    final distanceColor = highContrast ? AppColors.textMain : AppColors.sky500;
    final distanceBadge = Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.sky500.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : AppColors.sky500.withValues(alpha: 0.4),
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Text(
        f.formattedDistance,
        style: TextStyle(
          color: distanceColor,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
      ),
    );
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        useRepaintBoundary: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            LayoutBuilder(
              builder: (context, constraints) {
                final stackHeader =
                    constraints.maxWidth < 340 || textScale > 1.15;
                final name = Text(
                  f.name,
                  style: AppTypography.titleMedium.copyWith(fontSize: 15),
                );
                if (stackHeader) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [name, const SizedBox(height: 7), distanceBadge],
                  );
                }
                return Row(
                  children: [
                    Expanded(child: name),
                    const SizedBox(width: 8),
                    distanceBadge,
                  ],
                );
              },
            ),
            const SizedBox(height: 4),
            Text(
              '${f.facilityType} • ${f.address}',
              style: AppTypography.bodyMedium.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                height: 1.4,
              ),
            ),
            if (f.source != null) ...[
              const SizedBox(height: 5),
              Text(
                'Sumber: ${f.source}',
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textSubtle,
                  fontSize: 12,
                ),
              ),
            ],
            const SizedBox(height: 10),
            Wrap(
              spacing: 7,
              runSpacing: 7,
              children: [
                _buildFacilityStatusChip(
                  icon: Icons.schedule_rounded,
                  label: f.isOpen24h == true
                      ? 'Layanan 24 jam'
                      : f.isOpen24h == false
                      ? 'Bukan layanan 24 jam'
                      : 'Jam layanan belum diketahui',
                  color: f.isOpen24h == true
                      ? AppColors.triageGreen
                      : f.isOpen24h == false
                      ? AppColors.triageYellow
                      : AppColors.textMuted,
                ),
                if (f.hasEmergency != null ||
                    f.facilityType.toLowerCase().contains('rumah sakit') ||
                    f.facilityType.toLowerCase().contains('hospital'))
                  _buildFacilityStatusChip(
                    icon: Icons.local_hospital_outlined,
                    label: f.hasEmergency == true
                        ? 'IGD tersedia'
                        : f.hasEmergency == false
                        ? 'Tidak ada IGD'
                        : 'Status IGD belum diketahui',
                    color: f.hasEmergency == true
                        ? AppColors.triageGreen
                        : f.hasEmergency == false
                        ? AppColors.textMuted
                        : AppColors.triageYellow,
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: Wrap(
                alignment: WrapAlignment.end,
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (safePhoneUri(f.phone) != null)
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: highContrast
                            ? AppColors.textMain
                            : AppColors.navy800,
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        side: BorderSide(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.sky200,
                          width: highContrast ? 1.5 : 1,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                      ),
                      onPressed: () => _makeCall(f.phone),
                      icon: const Icon(Icons.phone_rounded, size: 18),
                      label: const Text('Telepon'),
                    ),
                  if (f.gmapsUrl == null)
                    _unavailableRouteStatus()
                  else
                    FilledButton.tonalIcon(
                      style: FilledButton.styleFrom(
                        foregroundColor: highContrast
                            ? AppColors.textMain
                            : AppColors.navy800,
                        backgroundColor: highContrast
                            ? Colors.white
                            : AppColors.sky100,
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                          side: highContrast
                              ? const BorderSide(
                                  color: AppColors.textMain,
                                  width: 1.5,
                                )
                              : BorderSide.none,
                        ),
                      ),
                      onPressed: () => _openMaps(f.gmapsUrl),
                      icon: const Icon(Icons.navigation_rounded, size: 18),
                      label: const Text('Lihat rute'),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFacilityStatusChip({
    required IconData icon,
    required String label,
    required Color color,
  }) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : color.withValues(alpha: 0.28),
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            icon,
            size: 15,
            color: highContrast ? AppColors.textMain : color,
          ),
          const SizedBox(width: 5),
          Text(
            label,
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : color,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }

  // --- Feature 5 Sub-mode: BPOM Medicine Catalog ---
  Widget _buildMedicineCatalogView() {
    final highContrast = MediaQuery.highContrastOf(context);
    final medicines = widget.appState.searchedMedicines;
    final isSearching =
        widget.appState.isSearchingMedicines || _isMedicineSearchDebouncing;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            color: highContrast
                ? Colors.white
                : AppColors.surfacePure.withValues(alpha: 0.78),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
            ),
          ),
          child: TextField(
            controller: _medicineSearchController,
            textInputAction: TextInputAction.search,
            textCapitalization: TextCapitalization.none,
            autocorrect: false,
            enableSuggestions: false,
            style: const TextStyle(color: AppColors.textMain, fontSize: 13),
            onChanged: _onMedicineSearchChanged,
            onSubmitted: (_) => _submitMedicineSearch(),
            decoration: InputDecoration(
              icon: Icon(
                Icons.search_rounded,
                color: highContrast ? AppColors.textMain : AppColors.sky500,
                size: 20,
              ),
              hintText: 'Nama generik, merek, atau indikasi...',
              hintStyle: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textSubtle,
                fontSize: 12,
              ),
              border: InputBorder.none,
              suffixIcon: ValueListenableBuilder<TextEditingValue>(
                valueListenable: _medicineSearchController,
                builder: (context, value, _) => value.text.isEmpty
                    ? const SizedBox(width: 48)
                    : IconButton(
                        tooltip: 'Hapus pencarian',
                        constraints: const BoxConstraints.tightFor(
                          width: 48,
                          height: 48,
                        ),
                        icon: Icon(
                          Icons.close_rounded,
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.textMuted,
                          size: 19,
                        ),
                        onPressed: () {
                          _medicineSearchController.clear();
                          _onMedicineSearchChanged('');
                        },
                      ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _buildDrugClassChips(),
        const SizedBox(height: 16),
        if (isSearching)
          _buildInlineLoading('Mencari informasi obat terverifikasi…')
        else if (widget.appState.medicineSearchErrorMessage != null)
          _buildMedicineSearchError()
        else if (medicines.isEmpty)
          _buildEmptyState(
            widget.appState.medicineSearchQuery.trim().length < 2
                ? 'Masukkan sedikitnya 2 karakter. Hasil hanya ditampilkan bila data produk memiliki sumber BPOM dan tanggal verifikasi.'
                : 'Belum ditemukan produk yang cocok dengan data BPOM aktif dan sumber klinis terverifikasi. Coba nama generik atau ejaan lain; tanyakan pemilihan dan dosis obat kepada apoteker.',
            title: widget.appState.medicineSearchQuery.trim().length < 2
                ? 'Cari informasi obat'
                : 'Obat belum ditemukan',
            icon: Icons.medication_outlined,
          )
        else ...[
          Text(
            'Ditemukan ${medicines.length} produk dengan sumber dan tanggal verifikasi',
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 10),
          ...medicines.map((m) => _buildMedicineCard(m)),
        ],
      ],
    );
  }

  Widget _buildMedicineSearchError() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: FrostedGlassCard(
        backgroundColor: highContrast
            ? Colors.white
            : AppColors.rose500.withValues(alpha: 0.12),
        borderColor: highContrast
            ? AppColors.textMain
            : AppColors.rose500.withValues(alpha: 0.45),
        borderWidth: highContrast ? 1.5 : 1,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Pencarian obat belum berhasil',
              style: TextStyle(
                color: AppColors.textMain,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'Coba lagi beberapa saat. Periksa koneksi dan ejaan nama obat.',
              style: TextStyle(color: AppColors.textMain, fontSize: 12),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () => widget.appState.searchMedicines(
                  _medicineSearchController.text,
                  drugClass: _selectedDrugClassFilter,
                ),
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Coba lagi'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.navy800,
                  minimumSize: const Size.fromHeight(48),
                  side: BorderSide(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDrugClassChips() {
    final highContrast = MediaQuery.highContrastOf(context);
    final classes = ['Semua Golongan', 'Bebas', 'Bebas Terbatas', 'Keras'];

    return Wrap(
      spacing: 8,
      runSpacing: 6,
      children: classes.map((c) {
        final isSelected =
            (_selectedDrugClassFilter == null && c == 'Semua Golongan') ||
            (_selectedDrugClassFilter == c);

        return ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: FilterChip(
            label: Text(c),
            selected: isSelected,
            onSelected: (selected) {
              if (!selected || isSelected) return;
              HapticFeedback.selectionClick();
              _medicineSearchDebounce?.cancel();
              setState(() {
                _selectedDrugClassFilter = c == 'Semua Golongan' ? null : c;
                _isMedicineSearchDebouncing = false;
              });
              final query = _medicineSearchController.text.trim();
              if (query.length < 2) {
                widget.appState.searchMedicines('');
              } else {
                widget.appState.searchMedicines(
                  query,
                  drugClass: _selectedDrugClassFilter,
                );
              }
            },
            backgroundColor: highContrast
                ? Colors.white
                : AppColors.surfacePure.withValues(alpha: 0.72),
            selectedColor: AppColors.navy800,
            checkmarkColor: Colors.white,
            labelStyle: TextStyle(
              color: isSelected
                  ? Colors.white
                  : highContrast
                  ? AppColors.textMain
                  : AppColors.textMuted,
              fontSize: 12,
              fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
            ),
            side: BorderSide(
              color: isSelected
                  ? AppColors.navy800
                  : highContrast
                  ? AppColors.textMain
                  : AppColors.sky200,
              width: highContrast ? 1.5 : 1,
            ),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildMedicineSourceChip(MedicineEntity med, bool highContrast) {
    final url = (med.sourceUrl ?? '').toLowerCase();
    final String label;
    final Color color;
    if (url.contains('openfda') || url.contains('fda.gov')) {
      label = 'OpenFDA';
      color = AppColors.sky600;
    } else if (url.contains('rxnav') || url.contains('nlm.nih.gov')) {
      label = 'RxNav NIH';
      color = AppColors.teal700;
    } else if (med.bpomRegistrationNumber?.trim().isNotEmpty == true ||
        url.contains('bpom.go.id')) {
      label = 'BPOM RI';
      color = AppColors.kemenkesGreen;
    } else {
      label = 'Katalog Resmi';
      color = AppColors.navy700;
    }
    return Container(
      margin: const EdgeInsets.only(left: 8),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: highContrast ? AppColors.textMain : color.withValues(alpha: 0.45),
        ),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: highContrast ? AppColors.textMain : color,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Widget _buildMedicineCard(MedicineEntity med) {
    final highContrast = MediaQuery.highContrastOf(context);
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    final safetyNote = med.warnings?.trim().isNotEmpty == true
        ? med.warnings!.trim()
        : 'Katalog ini hanya memuat status registrasi produk. Informasi dosis dan kesesuaian pasien tidak tersedia.';
    final hasSourceUrl = med.sourceUrl?.trim().isNotEmpty == true;
    Color classColor = AppColors.triageGreen;
    if (med.drugClass == DrugClassification.bebasTerbatas) {
      classColor = AppColors.sky500;
    }
    if (med.drugClass == DrugClassification.keras) {
      classColor = AppColors.rose500;
    }
    final badgeColor = highContrast ? AppColors.textMain : classColor;
    final metadata = <({IconData icon, String label, String value})>[
      if (med.bpomRegistrationNumber?.trim().isNotEmpty == true)
        (
          icon: Icons.confirmation_number_outlined,
          label: 'Nomor registrasi BPOM',
          value: med.bpomRegistrationNumber!.trim(),
        ),
      if (med.verifiedAt?.trim().isNotEmpty == true)
        (
          icon: Icons.verified_outlined,
          label: 'Diverifikasi',
          value: _formatMedicineDate(med.verifiedAt!.trim()),
        ),
      if (med.registrationExpiresAt?.trim().isNotEmpty == true)
        (
          icon: Icons.event_available_outlined,
          label: 'Izin edar tercatat berlaku sampai',
          value: _formatMedicineDate(med.registrationExpiresAt!.trim()),
        ),
    ];

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            LayoutBuilder(
              builder: (context, constraints) {
                final badge = Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: highContrast
                        ? Colors.white
                        : classColor.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: badgeColor,
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: Text(
                    med.drugClass.displayName,
                    style: TextStyle(
                      color: badgeColor,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                );
                final name = Text(
                  med.genericName,
                  style: AppTypography.titleMedium.copyWith(fontSize: 16),
                );
                if (constraints.maxWidth < 340 || textScale > 1.15) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [name, const SizedBox(height: 7), badge],
                  );
                }
                return Row(
                  children: [
                    Expanded(child: name),
                    const SizedBox(width: 8),
                    Flexible(child: badge),
                  ],
                );
              },
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Merk: ${med.brandNamesFormatted}',
                    style: AppTypography.bodySmall.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                      fontSize: 13,
                    ),
                  ),
                ),
                _buildMedicineSourceChip(med, highContrast),
              ],
            ),
            if (metadata.isNotEmpty) ...[
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : AppColors.surfaceOff,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: highContrast ? AppColors.textMain : AppColors.sky200,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (var index = 0; index < metadata.length; index++) ...[
                      if (index > 0) const SizedBox(height: 8),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(
                            metadata[index].icon,
                            size: 17,
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.navy700,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              '${metadata[index].label}: ${metadata[index].value}',
                              style: AppTypography.bodySmall.copyWith(
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.textBody,
                                fontSize: 13,
                                height: 1.35,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            ],
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: highContrast
                    ? Colors.white
                    : AppColors.amber500.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.amber500.withValues(alpha: 0.32),
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.info_outline_rounded,
                    size: 18,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy700,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      safetyNote,
                      style: AppTypography.bodySmall.copyWith(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textBody,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Align(
              alignment: Alignment.centerRight,
              child: !hasSourceUrl
                  ? Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.sky200,
                          width: highContrast ? 1.5 : 1,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.link_off_rounded,
                            size: 16,
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.textMuted,
                          ),
                          const SizedBox(width: 6),
                          Text(
                            'Tanpa tautan BPOM',
                            style: AppTypography.caption.copyWith(
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.textMuted,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    )
                  : ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.navy800,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 8,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      icon: Icon(Icons.verified_outlined, size: 16),
                      label: const Text(
                        'Lihat data BPOM',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      onPressed: () => _openSourceLink(med.sourceUrl),
                    ),
            ),
          ],
        ),
      ),
    );
  }

  String _formatMedicineDate(String value) {
    final date = DateTime.tryParse(value)?.toLocal();
    if (date == null) return value;
    return '${date.day.toString().padLeft(2, '0')}/'
        '${date.month.toString().padLeft(2, '0')}/${date.year}';
  }

  Widget _buildErrorCard({VoidCallback? onRetry}) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: FrostedGlassCard(
        backgroundColor: highContrast
            ? Colors.white
            : AppColors.rose500.withValues(alpha: 0.15),
        borderColor: highContrast
            ? AppColors.textMain
            : AppColors.rose500.withValues(alpha: 0.4),
        borderWidth: highContrast ? 1.5 : 1,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Fasilitas belum dapat dimuat',
              style: TextStyle(
                color: AppColors.textMain,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Periksa koneksi atau lokasi, lalu coba muat fasilitas lagi.',
              style: TextStyle(color: AppColors.textMain, fontSize: 12),
            ),
            if (onRetry != null) ...[
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: onRetry,
                  icon: const Icon(Icons.refresh_rounded),
                  label: const Text('Coba lagi'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.navy800,
                    minimumSize: const Size.fromHeight(48),
                    side: BorderSide(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.navy800,
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildInlineLoading(String message, {double verticalPadding = 30}) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      container: true,
      liveRegion: true,
      label: message,
      child: ExcludeSemantics(
        child: Padding(
          padding: EdgeInsets.symmetric(vertical: verticalPadding),
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircularProgressIndicator(
                  color: highContrast ? AppColors.textMain : AppColors.sky500,
                ),
                const SizedBox(height: 12),
                Text(
                  message,
                  textAlign: TextAlign.center,
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDataWarningCard(String message) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      backgroundColor: highContrast
          ? Colors.white
          : AppColors.amber500.withValues(alpha: 0.12),
      borderColor: highContrast
          ? AppColors.textMain
          : AppColors.amber500.withValues(alpha: 0.38),
      borderWidth: highContrast ? 1.5 : 1,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.info_outline_rounded,
            color: highContrast ? AppColors.textMain : AppColors.amber500,
            size: 18,
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(color: AppColors.textMain, fontSize: 12),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(
    String msg, {
    String? title,
    String? actionLabel,
    VoidCallback? onPressed,
    IconData icon = Icons.location_searching_rounded,
  }) {
    return Center(
      child: EmptyStateCard(
        icon: icon,
        title: title,
        message: msg,
        actionLabel: actionLabel,
        actionIcon: Icons.refresh_rounded,
        isActionPrimary: actionLabel != null && onPressed != null,
        onAction: onPressed,
      ),
    );
  }
}
